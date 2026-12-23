import assert from 'assert';
import { io, type Socket } from 'socket.io-client';
import {
  LANGUAGES,
  ROOM_LIMITS,
  SOCKET_EVENTS,
  WORD_CATEGORIES,
} from '../src/shared/constants';
import type {
  AckResult,
  ChatMessage,
  JoinSuccessPayload,
  RoomStateView,
  TurnReplayPayload,
} from '../src/shared/types';
import {
  getWordBankForLanguage,
  pickWordChoices,
  WORD_CATEGORY_BANKS,
} from '../server/words';

const BASE_URL = process.env.TEST_URL || 'http://127.0.0.1:3000';

function connectClient(): Promise<Socket> {
  return new Promise((resolve, reject) => {
    const socket = io(BASE_URL, {
      transports: ['websocket'],
      reconnection: false,
      timeout: 5000,
    });
    socket.once('connect', () => resolve(socket));
    socket.once('connect_error', reject);
  });
}

function emitAck<T = Record<string, unknown>>(
  socket: Socket,
  event: string,
  ...args: unknown[]
): Promise<AckResult<T>> {
  return new Promise((resolve, reject) => {
    const timer = setTimeout(() => reject(new Error(`Timeout waiting for ack on ${event}`)), 6000);
    socket.emit(event, ...args, (res: AckResult<T>) => {
      clearTimeout(timer);
      resolve(res);
    });
  });
}

function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

function waitForEvent<T>(socket: Socket, event: string, timeoutMs = 8000): Promise<T> {
  return new Promise((resolve, reject) => {
    const timer = setTimeout(() => {
      socket.off(event, handler);
      reject(new Error(`Timeout waiting for event ${event}`));
    }, timeoutMs);
    const handler = (data: T) => {
      clearTimeout(timer);
      socket.off(event, handler);
      resolve(data);
    };
    socket.on(event, handler);
  });
}

function captureChoices(s1: Socket, s2: Socket): Promise<{ choices: string[] }> {
  return new Promise((resolve, reject) => {
    const cleanup = () => {
      clearTimeout(timer);
      s1.off(SOCKET_EVENTS.GAME_WORD_CHOICES, h);
      s2.off(SOCKET_EVENTS.GAME_WORD_CHOICES, h);
    };
    const timer = setTimeout(() => {
      cleanup();
      reject(new Error('Timeout waiting for game:word-choices'));
    }, 8000);
    const h = (data: { choices: string[] }) => {
      cleanup();
      resolve(data);
    };
    s1.once(SOCKET_EVENTS.GAME_WORD_CHOICES, h);
    s2.once(SOCKET_EVENTS.GAME_WORD_CHOICES, h);
  });
}

