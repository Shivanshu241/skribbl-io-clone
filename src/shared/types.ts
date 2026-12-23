export type GamePhase =
  | 'LOBBY'
  | 'WORD_SELECTION'
  | 'DRAWING'
  | 'ROUND_END'
  | 'GAME_OVER';

export type DrawingTool = 'brush' | 'eraser' | 'fill';

export interface AvatarConfig {
  color: string;
  eyes: number;
  mouth: number;
}

export interface RoomSettings {
  maxPlayers: number;
  rounds: number;
  drawTime: number;
  wordChoices: number;
  isPublic: boolean;
  language: string;
  wordCategory?: string;
  gameMode?: string;
  customWords: string;
  useCustomWordsOnly: boolean;
}

export interface PlayerPublic {
  id: string;
  name: string;
  avatarColor: string;
  avatar: AvatarConfig;
  score: number;
  roundScore: number;
  hasGuessed: boolean;
  isHost: boolean;
  isReady: boolean;
  isDrawing: boolean;
  connected: boolean;
  streak: number;
}

export interface SpectatorPublic {
  id: string;
  name: string;
  avatarColor: string;
  avatar: AvatarConfig;
  connected: boolean;
}

export interface NormalizedPoint {
  x: number; // 0..1
  y: number; // 0..1
}

export interface StrokeAction {
  id: string;
  type: 'stroke';
  tool: 'brush' | 'eraser';
  color: string;
  size: number;
  points: NormalizedPoint[];
}

export interface FillAction {
  id: string;
  type: 'fill';
  color: string;
  point: NormalizedPoint;
}

export type CanvasAction = StrokeAction | FillAction;

export type TimedCanvasAction = CanvasAction & {
  atMs: number;
};

export interface TurnReplayPayload {
  actions: TimedCanvasAction[];
  durationMs: number;
  drawerName: string;
  round: number;
  turnIndex: number;
}

export interface VoteKickStatus {
  count: number;
  required: number;
}

export type ChatMessageKind =
  | 'chat'
  | 'guess_correct'
  | 'guess_close'
  | 'system'
  | 'guessed_chat';

export interface ChatMessage {
  id: string;
  kind: ChatMessageKind;
  senderId?: string;
  senderName?: string;
  senderColor?: string;
  text: string;
  timestamp: number;
  pointsEarned?: number;
}

export interface TurnSummaryPlayer {
  id: string;
  name: string;
  avatarColor: string;
  avatar: AvatarConfig;
  roundScore: number;
  totalScore: number;
  hasGuessed: boolean;
  isDrawing: boolean;
}

export interface TurnSummary {
  word: string;
  drawerId: string;
  drawerName: string;
  reason: 'all_guessed' | 'timeout' | 'drawer_left';
  standings: TurnSummaryPlayer[];
}

export interface RoomStateView {
  code: string;
  phase: GamePhase;
  settings: RoomSettings;
  players: PlayerPublic[];
  spectators: SpectatorPublic[];
  spectatorCount: number;
  hostId: string;
  currentDrawerId: string | null;
  currentRound: number;
  totalRounds: number;
  turnIndex: number;
  totalTurnsInRound: number;
  timer: number;
  phaseDuration: number;
  wordHint: string;
  wordLengthGroups: number[];
  wordSelected: boolean;
  messages: ChatMessage[];
  lastTurnSummary: TurnSummary | null;
  winners: PlayerPublic[];
  hasReplay: boolean;
  voteKickCounts: Record<string, VoteKickStatus>;
}

export interface PublicRoomListing {
  code: string;
  hostName: string;
  playerCount: number;
  maxPlayers: number;
  spectatorCount: number;
  rounds: number;
  drawTime: number;
  language: string;
  gameMode: string;
  wordCategory: string;
  phase: GamePhase;
}

export interface AckResult<T = Record<string, never>> {
  ok: boolean;
  error?: string;
  data?: T;
}

export interface JoinSuccessPayload {
  code: string;
  playerId: string;
  sessionToken: string;
  isSpectator?: boolean;
  state: RoomStateView;
  canvasActions: CanvasAction[];
  secretWord?: string;
  wordChoices?: string[];
  mutedPlayerIds?: string[];
}
