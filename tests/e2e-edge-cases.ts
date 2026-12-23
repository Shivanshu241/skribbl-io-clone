import assert from 'node:assert/strict';
import { io, type Socket } from 'socket.io-client';
import { SOCKET_EVENTS } from '../src/shared/constants';
import type {
  AckResult,
  JoinSuccessPayload,
  RoomStateView,
  TurnSummary,
} from '../src/shared/types';

const SERVER_URL = process.env.TEST_SERVER_URL || 'http://127.0.0.1:3000';

function connectClient(): Promise<Socket> {
  return new Promise((resolve, reject) => {
    const s = io(SERVER_URL, {
      transports: ['websocket'],
      forceNew: true,
      reconnection: false,
    });
    s.once('connect', () => resolve(s));
    s.once('connect_error', reject);
  });
}

function emitAck<T = Record<string, never>>(
  socket: Socket,
  event: string,
  payload?: unknown
): Promise<AckResult<T>> {
  return new Promise((resolve) => {
    if (payload === undefined) {
      socket.emit(event, (res: AckResult<T>) => resolve(res));
    } else {
      socket.emit(event, payload, (res: AckResult<T>) => resolve(res));
    }
  });
}

function waitForEvent<T>(socket: Socket, event: string, timeoutMs = 25000): Promise<T> {
  return new Promise((resolve, reject) => {
    const t = setTimeout(
      () => reject(new Error(`Timed out waiting for ${event} after ${timeoutMs}ms`)),
      timeoutMs
    );
    socket.once(event, (data: T) => {
      clearTimeout(t);
      resolve(data);
    });
  });
}

function waitForPhase(
  socket: Socket,
  phase: RoomStateView['phase'],
  timeoutMs = 25000
): Promise<RoomStateView> {
  return new Promise((resolve, reject) => {
    const t = setTimeout(
      () => reject(new Error(`Timed out waiting for phase ${phase} after ${timeoutMs}ms`)),
      timeoutMs
    );
    const handler = (state: RoomStateView) => {
      if (state.phase === phase) {
        clearTimeout(t);
        socket.off(SOCKET_EVENTS.ROOM_STATE, handler);
        resolve(state);
      }
    };
    socket.on(SOCKET_EVENTS.ROOM_STATE, handler);
  });
}

const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));

