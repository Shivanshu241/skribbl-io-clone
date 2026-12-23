import assert from 'node:assert/strict';
import { io, type Socket } from 'socket.io-client';
import { SOCKET_EVENTS } from '../src/shared/constants';
import type {
  AckResult,
  JoinSuccessPayload,
  PublicRoomListing,
  RoomStateView,
} from '../src/shared/types';

const SERVER_URL = process.env.TEST_SERVER_URL || 'http://127.0.0.1:3000';

function connectClient(): Promise<Socket> {
  return new Promise((resolve, reject) => {
    const socket = io(SERVER_URL, {
      transports: ['websocket'],
      forceNew: true,
      reconnection: false,
    });
    const timeout = setTimeout(() => reject(new Error('Timed out connecting to the test server.')), 5000);
    socket.once('connect', () => {
      clearTimeout(timeout);
      resolve(socket);
    });
    socket.once('connect_error', (error) => {
      clearTimeout(timeout);
      reject(error);
    });
  });
}

function emitAck<T = Record<string, never>>(
  socket: Socket,
  event: string,
  payload?: unknown
): Promise<AckResult<T>> {
  return new Promise((resolve) => {
    if (payload === undefined) {
      socket.emit(event, (result: AckResult<T>) => resolve(result));
    } else {
      socket.emit(event, payload, (result: AckResult<T>) => resolve(result));
    }
  });
}

function waitForEvent<T>(socket: Socket, event: string, timeoutMs = 5000): Promise<T> {
  return new Promise((resolve, reject) => {
    const timeout = setTimeout(() => {
      socket.off(event, handler);
      reject(new Error(`Timed out waiting for ${event}.`));
    }, timeoutMs);
    const handler = (payload: T) => {
      clearTimeout(timeout);
      resolve(payload);
    };
    socket.once(event, handler);
  });
}

function waitForRoomState(
  socket: Socket,
  predicate: (state: RoomStateView) => boolean,
  timeoutMs = 5000
): Promise<RoomStateView> {
  return new Promise((resolve, reject) => {
    const timeout = setTimeout(() => {
      socket.off(SOCKET_EVENTS.ROOM_STATE, handler);
      reject(new Error('Timed out waiting for the expected room state.'));
    }, timeoutMs);
    const handler = (state: RoomStateView) => {
      if (!predicate(state)) return;
      clearTimeout(timeout);
      socket.off(SOCKET_EVENTS.ROOM_STATE, handler);
      resolve(state);
    };
    socket.on(SOCKET_EVENTS.ROOM_STATE, handler);
  });
}

async function createRoom(
  socket: Socket,
  name: string,
  language: string,
  maxPlayers: number,
  isPublic = true
): Promise<JoinSuccessPayload> {
  const result = await emitAck<JoinSuccessPayload>(socket, SOCKET_EVENTS.ROOM_CREATE, {
    name,
    settings: {
      maxPlayers,
      rounds: 2,
      drawTime: 60,
      wordChoices: 1,
      isPublic,
      language,
    },
  });
  assert.equal(result.ok, true, result.error);
  return result.data!;
}

async function joinRoom(socket: Socket, code: string, name: string): Promise<JoinSuccessPayload> {
  const result = await emitAck<JoinSuccessPayload>(socket, SOCKET_EVENTS.ROOM_JOIN, { code, name });
  assert.equal(result.ok, true, result.error);
  return result.data!;
}

async function quickPlay(socket: Socket, name: string, language: string): Promise<JoinSuccessPayload> {
  const result = await emitAck<JoinSuccessPayload>(socket, SOCKET_EVENTS.ROOM_QUICK_PLAY, {
    name,
    language,
  });
  assert.equal(result.ok, true, result.error);
  return result.data!;
}

async function getPublicRooms(socket: Socket): Promise<PublicRoomListing[]> {
  return new Promise((resolve) => {
    socket.emit(SOCKET_EVENTS.ROOMS_LIST, (rooms: PublicRoomListing[]) => resolve(rooms));
  });
}

async function leaveAndDisconnect(sockets: Socket[]): Promise<void> {
  for (const socket of sockets) {
    if (socket.connected) {
      await emitAck(socket, SOCKET_EVENTS.ROOM_LEAVE);
    }
  }
  for (const socket of sockets) {
    socket.disconnect();
  }
  sockets.length = 0;
}

