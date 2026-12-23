import crypto from 'crypto';
import type { Server } from 'socket.io';
import {
  AVATAR_COLORS,
  AVATAR_EYES_COUNT,
  AVATAR_MOUTHS_COUNT,
  DEFAULT_ROOM_SETTINGS,
  GAME_MODES,
  LANGUAGES,
  PALETTE_COLORS,
  REPORT_REASONS,
  ROOM_LIMITS,
  SOCKET_EVENTS,
  WORD_CATEGORIES,
  type GameMode,
  type ReportReason,
  type WordCategory,
} from '../src/shared/constants';
import type {
  AckResult,
  AvatarConfig,
  CanvasAction,
  ChatMessage,
  FillAction,
  GamePhase,
  JoinSuccessPayload,
  NormalizedPoint,
  PlayerPublic,
  PublicRoomListing,
  RoomSettings,
  RoomStateView,
  SpectatorPublic,
  StrokeAction,
  TimedCanvasAction,
  TurnReplayPayload,
  TurnSummary,
  VoteKickStatus,
} from '../src/shared/types';
import {
  buildWordHint,
  containsSecretWord,
  getMaxHintCount,
  getRevealableIndices,
  getWordLengthGroups,
  isCloseGuess,
  matchesGuess,
  pickWordChoices,
  resolveCategory,
  resolveGameMode,
} from './words';

const ROOM_CODE_CHARS = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
const ACTION_ID_RE = /^[A-Za-z0-9_-]{1,40}$/;
const SESSION_TOKEN_RE = /^[a-f0-9]{32}$/;
const ALLOWED_COLOR_SET = new Set<string>(PALETTE_COLORS.map((c) => c.toUpperCase()));
const ALLOWED_AVATAR_SET = new Set<string>(AVATAR_COLORS.map((c) => c.toUpperCase()));
const ALLOWED_LANGUAGE_SET = new Set<string>(LANGUAGES);
const ALLOWED_CATEGORY_SET = new Set<string>(WORD_CATEGORIES);
const ALLOWED_GAME_MODE_SET = new Set<string>(GAME_MODES);
const ALLOWED_REPORT_REASON_SET = new Set<string>(REPORT_REASONS);

function stripUnsafeChars(input: string): string {
  // Remove ASCII controls and invisible/bidi spoofing codepoints while preserving Devanagari and accents
  return input.replace(/[\u0000-\u001F\u007F\u200B\u200E\u200F\u202A-\u202E\u2060-\u206F\uFEFF]/g, '');
}

function safeTokenEquals(a: string, b: string): boolean {
  if (!SESSION_TOKEN_RE.test(a) || !SESSION_TOKEN_RE.test(b)) return false;
  return crypto.timingSafeEqual(Buffer.from(a, 'hex'), Buffer.from(b, 'hex'));
}

interface InternalPlayer {
  id: string;
  sessionToken: string;
  socketId: string;
  name: string;
  avatarColor: string;
  avatar: AvatarConfig;
  score: number;
  roundScore: number;
  hasGuessed: boolean;
  guessOrder: number | null;
  isReady: boolean;
  connected: boolean;
  disconnectTimer: NodeJS.Timeout | null;
  streak: number;
  lastActionAt: number;
  drawActionWindowStart: number;
  drawActionCount: number;
  drawPointWindowStart: number;
  drawPointCount: number;
  lastChatAt: number;
  chatWindowStart: number;
  chatWindowCount: number;
  mutedPlayerIds: Set<string>;
  lastModActionAt: number;
}

interface InternalSpectator {
  id: string;
  sessionToken: string;
  socketId: string;
  name: string;
  avatarColor: string;
  avatar: AvatarConfig;
  connected: boolean;
  disconnectTimer: NodeJS.Timeout | null;
}

interface PlayerReportRecord {
  id: string;
  reporterId: string;
  targetPlayerId: string;
  reason: ReportReason;
  details: string;
  timestamp: number;
}

interface InternalRoom {
  code: string;
  phase: GamePhase;
  settings: RoomSettings;
  players: InternalPlayer[];
  spectators: InternalSpectator[];
  hostId: string;
  currentRound: number;
  turnOrder: string[];
  turnIndex: number;
  currentDrawerId: string | null;
  wordChoices: string[];
  secretWord: string | null;
  revealedIndices: Set<number>;
  hintRevealOrder: number[];
  hintsRevealedCount: number;
  hintScheduleSeconds: number[];
  usedWords: Set<string>;
  timer: number;
  phaseDuration: number;
  intervalHandle: NodeJS.Timeout | null;
  drawerSkipTimer: NodeJS.Timeout | null;
  timerGeneration: number;
  kickedSocketIds: Set<string>;
  kickedSessionTokens: Set<string>;
  kickedNames: Set<string>;
  voteKickVotes: Map<string, Set<string>>;
  reports: PlayerReportRecord[];
  canvasActions: CanvasAction[];
  turnStartedAtMs: number;
  currentReplayActions: TimedCanvasAction[];
  lastCompletedReplay: TurnReplayPayload | null;
  activeStrokeId: string | null;
  messages: ChatMessage[];
  lastTurnSummary: TurnSummary | null;
  createdAt: number;
  guessCountThisTurn: number;
}

function clampInt(value: unknown, min: number, max: number, fallback: number): number {
  const num = Number(value);
  if (!Number.isFinite(num)) return fallback;
  return Math.max(min, Math.min(max, Math.round(num)));
}

function sanitizeName(raw: unknown): string | null {
  if (typeof raw !== 'string') return null;
  const cleaned = stripUnsafeChars(raw).trim().replace(/\s+/g, ' ');
  if (cleaned.length < ROOM_LIMITS.MIN_NAME_LENGTH) return null;
  return cleaned.slice(0, ROOM_LIMITS.MAX_NAME_LENGTH);
}

function sanitizeAvatarColor(raw: unknown, seedIndex: number): string {
  if (typeof raw === 'string' && ALLOWED_AVATAR_SET.has(raw.toUpperCase())) {
    return raw.toUpperCase();
  }
  return AVATAR_COLORS[seedIndex % AVATAR_COLORS.length];
}

function sanitizeAvatar(rawAvatar: unknown, rawColor: unknown, seedIndex: number): AvatarConfig {
  const obj = rawAvatar && typeof rawAvatar === 'object' ? (rawAvatar as Partial<AvatarConfig>) : null;
  const color = sanitizeAvatarColor(obj?.color ?? rawColor, seedIndex);
  const eyes = clampInt(obj?.eyes, 0, AVATAR_EYES_COUNT - 1, seedIndex % AVATAR_EYES_COUNT);
  const mouth = clampInt(obj?.mouth, 0, AVATAR_MOUTHS_COUNT - 1, (seedIndex * 3) % AVATAR_MOUTHS_COUNT);
  return { color, eyes, mouth };
}

function sanitizeStrokeColor(raw: unknown): string {
  if (typeof raw === 'string' && ALLOWED_COLOR_SET.has(raw.toUpperCase())) {
    return raw.toUpperCase();
  }
  return '#000000';
}

function sanitizePoint(raw: unknown): NormalizedPoint | null {
  if (!raw || typeof raw !== 'object') return null;
  const pt = raw as { x?: unknown; y?: unknown };
  const x = Number(pt.x);
  const y = Number(pt.y);
  if (!Number.isFinite(x) || !Number.isFinite(y)) return null;
  return {
    x: Math.max(0, Math.min(1, x)),
    y: Math.max(0, Math.min(1, y)),
  };
}

function sanitizeSettings(
  raw: Partial<RoomSettings> | undefined,
  base: RoomSettings = DEFAULT_ROOM_SETTINGS
): RoomSettings {
  const language =
    typeof raw?.language === 'string' && ALLOWED_LANGUAGE_SET.has(raw.language)
      ? raw.language
      : base.language;
  const wordCategory: WordCategory =
    typeof raw?.wordCategory === 'string' && ALLOWED_CATEGORY_SET.has(raw.wordCategory)
      ? (raw.wordCategory as WordCategory)
      : resolveCategory(base.wordCategory);
  const gameMode: GameMode =
    typeof raw?.gameMode === 'string' && ALLOWED_GAME_MODE_SET.has(raw.gameMode)
      ? (raw.gameMode as GameMode)
      : resolveGameMode(base.gameMode);
  const customWords =
    typeof raw?.customWords === 'string'
      ? raw.customWords.slice(0, ROOM_LIMITS.MAX_CUSTOM_WORDS_CHARS)
      : base.customWords;
  return {
    maxPlayers: clampInt(
      raw?.maxPlayers,
      ROOM_LIMITS.MIN_PLAYERS,
      ROOM_LIMITS.MAX_PLAYERS,
      base.maxPlayers
    ),
    rounds: clampInt(raw?.rounds, ROOM_LIMITS.MIN_ROUNDS, ROOM_LIMITS.MAX_ROUNDS, base.rounds),
    drawTime: clampInt(
      raw?.drawTime,
      ROOM_LIMITS.MIN_DRAW_TIME,
      ROOM_LIMITS.MAX_DRAW_TIME,
      base.drawTime
    ),
    wordChoices: clampInt(
      raw?.wordChoices,
      ROOM_LIMITS.MIN_WORD_CHOICES,
      ROOM_LIMITS.MAX_WORD_CHOICES,
      base.wordChoices
    ),
    isPublic: typeof raw?.isPublic === 'boolean' ? raw.isPublic : base.isPublic,
    language,
    wordCategory,
    gameMode,
    customWords,
    useCustomWordsOnly:
      typeof raw?.useCustomWordsOnly === 'boolean'
        ? raw.useCustomWordsOnly
        : base.useCustomWordsOnly,
  };
}

function makeId(prefix: string): string {
  return `${prefix}_${crypto.randomBytes(6).toString('hex')}`;
}

function drawerMessageLeaksWord(message: string, secretWord: string): boolean {
  if (containsSecretWord(message, secretWord)) return true;
  const compactSecret = secretWord
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9\u0900-\u097f]/g, '');
  if (compactSecret.length < 3) return false;
  const compactMessage = message
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9\u0900-\u097f]/g, '');
  return compactMessage.includes(compactSecret);
}

export class GameManager {
  private io: Server;
  private rooms = new Map<string, InternalRoom>();
  private socketIndex = new Map<string, { code: string; playerId: string; isSpectator?: boolean }>();
  private socketRateLimits = new Map<string, { windowStart: number; count: number }>();
  private cleanupInterval: NodeJS.Timeout;

  constructor(io: Server) {
    this.io = io;
    this.cleanupInterval = setInterval(() => this.runCleanupSweep(), 5 * 60_000);
    this.cleanupInterval.unref?.();
  }