async function run() {
  const clients: Socket[] = [];
  const makeClient = async () => {
    const s = await connectClient();
    clients.push(s);
    return s;
  };

  try {
    // -----------------------------------------------------------------------
    // 1. Word Categories & Combination Mode (unit checks across all 7 langs)
    // -----------------------------------------------------------------------
    console.log('1) Verifying Word Categories across all 7 languages & Combination mode...');
    for (const lang of LANGUAGES) {
      const fullBank = getWordBankForLanguage(lang, 'All');
      assert.ok(fullBank.length >= 200, `${lang} full bank should have >=200 words, got ${fullBank.length}`);

      const invalidFallback = getWordBankForLanguage(lang, 'NonExistentCategory');
      assert.strictEqual(
        invalidFallback.length,
        fullBank.length,
        `${lang} invalid category should safely fall back to full bank`
      );

      for (const cat of WORD_CATEGORIES) {
        if (cat === 'All') continue;
        const catBank = getWordBankForLanguage(lang, cat);
        assert.ok(
          catBank.length >= 5,
          `${lang} category "${cat}" should have >=5 words, got ${catBank.length}`
        );
        assert.ok(WORD_CATEGORY_BANKS[lang][cat].length > 0, `${lang} WORD_CATEGORY_BANKS missing "${cat}"`);

        const picked = pickWordChoices(3, new Set(), '', false, lang, cat, 'Normal');
        assert.strictEqual(picked.length, 3, `${lang}/${cat} should pick 3 words`);
        for (const w of picked) {
          assert.ok(catBank.includes(w), `${lang}/${cat} picked "${w}" outside category bank`);
        }
      }

      // Combination mode produces two-word mashups
      const combos = pickWordChoices(3, new Set(), '', false, lang, 'Animals', 'Combination');
      assert.strictEqual(combos.length, 3, `${lang} Combination mode should pick 3 choices`);
      for (const c of combos) {
        assert.ok(c.includes(' '), `${lang} Combination choice "${c}" should combine two words`);
        const parts = c.split(' ');
        assert.ok(parts.length >= 2 && parts[0] !== parts[1], `${lang} Combination choice should use two distinct words: "${c}"`);
      }
    }

    // Custom words preserved exclusively
    const customPicked = pickWordChoices(
      2,
      new Set(),
      'nebula, telescope, comet',
      true,
      'English',
      'Animals',
      'Normal'
    );
    assert.strictEqual(customPicked.length, 2);
    for (const w of customPicked) {
      assert.ok(['nebula', 'telescope', 'comet'].includes(w), `Expected custom word, got "${w}"`);
    }
    console.log('   PASS: All 7 languages x 5 categories + fallback + Combination + customWords verified');

    // -----------------------------------------------------------------------
    // 2. Hidden Mode + Spectator Mode + Drawing Time-Lapse Replay
    // -----------------------------------------------------------------------
    console.log('2) Verifying Hidden mode, Spectator isolation, reconnect & Replay...');
    const host = await makeClient();
    const p2 = await makeClient();
    const spec = await makeClient();

    let p2SawHint = false;
    let specSawHint = false;
    let specSawSecret = false;
    let specSawChoices = false;

    p2.on(SOCKET_EVENTS.GAME_HINT, () => {
      p2SawHint = true;
    });
    spec.on(SOCKET_EVENTS.GAME_HINT, () => {
      specSawHint = true;
    });
    spec.on(SOCKET_EVENTS.GAME_SECRET_WORD, () => {
      specSawSecret = true;
    });
    spec.on(SOCKET_EVENTS.GAME_WORD_CHOICES, () => {
      specSawChoices = true;
    });

    const created = await emitAck<JoinSuccessPayload>(host, SOCKET_EVENTS.ROOM_CREATE, {
      name: 'HiddenHost',
      settings: {
        isPublic: true,
        maxPlayers: 2,
        rounds: 2,
        drawTime: 15,
        wordChoices: 2,
        language: 'English',
        wordCategory: 'Animals',
        gameMode: 'Hidden',
        customWords: 'secretcustomword',
        useCustomWordsOnly: false,
      },
    });
    assert.ok(created.ok && created.data, 'Host creates Hidden/Animals room');
    const roomCode = created.data.code;
    assert.strictEqual(created.data.state.settings.gameMode, 'Hidden');
    assert.strictEqual(created.data.state.settings.wordCategory, 'Animals');

    // Verify public rooms list exposes mode & category & spectatorCount
    const roomsList: Array<{ code: string; gameMode?: string; wordCategory?: string; spectatorCount?: number }> =
      await new Promise((resolve) => {
        host.emit(SOCKET_EVENTS.ROOMS_LIST, resolve);
      });
    const listing = roomsList.find((r) => r.code === roomCode);
    assert.ok(listing, 'Public room listed');
    assert.strictEqual(listing.gameMode, 'Hidden');
    assert.strictEqual(listing.wordCategory, 'Animals');
    assert.strictEqual(listing.spectatorCount, 0);

    // Fill maxPlayers (2/2)
    const p2Joined = await emitAck<JoinSuccessPayload>(p2, SOCKET_EVENTS.ROOM_JOIN, {
      code: roomCode,
      name: 'GuesserTwo',
    });
    assert.ok(p2Joined.ok && p2Joined.data, 'Player 2 joins');
    assert.strictEqual(p2Joined.data.state.settings.customWords, '', 'Custom words hidden from player');

    // Spectator joins EVEN THOUGH maxPlayers (2/2) is FULL
    const specJoined = await emitAck<JoinSuccessPayload>(spec, SOCKET_EVENTS.ROOM_JOIN, {
      code: roomCode,
      name: 'WatcherOne',
      asSpectator: true,
    });
    assert.ok(specJoined.ok && specJoined.data, 'Spectator joins full 2/2 room');
    assert.strictEqual(specJoined.data.isSpectator, true, 'isSpectator flag set');
    assert.strictEqual(specJoined.data.state.players.length, 2, 'Spectator not counted in players');
    assert.strictEqual(specJoined.data.state.spectatorCount, 1, 'Spectator counted separately');
    assert.strictEqual(specJoined.data.state.settings.customWords, '', 'Custom words hidden from spectator');
    const specToken = specJoined.data.sessionToken;

    // Spectator strictly blocked from all mutating actions in lobby
    assert.strictEqual((await emitAck(spec, SOCKET_EVENTS.ROOM_TOGGLE_READY)).ok, false, 'Spectator cannot toggle ready');
    assert.strictEqual((await emitAck(spec, SOCKET_EVENTS.GAME_START)).ok, false, 'Spectator cannot start');
    assert.strictEqual((await emitAck(spec, SOCKET_EVENTS.ROOM_UPDATE_SETTINGS, { drawTime: 60 })).ok, false, 'Spectator cannot update settings');
    assert.strictEqual((await emitAck(spec, SOCKET_EVENTS.CHAT_SEND, { text: 'hi' })).ok, false, 'Spectator cannot chat');
    assert.strictEqual((await emitAck(spec, SOCKET_EVENTS.ROOM_KICK_PLAYER, p2Joined.data.playerId)).ok, false, 'Spectator cannot kick');

    // Start game and verify Hidden mode hides blanks & lengths from guesser AND spectator
    const p2WordStatePromise = new Promise<RoomStateView>((resolve) => {
      const handler = (st: RoomStateView) => {
        if (st.phase === 'WORD_SELECTION') {
          p2.off(SOCKET_EVENTS.ROOM_STATE, handler);
          resolve(st);
        }
      };
      p2.on(SOCKET_EVENTS.ROOM_STATE, handler);
    });
    const choicesPromise = captureChoices(host, p2);

    const startRes = await emitAck(host, SOCKET_EVENTS.GAME_START);
    assert.ok(startRes.ok, 'Host starts game');

    const wsState = await p2WordStatePromise;
    const hostIsDrawer = wsState.currentDrawerId === created.data.playerId;
    const drawerSocket = hostIsDrawer ? host : p2;
    const guesserSocket = hostIsDrawer ? p2 : host;
    const choicesPayload = await choicesPromise;
    assert.ok(choicesPayload.choices.length === 2, 'Drawer receives 2 choices');

    const chosenWord = choicesPayload.choices[0];
    const drawingStatePromise = new Promise<RoomStateView>((resolve) => {
      const handler = (st: RoomStateView) => {
        if (st.phase === 'DRAWING') {
          guesserSocket.off(SOCKET_EVENTS.ROOM_STATE, handler);
          resolve(st);
        }
      };
      guesserSocket.on(SOCKET_EVENTS.ROOM_STATE, handler);
    });

    const specDrawingPromise = new Promise<RoomStateView>((resolve) => {
      const handler = (st: RoomStateView) => {
        if (st.phase === 'DRAWING') {
          spec.off(SOCKET_EVENTS.ROOM_STATE, handler);
          resolve(st);
        }
      };
      spec.on(SOCKET_EVENTS.ROOM_STATE, handler);
    });

    const pickRes = await emitAck(drawerSocket, SOCKET_EVENTS.GAME_SELECT_WORD, { word: chosenWord });
    assert.ok(pickRes.ok, 'Drawer selects word');

    const [guesserDrawState, specDrawState] = await Promise.all([drawingStatePromise, specDrawingPromise]);
    assert.strictEqual(guesserDrawState.wordHint, '', 'Hidden mode hides wordHint from guesser');
    assert.strictEqual(guesserDrawState.wordLengthGroups.length, 0, 'Hidden mode hides word lengths from guesser');
    assert.strictEqual(specDrawState.wordHint, '', 'Hidden mode hides wordHint from spectator');
    assert.strictEqual(specDrawState.wordLengthGroups.length, 0, 'Hidden mode hides word lengths from spectator');

    // Replay MUST be rejected while DRAWING
    const earlyReplay = await emitAck<TurnReplayPayload>(guesserSocket, SOCKET_EVENTS.DRAW_REPLAY_REQUEST);
    assert.strictEqual(earlyReplay.ok, false, 'Replay must not be served while DRAWING');

    // Draw 2 strokes + undo 1 + draw 1 fill so replay honors undo and preserves order
    drawerSocket.emit(SOCKET_EVENTS.DRAW_STROKE_START, {
      id: 'st-keep',
      tool: 'brush',
      color: '#000000',
      size: 6,
      point: { x: 0.1, y: 0.1 },
    });
    drawerSocket.emit(SOCKET_EVENTS.DRAW_STROKE_POINT, {
      id: 'st-keep',
      points: [{ x: 0.3, y: 0.3 }],
    });
    drawerSocket.emit(SOCKET_EVENTS.DRAW_STROKE_END, { id: 'st-keep' });

    await sleep(80);
    drawerSocket.emit(SOCKET_EVENTS.DRAW_STROKE_START, {
      id: 'st-undo',
      tool: 'brush',
      color: '#EF130B',
      size: 8,
      point: { x: 0.5, y: 0.5 },
    });
    drawerSocket.emit(SOCKET_EVENTS.DRAW_STROKE_END, { id: 'st-undo' });
    await sleep(60);
    assert.ok((await emitAck(drawerSocket, SOCKET_EVENTS.DRAW_UNDO)).ok, 'Undo succeeds');

    await sleep(80);
    drawerSocket.emit(SOCKET_EVENTS.DRAW_FILL, {
      id: 'fl-1',
      type: 'fill',
      color: '#FFE400',
      point: { x: 0.8, y: 0.8 },
    });

    // Spectator cannot draw, undo, clear, or guess
    assert.strictEqual((await emitAck(spec, SOCKET_EVENTS.DRAW_UNDO)).ok, false, 'Spectator cannot undo');
    assert.strictEqual((await emitAck(spec, SOCKET_EVENTS.DRAW_CLEAR)).ok, false, 'Spectator cannot clear');
    assert.strictEqual((await emitAck(spec, SOCKET_EVENTS.CHAT_SEND, { text: chosenWord })).ok, false, 'Spectator cannot guess');

    // Spectator disconnects and reconnects via sessionToken during DRAWING
    spec.disconnect();
    await sleep(150);
    const spec2 = await makeClient();
    const rejoinRes = await emitAck<JoinSuccessPayload>(spec2, SOCKET_EVENTS.ROOM_REJOIN, {
      code: roomCode,
      sessionToken: specToken,
    });
    assert.ok(rejoinRes.ok && rejoinRes.data, 'Spectator rejoins with sessionToken');
    assert.strictEqual(rejoinRes.data.isSpectator, true, 'Rejoined spectator stays spectator');
    assert.strictEqual(rejoinRes.data.state.wordHint, '', 'Hidden mode stays hidden on spectator rejoin');

    // Guesser solves word to end turn immediately -> ROUND_END
    const roundEndPromise = new Promise<RoomStateView>((resolve) => {
      const handler = (st: RoomStateView) => {
        if (st.phase === 'ROUND_END') {
          guesserSocket.off(SOCKET_EVENTS.ROOM_STATE, handler);
          resolve(st);
        }
      };
      guesserSocket.on(SOCKET_EVENTS.ROOM_STATE, handler);
    });
    const guessRes = await emitAck(guesserSocket, SOCKET_EVENTS.CHAT_SEND, { text: chosenWord });
    assert.ok(guessRes.ok, 'Exact guess succeeds in Hidden mode');
    const roundEndState = await roundEndPromise;
    assert.strictEqual(roundEndState.hasReplay, true, 'hasReplay is true after turn with actions');

    // Request replay from spectator and guesser -> NO secret word property leaked
    const replayRes = await emitAck<TurnReplayPayload>(spec2, SOCKET_EVENTS.DRAW_REPLAY_REQUEST);
    assert.ok(replayRes.ok && replayRes.data, 'Spectator can watch replay in ROUND_END');
    assert.ok(!('word' in replayRes.data), 'Replay payload must NEVER include word property');
    assert.strictEqual(replayRes.data.actions.length, 2, 'Undo removed st-undo; st-keep + fl-1 remain');
    assert.strictEqual(replayRes.data.actions[0].id, 'st-keep');
    assert.strictEqual(replayRes.data.actions[1].id, 'fl-1');
    assert.ok(
      replayRes.data.actions[0].atMs <= replayRes.data.actions[1].atMs,
      'Replay actions ordered by timestamp'
    );
    assert.ok(replayRes.data.actions.length <= ROOM_LIMITS.MAX_REPLAY_ACTIONS, 'Replay respects cap');

    assert.strictEqual(p2SawHint, false, 'Hidden mode never emitted game:hint to guesser');
    assert.strictEqual(specSawHint, false, 'Hidden mode never emitted game:hint to spectator');
    assert.strictEqual(specSawSecret, false, 'Spectator never received game:secret-word');
    assert.strictEqual(specSawChoices, false, 'Spectator never received game:word-choices');

    // Cleanly notify spectator when all real players leave
    const specKickedPromise = waitForEvent<{ reason: string }>(spec2, SOCKET_EVENTS.ROOM_KICKED, 5000);
    host.emit(SOCKET_EVENTS.ROOM_LEAVE);
    p2.emit(SOCKET_EVENTS.ROOM_LEAVE);
    const kickedPayload = await specKickedPromise;
    assert.ok(kickedPayload.reason.length > 0, 'Spectator notified when room closes empty');

    console.log('   PASS: Hidden mode, spectator isolation/reconnect/close, & bounded replay verified');

    // -----------------------------------------------------------------------
    // 3. Combination Mode Live Guess Match
    // -----------------------------------------------------------------------
    console.log('3) Verifying Combination mode live two-word prompt & guess...');
    const cHost = await makeClient();
    const cGuest = await makeClient();
    const cCreated = await emitAck<JoinSuccessPayload>(cHost, SOCKET_EVENTS.ROOM_CREATE, {
      name: 'ComboHost',
      settings: {
        isPublic: false,
        rounds: 2,
        drawTime: 15,
        wordChoices: 2,
        language: 'English',
        wordCategory: 'Objects',
        gameMode: 'Combination',
      },
    });
    assert.ok(cCreated.ok && cCreated.data);
    await emitAck(cGuest, SOCKET_EVENTS.ROOM_JOIN, { code: cCreated.data.code, name: 'ComboGuest' });

    const cChoicesPromise = captureChoices(cHost, cGuest);
    const cWsState = new Promise<RoomStateView>((resolve) => {
      const h = (st: RoomStateView) => {
        if (st.phase === 'WORD_SELECTION') {
          cHost.off(SOCKET_EVENTS.ROOM_STATE, h);
          resolve(st);
        }
      };
      cHost.on(SOCKET_EVENTS.ROOM_STATE, h);
    });
    await emitAck(cHost, SOCKET_EVENTS.GAME_START);
    const cState = await cWsState;
    const cDrawerIsHost = cState.currentDrawerId === cCreated.data.playerId;
    const cDrawer = cDrawerIsHost ? cHost : cGuest;
    const cGuesser = cDrawerIsHost ? cGuest : cHost;
    const cChoices = await cChoicesPromise;
    const comboWord = cChoices.choices[0];
    assert.ok(comboWord.includes(' '), `Expected two-word combination, got "${comboWord}"`);

    const cEndPromise = new Promise<RoomStateView>((resolve) => {
      const h = (st: RoomStateView) => {
        if (st.phase === 'ROUND_END') {
          cGuesser.off(SOCKET_EVENTS.ROOM_STATE, h);
          resolve(st);
        }
      };
      cGuesser.on(SOCKET_EVENTS.ROOM_STATE, h);
    });
    await emitAck(cDrawer, SOCKET_EVENTS.GAME_SELECT_WORD, { word: comboWord });
    assert.ok((await emitAck(cGuesser, SOCKET_EVENTS.CHAT_SEND, { text: comboWord })).ok, 'Full combo phrase accepted');
    await cEndPromise;
    cHost.emit(SOCKET_EVENTS.ROOM_LEAVE);
    cGuest.emit(SOCKET_EVENTS.ROOM_LEAVE);
    console.log(`   PASS: Combination mode live round verified ("${comboWord}")`);

    // -----------------------------------------------------------------------
    // 4. Moderation: Vote-Kick, Report Player, Mute User (server-enforced)
    // -----------------------------------------------------------------------
    console.log('4) Verifying Moderation (Vote-Kick, Report, Server-Filtered Mute)...');
    const mHost = await makeClient();
    const mP2 = await makeClient();
    const mP3 = await makeClient();
    const mSpec = await makeClient();

    const mCreated = await emitAck<JoinSuccessPayload>(mHost, SOCKET_EVENTS.ROOM_CREATE, {
      name: 'ModHost',
      settings: { isPublic: false, maxPlayers: 4 },
    });
    assert.ok(mCreated.ok && mCreated.data);
    const mCode = mCreated.data.code;
    const mHostId = mCreated.data.playerId;

    const mP2Join = await emitAck<JoinSuccessPayload>(mP2, SOCKET_EVENTS.ROOM_JOIN, { code: mCode, name: 'ModTwo' });
    assert.ok(mP2Join.ok && mP2Join.data);
    const mP2Id = mP2Join.data.playerId;

    // Vote-kick blocked with only 2 connected players
    assert.strictEqual(
      (await emitAck(mHost, SOCKET_EVENTS.MOD_VOTE_KICK, { targetPlayerId: mP2Id })).ok,
      false,
      'Vote-kick must require >=3 connected players'
    );

    const mP3Join = await emitAck<JoinSuccessPayload>(mP3, SOCKET_EVENTS.ROOM_JOIN, { code: mCode, name: 'ModThree' });
    assert.ok(mP3Join.ok && mP3Join.data);
    const mP3Id = mP3Join.data.playerId;
    const mP3Token = mP3Join.data.sessionToken;

    await emitAck(mSpec, SOCKET_EVENTS.ROOM_JOIN, { code: mCode, name: 'ModSpec', asSpectator: true });

    // Spectators blocked from moderation
    assert.strictEqual((await emitAck(mSpec, SOCKET_EVENTS.MOD_VOTE_KICK, { targetPlayerId: mP3Id })).ok, false);
    assert.strictEqual((await emitAck(mSpec, SOCKET_EVENTS.MOD_REPORT, { targetPlayerId: mP3Id, reason: 'spam' })).ok, false);
    assert.strictEqual((await emitAck(mSpec, SOCKET_EVENTS.MOD_TOGGLE_MUTE, { targetPlayerId: mP3Id })).ok, false);

    // Self-mute blocked
    assert.strictEqual((await emitAck(mHost, SOCKET_EVENTS.MOD_TOGGLE_MUTE, { targetPlayerId: mHostId })).ok, false);

    // Mute user: mHost mutes mP3 -> mHost stops seeing mP3 chat, mP2 still sees it
    const hostMsgs: ChatMessage[] = [];
    const p2Msgs: ChatMessage[] = [];
    mHost.on(SOCKET_EVENTS.CHAT_MESSAGE, (msg: ChatMessage) => hostMsgs.push(msg));
    mP2.on(SOCKET_EVENTS.CHAT_MESSAGE, (msg: ChatMessage) => p2Msgs.push(msg));

    const muteRes = await emitAck<{ muted: boolean; mutedPlayerIds: string[] }>(
      mHost,
      SOCKET_EVENTS.MOD_TOGGLE_MUTE,
      { targetPlayerId: mP3Id }
    );
    assert.ok(muteRes.ok && muteRes.data?.muted === true, 'Host mutes ModThree');
    assert.ok(muteRes.data.mutedPlayerIds.includes(mP3Id));

    const sendChatRes = await emitAck(mP3, SOCKET_EVENTS.CHAT_SEND, { text: 'muted-check-message' });
    assert.ok(sendChatRes.ok);
    await sleep(120);
    assert.ok(!hostMsgs.some((m) => m.text === 'muted-check-message'), 'Muter must NOT receive muted player chat');
    assert.ok(p2Msgs.some((m) => m.text === 'muted-check-message'), 'Unmuted player MUST still receive chat');

    // Report player: invalid reason rejected, valid notifies host privately, duplicate blocked
    assert.strictEqual(
      (await emitAck(mP2, SOCKET_EVENTS.MOD_REPORT, { targetPlayerId: mP3Id, reason: 'not_a_real_reason' })).ok,
      false,
      'Invalid report reason must be rejected'
    );
    await sleep(650);
    const hostReportNotif = new Promise<ChatMessage>((resolve) => {
      const h = (msg: ChatMessage) => {
        if (msg.kind === 'system' && msg.text.includes('Moderation report:')) {
          mHost.off(SOCKET_EVENTS.CHAT_MESSAGE, h);
          resolve(msg);
        }
      };
      mHost.on(SOCKET_EVENTS.CHAT_MESSAGE, h);
    });
    const reportOk = await emitAck(mP2, SOCKET_EVENTS.MOD_REPORT, {
      targetPlayerId: mP3Id,
      reason: 'offensive_chat',
      details: '<b>test</b> '.padEnd(200, 'x'),
    });
    assert.ok(reportOk.ok, 'Valid report succeeds');
    const reportMsg = await hostReportNotif;
    assert.ok(reportMsg.text.includes('ModThree'), 'Host notified privately of report');
    await sleep(650);
    assert.strictEqual(
      (await emitAck(mP2, SOCKET_EVENTS.MOD_REPORT, { targetPlayerId: mP3Id, reason: 'offensive_chat' })).ok,
      false,
      'Duplicate report must be blocked'
    );

    // Vote-kick: cannot target host or self, duplicate blocked, threshold 2/2 kicks & bans rejoin
    assert.strictEqual(
      (await emitAck(mP2, SOCKET_EVENTS.MOD_VOTE_KICK, { targetPlayerId: mHostId })).ok,
      false,
      'Host cannot be vote-kicked'
    );
    assert.strictEqual(
      (await emitAck(mP2, SOCKET_EVENTS.MOD_VOTE_KICK, { targetPlayerId: mP2Id })).ok,
      false,
      'Cannot vote-kick self'
    );

    const vote1 = await emitAck<{ kicked: boolean; count: number; required: number }>(
      mHost,
      SOCKET_EVENTS.MOD_VOTE_KICK,
      { targetPlayerId: mP3Id }
    );
    assert.ok(vote1.ok && vote1.data, 'First vote recorded');
    assert.strictEqual(vote1.data.kicked, false);
    assert.strictEqual(vote1.data.count, 1);
    assert.strictEqual(vote1.data.required, 2);

    await sleep(450);
    assert.strictEqual(
      (await emitAck(mHost, SOCKET_EVENTS.MOD_VOTE_KICK, { targetPlayerId: mP3Id })).ok,
      false,
      'Duplicate vote must be rejected'
    );

    await sleep(650);
    const p3KickedPromise = waitForEvent<{ reason: string }>(mP3, SOCKET_EVENTS.ROOM_KICKED, 4000);
    const vote2 = await emitAck<{ kicked: boolean; count: number; required: number }>(
      mP2,
      SOCKET_EVENTS.MOD_VOTE_KICK,
      { targetPlayerId: mP3Id }
    );
    assert.ok(vote2.ok && vote2.data?.kicked === true, 'Second vote meets threshold and kicks target');
    const p3Kicked = await p3KickedPromise;
    assert.ok(p3Kicked.reason.toLowerCase().includes('vote'), 'Kicked reason mentions vote');

    // Vote-kicked player cannot rejoin with old session token
    const mP3Rejoin = await emitAck(mP3, SOCKET_EVENTS.ROOM_REJOIN, { code: mCode, sessionToken: mP3Token });
    assert.strictEqual(mP3Rejoin.ok, false, 'Vote-kicked player cannot rejoin with old token');

    // Cleanup
    mHost.emit(SOCKET_EVENTS.ROOM_LEAVE);
    mP2.emit(SOCKET_EVENTS.ROOM_LEAVE);
    mSpec.emit(SOCKET_EVENTS.ROOM_LEAVE);
    console.log('   PASS: Vote-kick, Report & server-filtered Mute verified');

    console.log('\nALL NEW-FEATURES E2E CHECKS PASSED (4/4)');
  } finally {
    for (const c of clients) {
      if (c.connected) c.disconnect();
    }
  }
}

run().catch((err) => {
  console.error('NEW-FEATURES E2E FAILED:', err);
  process.exit(1);
});
