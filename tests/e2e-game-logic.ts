import assert from 'node:assert/strict';
import { io, type Socket } from 'socket.io-client';
import { SOCKET_EVENTS } from '../src/shared/constants';
import type {
  AckResult,
  ChatMessage,
  FillAction,
  JoinSuccessPayload,
  PlayerPublic,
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

function waitForEvent<T>(socket: Socket, event: string, timeoutMs = 20000): Promise<T> {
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
  timeoutMs = 20000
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

function countRevealedChars(hint: string): number {
  return hint
    .split(/\s+/)
    .filter((tok) => tok && tok !== '_' && tok !== '-').length;
}

async function run() {
  const sockets: Socket[] = [];
  const create = async () => {
    const s = await connectClient();
    sockets.push(s);
    return s;
  };

  try {
    // =========================================================================
    // SUITE 1: DRAW FILL & DRAW CLEAR (AUTH, SYNC, ORDER, SANITIZATION, RESET)
    // =========================================================================
    console.log('\n[Suite 1] Testing draw:fill & draw:clear...');
    {
      const host = await create();
      const guesser = await create();

      const c = await emitAck<JoinSuccessPayload>(host, SOCKET_EVENTS.ROOM_CREATE, {
        name: 'FillHost',
        settings: {
          maxPlayers: 4,
          rounds: 2,
          drawTime: 30,
          wordChoices: 1,
          isPublic: false,
          customWords: 'mountain',
          useCustomWordsOnly: true,
        },
      });
      assert.equal(c.ok, true);
      const code = c.data!.code;

      const g = await emitAck<JoinSuccessPayload>(guesser, SOCKET_EVENTS.ROOM_JOIN, {
        code,
        name: 'FillGuest',
      });
      assert.equal(g.ok, true);

      const choicesP = waitForEvent<{ choices: string[] }>(host, SOCKET_EVENTS.GAME_WORD_CHOICES);
      assert.equal((await emitAck(host, SOCKET_EVENTS.GAME_START)).ok, true);
      const { choices } = await choicesP;

      const drawStateP = waitForPhase(guesser, 'DRAWING');
      assert.equal((await emitAck(host, SOCKET_EVENTS.GAME_SELECT_WORD, { word: choices[0] })).ok, true);
      await drawStateP;

      // Unauthorized fill & clear rejected
      let leakedFill = false;
      host.on(SOCKET_EVENTS.DRAW_FILLED, () => {
        leakedFill = true;
      });
      const badFill = await emitAck(guesser, SOCKET_EVENTS.DRAW_FILL, {
        id: 'evil_fill',
        color: '#EF130B',
        point: { x: 0.5, y: 0.5 },
      });
      assert.equal(badFill.ok, false, 'Non-drawer draw:fill must be rejected');

      const badClear = await emitAck(guesser, SOCKET_EVENTS.DRAW_CLEAR);
      assert.equal(badClear.ok, false, 'Non-drawer draw:clear must be rejected');
      await sleep(100);
      assert.equal(leakedFill, false, 'Unauthorized fill must never broadcast');
      host.off(SOCKET_EVENTS.DRAW_FILLED);

      // Drawer stroke -> fill (invalid color sanitized) -> duplicate-ID fill -> verify strict order
      const strokeP = waitForEvent<{ id: string }>(guesser, SOCKET_EVENTS.DRAW_STROKE_STARTED);
      host.emit(SOCKET_EVENTS.DRAW_STROKE_START, {
        id: 'order_s1',
        tool: 'brush',
        color: '#231FD3',
        size: 8,
        point: { x: 0.1, y: 0.1 },
      });
      assert.equal((await strokeP).id, 'order_s1');
      host.emit(SOCKET_EVENTS.DRAW_STROKE_END, { id: 'order_s1' });

      const fill1P = waitForEvent<FillAction>(guesser, SOCKET_EVENTS.DRAW_FILLED);
      const fill1Ack = await emitAck(host, SOCKET_EVENTS.DRAW_FILL, {
        id: 'order_f1',
        color: '#NOTHEX', // invalid color -> sanitized to #000000
        point: { x: 0.5, y: 0.5 },
      });
      assert.equal(fill1Ack.ok, true);
      const fill1 = await fill1P;
      assert.equal(fill1.id, 'order_f1');
      assert.equal(fill1.color, '#000000', 'Invalid fill color must be sanitized to #000000');

      const fill2P = waitForEvent<FillAction>(guesser, SOCKET_EVENTS.DRAW_FILLED);
      const fill2Ack = await emitAck(host, SOCKET_EVENTS.DRAW_FILL, {
        id: 'order_f1', // duplicate ID -> server assigns unique ID
        color: '#EF130B',
        point: { x: 0.8, y: 0.2 },
      });
      assert.equal(fill2Ack.ok, true);
      const fill2 = await fill2P;
      assert.notEqual(fill2.id, 'order_f1', 'Duplicate fill ID must be replaced with unique ID');
      assert.equal(fill2.color, '#EF130B');

      // Rejoin snapshot proves server preserved all 3 actions in exact order
      const snap = await emitAck<JoinSuccessPayload>(guesser, SOCKET_EVENTS.ROOM_REJOIN, {
        code,
        sessionToken: g.data!.sessionToken,
      });
      assert.equal(snap.ok, true);
      assert.equal(snap.data!.canvasActions.length, 3);
      assert.equal(snap.data!.canvasActions[0].type, 'stroke');
      assert.equal(snap.data!.canvasActions[1].type, 'fill');
      assert.equal(snap.data!.canvasActions[2].type, 'fill');

      // Active drawer clear resets all clients and server history
      const hostClearedP = waitForEvent(host, SOCKET_EVENTS.DRAW_CLEARED);
      const guestClearedP = waitForEvent(guesser, SOCKET_EVENTS.DRAW_CLEARED);
      const clearAck = await emitAck(host, SOCKET_EVENTS.DRAW_CLEAR);
      assert.equal(clearAck.ok, true);
      await Promise.all([hostClearedP, guestClearedP]);

      const postClearSnap = await emitAck<JoinSuccessPayload>(guesser, SOCKET_EVENTS.ROOM_REJOIN, {
        code,
        sessionToken: g.data!.sessionToken,
      });
      assert.equal(postClearSnap.data!.canvasActions.length, 0, 'Server canvasActions must be empty after clear');

      // Leave a stroke on canvas, finish turn, verify canvas resets cleanly on next turn
      const stroke2P = waitForEvent<{ id: string }>(guesser, SOCKET_EVENTS.DRAW_STROKE_STARTED);
      host.emit(SOCKET_EVENTS.DRAW_STROKE_START, {
        id: 'before_turn_end',
        tool: 'brush',
        color: '#00CC00',
        size: 6,
        point: { x: 0.2, y: 0.2 },
      });
      await stroke2P;

      const nextTurnClearedP = waitForEvent(guesser, SOCKET_EVENTS.DRAW_CLEARED, 10000);
      assert.equal((await emitAck(guesser, SOCKET_EVENTS.CHAT_SEND, { text: choices[0] })).ok, true);
      await nextTurnClearedP;

      const nextTurnSnap = await emitAck<JoinSuccessPayload>(guesser, SOCKET_EVENTS.ROOM_REJOIN, {
        code,
        sessionToken: g.data!.sessionToken,
      });
      assert.equal(nextTurnSnap.data!.canvasActions.length, 0, 'Canvas must reset automatically between turns');

      host.disconnect();
      guesser.disconnect();
      console.log('   PASS: draw:fill & draw:clear authorization, sanitization, order, sync & turn reset');
    }

    // =========================================================================
    // SUITE 2: SPOILER-SAFE CHAT & ANTI-SPOOFING SECURITY
    // =========================================================================
    console.log('\n[Suite 2] Testing spoiler-safe chat & anti-spoofing...');
    {
      const host = await create();
      const g1 = await create();
      const g2 = await create();

      const c = await emitAck<JoinSuccessPayload>(host, SOCKET_EVENTS.ROOM_CREATE, {
        name: 'SecHost',
        settings: {
          maxPlayers: 4,
          rounds: 2,
          drawTime: 40,
          wordChoices: 1,
          isPublic: false,
          customWords: 'lighthouse',
          useCustomWordsOnly: true,
        },
      });
      const code = c.data!.code;
      await emitAck(g1, SOCKET_EVENTS.ROOM_JOIN, { code, name: 'Winner' });
      await emitAck(g2, SOCKET_EVENTS.ROOM_JOIN, { code, name: 'StillGuessing' });

      const choicesP = waitForEvent<{ choices: string[] }>(host, SOCKET_EVENTS.GAME_WORD_CHOICES);
      assert.equal((await emitAck(host, SOCKET_EVENTS.GAME_START)).ok, true);
      await choicesP;
      const drawP = waitForPhase(g2, 'DRAWING');
      assert.equal((await emitAck(host, SOCKET_EVENTS.GAME_SELECT_WORD, { word: 'lighthouse' })).ok, true);
      await drawP;

      // Empty / whitespace / non-string rejected
      assert.equal((await emitAck(g1, SOCKET_EVENTS.CHAT_SEND, { text: '   ' })).ok, false);
      await sleep(270);
      assert.equal((await emitAck(g1, SOCKET_EVENTS.CHAT_SEND, { text: 12345 })).ok, false);

      // Drawer anti-leak: exact, spaced, hyphenated
      assert.equal((await emitAck(host, SOCKET_EVENTS.CHAT_SEND, { text: 'lighthouse' })).ok, false);
      await sleep(270);
      assert.equal((await emitAck(host, SOCKET_EVENTS.CHAT_SEND, { text: 'l i g h t h o u s e' })).ok, false);
      await sleep(270);
      assert.equal((await emitAck(host, SOCKET_EVENTS.CHAT_SEND, { text: 'light-house!' })).ok, false);

      // Spoof attempt: client tries to inject kind:'system', senderName:'SERVER', pointsEarned:9999
      const spoofMsgP = new Promise<ChatMessage>((resolve) => {
        const handler = (m: ChatMessage) => {
          if (m.text.includes('spoof attempt')) {
            g2.off(SOCKET_EVENTS.CHAT_MESSAGE, handler);
            resolve(m);
          }
        };
        g2.on(SOCKET_EVENTS.CHAT_MESSAGE, handler);
      });
      await sleep(270);
      const spoofAck = await emitAck(g1, SOCKET_EVENTS.CHAT_SEND, {
        text: 'spoof attempt',
        kind: 'system',
        senderName: 'SERVER',
        senderId: 'fake',
        pointsEarned: 9999,
      });
      assert.equal(spoofAck.ok, true);
      const receivedSpoof = await spoofMsgP;
      assert.equal(receivedSpoof.kind, 'chat', 'Client must not spoof system message kind');
      assert.equal(receivedSpoof.senderName, 'Winner', 'Client must not spoof senderName');
      assert.equal(receivedSpoof.pointsEarned, undefined, 'Client must not spoof pointsEarned');

      // Close guess feedback is private to sender
      let g2SawClose = false;
      const g2CloseSpy = (p: { status: string }) => {
        if (p.status === 'close') g2SawClose = true;
      };
      g2.on(SOCKET_EVENTS.GUESS_FEEDBACK, g2CloseSpy);
      const g1CloseP = waitForEvent<{ status: string }>(g1, SOCKET_EVENTS.GUESS_FEEDBACK);
      await sleep(270);
      assert.equal((await emitAck(g1, SOCKET_EVENTS.CHAT_SEND, { text: 'lighthousz' })).ok, true);
      const fb = await g1CloseP;
      assert.equal(fb.status, 'close');
      await sleep(120);
      assert.equal(g2SawClose, false, 'Close guess feedback must remain private to sender');
      g2.off(SOCKET_EVENTS.GUESS_FEEDBACK, g2CloseSpy);

      // Winner guesses correctly; subsequent spoiler message must ONLY reach winner + drawer
      await sleep(270);
      const g1CorrectP = waitForEvent<{ status: string; word: string }>(g1, SOCKET_EVENTS.GUESS_FEEDBACK);
      assert.equal((await emitAck(g1, SOCKET_EVENTS.CHAT_SEND, { text: 'lighthouse' })).ok, true);
      const correctFb = await g1CorrectP;
      assert.equal(correctFb.status, 'correct');
      assert.equal(correctFb.word, 'lighthouse');

      let g2SawSpoiler = false;
      const g2SpoilerSpy = (m: ChatMessage) => {
        if (m.text.includes('secret spoiler lighthouse')) g2SawSpoiler = true;
      };
      g2.on(SOCKET_EVENTS.CHAT_MESSAGE, g2SpoilerSpy);
      const hostSawWinnerChatP = new Promise<ChatMessage>((resolve) => {
        const h = (m: ChatMessage) => {
          if (m.kind === 'guessed_chat' && m.text.includes('secret spoiler lighthouse')) {
            host.off(SOCKET_EVENTS.CHAT_MESSAGE, h);
            resolve(m);
          }
        };
        host.on(SOCKET_EVENTS.CHAT_MESSAGE, h);
      });
      await sleep(270);
      assert.equal(
        (await emitAck(g1, SOCKET_EVENTS.CHAT_SEND, { text: 'secret spoiler lighthouse' })).ok,
        true
      );
      await hostSawWinnerChatP;
      await sleep(150);
      assert.equal(g2SawSpoiler, false, 'Unguessed player must NEVER receive guessed_chat');
      g2.off(SOCKET_EVENTS.CHAT_MESSAGE, g2SpoilerSpy);

      host.disconnect();
      g1.disconnect();
      g2.disconnect();
      console.log('   PASS: drawer anti-leak, anti-spoofing, private close-guess & spoiler-safe guessed_chat');
    }

    // =========================================================================
    // SUITE 3: KICK PLAYER, REJOIN BLOCK & DETERMINISTIC HOST MIGRATION
    // =========================================================================
    console.log('\n[Suite 3] Testing room:kick-player & deterministic host migration...');
    {
      const alice = await create();
      const bob = await create();
      const charlie = await create();
      const dave = await create();

      const aliceRes = await emitAck<JoinSuccessPayload>(alice, SOCKET_EVENTS.ROOM_CREATE, {
        name: 'Alice',
        settings: { maxPlayers: 6, rounds: 2, drawTime: 20, isPublic: false },
      });
      const code = aliceRes.data!.code;
      const bobRes = await emitAck<JoinSuccessPayload>(bob, SOCKET_EVENTS.ROOM_JOIN, { code, name: 'Bob' });
      const charlieRes = await emitAck<JoinSuccessPayload>(charlie, SOCKET_EVENTS.ROOM_JOIN, {
        code,
        name: 'Charlie',
      });
      const daveRes = await emitAck<JoinSuccessPayload>(dave, SOCKET_EVENTS.ROOM_JOIN, { code, name: 'Dave' });

      // Non-host cannot kick; host cannot self-kick
      assert.equal((await emitAck(bob, SOCKET_EVENTS.ROOM_KICK_PLAYER, charlieRes.data!.playerId)).ok, false);
      assert.equal((await emitAck(alice, SOCKET_EVENTS.ROOM_KICK_PLAYER, aliceRes.data!.playerId)).ok, false);

      // Host kicks Charlie
      const kickedEventP = waitForEvent<{ reason: string }>(charlie, SOCKET_EVENTS.ROOM_KICKED);
      const bobStateAfterKickP = new Promise<RoomStateView>((resolve) => {
        const h = (st: RoomStateView) => {
          if (!st.players.some((p) => p.id === charlieRes.data!.playerId)) {
            bob.off(SOCKET_EVENTS.ROOM_STATE, h);
            resolve(st);
          }
        };
        bob.on(SOCKET_EVENTS.ROOM_STATE, h);
      });
      assert.equal((await emitAck(alice, SOCKET_EVENTS.ROOM_KICK_PLAYER, charlieRes.data!.playerId)).ok, true);
      await kickedEventP;
      const stateAfterKick = await bobStateAfterKickP;
      assert.equal(stateAfterKick.players.length, 3);

      // Kicked player cannot rejoin via sessionToken, same socket, or fresh socket w/ same name
      assert.equal(
        (
          await emitAck(charlie, SOCKET_EVENTS.ROOM_REJOIN, {
            code,
            sessionToken: charlieRes.data!.sessionToken,
          })
        ).ok,
        false,
        'Kicked player must not rejoin via old sessionToken'
      );
      assert.equal(
        (await emitAck(charlie, SOCKET_EVENTS.ROOM_JOIN, { code, name: 'OtherName' })).ok,
        false,
        'Kicked socket must not rejoin same room with a different name'
      );
      const charlieFresh = await create();
      assert.equal(
        (await emitAck(charlieFresh, SOCKET_EVENTS.ROOM_JOIN, { code, name: 'Charlie' })).ok,
        false,
        'Kicked player must not rejoin same private room with same name'
      );
      assert.equal(
        (
          await emitAck(charlieFresh, SOCKET_EVENTS.ROOM_JOIN, {
            code,
            name: 'FreshAlias',
            sessionToken: charlieRes.data!.sessionToken,
          })
        ).ok,
        false,
        'Kicked sessionToken must be blocked on room:join too'
      );

      // Start game with Alice (Host), Bob, Dave; disconnect Alice -> host MUST migrate deterministically to Bob
      const wsP = waitForPhase(bob, 'WORD_SELECTION');
      assert.equal((await emitAck(alice, SOCKET_EVENTS.GAME_START)).ok, true);
      await wsP;

      const migratedP = new Promise<RoomStateView>((resolve) => {
        const h = (st: RoomStateView) => {
          if (st.hostId === bobRes.data!.playerId) {
            bob.off(SOCKET_EVENTS.ROOM_STATE, h);
            resolve(st);
          }
        };
        bob.on(SOCKET_EVENTS.ROOM_STATE, h);
      });
      alice.disconnect();
      const migrated = await migratedP;
      assert.equal(migrated.hostId, bobRes.data!.playerId, 'Host must migrate deterministically to Bob (earliest connected)');
      assert.notEqual(migrated.hostId, daveRes.data!.playerId);

      // Reconnect Alice -> Bob must stay host (no hijacking back)
      const aliceReconnect = await create();
      const rejoinRes = await emitAck<JoinSuccessPayload>(aliceReconnect, SOCKET_EVENTS.ROOM_REJOIN, {
        code,
        sessionToken: aliceRes.data!.sessionToken,
      });
      assert.equal(rejoinRes.ok, true);
      assert.equal(rejoinRes.data!.state.hostId, bobRes.data!.playerId, 'Migrated host must remain host after old host reconnects');

      bob.disconnect();
      dave.disconnect();
      aliceReconnect.disconnect();
      charlie.disconnect();
      charlieFresh.disconnect();
      console.log('   PASS: kick-player auth, rejoin blocks & deterministic host migration');
    }

    // =========================================================================
    // SUITE 4: REAL TIMER EXPIRY, INDEPENDENT ROOMS & GRADUAL WORD HINTS
    // =========================================================================
    console.log('\n[Suite 4] Testing real 15s timer expiry, independent rooms & gradual hints...');
    {
      const rA_host = await create();
      const rA_g1 = await create();
      const rA_g2 = await create();

      const rB_host = await create();
      const rB_guest = await create();

      // Room A: 15s drawTime with 9-char word "telescope" -> 3 gradual hints
      const rA = await emitAck<JoinSuccessPayload>(rA_host, SOCKET_EVENTS.ROOM_CREATE, {
        name: 'TimerHostA',
        settings: {
          maxPlayers: 4,
          rounds: 2,
          drawTime: 15,
          wordChoices: 1,
          isPublic: false,
          customWords: 'telescope',
          useCustomWordsOnly: true,
        },
      });
      const codeA = rA.data!.code;
      await emitAck(rA_g1, SOCKET_EVENTS.ROOM_JOIN, { code: codeA, name: 'TimerG1' });
      await emitAck(rA_g2, SOCKET_EVENTS.ROOM_JOIN, { code: codeA, name: 'TimerG2' });

      // Room B: independent 30s room
      const rB = await emitAck<JoinSuccessPayload>(rB_host, SOCKET_EVENTS.ROOM_CREATE, {
        name: 'IndepHostB',
        settings: {
          maxPlayers: 2,
          rounds: 2,
          drawTime: 30,
          wordChoices: 1,
          isPublic: false,
          customWords: 'anchor',
          useCustomWordsOnly: true,
        },
      });
      const codeB = rB.data!.code;
      await emitAck(rB_guest, SOCKET_EVENTS.ROOM_JOIN, { code: codeB, name: 'IndepGuestB' });

      const hintsG1: string[] = [];
      const hintsG2: string[] = [];
      let drawerReceivedHints = 0;
      const timersG1: number[] = [];

      rA_g1.on(SOCKET_EVENTS.GAME_HINT, (p: { wordHint: string }) => hintsG1.push(p.wordHint));
      rA_g2.on(SOCKET_EVENTS.GAME_HINT, (p: { wordHint: string }) => hintsG2.push(p.wordHint));
      rA_host.on(SOCKET_EVENTS.GAME_HINT, () => {
        drawerReceivedHints++;
      });
      rA_g1.on(SOCKET_EVENTS.GAME_TIMER, (p: { timer: number; phase: string }) => {
        if (p.phase === 'DRAWING') timersG1.push(p.timer);
      });

      const rB_timers: number[] = [];
      rB_guest.on(SOCKET_EVENTS.GAME_TIMER, (p: { timer: number; phase: string }) => {
        if (p.phase === 'DRAWING') rB_timers.push(p.timer);
      });

      // Start both rooms
      const choicesAP = waitForEvent<{ choices: string[] }>(rA_host, SOCKET_EVENTS.GAME_WORD_CHOICES);
      const choicesBP = waitForEvent<{ choices: string[] }>(rB_host, SOCKET_EVENTS.GAME_WORD_CHOICES);
      assert.equal((await emitAck(rA_host, SOCKET_EVENTS.GAME_START)).ok, true);
      assert.equal((await emitAck(rB_host, SOCKET_EVENTS.GAME_START)).ok, true);
      await Promise.all([choicesAP, choicesBP]);

      const turnEndAP = waitForEvent<TurnSummary>(rA_g1, SOCKET_EVENTS.GAME_TURN_END, 22000);
      assert.equal((await emitAck(rA_host, SOCKET_EVENTS.GAME_SELECT_WORD, { word: 'telescope' })).ok, true);
      assert.equal((await emitAck(rB_host, SOCKET_EVENTS.GAME_SELECT_WORD, { word: 'anchor' })).ok, true);

      // Disconnect one guesser mid-round (rA_g2 stays connected AFTER seeing first check? Let's keep both for sync check, then test disconnect on Room B!)
      const turnEndA = await turnEndAP;
      assert.equal(turnEndA.reason, 'timeout', 'Room A must end automatically on timer expiry');
      assert.equal(turnEndA.word, 'telescope');
      assert.ok(timersG1.includes(0), 'Countdown must reach 0');
      assert.ok(timersG1.length >= 14, `Expected >=14 countdown ticks, got ${timersG1.length}`);

      // Gradual hints checks
      assert.equal(drawerReceivedHints, 0, 'Drawer must NEVER receive game:hint events');
      assert.ok(hintsG1.length >= 2, `Expected multiple gradual hints for "telescope", got ${hintsG1.length}`);
      assert.deepEqual(hintsG1, hintsG2, 'Both guessers must receive identical synchronized hints');
      let prevRevealed = 0;
      for (const h of hintsG1) {
        const revealed = countRevealedChars(h);
        assert.ok(revealed > prevRevealed, `Hints must reveal gradually (${h})`);
        assert.ok(h.includes('_'), `Hint must never expose the full secret word (${h})`);
        prevRevealed = revealed;
      }

      // Room B must STILL be running independently around ~15s left (NOT timed out!)
      const latestBTimer = rB_timers[rB_timers.length - 1];
      assert.ok(
        latestBTimer !== undefined && latestBTimer >= 10,
        `Room B timer (${latestBTimer}) must run independently of Room A timeout`
      );

      // Wait for Room A next turn (5s ROUND_END) and confirm hints reset to fully masked underscores
      const nextTurnChoicesP = waitForEvent<{ choices: string[] }>(rA_g1, SOCKET_EVENTS.GAME_WORD_CHOICES, 9000);
      await nextTurnChoicesP;
      const nextTurnStateP = waitForPhase(rA_host, 'DRAWING');
      assert.equal((await emitAck(rA_g1, SOCKET_EVENTS.GAME_SELECT_WORD, { word: 'telescope' })).ok, true);
      const nextTurnState = await nextTurnStateP;
      assert.equal(countRevealedChars(nextTurnState.wordHint), 0, 'Hint progression must reset on new turn');

      rA_host.disconnect();
      rA_g1.disconnect();
      rA_g2.disconnect();
      rB_host.disconnect();
      rB_guest.disconnect();
      console.log(
        `   PASS: timeout (${timersG1.length} ticks), independent Room B (${latestBTimer}s left), ${hintsG1.length} gradual hints (${hintsG1.join(' -> ')}), 0 hints to drawer, reset verified`
      );
    }

    // =========================================================================
    // SUITE 5: FULL 2-ROUND GAME_OVER & PLAY_AGAIN REPLAY FLOW
    // =========================================================================
    console.log('\n[Suite 5] Testing complete 2-round GAME_OVER & game:play-again flow...');
    {
      const p1 = await create();
      const p2 = await create();

      const p1Res = await emitAck<JoinSuccessPayload>(p1, SOCKET_EVENTS.ROOM_CREATE, {
        name: 'ChampAlice',
        settings: {
          maxPlayers: 2,
          rounds: 2,
          drawTime: 30,
          wordChoices: 1,
          isPublic: false,
          customWords: 'apple,banana,cherry,dragon',
          useCustomWordsOnly: true,
        },
      });
      const code = p1Res.data!.code;
      const p2Res = await emitAck<JoinSuccessPayload>(p2, SOCKET_EVENTS.ROOM_JOIN, { code, name: 'RunnerBob' });

      assert.equal((await emitAck(p1, SOCKET_EVENTS.GAME_START)).ok, true);
      // Duplicate game start rejected
      assert.equal((await emitAck(p1, SOCKET_EVENTS.GAME_START)).ok, false, 'Duplicate game:start must be rejected');

      const socketByPlayerId = new Map<string, Socket>([
        [p1Res.data!.playerId, p1],
        [p2Res.data!.playerId, p2],
      ]);

      let turnsCompleted = 0;
      const totalExpectedTurns = 4; // 2 players x 2 rounds
      const gameOverEventP = waitForEvent<{ winners: PlayerPublic[] }>(p1, SOCKET_EVENTS.GAME_OVER, 35000);
      const gameOverStateP = waitForPhase(p2, 'GAME_OVER', 35000);

      while (turnsCompleted < totalExpectedTurns) {
        // Wait for current turn's WORD_SELECTION
        const wsState = await new Promise<RoomStateView>((resolve, reject) => {
          const t = setTimeout(() => reject(new Error(`Timed out waiting for turn ${turnsCompleted + 1}`)), 12000);
          const h = (st: RoomStateView) => {
            if (st.phase === 'WORD_SELECTION') {
              clearTimeout(t);
              p1.off(SOCKET_EVENTS.ROOM_STATE, h);
              resolve(st);
            }
          };
          // Also handle if already in WORD_SELECTION on turn 1
          p1.on(SOCKET_EVENTS.ROOM_STATE, h);
          if (turnsCompleted === 0) {
            emitAck<JoinSuccessPayload>(p1, SOCKET_EVENTS.ROOM_REJOIN, {
              code,
              sessionToken: p1Res.data!.sessionToken,
            }).then((snap) => {
              if (snap.data?.state.phase === 'WORD_SELECTION') {
                clearTimeout(t);
                p1.off(SOCKET_EVENTS.ROOM_STATE, h);
                resolve(snap.data.state);
              }
            });
          }
        });

        const drawerSocket = socketByPlayerId.get(wsState.currentDrawerId!)!;
        const guesserSocket = wsState.currentDrawerId === p1Res.data!.playerId ? p2 : p1;

        // Fetch current drawer's wordChoices via rejoin if event already fired
        const drawerToken =
          wsState.currentDrawerId === p1Res.data!.playerId
            ? p1Res.data!.sessionToken
            : p2Res.data!.sessionToken;
        const drawerSnap = await emitAck<JoinSuccessPayload>(drawerSocket, SOCKET_EVENTS.ROOM_REJOIN, {
          code,
          sessionToken: drawerToken,
        });
        const word = drawerSnap.data!.wordChoices![0];
        assert.ok(word, 'Drawer must have a word choice');

        const drawP = waitForPhase(guesserSocket, 'DRAWING');
        assert.equal((await emitAck(drawerSocket, SOCKET_EVENTS.GAME_SELECT_WORD, { word })).ok, true);
        await drawP;

        const turnEndP = waitForEvent<TurnSummary>(p1, SOCKET_EVENTS.GAME_TURN_END, 8000);
        await sleep(270);
        assert.equal((await emitAck(guesserSocket, SOCKET_EVENTS.CHAT_SEND, { text: word })).ok, true);
        await turnEndP;
        turnsCompleted++;
        console.log(`   - Turn ${turnsCompleted}/${totalExpectedTurns} completed ("${word}")`);
      }

      const [gameOverPayload, gameOverState] = await Promise.all([gameOverEventP, gameOverStateP]);
      assert.equal(gameOverState.phase, 'GAME_OVER');
      assert.equal(gameOverPayload.winners.length, 2);
      assert.ok(
        gameOverPayload.winners[0].score >= gameOverPayload.winners[1].score,
        'Winners must be sorted descending by score'
      );
      assert.ok(gameOverPayload.winners[0].score > 0, 'Winner must have positive final score');
      assert.ok(
        gameOverState.messages.some((m) => m.text.startsWith('Game over!')),
        'GAME_OVER ROOM_STATE.messages must include the Game over! system message'
      );

      // Non-host cannot trigger playAgain
      assert.equal((await emitAck(p2, SOCKET_EVENTS.GAME_PLAY_AGAIN)).ok, false);

      // Host triggers playAgain -> clean reset to LOBBY without browser refresh
      const clearedP = waitForEvent(p1, SOCKET_EVENTS.DRAW_CLEARED);
      const lobbyStateP = waitForPhase(p2, 'LOBBY');
      assert.equal((await emitAck(p1, SOCKET_EVENTS.GAME_PLAY_AGAIN)).ok, true);
      await clearedP;
      const lobbyState = await lobbyStateP;
      assert.equal(lobbyState.phase, 'LOBBY');
      assert.equal(lobbyState.currentRound, 0);
      assert.equal(lobbyState.winners.length, 0);
      assert.equal(lobbyState.lastTurnSummary, null);
      for (const pl of lobbyState.players) {
        assert.equal(pl.score, 0, 'Player score must reset on playAgain');
        assert.equal(pl.hasGuessed, false);
        assert.equal(pl.streak, 0);
      }

      // Immediately start a brand-new game in the same room
      const newGameChoicesP = waitForEvent<{ choices: string[] }>(p1, SOCKET_EVENTS.GAME_WORD_CHOICES);
      assert.equal((await emitAck(p1, SOCKET_EVENTS.GAME_START)).ok, true);
      const newChoices = await newGameChoicesP;
      assert.equal(newChoices.choices.length, 1);

      p1.disconnect();
      p2.disconnect();
      console.log(
        `   PASS: full 2-round GAME_OVER (winner: ${gameOverPayload.winners[0].name} ${gameOverPayload.winners[0].score} pts), playAgain reset & immediate replay`
      );
    }

    console.log('\nALL GAME LOGIC & SECURITY E2E SUITES PASSED!');
  } finally {
    for (const s of sockets) {
      if (s.connected) s.disconnect();
    }
  }
}

run().catch((err) => {
  console.error('\nGAME LOGIC E2E TEST FAILED:', err);
  process.exit(1);
});