  private runCleanupSweep(): void {
    const now = Date.now();
    for (const [sid, entry] of this.socketRateLimits.entries()) {
      if (now - entry.windowStart > 30_000 && !this.io.sockets.sockets.has(sid)) {
        this.socketRateLimits.delete(sid);
      }
    }
    for (const [sid, ref] of this.socketIndex.entries()) {
      const room = this.rooms.get(ref.code);
      const valid =
        room &&
        (ref.isSpectator
          ? room.spectators.some((s) => s.id === ref.playerId && s.socketId === sid)
          : room.players.some((p) => p.id === ref.playerId && p.socketId === sid));
      if (!valid) {
        this.socketIndex.delete(sid);
      }
    }
    for (const room of this.rooms.values()) {
      const hasConnected = room.players.some((p) => p.connected);
      if (!hasConnected && now - room.createdAt > 2 * 60_000) {
        this.clearRoomTimer(room);
        for (const p of room.players) {
          if (p.disconnectTimer) clearTimeout(p.disconnectTimer);
        }
        for (const s of room.spectators) {
          if (s.disconnectTimer) clearTimeout(s.disconnectTimer);
        }
        this.rooms.delete(room.code);
      }
    }
  }

  private checkSocketJoinRateLimit(socketId: string): boolean {
    const now = Date.now();
    const entry = this.socketRateLimits.get(socketId);
    if (!entry || now - entry.windowStart >= 10_000) {
      this.socketRateLimits.set(socketId, { windowStart: now, count: 1 });
      return true;
    }
    entry.count++;
    return entry.count <= ROOM_LIMITS.MAX_JOIN_ATTEMPTS_PER_10S;
  }

  private consumeDrawAction(player: InternalPlayer): boolean {
    const now = Date.now();
    if (now - player.drawActionWindowStart >= 1_000) {
      player.drawActionWindowStart = now;
      player.drawActionCount = 1;
      player.lastActionAt = now;
      return true;
    }
    player.drawActionCount++;
    if (player.drawActionCount > ROOM_LIMITS.MAX_DRAW_ACTIONS_PER_SECOND) {
      return false;
    }
    player.lastActionAt = now;
    return true;
  }

  private consumeDrawPoints(player: InternalPlayer, batchSize: number): boolean {
    const now = Date.now();
    if (now - player.drawPointWindowStart >= 1_000) {
      player.drawPointWindowStart = now;
      player.drawPointCount = 1;
      player.lastActionAt = now;
      return batchSize <= 64;
    }
    player.drawPointCount++;
    if (player.drawPointCount > ROOM_LIMITS.MAX_DRAW_POINTS_PER_SECOND) {
      return false;
    }
    player.lastActionAt = now;
    return true;
  }

  public getStats(): { roomCount: number; playerCount: number } {
    let playerCount = 0;
    for (const room of this.rooms.values()) {
      playerCount += room.players.filter((p) => p.connected).length;
    }
    return { roomCount: this.rooms.size, playerCount };
  }

  public getPublicRooms(): PublicRoomListing[] {
    const list: PublicRoomListing[] = [];
    for (const room of this.rooms.values()) {
      if (!room.settings.isPublic) continue;
      const connectedPlayers = room.players.filter((p) => p.connected);
      if (connectedPlayers.length === 0) continue;
      if (connectedPlayers.length >= room.settings.maxPlayers && room.phase !== 'LOBBY') continue;
      const host = room.players.find((p) => p.id === room.hostId) ?? connectedPlayers[0];
      list.push({
        code: room.code,
        hostName: host?.name ?? 'Host',
        playerCount: room.players.length,
        maxPlayers: room.settings.maxPlayers,
        spectatorCount: room.spectators.filter((s) => s.connected).length,
        rounds: room.settings.rounds,
        drawTime: room.settings.drawTime,
        language: room.settings.language,
        gameMode: resolveGameMode(room.settings.gameMode),
        wordCategory: resolveCategory(room.settings.wordCategory),
        phase: room.phase,
      });
    }
    return list.sort((a, b) => {
      if (a.phase === 'LOBBY' && b.phase !== 'LOBBY') return -1;
      if (a.phase !== 'LOBBY' && b.phase === 'LOBBY') return 1;
      return b.playerCount - a.playerCount;
    });
  }

  public checkRoomExists(rawCode: string): {
    exists: boolean;
    full?: boolean;
    phase?: GamePhase;
    playerCount?: number;
    maxPlayers?: number;
  } {
    const code = rawCode.trim().toUpperCase();
    const room = this.rooms.get(code);
    if (!room) return { exists: false };
    return {
      exists: true,
      full: room.players.length >= room.settings.maxPlayers,
      phase: room.phase,
      playerCount: room.players.length,
      maxPlayers: room.settings.maxPlayers,
    };
  }

  private generateRoomCode(): string {
    for (let attempt = 0; attempt < 50; attempt++) {
      let code = '';
      for (let i = 0; i < 6; i++) {
        code += ROOM_CODE_CHARS[crypto.randomInt(ROOM_CODE_CHARS.length)];
      }
      if (!this.rooms.has(code)) return code;
    }
    return crypto.randomBytes(4).toString('hex').toUpperCase().slice(0, 6);
  }

  private broadcastPublicRooms(): void {
    this.io.emit(SOCKET_EVENTS.ROOMS_UPDATED, this.getPublicRooms());
  }

  private addMessage(room: InternalRoom, msg: Omit<ChatMessage, 'id' | 'timestamp'>, targetSocketId?: string): void {
    const message: ChatMessage = {
      id: makeId('msg'),
      timestamp: Date.now(),
      ...msg,
    };

    if (targetSocketId) {
      this.io.to(targetSocketId).emit(SOCKET_EVENTS.CHAT_MESSAGE, message);
      return;
    }

    if (message.kind === 'guessed_chat') {
      // Only visible to players who already guessed correctly and the active drawer (excluding muted recipients)
      for (const p of room.players) {
        if (!p.connected || !(p.hasGuessed || p.id === room.currentDrawerId)) continue;
        if (message.senderId && p.mutedPlayerIds.has(message.senderId)) continue;
        this.io.to(p.socketId).emit(SOCKET_EVENTS.CHAT_MESSAGE, message);
      }
      return;
    }

    room.messages.push(message);
    if (room.messages.length > 150) {
      room.messages.splice(0, room.messages.length - 150);
    }

    // Apply per-recipient personal mutes strictly on the server for regular chat
    if (message.kind === 'chat' && message.senderId) {
      const hasAnyMute = room.players.some((p) => p.connected && p.mutedPlayerIds.has(message.senderId!));
      if (hasAnyMute) {
        for (const p of room.players) {
          if (p.connected && !p.mutedPlayerIds.has(message.senderId)) {
            this.io.to(p.socketId).emit(SOCKET_EVENTS.CHAT_MESSAGE, message);
          }
        }
        for (const s of room.spectators) {
          if (s.connected) {
            this.io.to(s.socketId).emit(SOCKET_EVENTS.CHAT_MESSAGE, message);
          }
        }
        return;
      }
    }

    this.io.to(room.code).emit(SOCKET_EVENTS.CHAT_MESSAGE, message);
  }

  private toPublicPlayer(room: InternalRoom, p: InternalPlayer): PlayerPublic {
    return {
      id: p.id,
      name: p.name,
      avatarColor: p.avatarColor,
      avatar: p.avatar,
      score: p.score,
      roundScore: p.roundScore,
      hasGuessed: p.hasGuessed,
      isHost: p.id === room.hostId,
      isReady: p.isReady,
      isDrawing: p.id === room.currentDrawerId && (room.phase === 'WORD_SELECTION' || room.phase === 'DRAWING'),
      connected: p.connected,
      streak: p.streak,
    };
  }

  private toPublicSpectator(s: InternalSpectator): SpectatorPublic {
    return {
      id: s.id,
      name: s.name,
      avatarColor: s.avatarColor,
      avatar: s.avatar,
      connected: s.connected,
    };
  }

  private getVoteKickThreshold(room: InternalRoom, targetPlayerId: string): number {
    const eligibleVoters = room.players.filter((p) => p.connected && p.id !== targetPlayerId).length;
    return Math.max(2, Math.floor(eligibleVoters / 2) + 1);
  }

  private buildVoteKickCounts(room: InternalRoom): Record<string, VoteKickStatus> {
    const counts: Record<string, VoteKickStatus> = {};
    for (const [targetId, voters] of room.voteKickVotes.entries()) {
      const targetExists = room.players.some((p) => p.id === targetId && p.id !== room.hostId);
      if (!targetExists) continue;
      const validVoters = Array.from(voters).filter((vid) =>
        room.players.some((p) => p.id === vid && p.connected && p.id !== targetId)
      );
      if (validVoters.length > 0) {
        counts[targetId] = {
          count: validVoters.length,
          required: this.getVoteKickThreshold(room, targetId),
        };
      }
    }
    return counts;
  }

  private buildRoomStateView(room: InternalRoom, forPlayerId?: string): RoomStateView {
    const gameMode = resolveGameMode(room.settings.gameMode);
    const isHiddenMode = gameMode === 'Hidden';
    const wordHint =
      room.phase === 'DRAWING' && room.secretWord
        ? isHiddenMode
          ? ''
          : buildWordHint(room.secretWord, room.revealedIndices)
        : room.phase === 'ROUND_END' && room.secretWord
          ? room.secretWord.toUpperCase()
          : '';

    const wordLengthGroups =
      room.secretWord &&
      ((room.phase === 'DRAWING' && !isHiddenMode) || room.phase === 'ROUND_END')
        ? getWordLengthGroups(room.secretWord)
        : [];

    const winners =
      room.phase === 'GAME_OVER'
        ? [...room.players]
            .sort((a, b) => b.score - a.score || b.streak - a.streak || a.name.localeCompare(b.name))
            .map((p) => this.toPublicPlayer(room, p))
        : [];

    // Hide host-configured customWords from non-host players & spectators so secret word pools cannot be inspected
    const settingsView: RoomSettings = {
      ...room.settings,
      wordCategory: resolveCategory(room.settings.wordCategory),
      gameMode,
      customWords: forPlayerId && forPlayerId === room.hostId ? room.settings.customWords : '',
    };

    const spectators = room.spectators.map((s) => this.toPublicSpectator(s));

    return {
      code: room.code,
      phase: room.phase,
      settings: settingsView,
      players: room.players.map((p) => this.toPublicPlayer(room, p)),
      spectators,
      spectatorCount: spectators.filter((s) => s.connected).length,
      hostId: room.hostId,
      currentDrawerId: room.currentDrawerId,
      currentRound: room.currentRound,
      totalRounds: room.settings.rounds,
      turnIndex: room.turnIndex,
      totalTurnsInRound: Math.max(1, room.turnOrder.length),
      timer: room.timer,
      phaseDuration: room.phaseDuration,
      wordHint,
      wordLengthGroups,
      wordSelected: Boolean(room.secretWord),
      messages: room.messages.slice(-100),
      lastTurnSummary: room.lastTurnSummary,
      winners,
      hasReplay: Boolean(
        room.lastCompletedReplay &&
          room.lastCompletedReplay.actions.length > 0 &&
          (room.phase === 'ROUND_END' || room.phase === 'GAME_OVER')
      ),
      voteKickCounts: this.buildVoteKickCounts(room),
    };
  }