async function run() {
  const sockets: Socket[] = [];
  const create = async () => {
    const s = await connectClient();
    sockets.push(s);
    return s;
  };

  try {
    // Run all independent edge-case suites in parallel to verify real timers & multi-room isolation
    console.log('Starting parallel real-timer edge-case E2E suites...');

    // =========================================================================
    // CASE A: 15s WORD_SELECTION auto-pick timeout + secrecy + stale-timer cleanup
    // =========================================================================
    const suiteA = (async () => {
      const host = await create();
      const guest = await create();

      // Control room B: host picks manually before timeout to prove canceled timer never fires later
      const ctrlHost = await create();
      const ctrlGuest = await create();

      const rA = await emitAck<JoinSuccessPayload>(host, SOCKET_EVENTS.ROOM_CREATE, {
        name: 'AutoHost',
        settings: {
          maxPlayers: 2,
          rounds: 2,
          drawTime: 25,
          wordChoices: 3,
          isPublic: false,
          customWords: 'compass,lantern,pyramid',
          useCustomWordsOnly: true,
        },
      });
      assert.equal(rA.ok, true);
      await emitAck(guest, SOCKET_EVENTS.ROOM_JOIN, { code: rA.data!.code, name: 'AutoGuest' });

      const rB = await emitAck<JoinSuccessPayload>(ctrlHost, SOCKET_EVENTS.ROOM_CREATE, {
        name: 'CtrlHost',
        settings: {
          maxPlayers: 2,
          rounds: 2,
          drawTime: 30,
          wordChoices: 3,
          isPublic: false,
          customWords: 'anchor,cactus,helmet',
          useCustomWordsOnly: true,
        },
      });
      assert.equal(rB.ok, true);
      await emitAck(ctrlGuest, SOCKET_EVENTS.ROOM_JOIN, { code: rB.data!.code, name: 'CtrlGuest' });

      let guestSawChoices = false;
      let guestSawSecret = false;
      guest.on(SOCKET_EVENTS.GAME_WORD_CHOICES, () => {
        guestSawChoices = true;
      });
      guest.on(SOCKET_EVENTS.GAME_SECRET_WORD, () => {
        guestSawSecret = true;
      });

      const wsTimers: number[] = [];
      guest.on(SOCKET_EVENTS.GAME_TIMER, (p: { timer: number; phase: string }) => {
        if (p.phase === 'WORD_SELECTION') wsTimers.push(p.timer);
      });

      const choicesAP = waitForEvent<{ choices: string[] }>(host, SOCKET_EVENTS.GAME_WORD_CHOICES);
      const secretAP = waitForEvent<{ word: string }>(host, SOCKET_EVENTS.GAME_SECRET_WORD, 20000);
      const drawingStateAP = waitForPhase(guest, 'DRAWING', 20000);

      const choicesBP = waitForEvent<{ choices: string[] }>(ctrlHost, SOCKET_EVENTS.GAME_WORD_CHOICES);

      const startedAt = Date.now();
      assert.equal((await emitAck(host, SOCKET_EVENTS.GAME_START)).ok, true);
      assert.equal((await emitAck(ctrlHost, SOCKET_EVENTS.GAME_START)).ok, true);

      const [{ choices: choicesA }, { choices: choicesB }] = await Promise.all([choicesAP, choicesBP]);
      assert.equal(choicesA.length, 3);

      // Room B picks manually immediately (canceling its 15s WORD_SELECTION timer)
      const ctrlDrawP = waitForPhase(ctrlGuest, 'DRAWING');
      let ctrlSecretEvents = 0;
      ctrlHost.on(SOCKET_EVENTS.GAME_SECRET_WORD, () => {
        ctrlSecretEvents++;
      });
      assert.equal((await emitAck(ctrlHost, SOCKET_EVENTS.GAME_SELECT_WORD, { word: choicesB[0] })).ok, true);
      await ctrlDrawP;

      // Wait for Room A to auto-pick at the real 15s timeout
      const [secretA, drawingStateA] = await Promise.all([secretAP, drawingStateAP]);
      const elapsedMs = Date.now() - startedAt;

      assert.ok(elapsedMs >= 13500 && elapsedMs <= 18500, `Auto-pick expected ~15s, took ${elapsedMs}ms`);
      assert.ok(wsTimers.includes(0), 'WORD_SELECTION timer must tick down to 0');
      assert.ok(choicesA.includes(secretA.word), `Auto-picked word "${secretA.word}" must be from offered choices`);
      assert.equal(drawingStateA.phase, 'DRAWING');
      assert.equal(drawingStateA.phaseDuration, 25);
      assert.ok(drawingStateA.wordHint.includes('_'), 'Guesser must see masked underscores after auto-pick');
      assert.equal(
        (drawingStateA as unknown as { secretWord?: string }).secretWord,
        undefined,
        'RoomStateView must never expose auto-picked secretWord'
      );
      assert.equal(guestSawChoices, false, 'Guesser must never receive wordChoices');
      assert.equal(guestSawSecret, false, 'Guesser must never receive secretWord');

      // Verify Room B's canceled WORD_SELECTION timer NEVER fired a duplicate secret word or reset Room B
      assert.equal(ctrlSecretEvents, 1, 'Canceled WORD_SELECTION timer must not fire a second GAME_SECRET_WORD');

      // Verify Room A transitions cleanly to Turn 2 when guest guesses the auto-picked word
      const turnEndP = waitForEvent<TurnSummary>(host, SOCKET_EVENTS.GAME_TURN_END, 8000);
      assert.equal((await emitAck(guest, SOCKET_EVENTS.CHAT_SEND, { text: secretA.word })).ok, true);
      const summary = await turnEndP;
      assert.equal(summary.reason, 'all_guessed');
      assert.equal(summary.word, secretA.word);

      // Verify Room A timer resets cleanly for Turn 2 (no stale timeout from Turn 1)
      const nextTurnStateP = waitForPhase(host, 'WORD_SELECTION', 9000);
      const nextTurn = await nextTurnStateP;
      assert.equal(nextTurn.timer, 15, 'Next turn must start with a fresh 15s selection timer');

      // Verify Room B is still running independently and completes cleanly on guess
      const ctrlEndP = waitForEvent<TurnSummary>(ctrlHost, SOCKET_EVENTS.GAME_TURN_END, 5000);
      assert.equal((await emitAck(ctrlGuest, SOCKET_EVENTS.CHAT_SEND, { text: choicesB[0] })).ok, true);
      const ctrlSummary = await ctrlEndP;
      assert.equal(ctrlSummary.reason, 'all_guessed');

      console.log(`   [Case A] PASS: 15s auto-pick (${(elapsedMs / 1000).toFixed(1)}s, picked "${secretA.word}"), secrecy intact, stale timer canceled`);
    })();

    // =========================================================================
    // CASE B1: Disconnected drawer stays offline -> turn skipped at ~12s + room isolation
    // =========================================================================
    const suiteB1 = (async () => {
      const p1 = await create();
      const p2 = await create();
      const p3 = await create();

      // Isolated sibling room that must NOT be affected
      const iso1 = await create();
      const iso2 = await create();

      const r = await emitAck<JoinSuccessPayload>(p1, SOCKET_EVENTS.ROOM_CREATE, {
        name: 'SkipDrawer',
        settings: {
          maxPlayers: 4,
          rounds: 2,
          drawTime: 60, // long drawTime proves skip is caused by 12s disconnect timer, not timeout
          wordChoices: 1,
          isPublic: false,
          customWords: 'telescope',
          useCustomWordsOnly: true,
        },
      });
      const code = r.data!.code;
      const p2Res = await emitAck<JoinSuccessPayload>(p2, SOCKET_EVENTS.ROOM_JOIN, { code, name: 'SkipBob' });
      await emitAck(p3, SOCKET_EVENTS.ROOM_JOIN, { code, name: 'SkipCharlie' });

      const isoRes = await emitAck<JoinSuccessPayload>(iso1, SOCKET_EVENTS.ROOM_CREATE, {
        name: 'IsoHost',
        settings: {
          maxPlayers: 2,
          rounds: 2,
          drawTime: 60,
          wordChoices: 1,
          isPublic: false,
          customWords: 'diamond',
          useCustomWordsOnly: true,
        },
      });
      await emitAck(iso2, SOCKET_EVENTS.ROOM_JOIN, { code: isoRes.data!.code, name: 'IsoGuest' });

      let isoTurnEnded = false;
      iso1.on(SOCKET_EVENTS.GAME_TURN_END, () => {
        isoTurnEnded = true;
      });

      const choicesP = waitForEvent<{ choices: string[] }>(p1, SOCKET_EVENTS.GAME_WORD_CHOICES);
      const isoChoicesP = waitForEvent<{ choices: string[] }>(iso1, SOCKET_EVENTS.GAME_WORD_CHOICES);
      assert.equal((await emitAck(p1, SOCKET_EVENTS.GAME_START)).ok, true);
      assert.equal((await emitAck(iso1, SOCKET_EVENTS.GAME_START)).ok, true);
      await Promise.all([choicesP, isoChoicesP]);

      const drawP = waitForPhase(p2, 'DRAWING');
      const isoDrawP = waitForPhase(iso2, 'DRAWING');
      assert.equal((await emitAck(p1, SOCKET_EVENTS.GAME_SELECT_WORD, { word: 'telescope' })).ok, true);
      assert.equal((await emitAck(iso1, SOCKET_EVENTS.GAME_SELECT_WORD, { word: 'diamond' })).ok, true);
      await Promise.all([drawP, isoDrawP]);

      // Disconnect active drawer (p1) and wait for 12s skip
      const turnEndP = waitForEvent<TurnSummary>(p2, SOCKET_EVENTS.GAME_TURN_END, 18000);
      const discAt = Date.now();
      p1.disconnect();
      const summary = await turnEndP;
      const skipElapsedMs = Date.now() - discAt;

      assert.equal(summary.reason, 'drawer_left', 'Disconnected drawer turn must end with drawer_left');
      assert.ok(
        skipElapsedMs >= 10500 && skipElapsedMs <= 14500,
        `Expected ~12s disconnect grace window, got ${skipElapsedMs}ms`
      );
      assert.equal(isoTurnEnded, false, 'Isolated room must not be affected by drawer skip in another room');

      // After 5s ROUND_END, verify turn advances cleanly to Bob
      const nextWs = await waitForPhase(p2, 'WORD_SELECTION', 9000);
      assert.equal(nextWs.currentDrawerId, p2Res.data!.playerId, 'Next turn must advance to Bob');

      console.log(`   [Case B1] PASS: 12s drawer skip (${(skipElapsedMs / 1000).toFixed(1)}s), advanced to Bob, isolated room unaffected`);
    })();

    // =========================================================================
    // CASE B2: Drawer disconnects, RECONNECTS before 12s -> NOT skipped & no stale skip
    // =========================================================================
    const suiteB2 = (async () => {
      const p1 = await create();
      const p2 = await create();
      const p3 = await create();

      const r = await emitAck<JoinSuccessPayload>(p1, SOCKET_EVENTS.ROOM_CREATE, {
        name: 'ReconDrawer',
        settings: {
          maxPlayers: 4,
          rounds: 2,
          drawTime: 60,
          wordChoices: 1,
          isPublic: false,
          customWords: 'bicycle',
          useCustomWordsOnly: true,
        },
      });
      const code = r.data!.code;
      const p1Token = r.data!.sessionToken;
      const p1Id = r.data!.playerId;
      await emitAck(p2, SOCKET_EVENTS.ROOM_JOIN, { code, name: 'ReconBob' });
      await emitAck(p3, SOCKET_EVENTS.ROOM_JOIN, { code, name: 'ReconCharlie' });

      const choicesP = waitForEvent<{ choices: string[] }>(p1, SOCKET_EVENTS.GAME_WORD_CHOICES);
      assert.equal((await emitAck(p1, SOCKET_EVENTS.GAME_START)).ok, true);
      await choicesP;

      const drawP = waitForPhase(p2, 'DRAWING');
      assert.equal((await emitAck(p1, SOCKET_EVENTS.GAME_SELECT_WORD, { word: 'bicycle' })).ok, true);
      await drawP;

      let skippedUnexpectedly = false;
      p2.on(SOCKET_EVENTS.GAME_TURN_END, () => {
        skippedUnexpectedly = true;
      });

      // Disconnect drawer, reconnect after 2s (well before 12s window)
      p1.disconnect();
      await sleep(2000);

      const p1Back = await create();
      const rejoin = await emitAck<JoinSuccessPayload>(p1Back, SOCKET_EVENTS.ROOM_REJOIN, {
        code,
        sessionToken: p1Token,
      });
      assert.equal(rejoin.ok, true);
      assert.equal(rejoin.data!.state.phase, 'DRAWING');
      assert.equal(rejoin.data!.state.currentDrawerId, p1Id);
      assert.equal(rejoin.data!.secretWord, 'bicycle', 'Reconnected drawer must recover secretWord');

      // Wait past the original 12s mark (total ~13.5s after disconnect)
      await sleep(11500);
      assert.equal(skippedUnexpectedly, false, 'Reconnected drawer must NOT be skipped by stale 12s timer');

      // Verify drawer can still draw & turn still ends normally on correct guess
      const endP = waitForEvent<TurnSummary>(p1Back, SOCKET_EVENTS.GAME_TURN_END, 5000);
      assert.equal((await emitAck(p2, SOCKET_EVENTS.CHAT_SEND, { text: 'bicycle' })).ok, true);
      assert.equal((await emitAck(p3, SOCKET_EVENTS.CHAT_SEND, { text: 'bicycle' })).ok, true);
      const end = await endP;
      assert.equal(end.reason, 'all_guessed');

      console.log('   [Case B2] PASS: drawer reconnected at 2s, recovered secretWord, no stale skip at 13.5s');
    })();

    // =========================================================================
    // CASE B3: Drawer disconnects during WORD_SELECTION with ~2s left -> immediate skip (no 60s stall)
    // =========================================================================
    const suiteB3 = (async () => {
      const p1 = await create();
      const p2 = await create();
      const p3 = await create();

      const r = await emitAck<JoinSuccessPayload>(p1, SOCKET_EVENTS.ROOM_CREATE, {
        name: 'LateDiscDrawer',
        settings: {
          maxPlayers: 4,
          rounds: 2,
          drawTime: 60, // would stall 60s if bug weren't fixed!
          wordChoices: 1,
          isPublic: false,
          customWords: 'submarine',
          useCustomWordsOnly: true,
        },
      });
      const code = r.data!.code;
      const p2Res = await emitAck<JoinSuccessPayload>(p2, SOCKET_EVENTS.ROOM_JOIN, { code, name: 'LateBob' });
      await emitAck(p3, SOCKET_EVENTS.ROOM_JOIN, { code, name: 'LateCharlie' });

      const choicesP = waitForEvent<{ choices: string[] }>(p1, SOCKET_EVENTS.GAME_WORD_CHOICES);
      assert.equal((await emitAck(p1, SOCKET_EVENTS.GAME_START)).ok, true);
      await choicesP;

      // Wait until WORD_SELECTION has ~2s remaining, then disconnect drawer without picking
      await sleep(12500);
      const turnEndP = waitForEvent<TurnSummary>(p2, SOCKET_EVENTS.GAME_TURN_END, 6000);
      p1.disconnect();
      const summary = await turnEndP;
      assert.equal(
        summary.reason,
        'drawer_left',
        'WORD_SELECTION expiring with disconnected drawer must skip immediately (no 60s DRAWING stall)'
      );

      const nextWs = await waitForPhase(p2, 'WORD_SELECTION', 9000);
      assert.equal(nextWs.currentDrawerId, p2Res.data!.playerId, 'Turn must advance cleanly to Bob after skip');

      console.log('   [Case B3] PASS: WORD_SELECTION expired w/ disconnected drawer -> immediate drawer_left skip (no 60s stall)');
    })();

    await Promise.all([suiteA, suiteB1, suiteB2, suiteB3]);
    console.log('\nALL PHASE 5 EDGE-CASE E2E SUITES PASSED!');
  } finally {
    for (const s of sockets) {
      if (s.connected) s.disconnect();
    }
  }
}

run().catch((err) => {
  console.error('\nPHASE 5 EDGE-CASE E2E TEST FAILED:', err);
  process.exit(1);
});
