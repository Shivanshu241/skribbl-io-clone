import assert from 'node:assert/strict';
import { io, type Socket } from 'socket.io-client';
import { SOCKET_EVENTS } from '../src/shared/constants';
import type { AckResult, JoinSuccessPayload, RoomStateView } from '../src/shared/types';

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

function waitForEvent<T>(socket: Socket, event: string, timeoutMs = 6000): Promise<T> {
  return new Promise((resolve, reject) => {
    const t = setTimeout(() => reject(new Error(`Timed out waiting for ${event}`)), timeoutMs);
    socket.once(event, (data: T) => {
      clearTimeout(t);
      resolve(data);
    });
  });
}

async function run() {
  const sockets: Socket[] = [];
  const create = async () => {
    const s = await connectClient();
    sockets.push(s);
    return s;
  };

  try {
    console.log('1) Testing health REST endpoint...');
    const healthRes = await fetch(`${SERVER_URL}/api/health`);
    assert.equal(healthRes.status, 200);
    const health = (await healthRes.json()) as { status: string };
    assert.equal(health.status, 'ok');

    console.log('2) Testing room creation, public listing & validation...');
    const host = await create();
    const badName = await emitAck(host, SOCKET_EVENTS.ROOM_CREATE, { name: 'A' });
    assert.equal(badName.ok, false, 'Short name must be rejected');

    const created = await emitAck<JoinSuccessPayload>(host, SOCKET_EVENTS.ROOM_CREATE, {
      name: 'Alice',
      avatarColor: '#2563EB',
      settings: { maxPlayers: 2, rounds: 2, drawTime: 15, wordChoices: 3, isPublic: true },
    });
    assert.equal(created.ok, true);
    const roomCode = created.data!.code;
    assert.equal(roomCode.length, 6);

    const invalidJoin = await emitAck(host, SOCKET_EVENTS.ROOM_JOIN, {
      code: 'ZZZZZZ',
      name: 'Bob',
    });
    assert.equal(invalidJoin.ok, false, 'Invalid room code must be rejected');

    const bob = await create();
    const bobJoin = await emitAck<JoinSuccessPayload>(bob, SOCKET_EVENTS.ROOM_JOIN, {
      code: roomCode,
      name: 'Bob',
      avatarColor: '#059669',
    });
    assert.equal(bobJoin.ok, true);

    console.log('3) Testing full-room rejection...');
    const charlie = await create();
    const fullJoin = await emitAck(charlie, SOCKET_EVENTS.ROOM_JOIN, {
      code: roomCode,
      name: 'Charlie',
    });
    assert.equal(fullJoin.ok, false, 'Joining full room must be rejected');

    console.log('4) Testing room isolation...');
    const otherRoomRes = await emitAck<JoinSuccessPayload>(charlie, SOCKET_EVENTS.ROOM_CREATE, {
      name: 'Charlie',
      settings: { isPublic: false },
    });
    assert.equal(otherRoomRes.ok, true);
    assert.notEqual(otherRoomRes.data!.code, roomCode);

    console.log('5) Testing host-only start enforcement...');
    const nonHostStart = await emitAck(bob, SOCKET_EVENTS.GAME_START);
    assert.equal(nonHostStart.ok, false, 'Non-host must not be allowed to start');

    console.log('6) Testing game start & private word choices...');
    const choicesPromise = waitForEvent<{ choices: string[] }>(host, SOCKET_EVENTS.GAME_WORD_CHOICES);
    let bobLeakedChoices = false;
    bob.once(SOCKET_EVENTS.GAME_WORD_CHOICES, () => {
      bobLeakedChoices = true;
    });

    const started = await emitAck(host, SOCKET_EVENTS.GAME_START);
    assert.equal(started.ok, true);
    const { choices } = await choicesPromise;
    assert.equal(choices.length, 3);
    await new Promise((r) => setTimeout(r, 150));
    assert.equal(bobLeakedChoices, false, 'Guesser must NEVER receive word choices');

    console.log('7) Testing non-drawer word-selection rejection & secret word protection...');
    const badPick = await emitAck(bob, SOCKET_EVENTS.GAME_SELECT_WORD, { word: choices[0] });
    assert.equal(badPick.ok, false, 'Non-drawer must not pick word');

    const chosenWord = choices[0];
    const secretPromise = waitForEvent<{ word: string }>(host, SOCKET_EVENTS.GAME_SECRET_WORD);
    const bobStatePromise = new Promise<RoomStateView>((resolve) => {
      const handler = (st: RoomStateView) => {
        if (st.phase === 'DRAWING') {
          bob.off(SOCKET_EVENTS.ROOM_STATE, handler);
          resolve(st);
        }
      };
      bob.on(SOCKET_EVENTS.ROOM_STATE, handler);
    });
    let bobLeakedSecret = false;
    bob.once(SOCKET_EVENTS.GAME_SECRET_WORD, () => {
      bobLeakedSecret = true;
    });

    const pickOk = await emitAck(host, SOCKET_EVENTS.GAME_SELECT_WORD, { word: chosenWord });
    assert.equal(pickOk.ok, true);
    const secretData = await secretPromise;
    assert.equal(secretData.word, chosenWord);
    const bobDrawingState = await bobStatePromise;
    assert.equal(bobLeakedSecret, false, 'Guesser must NEVER receive secret word');
    assert.ok(bobDrawingState.wordHint.includes('_'), 'Guesser must see masked underscores');
    assert.equal(
      (bobDrawingState as unknown as { secretWord?: string }).secretWord,
      undefined,
      'RoomStateView must never expose secretWord'
    );

    console.log('8) Testing real-time drawing sync & drawer-only auth...');
    const nonDrawerUndo = await emitAck(bob, SOCKET_EVENTS.DRAW_UNDO);
    assert.equal(nonDrawerUndo.ok, false, 'Non-drawer must not undo');
    const nonDrawerClear = await emitAck(bob, SOCKET_EVENTS.DRAW_CLEAR);
    assert.equal(nonDrawerClear.ok, false, 'Non-drawer must not clear');

    const strokeStarted = waitForEvent<{ id: string }>(bob, SOCKET_EVENTS.DRAW_STROKE_STARTED);
    host.emit(SOCKET_EVENTS.DRAW_STROKE_START, {
      id: 'str_test_1',
      tool: 'brush',
      color: '#231FD3',
      size: 10,
      point: { x: 0.25, y: 0.25 },
    });
    const receivedStroke = await strokeStarted;
    assert.equal(receivedStroke.id, 'str_test_1');

    const pointsReceived = waitForEvent<{ id: string; points: { x: number; y: number }[] }>(
      bob,
      SOCKET_EVENTS.DRAW_STROKE_POINTS
    );
    host.emit(SOCKET_EVENTS.DRAW_STROKE_POINT, {
      id: 'str_test_1',
      points: [{ x: 0.5, y: 0.5 }],
    });
    const pts = await pointsReceived;
    assert.equal(pts.points.length, 1);
    host.emit(SOCKET_EVENTS.DRAW_STROKE_END, { id: 'str_test_1' });

    const syncAfterUndo = waitForEvent<{ actions: unknown[] }>(bob, SOCKET_EVENTS.DRAW_SYNC);
    const undoOk = await emitAck(host, SOCKET_EVENTS.DRAW_UNDO);
    assert.equal(undoOk.ok, true);
    const synced = await syncAfterUndo;
    assert.equal(synced.actions.length, 0, 'Undo must remove the stroke on server and sync');

    console.log('9) Testing drawer self-guess block & anti-leak...');
    const drawerLeak = await emitAck(host, SOCKET_EVENTS.CHAT_SEND, { text: chosenWord });
    assert.equal(drawerLeak.ok, false, 'Drawer must be blocked from typing secret word');

    console.log('10) Testing case-insensitive, trimmed guessing, scoring & turn end...');
    const turnEndPromise = waitForEvent<{
      word: string;
      reason: string;
      standings: { id: string; roundScore: number; totalScore: number }[];
    }>(host, SOCKET_EVENTS.GAME_TURN_END);
    const guessAck = await emitAck(bob, SOCKET_EVENTS.CHAT_SEND, {
      text: `  ${chosenWord.toUpperCase()}  `,
    });
    assert.equal(guessAck.ok, true);
    const turnSummary = await turnEndPromise;
    assert.equal(turnSummary.reason, 'all_guessed');
    assert.equal(turnSummary.word, chosenWord);

    const bobStanding = turnSummary.standings.find((s) => s.id === bobJoin.data!.playerId);
    const aliceStanding = turnSummary.standings.find((s) => s.id === created.data!.playerId);
    assert.ok(bobStanding && bobStanding.roundScore > 0, 'Guesser must earn points');
    assert.ok(aliceStanding && aliceStanding.roundScore > 0, 'Drawer must earn points');

    console.log('11) Testing duplicate scoring prevention...');
    const scoreBefore = bobStanding!.totalScore;
    await emitAck(bob, SOCKET_EVENTS.CHAT_SEND, { text: chosenWord });
    const latestRoomRes = await emitAck<JoinSuccessPayload>(bob, SOCKET_EVENTS.ROOM_REJOIN, {
      code: roomCode,
      sessionToken: bobJoin.data!.sessionToken,
    });
    assert.equal(latestRoomRes.ok, true);
    const bobAfter = latestRoomRes.data!.state.players.find((p) => p.id === bobJoin.data!.playerId);
    assert.equal(bobAfter!.score, scoreBefore, 'Duplicate guess must never award extra points');

    console.log('ALL 11 MULTIPLAYER E2E ASSERTIONS PASSED!');
  } finally {
    for (const s of sockets) {
      s.disconnect();
    }
  }
}

run().catch((err) => {
  console.error('E2E TEST FAILED:', err);
  process.exit(1);
});