  private broadcastRoomState(room: InternalRoom): void {
    for (const p of room.players) {
      if (p.connected) {
        this.io.to(p.socketId).emit(SOCKET_EVENTS.ROOM_STATE, this.buildRoomStateView(room, p.id));
      }
    }
    if (room.spectators.length > 0) {
      const spectatorView = this.buildRoomStateView(room, undefined);
      for (const s of room.spectators) {
        if (s.connected) {
          this.io.to(s.socketId).emit(SOCKET_EVENTS.ROOM_STATE, spectatorView);
        }
      }
    }
  }

  private clearRoomTimer(room: InternalRoom): void {
    room.timerGeneration++;
    if (room.intervalHandle) {
      clearInterval(room.intervalHandle);
      room.intervalHandle = null;
    }
    if (room.drawerSkipTimer) {
      clearTimeout(room.drawerSkipTimer);
      room.drawerSkipTimer = null;
    }
  }

  private destroyRoomIfEmpty(room: InternalRoom): boolean {
    if (room.players.length > 0) return false;
    this.clearRoomTimer(room);
    for (const s of room.spectators) {
      if (s.disconnectTimer) clearTimeout(s.disconnectTimer);
      this.socketIndex.delete(s.socketId);
      if (s.connected) {
        this.io.to(s.socketId).emit(SOCKET_EVENTS.ROOM_KICKED, {
          reason: 'All players left and the room closed.',
        });
        const sock = this.io.sockets.sockets.get(s.socketId);
        if (sock) sock.leave(room.code);
      }
    }
    room.spectators = [];
    room.reports = [];
    room.voteKickVotes.clear();
    room.currentReplayActions = [];
    room.lastCompletedReplay = null;
    this.rooms.delete(room.code);
    this.broadcastPublicRooms();
    return true;
  }

  private ensureHost(room: InternalRoom): void {
    const currentHost = room.players.find((p) => p.id === room.hostId && p.connected);
    if (currentHost) return;
    const nextHost = room.players.find((p) => p.connected) ?? room.players[0];
    if (nextHost && nextHost.id !== room.hostId) {
      room.hostId = nextHost.id;
      this.addMessage(room, {
        kind: 'system',
        text: `${nextHost.name} is now the room host.`,
      });
    }
  }

  private uniquePlayerName(room: InternalRoom, desiredName: string, excludeId?: string): string {
    const taken = new Set([
      ...room.players.filter((p) => p.id !== excludeId).map((p) => p.name.toLowerCase()),
      ...room.spectators.filter((s) => s.id !== excludeId).map((s) => s.name.toLowerCase()),
    ]);
    if (!taken.has(desiredName.toLowerCase())) return desiredName;
    let suffix = 2;
    while (taken.has(`${desiredName} ${suffix}`.toLowerCase())) {
      suffix++;
    }
    const maxBase = ROOM_LIMITS.MAX_NAME_LENGTH - ` ${suffix}`.length;
    return `${desiredName.slice(0, maxBase).trim()} ${suffix}`;
  }

  private getSession(socketId: string): { room: InternalRoom; player: InternalPlayer } | null {
    const ref = this.socketIndex.get(socketId);
    if (!ref || ref.isSpectator) return null;
    const room = this.rooms.get(ref.code);
    if (!room) {
      this.socketIndex.delete(socketId);
      return null;
    }
    const player = room.players.find((p) => p.id === ref.playerId);
    if (!player || player.socketId !== socketId) {
      this.socketIndex.delete(socketId);
      return null;
    }
    return { room, player };
  }

  private getAnySession(
    socketId: string
  ):
    | { room: InternalRoom; player: InternalPlayer; isSpectator: false }
    | { room: InternalRoom; spectator: InternalSpectator; isSpectator: true }
    | null {
    const ref = this.socketIndex.get(socketId);
    if (!ref) return null;
    const room = this.rooms.get(ref.code);
    if (!room) {
      this.socketIndex.delete(socketId);
      return null;
    }
    if (ref.isSpectator) {
      const spectator = room.spectators.find((s) => s.id === ref.playerId);
      if (!spectator || spectator.socketId !== socketId) {
        this.socketIndex.delete(socketId);
        return null;
      }
      return { room, spectator, isSpectator: true };
    }
    const player = room.players.find((p) => p.id === ref.playerId);
    if (!player || player.socketId !== socketId) {
      this.socketIndex.delete(socketId);
      return null;
    }
    return { room, player, isSpectator: false };
  }

  // ---------------- Room Lifecycle ----------------

  public createRoom(
    socketId: string,
    payload: {
      name?: unknown;
      avatarColor?: unknown;
      avatar?: unknown;
      settings?: Partial<RoomSettings>;
    },
    socketJoin: (code: string) => void
  ): AckResult<JoinSuccessPayload> {
    if (!this.checkSocketJoinRateLimit(socketId)) {
      return { ok: false, error: 'Too many room requests. Please wait a moment.' };
    }
    const cleanName = sanitizeName(payload?.name);
    if (!cleanName) {
      return { ok: false, error: 'Display name must be between 2 and 20 characters.' };
    }

    // Leave any previous room this socket was in
    this.leaveRoom(socketId, true);

    if (this.rooms.size >= ROOM_LIMITS.MAX_ROOMS) {
      return { ok: false, error: 'Server room capacity reached. Please try again shortly.' };
    }

    const code = this.generateRoomCode();
    const settings = sanitizeSettings(payload?.settings);
    const playerId = makeId('plr');
    const sessionToken = crypto.randomBytes(16).toString('hex');
    const avatar = sanitizeAvatar(payload?.avatar, payload?.avatarColor, 0);

    const player: InternalPlayer = {
      id: playerId,
      sessionToken,
      socketId,
      name: cleanName,
      avatarColor: avatar.color,
      avatar,
      score: 0,
      roundScore: 0,
      hasGuessed: false,
      guessOrder: null,
      isReady: true,
      connected: true,
      disconnectTimer: null,
      streak: 0,
      lastActionAt: 0,
      drawActionWindowStart: 0,
      drawActionCount: 0,
      drawPointWindowStart: 0,
      drawPointCount: 0,
      lastChatAt: 0,
      chatWindowStart: 0,
      chatWindowCount: 0,
      mutedPlayerIds: new Set<string>(),
      lastModActionAt: 0,
    };

    const room: InternalRoom = {
      code,
      phase: 'LOBBY',
      settings,
      players: [player],
      spectators: [],
      hostId: playerId,
      currentRound: 0,
      turnOrder: [],
      turnIndex: 0,
      currentDrawerId: null,
      wordChoices: [],
      secretWord: null,
      revealedIndices: new Set<number>(),
      hintRevealOrder: [],
      hintsRevealedCount: 0,
      hintScheduleSeconds: [],
      usedWords: new Set<string>(),
      timer: 0,
      phaseDuration: 0,
      intervalHandle: null,
      drawerSkipTimer: null,
      timerGeneration: 0,
      kickedSocketIds: new Set<string>(),
      kickedSessionTokens: new Set<string>(),
      kickedNames: new Set<string>(),
      voteKickVotes: new Map<string, Set<string>>(),
      reports: [],
      canvasActions: [],
      turnStartedAtMs: 0,
      currentReplayActions: [],
      lastCompletedReplay: null,
      activeStrokeId: null,
      messages: [
        {
          id: makeId('msg'),
          kind: 'system',
          text: `${cleanName} created room ${code}. Share the invite link to bring friends in.`,
          timestamp: Date.now(),
        },
      ],
      lastTurnSummary: null,
      createdAt: Date.now(),
      guessCountThisTurn: 0,
    };

    this.rooms.set(code, room);
    this.socketIndex.set(socketId, { code, playerId });
    socketJoin(code);
    this.broadcastPublicRooms();

    return {
      ok: true,
      data: {
        code,
        playerId,
        sessionToken,
        state: this.buildRoomStateView(room, playerId),
        canvasActions: [],
      },
    };
  }

  public quickPlay(
    socketId: string,
    payload: {
      name?: unknown;
      avatarColor?: unknown;
      avatar?: unknown;
      language?: unknown;
    },
    socketJoin: (code: string) => void
  ): AckResult<JoinSuccessPayload> {
    const cleanName = sanitizeName(payload?.name);
    if (!cleanName) {
      return { ok: false, error: 'Display name must be between 2 and 20 characters.' };
    }
    const preferredLang =
      typeof payload?.language === 'string' && ALLOWED_LANGUAGE_SET.has(payload.language)
        ? payload.language
        : 'English';

    // Prefer an open public room matching language with room available (lobby first)
    const candidates = Array.from(this.rooms.values()).filter(
      (r) =>
        r.settings.isPublic &&
        r.phase !== 'GAME_OVER' &&
        r.settings.language === preferredLang &&
        r.players.length < r.settings.maxPlayers &&
        r.players.some((p) => p.connected)
    );
    candidates.sort((a, b) => {
      if (a.phase === 'LOBBY' && b.phase !== 'LOBBY') return -1;
      if (a.phase !== 'LOBBY' && b.phase === 'LOBBY') return 1;
      return b.players.length - a.players.length;
    });

    if (candidates.length > 0) {
      return this.joinRoom(
        socketId,
        {
          code: candidates[0].code,
          name: cleanName,
          avatarColor: payload?.avatarColor,
          avatar: payload?.avatar,
        },
        socketJoin
      );
    }

    return this.createRoom(
      socketId,
      {
        name: cleanName,
        avatarColor: payload?.avatarColor,
        avatar: payload?.avatar,
        settings: { ...DEFAULT_ROOM_SETTINGS, isPublic: true, language: preferredLang },
      },
      socketJoin
    );
  }

