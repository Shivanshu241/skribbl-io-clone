import express from 'express';
import http from 'http';
import path from 'path';
import { fileURLToPath } from 'url';
import { Server } from 'socket.io';
import { SOCKET_EVENTS } from './src/shared/constants';
import type { AckResult, RoomSettings } from './src/shared/types';
import { GameManager } from './server/gameManager';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const PORT = Number(process.env.PORT) || 3000;
const IS_PROD = process.env.NODE_ENV === 'production';

async function bootstrap() {
  const app = express();
  app.disable('x-powered-by');
  app.use(express.json({ limit: '16kb' }));

  // Lightweight security headers (no X-Frame-Options so embedded previews keep working)
  app.use((_req, res, next) => {
    res.setHeader('X-Content-Type-Options', 'nosniff');
    res.setHeader('Referrer-Policy', 'strict-origin-when-cross-origin');
    res.setHeader('Permissions-Policy', 'camera=(), microphone=(), geolocation=()');
    next();
  });

  const httpServer = http.createServer(app);

  const allowedOrigins = (process.env.CORS_ORIGIN || '')
    .split(',')
    .map((s) => s.trim())
    .filter(Boolean);

  const io = new Server(httpServer, {
    cors: {
      origin: allowedOrigins.length > 0 ? allowedOrigins : IS_PROD ? false : true,
      methods: ['GET', 'POST'],
    },
    maxHttpBufferSize: 100_000,
    pingInterval: 20_000,
    pingTimeout: 20_000,
    transports: ['websocket', 'polling'],
  });

  const gameManager = new GameManager(io);

  // Simple in-memory per-IP REST rate limiter for room lookup endpoints
  const restHits = new Map<string, { windowStart: number; count: number }>();
  const restCleanup = setInterval(() => {
    const cutoff = Date.now() - 60_000;
    for (const [ip, entry] of restHits.entries()) {
      if (entry.windowStart < cutoff) restHits.delete(ip);
    }
  }, 60_000);
  restCleanup.unref?.();

  const checkRestRateLimit = (req: express.Request, res: express.Response, maxPerMin = 120): boolean => {
    const ip = req.ip || req.socket.remoteAddress || 'unknown';
    const now = Date.now();
    const entry = restHits.get(ip);
    if (!entry || now - entry.windowStart >= 60_000) {
      restHits.set(ip, { windowStart: now, count: 1 });
      return true;
    }
    entry.count++;
    if (entry.count > maxPerMin) {
      res.status(429).json({ error: 'Too many requests. Please slow down.' });
      return false;
    }
    return true;
  };

  // ---------------- REST API ----------------
  app.get('/api/health', (_req, res) => {
    const stats = gameManager.getStats();
    res.json({
      status: 'ok',
      rooms: stats.roomCount,
      players: stats.playerCount,
      uptimeSeconds: Math.round(process.uptime()),
    });
  });

  app.get('/api/rooms', (req, res) => {
    if (!checkRestRateLimit(req, res)) return;
    res.json({ rooms: gameManager.getPublicRooms() });
  });

  app.get('/api/rooms/:code/exists', (req, res) => {
    if (!checkRestRateLimit(req, res, 60)) return;
    const rawCode = String(req.params.code || '');
    if (!/^[A-Za-z0-9]{4,8}$/.test(rawCode)) {
      res.status(400).json({ exists: false, error: 'Invalid room code format.' });
      return;
    }
    res.json(gameManager.checkRoomExists(rawCode));
  });

  // ---------------- Socket.IO Handlers ----------------
  io.on('connection', (socket) => {
    // Send current public rooms immediately on connect
    socket.emit(SOCKET_EVENTS.ROOMS_UPDATED, gameManager.getPublicRooms());

    socket.on(SOCKET_EVENTS.ROOMS_LIST, (cb?: (rooms: ReturnType<GameManager['getPublicRooms']>) => void) => {
      const rooms = gameManager.getPublicRooms();
      if (typeof cb === 'function') cb(rooms);
      else socket.emit(SOCKET_EVENTS.ROOMS_UPDATED, rooms);
    });

    socket.on(
      SOCKET_EVENTS.ROOM_CREATE,
      (
        payload: {
          name?: unknown;
          avatarColor?: unknown;
          avatar?: unknown;
          settings?: Partial<RoomSettings>;
        },
        cb?: (res: AckResult<unknown>) => void
      ) => {
        const result = gameManager.createRoom(socket.id, payload, (code) => socket.join(code));
        if (typeof cb === 'function') cb(result);
      }
    );

    socket.on(
      SOCKET_EVENTS.ROOM_JOIN,
      (
        payload: {
          code?: unknown;
          name?: unknown;
          avatarColor?: unknown;
          avatar?: unknown;
          sessionToken?: unknown;
          asSpectator?: unknown;
        },
        cb?: (res: AckResult<unknown>) => void
      ) => {
        const result = gameManager.joinRoom(socket.id, payload, (code) => socket.join(code));
        if (typeof cb === 'function') cb(result);
      }
    );

    socket.on(
      SOCKET_EVENTS.ROOM_QUICK_PLAY,
      (
        payload: { name?: unknown; avatarColor?: unknown; avatar?: unknown; language?: unknown },
        cb?: (res: AckResult<unknown>) => void
      ) => {
        const result = gameManager.quickPlay(socket.id, payload, (code) => socket.join(code));
        if (typeof cb === 'function') cb(result);
      }
    );

    socket.on(
      SOCKET_EVENTS.ROOM_REJOIN,
      (
        payload: { code?: unknown; sessionToken?: unknown },
        cb?: (res: AckResult<unknown>) => void
      ) => {
        const result = gameManager.rejoinRoom(socket.id, payload, (code) => socket.join(code));
        if (typeof cb === 'function') cb(result);
      }
    );

    socket.on(SOCKET_EVENTS.ROOM_LEAVE, (cb?: (res: AckResult) => void) => {
      gameManager.leaveRoom(socket.id, false, (code) => socket.leave(code));
      if (typeof cb === 'function') cb({ ok: true });
    });

    socket.on(
      SOCKET_EVENTS.ROOM_UPDATE_SETTINGS,
      (settings: Partial<RoomSettings>, cb?: (res: AckResult) => void) => {
        const result = gameManager.updateSettings(socket.id, settings);
        if (typeof cb === 'function') cb(result);
      }
    );

    socket.on(SOCKET_EVENTS.ROOM_TOGGLE_READY, (cb?: (res: AckResult) => void) => {
      const result = gameManager.toggleReady(socket.id);
      if (typeof cb === 'function') cb(result);
    });

    socket.on(
      SOCKET_EVENTS.ROOM_KICK_PLAYER,
      (targetPlayerId: unknown, cb?: (res: AckResult) => void) => {
        const result = gameManager.kickPlayer(socket.id, targetPlayerId);
        if (typeof cb === 'function') cb(result);
      }
    );

    socket.on(SOCKET_EVENTS.GAME_START, (cb?: (res: AckResult) => void) => {
      const result = gameManager.startGame(socket.id);
      if (typeof cb === 'function') cb(result);
    });

    socket.on(
      SOCKET_EVENTS.GAME_SELECT_WORD,
      (payload: { word?: unknown } | string, cb?: (res: AckResult) => void) => {
        const word = typeof payload === 'string' ? payload : payload?.word;
        const result = gameManager.selectWord(socket.id, word);
        if (typeof cb === 'function') cb(result);
      }
    );

    socket.on(SOCKET_EVENTS.GAME_PLAY_AGAIN, (cb?: (res: AckResult) => void) => {
      const result = gameManager.playAgain(socket.id);
      if (typeof cb === 'function') cb(result);
    });

    socket.on(SOCKET_EVENTS.DRAW_STROKE_START, (payload) => {
      gameManager.handleStrokeStart(socket.id, payload);
    });

    socket.on(SOCKET_EVENTS.DRAW_STROKE_POINT, (payload) => {
      gameManager.handleStrokePoint(socket.id, payload);
    });

    socket.on(SOCKET_EVENTS.DRAW_STROKE_END, (payload) => {
      gameManager.handleStrokeEnd(socket.id, payload);
    });

    socket.on(SOCKET_EVENTS.DRAW_FILL, (payload, cb?: (res: AckResult) => void) => {
      const result = gameManager.handleFill(socket.id, payload);
      if (typeof cb === 'function') cb(result);
    });

    socket.on(SOCKET_EVENTS.DRAW_UNDO, (cb?: (res: AckResult) => void) => {
      const result = gameManager.handleUndo(socket.id);
      if (typeof cb === 'function') cb(result);
    });

    socket.on(SOCKET_EVENTS.DRAW_CLEAR, (cb?: (res: AckResult) => void) => {
      const result = gameManager.handleClear(socket.id);
      if (typeof cb === 'function') cb(result);
    });

    socket.on(SOCKET_EVENTS.DRAW_REPLAY_REQUEST, (cb?: (res: AckResult<unknown>) => void) => {
      const result = gameManager.getReplay(socket.id);
      if (typeof cb === 'function') cb(result);
    });

    socket.on(
      SOCKET_EVENTS.CHAT_SEND,
      (payload: { text?: unknown } | string, cb?: (res: AckResult) => void) => {
        const text = typeof payload === 'string' ? payload : payload?.text;
        const result = gameManager.handleChat(socket.id, text);
        if (typeof cb === 'function') cb(result);
      }
    );

    socket.on(
      SOCKET_EVENTS.MOD_VOTE_KICK,
      (payload: { targetPlayerId?: unknown } | string, cb?: (res: AckResult<unknown>) => void) => {
        const targetPlayerId =
          typeof payload === 'string'
            ? payload
            : payload && typeof payload === 'object'
              ? payload.targetPlayerId
              : undefined;
        const result = gameManager.voteKick(socket.id, targetPlayerId);
        if (typeof cb === 'function') cb(result);
      }
    );

    socket.on(
      SOCKET_EVENTS.MOD_REPORT,
      (
        payload: { targetPlayerId?: unknown; reason?: unknown; details?: unknown },
        cb?: (res: AckResult) => void
      ) => {
        const result = gameManager.reportPlayer(socket.id, payload);
        if (typeof cb === 'function') cb(result);
      }
    );

    socket.on(
      SOCKET_EVENTS.MOD_TOGGLE_MUTE,
      (payload: { targetPlayerId?: unknown } | string, cb?: (res: AckResult<unknown>) => void) => {
        const targetPlayerId =
          typeof payload === 'string'
            ? payload
            : payload && typeof payload === 'object'
              ? payload.targetPlayerId
              : undefined;
        const result = gameManager.toggleMutePlayer(socket.id, targetPlayerId);
        if (typeof cb === 'function') cb(result);
      }
    );

    socket.on('disconnect', () => {
      gameManager.handleDisconnect(socket.id);
    });
  });

  // ---------------- Frontend Serving ----------------
  let viteServer: { close: () => Promise<void> } | null = null;
  if (!IS_PROD) {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true, hmr: false },
      appType: 'spa',
    });
    viteServer = vite;
    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(__dirname, 'dist');
    app.use(express.static(distDir, { dotfiles: 'ignore' }));
    app.get('*', (req, res, next) => {
      if (req.path.startsWith('/api/') || req.path.startsWith('/socket.io/')) {
        next();
        return;
      }
      res.sendFile(path.join(distDir, 'index.html'));
    });
  }

  // Generic Express error handler (prevents leaking stack traces to clients)
  app.use((err: unknown, _req: express.Request, res: express.Response, _next: express.NextFunction) => {
    if (err instanceof SyntaxError && 'status' in err && (err as { status?: number }).status === 400) {
      res.status(400).json({ error: 'Malformed JSON request body.' });
      return;
    }
    console.error('Unhandled HTTP error:', err instanceof Error ? err.message : 'Unknown error');
    res.status(500).json({ error: 'Internal server error.' });
  });

  httpServer.listen(PORT, '0.0.0.0', () => {
    console.log(`skribbl.io server listening on http://0.0.0.0:${PORT} (${IS_PROD ? 'prod' : 'dev'})`);
  });

  let shuttingDown = false;
  const handleShutdown = async () => {
    if (shuttingDown) return;
    shuttingDown = true;
    clearInterval(restCleanup);
    gameManager.shutdown();
    const forceExit = setTimeout(() => process.exit(0), 3000);
    forceExit.unref?.();
    if (viteServer) {
      await viteServer.close().catch(() => undefined);
    }
    io.close(() => {
      httpServer.close(() => process.exit(0));
    });
  };

  process.on('SIGINT', () => {
    void handleShutdown();
  });
  process.on('SIGTERM', () => {
    void handleShutdown();
  });
}

bootstrap().catch((err) => {
  console.error('Failed to start skribbl.io server:', err);
  process.exit(1);
});
