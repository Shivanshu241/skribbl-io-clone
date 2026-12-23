import assert from 'assert';
import { io, type Socket } from 'socket.io-client';
import { SOCKET_EVENTS } from '../src/shared/constants';
import type { AckResult, ChatMessage, JoinSuccessPayload, RoomStateView } from '../src/shared/types';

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

function emitAck<T = Record<string, never>>(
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

function waitForEvent<T>(socket: Socket, event: string, timeoutMs = 6000): Promise<T> {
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

async function run() {
  const clients: Socket[] = [];
  const makeClient = async () => {
    const s = await connectClient();
    clients.push(s);
    return s;
  };

  try {
    console.log('1) Checking HTTP security headers, error handling & validation...');
    const healthRes = await fetch(`${BASE_URL}/api/health`);
    assert.strictEqual(healthRes.status, 200, 'Health endpoint should return 200');
    assert.strictEqual(healthRes.headers.get('x-powered-by'), null, 'x-powered-by must be disabled');
    assert.strictEqual(
      healthRes.headers.get('x-content-type-options'),
      'nosniff',
      'X-Content-Type-Options should be nosniff'
    );
    assert.strictEqual(
      healthRes.headers.get('referrer-policy'),
      'strict-origin-when-cross-origin',
      'Referrer-Policy should be set'
    );

    const badCodeRes = await fetch(`${BASE_URL}/api/rooms/bad!code/exists`);
    assert.strictEqual(badCodeRes.status, 400, 'Invalid room code format must return 400');

    const badJsonRes = await fetch(`${BASE_URL}/api/health`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: '{"broken": ',
    });
    assert.strictEqual(badJsonRes.status, 400, 'Malformed JSON must return 400');
    const badJsonBody = await badJsonRes.text();
    assert.ok(!badJsonBody.includes('at ') && !badJsonBody.includes('node_modules'), 'No stack trace leaked');
    console.log('   PASS: HTTP headers, 400 validation & stack-trace suppression verified');

    console.log('2) Checking customWords secrecy, identity spoofing & room isolation...');
    const hostA = await makeClient();
    const guestA = await makeClient();
    const hostB = await makeClient();

    const secretCustomPool = 'pineapple,submarine,volcano';
    const createdA = await emitAck<JoinSuccessPayload>(hostA, SOCKET_EVENTS.ROOM_CREATE, {
      name: 'SecHost',
      settings: {
        isPublic: false,
        drawTime: 45,
        rounds: 2,
        wordChoices: 1,
        customWords: secretCustomPool,
        useCustomWordsOnly: true,
      },
    });
    assert.strictEqual(createdA.ok, true);
    const codeA = createdA.data!.code;
    assert.strictEqual(
      createdA.data!.state.settings.customWords,
      secretCustomPool,
      'Host should see their own customWords'
    );

    const guestStatePromise = waitForEvent<RoomStateView>(guestA, SOCKET_EVENTS.ROOM_STATE);
    const joinedA = await emitAck<JoinSuccessPayload>(guestA, SOCKET_EVENTS.ROOM_JOIN, {
      code: codeA,
      name: 'SecGuest',
    });
    assert.strictEqual(joinedA.ok, true);
    assert.strictEqual(
      joinedA.data!.state.settings.customWords,
      '',
      'Non-host join ack MUST hide customWords'
    );
    const guestState = await guestStatePromise;
    assert.strictEqual(
      guestState.settings.customWords,
      '',
      'Non-host room:state broadcast MUST hide customWords'
    );

    const createdB = await emitAck<JoinSuccessPayload>(hostB, SOCKET_EVENTS.ROOM_CREATE, {
      name: 'OtherHost',
      settings: { isPublic: false },
    });
    assert.strictEqual(createdB.ok, true);
    const codeB = createdB.data!.code;
    assert.notStrictEqual(codeA, codeB);

    // Public rooms API must not expose private rooms or tokens
    const roomsApi = await (await fetch(`${BASE_URL}/api/rooms`)).json() as { rooms: Array<{ code: string }> };
    assert.ok(!roomsApi.rooms.some((r) => r.code === codeA || r.code === codeB), 'Private rooms must not list publicly');

    // Host-only privileges rejected for non-host & outsider
    const badSettings = await emitAck(guestA, SOCKET_EVENTS.ROOM_UPDATE_SETTINGS, { maxPlayers: 2, rounds: 10 });
    assert.strictEqual(badSettings.ok, false);
    const badStart = await emitAck(guestA, SOCKET_EVENTS.GAME_START);
    assert.strictEqual(badStart.ok, false);
    const badKick = await emitAck(guestA, SOCKET_EVENTS.ROOM_KICK_PLAYER, createdA.data!.playerId);
    assert.strictEqual(badKick.ok, false);
    const crossRoomKick = await emitAck(hostB, SOCKET_EVENTS.ROOM_KICK_PLAYER, joinedA.data!.playerId);
    assert.strictEqual(crossRoomKick.ok, false);
    const badPlayAgain = await emitAck(guestA, SOCKET_EVENTS.GAME_PLAY_AGAIN);
    assert.strictEqual(badPlayAgain.ok, false);
    console.log('   PASS: customWords hidden from non-hosts, private rooms isolated & host privileges enforced');

    console.log('3) Checking invalid session tokens & kicked-player rejoin blocks...');
    const kickerVictim = await makeClient();
    const victimJoined = await emitAck<JoinSuccessPayload>(kickerVictim, SOCKET_EVENTS.ROOM_JOIN, {
      code: codeA,
      name: 'BadActor',
    });
    assert.strictEqual(victimJoined.ok, true);
    const victimToken = victimJoined.data!.sessionToken;

    const badTokens = ['', 'short', 'zzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzz', 'a'.repeat(32), 'a'.repeat(200)];
    for (const token of badTokens) {
      const r = await emitAck(kickerVictim, SOCKET_EVENTS.ROOM_REJOIN, { code: codeA, sessionToken: token });
      assert.strictEqual(r.ok, false, `Invalid token "${token.slice(0, 12)}" must be rejected`);
    }

    const kickedPromise = waitForEvent(kickerVictim, SOCKET_EVENTS.ROOM_KICKED);
    const kickRes = await emitAck(hostA, SOCKET_EVENTS.ROOM_KICK_PLAYER, victimJoined.data!.playerId);
    assert.strictEqual(kickRes.ok, true);
    await kickedPromise;

    const rejoinAfterKick = await emitAck(kickerVictim, SOCKET_EVENTS.ROOM_REJOIN, {
      code: codeA,
      sessionToken: victimToken,
    });
    assert.strictEqual(rejoinAfterKick.ok, false);

    const joinSameSocket = await emitAck(kickerVictim, SOCKET_EVENTS.ROOM_JOIN, {
      code: codeA,
      name: 'NewName',
    });
    assert.strictEqual(joinSameSocket.ok, false);

    const freshVictim = await makeClient();
    const joinKickedToken = await emitAck(freshVictim, SOCKET_EVENTS.ROOM_JOIN, {
      code: codeA,
      name: 'FreshName',
      sessionToken: victimToken,
    });
    assert.strictEqual(joinKickedToken.ok, false);

    const joinKickedName = await emitAck(freshVictim, SOCKET_EVENTS.ROOM_JOIN, {
      code: codeA,
      name: 'badactor',
    });
    assert.strictEqual(joinKickedName.ok, false);
    console.log('   PASS: Invalid session tokens & all kicked-player rejoin vectors blocked');

    console.log('4) Checking malformed payloads, secret word leaks, chat spoofing & invisible chars...');
    const choicesPromise = waitForEvent<{ choices: string[] }>(hostA, SOCKET_EVENTS.GAME_WORD_CHOICES);
    const startRes = await emitAck(hostA, SOCKET_EVENTS.GAME_START);
    assert.strictEqual(startRes.ok, true);
    const { choices } = await choicesPromise;
    const secretWord = choices[0];

    // Non-drawer cannot pick word
    const guestSelect = await emitAck(guestA, SOCKET_EVENTS.GAME_SELECT_WORD, { word: secretWord });
    assert.strictEqual(guestSelect.ok, false);

    const secretEvent = waitForEvent<{ word: string }>(hostA, SOCKET_EVENTS.GAME_SECRET_WORD);
    const pickRes = await emitAck(hostA, SOCKET_EVENTS.GAME_SELECT_WORD, { word: secretWord });
    assert.strictEqual(pickRes.ok, true);
    await secretEvent;

    // Malformed payloads sent to game & draw handlers must never crash server
    hostA.emit(SOCKET_EVENTS.DRAW_STROKE_START, null);
    hostA.emit(SOCKET_EVENTS.DRAW_STROKE_START, { id: 'x'.repeat(5000), color: 'javascript:alert(1)', size: 999999, point: { x: NaN, y: Infinity } });
    hostA.emit(SOCKET_EVENTS.DRAW_STROKE_POINT, { id: 123, points: 'not-an-array' });
    hostA.emit(SOCKET_EVENTS.DRAW_STROKE_END, { id: { bad: true } });
    const badFill = await emitAck(hostA, SOCKET_EVENTS.DRAW_FILL, { point: { x: 'oops', y: null }, color: 'red' });
    assert.strictEqual(badFill.ok, false);
    const badChatObj = await emitAck(guestA, SOCKET_EVENTS.CHAT_SEND, { text: { nested: 'obj' } });
    assert.strictEqual(badChatObj.ok, false);

    // Non-drawer drawing rejected
    const guestFill = await emitAck(guestA, SOCKET_EVENTS.DRAW_FILL, { point: { x: 0.5, y: 0.5 }, color: '#000000' });
    assert.strictEqual(guestFill.ok, false);
    const guestUndo = await emitAck(guestA, SOCKET_EVENTS.DRAW_UNDO);
    assert.strictEqual(guestUndo.ok, false);
    const guestClear = await emitAck(guestA, SOCKET_EVENTS.DRAW_CLEAR);
    assert.strictEqual(guestClear.ok, false);

    // Drawer secret word leak checks including zero-width space & spacing bypass
    const zwspWord = secretWord.split('').join('\u200B');
    const spacedWord = secretWord.split('').join(' ');
    const dashWord = secretWord.split('').join('-');

    const leak1 = await emitAck(hostA, SOCKET_EVENTS.CHAT_SEND, { text: zwspWord });
    assert.strictEqual(leak1.ok, false, 'Zero-width split secret word must be blocked');
    await sleep(280);
    const leak2 = await emitAck(hostA, SOCKET_EVENTS.CHAT_SEND, { text: spacedWord });
    assert.strictEqual(leak2.ok, false, 'Spaced secret word must be blocked');
    await sleep(280);
    const leak3 = await emitAck(hostA, SOCKET_EVENTS.CHAT_SEND, { text: dashWord });
    assert.strictEqual(leak3.ok, false, 'Hyphenated secret word must be blocked');

    // Chat spoofing & zero-width char stripping
    const incomingMsg = waitForEvent<ChatMessage>(hostA, SOCKET_EVENTS.CHAT_MESSAGE);
    const spoofRes = await emitAck(guestA, SOCKET_EVENTS.CHAT_SEND, {
      text: 'hi\u200Bthere\u202E',
      kind: 'system',
      senderId: createdA.data!.playerId,
      senderName: 'FAKE_ADMIN',
      pointsEarned: 99999,
    });
    assert.strictEqual(spoofRes.ok, true);
    const msg = await incomingMsg;
    assert.strictEqual(msg.kind, 'chat');
    assert.strictEqual(msg.senderName, 'SecGuest');
    assert.strictEqual(msg.pointsEarned, undefined);
    assert.strictEqual(msg.text, 'hithere', 'Invisible/bidi characters must be stripped');

    // Rapid chat spam throttle (<250ms)
    const spamRes = await emitAck(guestA, SOCKET_EVENTS.CHAT_SEND, { text: 'spam1' });
    assert.strictEqual(spamRes.ok, false, 'Rapid chat spam under 250ms must be rejected');
    console.log('   PASS: Malformed payloads ignored, word leaks & spoofing blocked, chat sanitized & throttled');

    console.log('5) Checking server-side drawing rate limit...');
    let okCount = 0;
    let rateLimitedCount = 0;
    const fillPromises = [];
    for (let i = 0; i < 25; i++) {
      fillPromises.push(
        emitAck(hostA, SOCKET_EVENTS.DRAW_FILL, {
          id: `rl_${i}`,
          color: '#EF130B',
          point: { x: 0.2, y: 0.2 },
        })
      );
    }
    const fillResults = await Promise.all(fillPromises);
    for (const r of fillResults) {
      if (r.ok) okCount++;
      else if (r.error && r.error.toLowerCase().includes('too fast')) rateLimitedCount++;
    }
    assert.ok(okCount <= 15, `Expected <= 15 fill actions accepted in 1s, got ${okCount}`);
    assert.ok(rateLimitedCount >= 10, `Expected >= 10 rate-limited fills, got ${rateLimitedCount}`);

    // After 1.1s, normal drawing must work again
    await sleep(1100);
    const clearAfter = await emitAck(hostA, SOCKET_EVENTS.DRAW_CLEAR);
    assert.strictEqual(clearAfter.ok, true, 'Drawer should be able to draw/clear normally after cooldown');
    console.log(`   PASS: Draw rate limit enforced (${okCount} allowed, ${rateLimitedCount} throttled, recovered cleanly)`);

    console.log('6) Checking socket join/create flood rate limit & server stability...');
    const floodSocket = await makeClient();
    let floodRejected = 0;
    for (let i = 0; i < 20; i++) {
      const r = await emitAck(floodSocket, SOCKET_EVENTS.ROOM_JOIN, { code: 'NOPE99', name: 'Flooder' });
      if (!r.ok && r.error && r.error.toLowerCase().includes('too many')) {
        floodRejected++;
      }
    }
    assert.ok(floodRejected >= 4, `Expected >= 4 rate-limited room join attempts, got ${floodRejected}`);

    // Verify server still healthy and responsive
    const finalHealth = await fetch(`${BASE_URL}/api/health`);
    assert.strictEqual(finalHealth.status, 200);
    const finalJson = await finalHealth.json() as { status: string };
    assert.strictEqual(finalJson.status, 'ok');
    console.log(`   PASS: Room flood throttled (${floodRejected} blocked) and server remained healthy`);

    console.log('\nALL SECURITY REGRESSION TESTS PASSED!');
  } finally {
    for (const c of clients) {
      c.disconnect();
    }
  }
}

run().catch((err) => {
  console.error('\nSECURITY E2E TEST FAILED:', err);
  process.exit(1);
});