  public joinRoom(
    socketId: string,
    payload: {
      code?: unknown;
      name?: unknown;
      avatarColor?: unknown;
      avatar?: unknown;
      sessionToken?: unknown;
      asSpectator?: unknown;
    },
    socketJoin: (code: string) => void
  ): AckResult<JoinSuccessPayload> {
    if (!this.checkSocketJoinRateLimit(socketId)) {
      return { ok: false, error: 'Too many room requests. Please wait a moment.' };
    }
    if (typeof payload?.code !== 'string') {
      return { ok: false, error: 'Please enter a valid 6-character room code.' };
    }
    const code = payload.code.trim().toUpperCase();
    const room = this.rooms.get(code);
    if (!room) {
      return { ok: false, error: `Room "${code}" does not exist or has closed.` };
    }

    const cleanName = sanitizeName(payload?.name);
    if (!cleanName) {
      return { ok: false, error: 'Display name must be between 2 and 20 characters.' };
    }

    if (
      room.kickedSocketIds.has(socketId) ||
      (typeof payload?.sessionToken === 'string' &&
        room.kickedSessionTokens.has(payload.sessionToken)) ||
      (!room.settings.isPublic && room.kickedNames.has(cleanName.toLowerCase()))
    ) {
      return { ok: false, error: 'You were removed from this room by the host and cannot rejoin.' };
    }

    const wantsSpectator = payload?.asSpectator === true;
    if (wantsSpectator) {
      if (room.spectators.length >= ROOM_LIMITS.MAX_SPECTATORS_PER_ROOM) {
        return { ok: false, error: `Spectator capacity reached (${ROOM_LIMITS.MAX_SPECTATORS_PER_ROOM}).` };
      }
      this.leaveRoom(socketId, true);
      const spectatorId = makeId('spc');
      const sessionToken = crypto.randomBytes(16).toString('hex');
      const uniqueName = this.uniquePlayerName(room, cleanName);
      const avatar = sanitizeAvatar(
        payload?.avatar,
        payload?.avatarColor,
        room.players.length + room.spectators.length
      );
      const spectator: InternalSpectator = {
        id: spectatorId,
        sessionToken,
        socketId,
        name: uniqueName,
        avatarColor: avatar.color,
        avatar,
        connected: true,
        disconnectTimer: null,
      };
      room.spectators.push(spectator);
      this.socketIndex.set(socketId, { code, playerId: spectatorId, isSpectator: true });
      socketJoin(code);

      this.addMessage(room, {
        kind: 'system',
        text: `${uniqueName} joined as a spectator.`,
      });
      this.broadcastRoomState(room);
      this.broadcastPublicRooms();

      return {
        ok: true,
        data: {
          code,
          playerId: spectatorId,
          sessionToken,
          isSpectator: true,
          state: this.buildRoomStateView(room, undefined),
          canvasActions: room.canvasActions,
        },
      };
    }

    if (room.players.length >= room.settings.maxPlayers) {
      return { ok: false, error: `Room ${code} is full (${room.settings.maxPlayers}/${room.settings.maxPlayers} players).` };
    }

    this.leaveRoom(socketId, true);

    const playerId = makeId('plr');
    const sessionToken = crypto.randomBytes(16).toString('hex');
    const uniqueName = this.uniquePlayerName(room, cleanName);
    const avatar = sanitizeAvatar(payload?.avatar, payload?.avatarColor, room.players.length);

    const player: InternalPlayer = {
      id: playerId,
      sessionToken,
      socketId,
      name: uniqueName,
      avatarColor: avatar.color,
      avatar,
      score: 0,
      roundScore: 0,
      hasGuessed: false,
      guessOrder: null,
      isReady: false,
      connected: true,
      disconnectTimer: null,
      streak: 0,
      lastActionAt: 0,
      drawActionWindowStart: 0,
      drawActionCount: 0,
      drawPointWindowStart: 0,
      drawPointCount: 0,
      lastChatAt: 0,
      chatWindowStart: 0,
      chatWindowCount: 0,
      mutedPlayerIds: new Set<string>(),
      lastModActionAt: 0,
    };

    room.players.push(player);
    // Add late-joining player to upcoming turns in the current round if mid-game
    if (room.phase !== 'LOBBY' && room.phase !== 'GAME_OVER') {
      room.turnOrder.push(player.id);
    }

    this.socketIndex.set(socketId, { code, playerId });
    socketJoin(code);

    this.addMessage(room, {
      kind: 'system',
      text: `${uniqueName} joined the room.`,
    });

    this.broadcastRoomState(room);
    this.broadcastPublicRooms();

    return {
      ok: true,
      data: {
        code,
        playerId,
        sessionToken,
        isSpectator: false,
        state: this.buildRoomStateView(room, playerId),
        canvasActions: room.canvasActions,
        mutedPlayerIds: [],
      },
    };
  }

  public rejoinRoom(
    socketId: string,
    payload: { code?: unknown; sessionToken?: unknown },
    socketJoin: (code: string) => void
  ): AckResult<JoinSuccessPayload> {
    if (!this.checkSocketJoinRateLimit(socketId)) {
      return { ok: false, error: 'Too many reconnection attempts. Please wait a moment.' };
    }
    if (typeof payload?.code !== 'string' || typeof payload?.sessionToken !== 'string') {
      return { ok: false, error: 'Missing reconnection credentials.' };
    }
    if (!SESSION_TOKEN_RE.test(payload.sessionToken)) {
      return { ok: false, error: 'Invalid reconnection credentials.' };
    }
    const code = payload.code.trim().toUpperCase();
    const room = this.rooms.get(code);
    if (!room) {
      return { ok: false, error: 'Room no longer exists.' };
    }

    if (room.kickedSessionTokens.has(payload.sessionToken)) {
      return { ok: false, error: 'You were removed from this room by the host.' };
    }

    const spectator = room.spectators.find((s) =>
      safeTokenEquals(s.sessionToken, payload.sessionToken as string)
    );
    if (spectator) {
      if (spectator.disconnectTimer) {
        clearTimeout(spectator.disconnectTimer);
        spectator.disconnectTimer = null;
      }
      if (spectator.socketId && spectator.socketId !== socketId) {
        this.socketIndex.delete(spectator.socketId);
      }
      spectator.socketId = socketId;
      spectator.connected = true;
      this.socketIndex.set(socketId, { code, playerId: spectator.id, isSpectator: true });
      socketJoin(code);
      this.broadcastRoomState(room);
      this.broadcastPublicRooms();
      return {
        ok: true,
        data: {
          code,
          playerId: spectator.id,
          sessionToken: spectator.sessionToken,
          isSpectator: true,
          state: this.buildRoomStateView(room, undefined),
          canvasActions: room.canvasActions,
        },
      };
    }

    const player = room.players.find((p) => safeTokenEquals(p.sessionToken, payload.sessionToken as string));
    if (!player) {
      return { ok: false, error: 'Session expired. Please join the room again.' };
    }

    if (player.disconnectTimer) {
      clearTimeout(player.disconnectTimer);
      player.disconnectTimer = null;
    }
    if (player.id === room.currentDrawerId && room.drawerSkipTimer) {
      clearTimeout(room.drawerSkipTimer);
      room.drawerSkipTimer = null;
    }

    // Clear old socket binding
    if (player.socketId && player.socketId !== socketId) {
      this.socketIndex.delete(player.socketId);
    }

    player.socketId = socketId;
    player.connected = true;
    this.socketIndex.set(socketId, { code, playerId: player.id });
    socketJoin(code);

    this.addMessage(room, {
      kind: 'system',
      text: `${player.name} reconnected.`,
    });

    this.broadcastRoomState(room);
    this.broadcastPublicRooms();

    const isDrawer = player.id === room.currentDrawerId;
    return {
      ok: true,
      data: {
        code,
        playerId: player.id,
        sessionToken: player.sessionToken,
        isSpectator: false,
        state: this.buildRoomStateView(room, player.id),
        canvasActions: room.canvasActions,
        secretWord: isDrawer && room.phase === 'DRAWING' && room.secretWord ? room.secretWord : undefined,
        wordChoices: isDrawer && room.phase === 'WORD_SELECTION' ? room.wordChoices : undefined,
        mutedPlayerIds: Array.from(player.mutedPlayerIds),
      },
    };
  }

  public leaveRoom(socketId: string, silent = false, socketLeave?: (code: string) => void): void {
    const anySession = this.getAnySession(socketId);
    if (!anySession) return;
    const { room } = anySession;

    this.socketIndex.delete(socketId);
    if (socketLeave) socketLeave(room.code);

    if (anySession.isSpectator) {
      const { spectator } = anySession;
      if (spectator.disconnectTimer) {
        clearTimeout(spectator.disconnectTimer);
        spectator.disconnectTimer = null;
      }
      this.removeSpectatorFromRoom(room, spectator.id, silent ? undefined : `${spectator.name} stopped spectating.`);
      return;
    }

    const { player } = anySession;
    if (player.disconnectTimer) {
      clearTimeout(player.disconnectTimer);
      player.disconnectTimer = null;
    }

    this.removePlayerFromRoom(room, player.id, silent ? undefined : `${player.name} left the room.`);
  }

  public handleDisconnect(socketId: string): void {
    this.socketRateLimits.delete(socketId);
    const anySession = this.getAnySession(socketId);
    if (!anySession) return;
    const { room } = anySession;
    this.socketIndex.delete(socketId);

    if (anySession.isSpectator) {
      const { spectator } = anySession;
      spectator.connected = false;
      if (spectator.disconnectTimer) clearTimeout(spectator.disconnectTimer);
      spectator.disconnectTimer = setTimeout(() => {
        const latestRoom = this.rooms.get(room.code);
        if (!latestRoom) return;
        const latestSpec = latestRoom.spectators.find((s) => s.id === spectator.id);
        if (!latestSpec || latestSpec.connected) return;
        this.removeSpectatorFromRoom(latestRoom, latestSpec.id);
      }, 10_000);
      this.broadcastRoomState(room);
      this.broadcastPublicRooms();
      return;
    }

    const { player } = anySession;

    // In lobby, remove after a short grace window (8s) so quick refreshes still work
    // Mid-game, keep player slot for 60s so they can reconnect without losing score
    const graceMs = room.phase === 'LOBBY' ? 8_000 : ROOM_LIMITS.RECONNECT_GRACE_MS;
    player.connected = false;

    if (player.disconnectTimer) clearTimeout(player.disconnectTimer);
    player.disconnectTimer = setTimeout(() => {
      const latestRoom = this.rooms.get(room.code);
      if (!latestRoom) return;
      const latestPlayer = latestRoom.players.find((p) => p.id === player.id);
      if (!latestPlayer || latestPlayer.connected) return;
      this.removePlayerFromRoom(latestRoom, latestPlayer.id, `${latestPlayer.name} disconnected.`);
    }, graceMs);

    this.addMessage(room, {
      kind: 'system',
      text: `${player.name} lost connection. Waiting for reconnect...`,
    });

    this.ensureHost(room);
    this.broadcastRoomState(room);
    this.broadcastPublicRooms();

    // If the active drawer disconnects mid-game, check if we still have enough players
    const connectedCount = room.players.filter((p) => p.connected).length;
    if (connectedCount < 2 && (room.phase === 'WORD_SELECTION' || room.phase === 'DRAWING')) {
      this.endGameInsufficientPlayers(room);
    } else if (
      (room.phase === 'DRAWING' || room.phase === 'WORD_SELECTION') &&
      player.id === room.currentDrawerId
    ) {
      // Wait briefly before skipping disconnected drawer's turn if they haven't returned
      this.scheduleDrawerSkip(room, player.id);
    } else if (room.phase === 'DRAWING') {
      this.checkAllGuessed(room);
    }
  }