async function run(): Promise<void> {
  const sockets: Socket[] = [];
  const connect = async () => {
    const socket = await connectClient();
    sockets.push(socket);
    return socket;
  };
  const cleanup = () => leaveAndDisconnect(sockets);

  try {
    console.log('1) Matching Play into an available public lobby...');
    const lobbyHost = await connect();
    const lobbyQuickPlayer = await connect();
    const lobby = await createRoom(lobbyHost, 'LobbyHost', 'Spanish', 6);
    const lobbyMatch = await quickPlay(lobbyQuickPlayer, 'LobbyMatch', 'Spanish');
    assert.equal(lobbyMatch.code, lobby.code);
    assert.equal(lobbyMatch.state.phase, 'LOBBY');
    assert.equal(lobbyMatch.state.players.length, 2);
    assert.equal(lobbyMatch.state.settings.isPublic, true);
    await cleanup();

    console.log('2) Falling back when the matching public room is full...');
    const fullHost = await connect();
    const fullGuest = await connect();
    const fullQuickPlayer = await connect();
    const fullRoom = await createRoom(fullHost, 'FullHost', 'French', 2);
    await joinRoom(fullGuest, fullRoom.code, 'FullGuest');
    const fullFallback = await quickPlay(fullQuickPlayer, 'FullFallback', 'French');
    assert.notEqual(fullFallback.code, fullRoom.code);
    assert.equal(fullFallback.state.settings.isPublic, true);
    assert.equal(fullFallback.state.players.length, 1);
    await cleanup();

    console.log('3) Never matching into a private room...');
    const privateHost = await connect();
    const privateQuickPlayer = await connect();
    const privateRoom = await createRoom(privateHost, 'PrivateHost', 'German', 6, false);
    const publicFallback = await quickPlay(privateQuickPlayer, 'PublicFallback', 'German');
    assert.notEqual(publicFallback.code, privateRoom.code);
    assert.equal(publicFallback.state.settings.isPublic, true);
    const listedRooms = await getPublicRooms(privateQuickPlayer);
    assert.equal(listedRooms.some((room) => room.code === privateRoom.code), false);
    await cleanup();

    console.log('4) Joining a running game without resetting its state...');
    const gameHost = await connect();
    const gameGuest = await connect();
    const gameQuickPlayer = await connect();
    const gameRoom = await createRoom(gameHost, 'GameHost', 'Italian', 6);
    await joinRoom(gameGuest, gameRoom.code, 'GameGuest');
    const chatText = 'Keep this chat during matchmaking';
    assert.equal((await emitAck(gameHost, SOCKET_EVENTS.CHAT_SEND, { text: chatText })).ok, true);
    const selectionState = waitForRoomState(gameGuest, (state) => state.phase === 'WORD_SELECTION');
    const choicesPromise = waitForEvent<{ choices: string[] }>(gameHost, SOCKET_EVENTS.GAME_WORD_CHOICES);
    assert.equal((await emitAck(gameHost, SOCKET_EVENTS.GAME_START)).ok, true);
    const [, choices] = await Promise.all([selectionState, choicesPromise]);

    const drawingState = waitForRoomState(gameGuest, (state) => state.phase === 'DRAWING');
    assert.equal(
      (await emitAck(gameHost, SOCKET_EVENTS.GAME_SELECT_WORD, { word: choices.choices[0] })).ok,
      true
    );
    const startedDrawing = await drawingState;
    assert.equal(startedDrawing.phase, 'DRAWING');

    assert.equal(
      (
        await emitAck(gameHost, SOCKET_EVENTS.DRAW_FILL, {
          id: 'matchmaking-fill',
          color: '#EF4444',
          point: { x: 0.5, y: 0.5 },
        })
      ).ok,
      true
    );
    const timerTick = await waitForEvent<{
      timer: number;
      phase: RoomStateView['phase'];
    }>(gameHost, SOCKET_EVENTS.GAME_TIMER);
    assert.equal(timerTick.phase, 'DRAWING');
    assert.ok(timerTick.timer < startedDrawing.phaseDuration);

    const gameMatch = await quickPlay(gameQuickPlayer, 'GameMatch', 'Italian');
    assert.equal(gameMatch.code, gameRoom.code);
    assert.equal(gameMatch.state.phase, 'DRAWING');
    assert.equal(gameMatch.state.currentDrawerId, startedDrawing.currentDrawerId);
    assert.ok(gameMatch.state.timer <= timerTick.timer);
    assert.ok(gameMatch.state.timer >= timerTick.timer - 2);
    assert.equal(gameMatch.canvasActions.length, 1);
    assert.equal(gameMatch.state.messages.some((message) => message.text === chatText), true);
    await cleanup();

    console.log('5) Concurrent Play requests never exceed room capacity...');
    const capacityHost = await connect();
    const capacityRoom = await createRoom(capacityHost, 'CapacityHost', 'Portuguese', 3);
    const concurrentPlayers = await Promise.all(
      Array.from({ length: 6 }, () => connect())
    );
    const concurrentMatches = await Promise.all(
      concurrentPlayers.map((socket, index) => quickPlay(socket, `Concurrent${index}`, 'Portuguese'))
    );
    const capacityCodeMatches = concurrentMatches.filter((match) => match.code === capacityRoom.code);
    assert.equal(capacityCodeMatches.length, 2, 'Only the two free player slots should be matched.');
    assert.ok(
      concurrentMatches.every((match) => match.state.settings.isPublic),
      'Quick-play must only return public rooms.'
    );
    const roomsAfterConcurrentJoin = await getPublicRooms(concurrentPlayers[0]);
    const matchedCodes = new Set([capacityRoom.code, ...concurrentMatches.map((match) => match.code)]);
    for (const room of roomsAfterConcurrentJoin.filter((entry) => matchedCodes.has(entry.code))) {
      assert.ok(room.playerCount <= room.maxPlayers, `${room.code} exceeded its capacity.`);
    }
    await cleanup();

    console.log('6) Host disconnect preserves migration and running public game lifecycle...');
    const migratingHost = await connect();
    const nextHostSocket = await connect();
    const thirdPlayer = await connect();
    const disconnectQuickPlayer = await connect();
    const migratingRoom = await createRoom(migratingHost, 'MigratingHost', 'English', 6);
    const migratingHostId = migratingRoom.playerId;
    const nextHost = await joinRoom(nextHostSocket, migratingRoom.code, 'NextHost');
    const thirdPlayerJoin = await joinRoom(thirdPlayer, migratingRoom.code, 'ThirdPlayer');

    const activeSelection = waitForRoomState(
      nextHostSocket,
      (state) => state.phase === 'WORD_SELECTION'
    );
    const activeChoices = waitForEvent<{ choices: string[] }>(
      migratingHost,
      SOCKET_EVENTS.GAME_WORD_CHOICES
    );
    assert.equal((await emitAck(migratingHost, SOCKET_EVENTS.GAME_START)).ok, true);
    await Promise.all([activeSelection, activeChoices]);

    const migratedStatePromise = waitForRoomState(
      nextHostSocket,
      (state) => state.hostId === nextHost.playerId
    );
    migratingHost.disconnect();
    const migratedState = await migratedStatePromise;
    assert.equal(migratedState.phase, 'WORD_SELECTION');
    assert.equal(migratedState.players.find((player) => player.id === migratingHostId)?.connected, false);

    const joinedAfterHostDisconnect = await quickPlay(
      disconnectQuickPlayer,
      'AfterDisconnect',
      'English'
    );
    assert.equal(joinedAfterHostDisconnect.code, migratingRoom.code);
    assert.equal(joinedAfterHostDisconnect.state.hostId, nextHost.playerId);
    assert.equal(joinedAfterHostDisconnect.state.phase, 'WORD_SELECTION');

    const reconnectingHost = await connect();
    const rejoined = await emitAck<JoinSuccessPayload>(reconnectingHost, SOCKET_EVENTS.ROOM_REJOIN, {
      code: migratingRoom.code,
      sessionToken: migratingRoom.sessionToken,
    });
    assert.equal(rejoined.ok, true, rejoined.error);
    assert.equal(rejoined.data!.state.hostId, nextHost.playerId);
    assert.equal(
      (await emitAck(reconnectingHost, SOCKET_EVENTS.ROOM_KICK_PLAYER, nextHost.playerId)).ok,
      false,
      'The disconnected original host must not retain host permissions after migration.'
    );
    assert.equal(
      (
        await emitAck(nextHostSocket, SOCKET_EVENTS.ROOM_KICK_PLAYER, thirdPlayerJoin.playerId)
      ).ok,
      true,
      'The migrated host must retain moderation permissions.'
    );
    await cleanup();

    console.log('7) Excluding completed public games from quick-play...');
    const finishedHost = await connect();
    const lastPlayer = await connect();
    const afterGameOver = await connect();
    const finishedRoom = await createRoom(finishedHost, 'FinishedHost', 'Hindi', 5);
    await joinRoom(lastPlayer, finishedRoom.code, 'LastPlayer');
    const gameOverState = waitForRoomState(lastPlayer, (state) => state.phase === 'GAME_OVER');
    const finishChoices = waitForEvent<{ choices: string[] }>(
      finishedHost,
      SOCKET_EVENTS.GAME_WORD_CHOICES
    );
    assert.equal((await emitAck(finishedHost, SOCKET_EVENTS.GAME_START)).ok, true);
    await finishChoices;
    finishedHost.disconnect();
    const endedRoom = await gameOverState;
    assert.equal(endedRoom.phase, 'GAME_OVER');

    const replacementGame = await quickPlay(afterGameOver, 'ReplacementGame', 'Hindi');
    assert.notEqual(replacementGame.code, finishedRoom.code);
    assert.equal(replacementGame.state.phase, 'LOBBY');
    assert.equal(replacementGame.state.settings.isPublic, true);
    const roomsAfterGameOver = await getPublicRooms(afterGameOver);
    assert.equal(roomsAfterGameOver.some((room) => room.code === finishedRoom.code), true);
    await cleanup();

    console.log('ALL PUBLIC MATCHMAKING E2E TESTS PASSED!');
  } finally {
    await cleanup();
  }
}

run().catch((error: unknown) => {
  console.error(error);
  process.exitCode = 1;
});