  private removeSpectatorFromRoom(room: InternalRoom, spectatorId: string, systemText?: string): void {
    const idx = room.spectators.findIndex((s) => s.id === spectatorId);
    if (idx === -1) return;
    const [removed] = room.spectators.splice(idx, 1);
    if (removed.disconnectTimer) {
      clearTimeout(removed.disconnectTimer);
      removed.disconnectTimer = null;
    }
    if (systemText) {
      this.addMessage(room, { kind: 'system', text: systemText });
    }
    this.broadcastRoomState(room);
    this.broadcastPublicRooms();
  }

  private scheduleDrawerSkip(room: InternalRoom, drawerId: string, delayMs = 12_000): void {
    if (room.drawerSkipTimer) clearTimeout(room.drawerSkipTimer);
    const gen = room.timerGeneration;
    room.drawerSkipTimer = setTimeout(() => {
      const latestRoom = this.rooms.get(room.code);
      if (!latestRoom || latestRoom.timerGeneration !== gen) return;
      latestRoom.drawerSkipTimer = null;
      const p = latestRoom.players.find((pl) => pl.id === drawerId);
      if (
        p &&
        !p.connected &&
        latestRoom.currentDrawerId === drawerId &&
        (latestRoom.phase === 'DRAWING' || latestRoom.phase === 'WORD_SELECTION')
      ) {
        this.finishTurn(latestRoom, 'drawer_left');
      }
    }, delayMs);
  }

  private clearVotesForPlayer(room: InternalRoom, playerId: string): void {
    room.voteKickVotes.delete(playerId);
    for (const [targetId, voters] of room.voteKickVotes.entries()) {
      voters.delete(playerId);
      if (voters.size === 0) room.voteKickVotes.delete(targetId);
    }
  }

  private removePlayerFromRoom(room: InternalRoom, playerId: string, systemText?: string): void {
    const idx = room.players.findIndex((p) => p.id === playerId);
    if (idx === -1) return;
    const [removed] = room.players.splice(idx, 1);
    if (removed.disconnectTimer) {
      clearTimeout(removed.disconnectTimer);
      removed.disconnectTimer = null;
    }
    this.clearVotesForPlayer(room, playerId);
    for (const p of room.players) {
      p.mutedPlayerIds.delete(playerId);
    }

    if (this.destroyRoomIfEmpty(room)) return;

    this.ensureHost(room);
    // Clear any votes against whoever became host
    room.voteKickVotes.delete(room.hostId);

    if (systemText) {
      this.addMessage(room, { kind: 'system', text: systemText });
    }

    if (room.phase === 'WORD_SELECTION' || room.phase === 'DRAWING') {
      const connectedCount = room.players.filter((p) => p.connected).length;
      if (connectedCount < 2) {
        this.endGameInsufficientPlayers(room);
        return;
      }
      if (room.currentDrawerId === playerId) {
        this.finishTurn(room, 'drawer_left');
        return;
      }
      if (room.phase === 'DRAWING') {
        this.checkAllGuessed(room);
      }
    }

    this.broadcastRoomState(room);
    this.broadcastPublicRooms();
  }

  private endGameInsufficientPlayers(room: InternalRoom): void {
    this.clearRoomTimer(room);
    room.phase = 'GAME_OVER';
    room.secretWord = null;
    room.wordChoices = [];
    room.timer = 0;
    room.phaseDuration = 0;
    this.addMessage(room, {
      kind: 'system',
      text: 'Game ended early because fewer than 2 players remain connected.',
    });
    this.broadcastRoomState(room);
    this.io.to(room.code).emit(SOCKET_EVENTS.GAME_OVER, {
      winners: this.buildRoomStateView(room).winners,
    });
    this.broadcastPublicRooms();
  }

  // ---------------- Lobby Actions ----------------

  public updateSettings(socketId: string, rawSettings: Partial<RoomSettings>): AckResult {
    const session = this.getSession(socketId);
    if (!session) return { ok: false, error: 'Not in a room.' };
    const { room, player } = session;

    if (player.id !== room.hostId) {
      return { ok: false, error: 'Only the host can change room settings.' };
    }
    if (room.phase !== 'LOBBY') {
      return { ok: false, error: 'Settings can only be changed while in the lobby.' };
    }

    const next = sanitizeSettings(rawSettings, room.settings);
    if (next.maxPlayers < room.players.length) {
      return {
        ok: false,
        error: `Max players cannot be lower than current player count (${room.players.length}).`,
      };
    }

    room.settings = next;
    this.broadcastRoomState(room);
    this.broadcastPublicRooms();
    return { ok: true };
  }

  public toggleReady(socketId: string): AckResult {
    const session = this.getSession(socketId);
    if (!session) return { ok: false, error: 'Not in a room.' };
    const { room, player } = session;
    if (room.phase !== 'LOBBY') return { ok: false, error: 'Game has already started.' };

    player.isReady = !player.isReady;
    this.broadcastRoomState(room);
    return { ok: true };
  }

  public kickPlayer(socketId: string, targetPlayerId: unknown): AckResult {
    const session = this.getSession(socketId);
    if (!session) return { ok: false, error: 'Not in a room.' };
    const { room, player } = session;

    if (player.id !== room.hostId) {
      return { ok: false, error: 'Only the host can remove players.' };
    }
    if (typeof targetPlayerId !== 'string' || targetPlayerId === player.id) {
      return { ok: false, error: 'Invalid player selected.' };
    }

    const target = room.players.find((p) => p.id === targetPlayerId);
    if (target) {
      room.kickedSocketIds.add(target.socketId);
      room.kickedSessionTokens.add(target.sessionToken);
      room.kickedNames.add(target.name.toLowerCase());

      this.io.to(target.socketId).emit(SOCKET_EVENTS.ROOM_KICKED, {
        reason: 'You were removed from the room by the host.',
      });
      const targetSocket = this.io.sockets.sockets.get(target.socketId);
      if (targetSocket) targetSocket.leave(room.code);
      this.socketIndex.delete(target.socketId);

      this.removePlayerFromRoom(room, target.id, `${target.name} was removed by the host.`);
      return { ok: true };
    }

    const specTarget = room.spectators.find((s) => s.id === targetPlayerId);
    if (!specTarget) return { ok: false, error: 'Player not found.' };

    room.kickedSocketIds.add(specTarget.socketId);
    room.kickedSessionTokens.add(specTarget.sessionToken);
    room.kickedNames.add(specTarget.name.toLowerCase());
    this.io.to(specTarget.socketId).emit(SOCKET_EVENTS.ROOM_KICKED, {
      reason: 'You were removed from the room by the host.',
    });
    const specSocket = this.io.sockets.sockets.get(specTarget.socketId);
    if (specSocket) specSocket.leave(room.code);
    this.socketIndex.delete(specTarget.socketId);
    this.removeSpectatorFromRoom(room, specTarget.id, `${specTarget.name} was removed by the host.`);
    return { ok: true };
  }

  public voteKick(socketId: string, targetPlayerId: unknown): AckResult<{
    count: number;
    required: number;
    kicked: boolean;
  }> {
    const session = this.getSession(socketId);
    if (!session) return { ok: false, error: 'Only active players can vote to kick.' };
    const { room, player } = session;

    const now = Date.now();
    if (now - player.lastModActionAt < 400) {
      return { ok: false, error: 'Please wait a moment before moderating again.' };
    }
    player.lastModActionAt = now;

    if (typeof targetPlayerId !== 'string' || targetPlayerId === player.id) {
      return { ok: false, error: 'Invalid player selected.' };
    }
    if (targetPlayerId === room.hostId) {
      return { ok: false, error: 'The room host cannot be vote-kicked.' };
    }
    const target = room.players.find((p) => p.id === targetPlayerId);
    if (!target) return { ok: false, error: 'Player not found.' };

    const connectedCount = room.players.filter((p) => p.connected).length;
    if (connectedCount < 3) {
      return { ok: false, error: 'Vote-kick requires at least 3 connected players.' };
    }

    let voters = room.voteKickVotes.get(targetPlayerId);
    if (!voters) {
      voters = new Set<string>();
      room.voteKickVotes.set(targetPlayerId, voters);
    }
    if (voters.has(player.id)) {
      return { ok: false, error: 'You already voted to kick this player.' };
    }

    voters.add(player.id);
    const required = this.getVoteKickThreshold(room, targetPlayerId);
    const count = Array.from(voters).filter((vid) =>
      room.players.some((p) => p.id === vid && p.connected && p.id !== targetPlayerId)
    ).length;

    if (count >= required) {
      room.kickedSocketIds.add(target.socketId);
      room.kickedSessionTokens.add(target.sessionToken);
      room.kickedNames.add(target.name.toLowerCase());
      this.io.to(target.socketId).emit(SOCKET_EVENTS.ROOM_KICKED, {
        reason: 'You were removed by a player vote.',
      });
      const targetSocket = this.io.sockets.sockets.get(target.socketId);
      if (targetSocket) targetSocket.leave(room.code);
      this.socketIndex.delete(target.socketId);
      this.removePlayerFromRoom(room, target.id, `${target.name} was vote-kicked from the room.`);
      return { ok: true, data: { count, required, kicked: true } };
    }

    this.addMessage(room, {
      kind: 'system',
      text: `${player.name} voted to kick ${target.name} (${count}/${required}).`,
    });
    this.broadcastRoomState(room);
    return { ok: true, data: { count, required, kicked: false } };
  }

  public reportPlayer(
    socketId: string,
    payload: { targetPlayerId?: unknown; reason?: unknown; details?: unknown }
  ): AckResult {
    const session = this.getSession(socketId);
    if (!session) return { ok: false, error: 'Only active players can submit reports.' };
    const { room, player } = session;

    const now = Date.now();
    if (now - player.lastModActionAt < 600) {
      return { ok: false, error: 'Please wait a moment before submitting another report.' };
    }
    player.lastModActionAt = now;

    if (typeof payload?.targetPlayerId !== 'string' || payload.targetPlayerId === player.id) {
      return { ok: false, error: 'Invalid player selected.' };
    }
    if (typeof payload?.reason !== 'string' || !ALLOWED_REPORT_REASON_SET.has(payload.reason)) {
      return { ok: false, error: 'Please choose a valid report reason.' };
    }

    const target = room.players.find((p) => p.id === payload.targetPlayerId);
    if (!target) return { ok: false, error: 'Player not found.' };

    const reason = payload.reason as ReportReason;
    const isDuplicate = room.reports.some(
      (r) => r.reporterId === player.id && r.targetPlayerId === target.id && r.reason === reason
    );
    if (isDuplicate) {
      return { ok: false, error: 'You already submitted this report.' };
    }

    const details =
      typeof payload?.details === 'string'
        ? stripUnsafeChars(payload.details).trim().slice(0, ROOM_LIMITS.MAX_REPORT_DETAILS_LENGTH)
        : '';

    room.reports.push({
      id: makeId('rpt'),
      reporterId: player.id,
      targetPlayerId: target.id,
      reason,
      details,
      timestamp: now,
    });
    if (room.reports.length > ROOM_LIMITS.MAX_REPORTS_PER_ROOM) {
      room.reports.splice(0, room.reports.length - ROOM_LIMITS.MAX_REPORTS_PER_ROOM);
    }

    const host = room.players.find((p) => p.id === room.hostId && p.connected);
    const reasonLabel = reason.replace(/_/g, ' ');
    if (host && host.id !== player.id) {
      this.addMessage(
        room,
        {
          kind: 'system',
          text: `Moderation report: ${target.name} was reported for ${reasonLabel}${details ? ` — "${details}"` : ''}.`,
        },
        host.socketId
      );
    }
    this.addMessage(
      room,
      {
        kind: 'system',
        text: `Report recorded for ${target.name} (${reasonLabel}).`,
      },
      player.socketId
    );
    return { ok: true };
  }

  public toggleMutePlayer(
    socketId: string,
    targetPlayerId: unknown
  ): AckResult<{ muted: boolean; mutedPlayerIds: string[] }> {
    const session = this.getSession(socketId);
    if (!session) return { ok: false, error: 'Only active players can mute users.' };
    const { room, player } = session;

    if (typeof targetPlayerId !== 'string' || targetPlayerId === player.id) {
      return { ok: false, error: 'Invalid player selected.' };
    }
    const targetExists = room.players.some((p) => p.id === targetPlayerId);
    if (!targetExists) return { ok: false, error: 'Player not found.' };

    let muted: boolean;
    if (player.mutedPlayerIds.has(targetPlayerId)) {
      player.mutedPlayerIds.delete(targetPlayerId);
      muted = false;
    } else {
      player.mutedPlayerIds.add(targetPlayerId);
      muted = true;
    }

    return {
      ok: true,
      data: {
        muted,
        mutedPlayerIds: Array.from(player.mutedPlayerIds),
      },
    };
  }

  // ---------------- Game Engine ----------------

  public startGame(socketId: string): AckResult {
    const session = this.getSession(socketId);
    if (!session) return { ok: false, error: 'Not in a room.' };
    const { room, player } = session;

    if (player.id !== room.hostId) {
      return { ok: false, error: 'Only the host can start the game.' };
    }
    if (room.phase !== 'LOBBY') {
      return { ok: false, error: 'A game is already in progress.' };
    }
    const connectedPlayers = room.players.filter((p) => p.connected);
    if (connectedPlayers.length < 2) {
      return { ok: false, error: 'At least 2 connected players are required to start.' };
    }

    // Reset scores & turn state
    room.usedWords.clear();
    room.lastTurnSummary = null;
    room.currentRound = 1;
    room.canvasActions = [];
    room.currentReplayActions = [];
    room.lastCompletedReplay = null;
    room.activeStrokeId = null;

    for (const p of room.players) {
      p.score = 0;
      p.roundScore = 0;
      p.hasGuessed = false;
      p.guessOrder = null;
      p.streak = 0;
    }

    room.turnOrder = connectedPlayers.map((p) => p.id);
    room.turnIndex = 0;

    const modeLabel = resolveGameMode(room.settings.gameMode);
    const catLabel = resolveCategory(room.settings.wordCategory);
    this.addMessage(room, {
      kind: 'system',
      text: `Game started! ${room.settings.rounds} rounds · ${room.settings.drawTime}s per turn · Mode: ${modeLabel} · Category: ${catLabel}.`,
    });

    this.io.to(room.code).emit(SOCKET_EVENTS.DRAW_CLEARED);
    this.beginWordSelection(room);
    this.broadcastPublicRooms();
    return { ok: true };
  }

  public playAgain(socketId: string): AckResult {
    const session = this.getSession(socketId);
    if (!session) return { ok: false, error: 'Not in a room.' };
    const { room, player } = session;

    if (player.id !== room.hostId) {
      return { ok: false, error: 'Only the host can return the room to the lobby.' };
    }
    if (room.phase !== 'GAME_OVER') {
      return { ok: false, error: 'The game is not over yet.' };
    }

    this.clearRoomTimer(room);
    room.phase = 'LOBBY';
    room.currentRound = 0;
    room.turnOrder = [];
    room.turnIndex = 0;
    room.currentDrawerId = null;
    room.secretWord = null;
    room.wordChoices = [];
    room.revealedIndices.clear();
    room.hintRevealOrder = [];
    room.hintScheduleSeconds = [];
    room.hintsRevealedCount = 0;
    room.canvasActions = [];
    room.currentReplayActions = [];
    room.lastCompletedReplay = null;
    room.activeStrokeId = null;
    room.timer = 0;
    room.phaseDuration = 0;
    room.lastTurnSummary = null;
    room.guessCountThisTurn = 0;
    room.usedWords.clear();

    for (const p of room.players) {
      p.score = 0;
      p.roundScore = 0;
      p.hasGuessed = false;
      p.guessOrder = null;
      p.streak = 0;
      p.isReady = p.id === room.hostId;
    }

    this.addMessage(room, {
      kind: 'system',
      text: 'Back in the lobby. Ready up for another match!',
    });

    this.io.to(room.code).emit(SOCKET_EVENTS.DRAW_CLEARED);
    this.broadcastRoomState(room);
    this.broadcastPublicRooms();
    return { ok: true };
  }

  private findNextConnectedDrawer(room: InternalRoom): InternalPlayer | null {
    // Sweep through turnOrder starting at turnIndex
    while (room.turnIndex < room.turnOrder.length) {
      const candidateId = room.turnOrder[room.turnIndex];
      const candidate = room.players.find((p) => p.id === candidateId && p.connected);
      if (candidate) return candidate;
      room.turnIndex++;
    }
    return null;
  }

  private beginWordSelection(room: InternalRoom): void {
    this.clearRoomTimer(room);

    const drawer = this.findNextConnectedDrawer(room);
    if (!drawer) {
      // End of round — advance round or end game
      if (room.currentRound >= room.settings.rounds) {
        room.phase = 'GAME_OVER';
        room.currentDrawerId = null;
        room.secretWord = null;
        room.wordChoices = [];
        room.timer = 0;
        room.phaseDuration = 0;
        const previewWinners = [...room.players]
          .sort((a, b) => b.score - a.score || b.streak - a.streak || a.name.localeCompare(b.name));
        this.addMessage(room, {
          kind: 'system',
          text: previewWinners[0]
            ? `Game over! ${previewWinners[0].name} wins with ${previewWinners[0].score} points.`
            : 'Game over!',
        });
        const hostView = this.buildRoomStateView(room, room.hostId);
        this.broadcastRoomState(room);
        this.io.to(room.code).emit(SOCKET_EVENTS.GAME_OVER, { winners: hostView.winners });
        this.broadcastPublicRooms();
        return;
      }

      room.currentRound++;
      room.turnOrder = room.players.filter((p) => p.connected).map((p) => p.id);
      room.turnIndex = 0;

      if (room.turnOrder.length < 2) {
        this.endGameInsufficientPlayers(room);
        return;
      }

      this.addMessage(room, {
        kind: 'system',
        text: `Round ${room.currentRound} of ${room.settings.rounds} has begun!`,
      });
      this.beginWordSelection(room);
      return;
    }

    room.phase = 'WORD_SELECTION';
    room.currentDrawerId = drawer.id;
    room.secretWord = null;
    room.revealedIndices.clear();
    room.hintRevealOrder = [];
    room.hintsRevealedCount = 0;
    room.hintScheduleSeconds = [];
    room.guessCountThisTurn = 0;
    room.canvasActions = [];
    room.activeStrokeId = null;
    room.lastTurnSummary = null;

    for (const p of room.players) {
      p.hasGuessed = false;
      p.roundScore = 0;
      p.guessOrder = null;
    }

    room.wordChoices = pickWordChoices(
      room.settings.wordChoices,
      room.usedWords,
      room.settings.customWords,
      room.settings.useCustomWordsOnly,
      room.settings.language,
      room.settings.wordCategory,
      room.settings.gameMode
    );
    room.timer = ROOM_LIMITS.WORD_SELECT_SECONDS;
    room.phaseDuration = ROOM_LIMITS.WORD_SELECT_SECONDS;

    this.io.to(room.code).emit(SOCKET_EVENTS.DRAW_CLEARED);
    this.broadcastRoomState(room);

    // Send word choices privately ONLY to the drawer
    this.io.to(drawer.socketId).emit(SOCKET_EVENTS.GAME_WORD_CHOICES, {
      choices: room.wordChoices,
      timeout: room.timer,
    });

    const gen = room.timerGeneration;
    room.intervalHandle = setInterval(() => {
      if (this.rooms.get(room.code) !== room || room.timerGeneration !== gen || room.phase !== 'WORD_SELECTION') {
        this.clearRoomTimer(room);
        return;
      }
      room.timer--;
      this.io.to(room.code).emit(SOCKET_EVENTS.GAME_TIMER, {
        timer: Math.max(0, room.timer),
        phaseDuration: room.phaseDuration,
        phase: room.phase,
      });

      if (room.timer <= 0) {
        const drawerNow = room.players.find((p) => p.id === room.currentDrawerId);
        if (drawerNow && !drawerNow.connected) {
          this.finishTurn(room, 'drawer_left');
          return;
        }
        const autoChoice =
          room.wordChoices[Math.floor(Math.random() * room.wordChoices.length)] ?? 'pencil';
        this.startDrawingPhase(room, autoChoice);
      }
    }, 1000);
  }

  public selectWord(socketId: string, rawWord: unknown): AckResult {
    const session = this.getSession(socketId);
    if (!session) return { ok: false, error: 'Not in a room.' };
    const { room, player } = session;

    if (room.phase !== 'WORD_SELECTION') {
      return { ok: false, error: 'Not currently choosing a word.' };
    }
    if (player.id !== room.currentDrawerId) {
      return { ok: false, error: 'Only the active drawer can select the word.' };
    }
    if (typeof rawWord !== 'string') {
      return { ok: false, error: 'Invalid word choice.' };
    }

    const match = room.wordChoices.find((c) => c.toLowerCase() === rawWord.trim().toLowerCase());
    if (!match) {
      return { ok: false, error: 'Selected word is not one of the offered choices.' };
    }

    this.startDrawingPhase(room, match);
    return { ok: true };
  }

  private startDrawingPhase(room: InternalRoom, word: string): void {
    this.clearRoomTimer(room);

    room.phase = 'DRAWING';
    room.secretWord = word;
    room.usedWords.add(word.toLowerCase());
    room.wordChoices = [];
    room.revealedIndices.clear();
    room.hintsRevealedCount = 0;

    // Shuffle revealable indices so hints appear unpredictably (disabled in Hidden mode)
    const isHiddenMode = resolveGameMode(room.settings.gameMode) === 'Hidden';
    const revealable = getRevealableIndices(word);
    for (let i = revealable.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      [revealable[i], revealable[j]] = [revealable[j], revealable[i]];
    }
    const maxHints = isHiddenMode ? 0 : getMaxHintCount(word);
    room.hintRevealOrder = isHiddenMode ? [] : revealable.slice(0, maxHints);

    // Spread hint reveals evenly across the drawing time with distinct thresholds when possible
    const duration = room.settings.drawTime;
    room.hintScheduleSeconds = [];
    if (!isHiddenMode && maxHints > 0 && duration >= 15) {
      const startReveal = duration <= 20 ? Math.floor(duration * 0.6) : Math.floor(duration * 0.52);
      const endReveal = duration <= 20 ? Math.max(3, Math.floor(duration * 0.2)) : Math.max(6, Math.floor(duration * 0.14));
      let prevTrigger = startReveal + 2;
      for (let i = 0; i < maxHints; i++) {
        const fraction = maxHints === 1 ? 0.5 : i / (maxHints - 1);
        let triggerAt = Math.round(startReveal - fraction * (startReveal - endReveal));
        if (triggerAt >= prevTrigger) {
          triggerAt = prevTrigger - 1;
        }
        triggerAt = Math.max(2, triggerAt);
        room.hintScheduleSeconds.push(triggerAt);
        prevTrigger = triggerAt;
      }
    }

    room.timer = duration;
    room.phaseDuration = duration;
    room.canvasActions = [];
    room.turnStartedAtMs = Date.now();
    room.currentReplayActions = [];
    room.activeStrokeId = null;

    const drawer = room.players.find((p) => p.id === room.currentDrawerId);
    if (drawer) {
      this.addMessage(room, {
        kind: 'system',
        text: `${drawer.name} is drawing now!`,
      });
    }

    // Broadcast sanitized state (NO secret word) to the whole room
    this.broadcastRoomState(room);

    // Privately emit secret word ONLY to the drawer's socket
    if (drawer && drawer.connected) {
      this.io.to(drawer.socketId).emit(SOCKET_EVENTS.GAME_SECRET_WORD, {
        word,
      });
    } else if (drawer && !drawer.connected) {
      this.scheduleDrawerSkip(room, drawer.id);
    }

    const gen = room.timerGeneration;
    room.intervalHandle = setInterval(() => {
      if (this.rooms.get(room.code) !== room || room.timerGeneration !== gen || room.phase !== 'DRAWING') {
        this.clearRoomTimer(room);
        return;
      }
      room.timer--;

      // Reveal scheduled hints when timer hits thresholds (never sent in Hidden mode or to the drawer)
      if (!isHiddenMode) {
        while (
          room.hintsRevealedCount < room.hintScheduleSeconds.length &&
          room.timer <= room.hintScheduleSeconds[room.hintsRevealedCount]
        ) {
          const idxToReveal = room.hintRevealOrder[room.hintsRevealedCount];
          room.hintsRevealedCount++;
          if (idxToReveal !== undefined && room.secretWord) {
            room.revealedIndices.add(idxToReveal);
            const hint = buildWordHint(room.secretWord, room.revealedIndices);
            for (const p of room.players) {
              if (p.connected && p.id !== room.currentDrawerId) {
                this.io.to(p.socketId).emit(SOCKET_EVENTS.GAME_HINT, {
                  wordHint: hint,
                });
              }
            }
            for (const s of room.spectators) {
              if (s.connected) {
                this.io.to(s.socketId).emit(SOCKET_EVENTS.GAME_HINT, {
                  wordHint: hint,
                });
              }
            }
          }
        }
      }

      this.io.to(room.code).emit(SOCKET_EVENTS.GAME_TIMER, {
        timer: Math.max(0, room.timer),
        phaseDuration: room.phaseDuration,
        phase: room.phase,
      });

      if (room.timer <= 0) {
        this.finishTurn(room, 'timeout');
      }
    }, 1000);
  }

  private checkAllGuessed(room: InternalRoom): void {
    const eligibleGuessers = room.players.filter(
      (p) => p.connected && p.id !== room.currentDrawerId
    );
    if (eligibleGuessers.length === 0) return;
    if (eligibleGuessers.every((p) => p.hasGuessed)) {
      this.finishTurn(room, 'all_guessed');
    }
  }

  private finishTurn(room: InternalRoom, reason: 'all_guessed' | 'timeout' | 'drawer_left'): void {
    if (room.phase === 'ROUND_END' || room.phase === 'GAME_OVER' || room.phase === 'LOBBY') {
      return;
    }
    this.clearRoomTimer(room);

    const drawer = room.players.find((p) => p.id === room.currentDrawerId);
    const eligibleCount = room.players.filter(
      (p) => p.id !== room.currentDrawerId && (p.connected || p.hasGuessed)
    ).length;
    const guessedCount = room.players.filter(
      (p) => p.id !== room.currentDrawerId && p.hasGuessed
    ).length;

    // Award drawer points proportional to how many guessers succeeded
    if (drawer && eligibleCount > 0 && guessedCount > 0 && reason !== 'drawer_left') {
      const ratio = guessedCount / eligibleCount;
      const drawerPoints = Math.round(120 + 260 * ratio);
      drawer.score += drawerPoints;
      drawer.roundScore += drawerPoints;
    }

    // Reset streak for anyone who didn't guess (except drawer)
    for (const p of room.players) {
      if (p.id !== room.currentDrawerId && !p.hasGuessed) {
        p.streak = 0;
      }
    }

    const revealedWord = room.secretWord ?? '';
    const summary: TurnSummary = {
      word: revealedWord,
      drawerId: room.currentDrawerId ?? '',
      drawerName: drawer?.name ?? 'Drawer',
      reason,
      standings: [...room.players]
        .sort((a, b) => b.roundScore - a.roundScore || b.score - a.score)
        .map((p) => ({
          id: p.id,
          name: p.name,
          avatarColor: p.avatarColor,
          avatar: p.avatar,
          roundScore: p.roundScore,
          totalScore: p.score,
          hasGuessed: p.hasGuessed,
          isDrawing: p.id === room.currentDrawerId,
        })),
    };

    if (room.currentReplayActions.length > 0) {
      const durationMs = Math.max(
        1_000,
        room.currentReplayActions[room.currentReplayActions.length - 1]?.atMs ??
          Date.now() - room.turnStartedAtMs
      );
      room.lastCompletedReplay = {
        actions: room.currentReplayActions.map((a) =>
          a.type === 'stroke' ? { ...a, points: [...a.points] } : { ...a }
        ),
        durationMs,
        drawerName: drawer?.name ?? 'Drawer',
        round: room.currentRound,
        turnIndex: room.turnIndex,
      };
    } else {
      room.lastCompletedReplay = null;
    }
    room.currentReplayActions = [];

    room.lastTurnSummary = summary;
    room.phase = 'ROUND_END';
    room.timer = ROOM_LIMITS.ROUND_END_SECONDS;
    room.phaseDuration = ROOM_LIMITS.ROUND_END_SECONDS;

    const reasonText =
      reason === 'all_guessed'
        ? `Everyone guessed it! The word was "${revealedWord}".`
        : reason === 'drawer_left'
          ? `Drawer left. The word was "${revealedWord || 'unknown'}".`
          : `Time's up! The word was "${revealedWord}".`;

    this.addMessage(room, { kind: 'system', text: reasonText });
    this.broadcastRoomState(room);
    this.io.to(room.code).emit(SOCKET_EVENTS.GAME_TURN_END, summary);

    const gen = room.timerGeneration;
    room.intervalHandle = setInterval(() => {
      if (this.rooms.get(room.code) !== room || room.timerGeneration !== gen || room.phase !== 'ROUND_END') {
        this.clearRoomTimer(room);
        return;
      }
      room.timer--;
      this.io.to(room.code).emit(SOCKET_EVENTS.GAME_TIMER, {
        timer: Math.max(0, room.timer),
        phaseDuration: room.phaseDuration,
        phase: room.phase,
      });

      if (room.timer <= 0) {
        room.turnIndex++;
        this.beginWordSelection(room);
      }
    }, 1000);
  }

  // ---------------- Canvas Drawing Sync ----------------

  private assertCanDraw(socketId: string): { room: InternalRoom; player: InternalPlayer } | null {
    const session = this.getSession(socketId);
    if (!session) return null;
    const { room, player } = session;
    if (room.phase !== 'DRAWING') return null;
    if (player.id !== room.currentDrawerId) return null;
    return { room, player };
  }

  public handleStrokeStart(
    socketId: string,
    payload: { id?: unknown; tool?: unknown; color?: unknown; size?: unknown; point?: unknown }
  ): void {
    const auth = this.assertCanDraw(socketId);
    if (!auth) return;
    const { room, player } = auth;
    if (!this.consumeDrawAction(player)) return;
    if (room.canvasActions.length >= ROOM_LIMITS.MAX_STROKES_PER_TURN) return;

    const point = sanitizePoint(payload?.point);
    if (!point) return;

    const tool: 'brush' | 'eraser' = payload?.tool === 'eraser' ? 'eraser' : 'brush';
    const color = tool === 'eraser' ? '#FFFFFF' : sanitizeStrokeColor(payload?.color);
    const size = clampInt(payload?.size, 1, 60, 8);
    const requestedId =
      typeof payload?.id === 'string' && ACTION_ID_RE.test(payload.id) ? payload.id : '';
    const id =
      requestedId && !room.canvasActions.some((a) => a.id === requestedId)
        ? requestedId
        : makeId('str');

    const stroke: StrokeAction = {
      id,
      type: 'stroke',
      tool,
      color,
      size,
      points: [point],
    };

    room.canvasActions.push(stroke);
    if (room.currentReplayActions.length < ROOM_LIMITS.MAX_REPLAY_ACTIONS) {
      room.currentReplayActions.push({
        ...stroke,
        points: [point],
        atMs: Math.max(0, Date.now() - room.turnStartedAtMs),
      });
    }
    room.activeStrokeId = id;

    this.io.to(room.code).except(socketId).emit(SOCKET_EVENTS.DRAW_STROKE_STARTED, stroke);
  }

  public handleStrokePoint(
    socketId: string,
    payload: { id?: unknown; points?: unknown }
  ): void {
    const auth = this.assertCanDraw(socketId);
    if (!auth) return;
    const { room, player } = auth;
    if (!room.activeStrokeId || typeof payload?.id !== 'string' || payload.id !== room.activeStrokeId) {
      return;
    }

    const stroke = room.canvasActions[room.canvasActions.length - 1];
    if (!stroke || stroke.type !== 'stroke' || stroke.id !== room.activeStrokeId) return;

    const rawPoints = Array.isArray(payload?.points) ? payload.points : [];
    if (rawPoints.length === 0) return;
    if (!this.consumeDrawPoints(player, rawPoints.length)) return;

    const validPoints: NormalizedPoint[] = [];
    for (const rp of rawPoints.slice(0, 64)) {
      if (stroke.points.length + validPoints.length >= ROOM_LIMITS.MAX_POINTS_PER_STROKE) break;
      const pt = sanitizePoint(rp);
      if (pt) validPoints.push(pt);
    }
    if (validPoints.length === 0) return;

    stroke.points.push(...validPoints);
    const replayStroke = room.currentReplayActions[room.currentReplayActions.length - 1];
    if (replayStroke && replayStroke.type === 'stroke' && replayStroke.id === stroke.id) {
      replayStroke.points.push(...validPoints);
    }
    this.io.to(room.code).except(socketId).emit(SOCKET_EVENTS.DRAW_STROKE_POINTS, {
      id: stroke.id,
      points: validPoints,
    });
  }

  public handleStrokeEnd(socketId: string, payload: { id?: unknown }): void {
    const auth = this.assertCanDraw(socketId);
    if (!auth) return;
    const { room } = auth;
    if (typeof payload?.id === 'string' && room.activeStrokeId === payload.id) {
      room.activeStrokeId = null;
      this.io.to(room.code).except(socketId).emit(SOCKET_EVENTS.DRAW_STROKE_ENDED, {
        id: payload.id,
      });
    }
  }

  public handleFill(
    socketId: string,
    payload: { id?: unknown; color?: unknown; point?: unknown }
  ): AckResult {
    const auth = this.assertCanDraw(socketId);
    if (!auth) return { ok: false, error: 'Only the active drawer can use fill.' };
    const { room, player } = auth;
    if (!this.consumeDrawAction(player)) {
      return { ok: false, error: 'Drawing too fast. Please slow down.' };
    }
    if (room.canvasActions.length >= ROOM_LIMITS.MAX_STROKES_PER_TURN) {
      return { ok: false, error: 'Canvas action limit reached for this turn.' };
    }

    const point = sanitizePoint(payload?.point);
    if (!point) return { ok: false, error: 'Invalid fill coordinates.' };

    const requestedId =
      typeof payload?.id === 'string' && ACTION_ID_RE.test(payload.id) ? payload.id : '';
    const id =
      requestedId && !room.canvasActions.some((a) => a.id === requestedId)
        ? requestedId
        : makeId('fil');

    const action: FillAction = {
      id,
      type: 'fill',
      color: sanitizeStrokeColor(payload?.color),
      point,
    };

    room.canvasActions.push(action);
    if (room.currentReplayActions.length < ROOM_LIMITS.MAX_REPLAY_ACTIONS) {
      room.currentReplayActions.push({
        ...action,
        atMs: Math.max(0, Date.now() - room.turnStartedAtMs),
      });
    }
    room.activeStrokeId = null;
    this.io.to(room.code).except(socketId).emit(SOCKET_EVENTS.DRAW_FILLED, action);
    return { ok: true };
  }

  public handleUndo(socketId: string): AckResult {
    const auth = this.assertCanDraw(socketId);
    if (!auth) return { ok: false, error: 'Only the active drawer can undo.' };
    const { room, player } = auth;
    if (!this.consumeDrawAction(player)) {
      return { ok: false, error: 'Drawing too fast. Please slow down.' };
    }

    if (room.canvasActions.length === 0) return { ok: true };
    const removed = room.canvasActions.pop();
    if (removed) {
      const rIdx = room.currentReplayActions.findIndex((a) => a.id === removed.id);
      if (rIdx !== -1) room.currentReplayActions.splice(rIdx, 1);
    }
    room.activeStrokeId = null;
    // Broadcast authoritative action list so every client remains pixel-identical
    this.io.to(room.code).emit(SOCKET_EVENTS.DRAW_SYNC, {
      actions: room.canvasActions,
    });
    return { ok: true };
  }

  public handleClear(socketId: string): AckResult {
    const auth = this.assertCanDraw(socketId);
    if (!auth) return { ok: false, error: 'Only the active drawer can clear the canvas.' };
    const { room, player } = auth;
    if (!this.consumeDrawAction(player)) {
      return { ok: false, error: 'Drawing too fast. Please slow down.' };
    }

    room.canvasActions = [];
    room.currentReplayActions = [];
    room.activeStrokeId = null;
    this.io.to(room.code).emit(SOCKET_EVENTS.DRAW_CLEARED);
    return { ok: true };
  }

  public getReplay(socketId: string): AckResult<TurnReplayPayload> {
    const anySession = this.getAnySession(socketId);
    if (!anySession) return { ok: false, error: 'Not in a room.' };
    const { room } = anySession;
    if (room.phase !== 'ROUND_END' && room.phase !== 'GAME_OVER') {
      return { ok: false, error: 'Replay is only available after a turn ends.' };
    }
    if (!room.lastCompletedReplay || room.lastCompletedReplay.actions.length === 0) {
      return { ok: false, error: 'No drawing replay is available for the last turn.' };
    }
    return { ok: true, data: room.lastCompletedReplay };
  }

  // ---------------- Guessing & Chat ----------------

  public handleChat(socketId: string, rawText: unknown): AckResult {
    const anySession = this.getAnySession(socketId);
    if (!anySession) return { ok: false, error: 'Not in a room.' };
    if (anySession.isSpectator) {
      return { ok: false, error: 'Spectators are read-only and cannot send chat or guesses.' };
    }
    const { room, player } = anySession;

    if (typeof rawText !== 'string') return { ok: false, error: 'Invalid message.' };
    const trimmed = stripUnsafeChars(rawText).trim();
    if (!trimmed) return { ok: false, error: 'Message cannot be empty.' };

    // Anti-spam throttle (minimum gap + 10-second burst cap)
    const now = Date.now();
    if (now - player.lastChatAt < 250) {
      return { ok: false, error: 'You are sending messages too quickly.' };
    }
    if (now - player.chatWindowStart >= 10_000) {
      player.chatWindowStart = now;
      player.chatWindowCount = 1;
    } else {
      player.chatWindowCount++;
      if (player.chatWindowCount > ROOM_LIMITS.MAX_CHAT_MESSAGES_PER_10S) {
        return { ok: false, error: 'Chat limit reached. Please wait a few seconds.' };
      }
    }
    player.lastChatAt = now;

    const cleanText = trimmed.slice(0, ROOM_LIMITS.MAX_CHAT_LENGTH);

    // During DRAWING phase, enforce guessing & spoiler rules strictly on the server
    if (room.phase === 'DRAWING' && room.secretWord) {
      // Drawer cannot guess or accidentally leak the secret word
      if (player.id === room.currentDrawerId) {
        if (drawerMessageLeaksWord(cleanText, room.secretWord)) {
          this.addMessage(
            room,
            {
              kind: 'system',
              text: 'You cannot type the secret word in chat while drawing.',
            },
            player.socketId
          );
          return { ok: false, error: 'Drawer cannot reveal the secret word.' };
        }
        this.addMessage(room, {
          kind: 'guessed_chat',
          senderId: player.id,
          senderName: player.name,
          senderColor: player.avatarColor,
          text: cleanText,
        });
        return { ok: true };
      }

      // Already guessed correctly -> route message only to other winners + drawer (no spoiler)
      if (player.hasGuessed) {
        this.addMessage(room, {
          kind: 'guessed_chat',
          senderId: player.id,
          senderName: player.name,
          senderColor: player.avatarColor,
          text: cleanText,
        });
        return { ok: true };
      }

      // Check exact match (case-insensitive, trimmed, whitespace-collapsed, Latin accent-folded, Devanagari-exact)
      if (matchesGuess(cleanText, room.secretWord)) {
        player.hasGuessed = true;
        room.guessCountThisTurn++;
        player.guessOrder = room.guessCountThisTurn;
        player.streak++;

        const timeFactor = Math.max(0, Math.min(1, room.timer / Math.max(1, room.phaseDuration)));
        const orderBonus =
          player.guessOrder === 1 ? 100 : player.guessOrder === 2 ? 50 : player.guessOrder === 3 ? 25 : 0;
        const pointsEarned = Math.round(100 + 350 * timeFactor) + orderBonus;

        player.score += pointsEarned;
        player.roundScore += pointsEarned;

        this.addMessage(room, {
          kind: 'guess_correct',
          senderId: player.id,
          senderName: player.name,
          senderColor: player.avatarColor,
          text: `${player.name} guessed the word! (+${pointsEarned} pts)`,
          pointsEarned,
        });

        // Private confirmation with the exact word to the player who just guessed it
        this.io.to(player.socketId).emit(SOCKET_EVENTS.GUESS_FEEDBACK, {
          status: 'correct',
          pointsEarned,
          word: room.secretWord,
        });

        this.broadcastRoomState(room);
        this.checkAllGuessed(room);
        return { ok: true };
      }

      // Close guess feedback (private to sender so others don't get spoiled)
      if (isCloseGuess(cleanText, room.secretWord)) {
        this.addMessage(room, {
          kind: 'chat',
          senderId: player.id,
          senderName: player.name,
          senderColor: player.avatarColor,
          text: cleanText,
        });
        this.addMessage(
          room,
          {
            kind: 'guess_close',
            text: `"${cleanText}" is close! Keep guessing.`,
          },
          player.socketId
        );
        this.io.to(player.socketId).emit(SOCKET_EVENTS.GUESS_FEEDBACK, {
          status: 'close',
          guess: cleanText,
        });
        return { ok: true };
      }
    }

    // Normal chat / incorrect guess
    this.addMessage(room, {
      kind: 'chat',
      senderId: player.id,
      senderName: player.name,
      senderColor: player.avatarColor,
      text: cleanText,
    });
    return { ok: true };
  }

  public shutdown(): void {
    clearInterval(this.cleanupInterval);
    for (const room of this.rooms.values()) {
      this.clearRoomTimer(room);
      for (const p of room.players) {
        if (p.disconnectTimer) clearTimeout(p.disconnectTimer);
      }
      for (const s of room.spectators) {
        if (s.disconnectTimer) clearTimeout(s.disconnectTimer);
      }
    }
    this.rooms.clear();
    this.socketIndex.clear();
    this.socketRateLimits.clear();
  }
}
