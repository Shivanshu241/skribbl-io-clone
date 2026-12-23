# skribbl.io Clone — Multiplayer Drawing & Guessing Game

A real-time, full-stack multiplayer drawing and guessing game built with React 19, TypeScript, Vite, Tailwind CSS v4, HTML5 Canvas, Node.js, Express, and Socket.IO.

All game state, room timers, word selection, hints, stroke authorization, moderation, and scoring are strictly **server-authoritative** using isolated in-memory rooms (zero paid databases or external API keys required).

---

## Key Features (Implemented)

- **Rooms, Matchmaking & Lobbies**
  - **Quick Play** public matchmaking (`room:quick-play`) grouped by word language.
  - Create **public** or **private** rooms with unique 6-character codes and shareable invite links (`/?room=CODE`).
  - Live open public room list updated in real time over Socket.IO.
  - Configurable **2–20 players**, **2–10 rounds**, **15–240s draw time**, **1–5 word choices**, **visibility**, **7 word languages**, and **custom words** (mixed or exclusive mode, hidden from non-hosts).
  - Host controls: adjust settings, **remove players in lobby and mid-game** (with rejoin blocking by socket, session token, and name in private rooms), start game (`>= 2` connected players), and trigger **Play Again** rematches.
  - Player **ready toggle** (`room:toggle-ready`) with live server-backed `{ready}/{connected} ready` indicators (informational; host can still start anytime once `>= 2` players are connected).
  - Automatic **reconnection** via session tokens (60s mid-game grace window, 12s disconnected-drawer skip timer, deterministic host migration).
- **Turn-Based Game Engine**
  - Phases: `LOBBY` → `WORD_SELECTION` → `DRAWING` → `ROUND_END` → `GAME_OVER`.
  - 15-second word selection countdown with automatic server fallback pick on expiry (and immediate skip if the drawer disconnects).
  - Turn ends early as soon as all connected guessers solve the word.
- **HTML5 Canvas & Live Drawing Sync**
  - Canonical **`800 × 600` (4:3)** logical canvas locked via `ResizeObserver` to exact 4:3 display bounds with normalized `0..1` network coordinates for pixel-accurate mouse, touch, and stylus input (`touch-action: none`).
  - Tools: **Brush (`B`)**, **Eraser (`E`)**, **Flood Fill (`G`)**, **22-color palette** (2 rows of 11), **4 brush sizes** (`4, 9, 16, 28` px), **Undo (`Ctrl/Cmd+Z`)**, **Clear**, and **Save PNG snapshot**.
  - Server verifies drawer-only authorization, validates colors against the allowlist, enforces rate limits, and stores ordered action history for late joiners and reconnects.
- **7-Language Word Banks & Smart Guessing**
  - Dedicated drawable word banks totaling **1,989 unique words**: **English** (511), **Spanish** (253), **French** (252), **German** (252), **Portuguese** (250), **Italian** (250), and **Hindi** (221 Devanagari). *(UI chrome remains in English.)*
  - Case-insensitive, trimmed, whitespace-collapsed, Unicode NFC-normalized guess matching (`matchesGuess`), Latin diacritic folding (e.g., `avion` matches `avión`), exact Devanagari matra matching for Hindi, and grapheme-safe Damerau-Levenshtein `"You're close!"` hints.
  - Secret word is **never emitted** to guessers during `WORD_SELECTION` or `DRAWING`.
  - Gradual server-scheduled letter reveals (drawer excluded), anti-spam throttling, drawer anti-leak checks, and **spoiler-safe post-guess chat** visible only to winners and the drawer.
- **Cartoon Avatars & Optional Audio**
  - Expressive inline SVG avatar creator (**15 colors × 8 eyes × 8 mouths** + randomizer + 8 clickable homepage presets with gentle idle bounce/blink).
  - Lightweight muteable Web Audio API chimes (zero external audio files).
- **Security Hardening**
  - Host `customWords` masked from non-hosts; constant-time `crypto.timingSafeEqual` session token checks; drawing/chat/join rate limits; `MAX_ROOMS: 200`; invisible/bidi character stripping; HTTP security headers; generic Express JSON/error handler; production CORS defaults to `false` (same-origin) unless `CORS_ORIGIN` is configured.

---

## Architecture Overview

```text
├── server.ts                  # Express + HTTP + Socket.IO server & Vite dev / static dist serving
├── server/
│   ├── gameManager.ts         # Authoritative rooms, timers, turn engine, scoring, security, canvas auth
│   ├── words.ts               # Language dispatcher, grapheme-safe hints, diacritic/Hindi guess matching
│   └── wordBanks.ts           # Dedicated word banks for Spanish, French, German, Portuguese, Italian, Hindi
├── src/
│   ├── shared/
│   │   ├── constants.ts       # Canvas 800×600, limits, 7 languages, 22 colors, 4 sizes, Socket.IO events
│   │   └── types.ts           # Shared TypeScript contracts (client & server)
│   ├── lib/
│   │   ├── socket.ts          # Singleton Socket.IO client & sessionStorage/localStorage helpers
│   │   ├── canvas.ts          # Stroke replay renderer & scanline flood fill
│   │   ├── clipboard.ts       # Clipboard API with legacy textarea fallback
│   │   └── sound.ts           # Synthesized Web Audio API effects
│   ├── components/
│   │   ├── HomePage.tsx       # Animated skribbl.io logo, avatar presets, Quick Play/Private/Code join, About/What's New
│   │   ├── HowToPlay.tsx      # 6-step connected animated inline SVG guide (APPLE round walkthrough)
│   │   ├── AvatarSelector.tsx # CartoonAvatar renderer & customizer
│   │   ├── Lobby.tsx          # 2-column lobby, player grid, ready status, kick, invite code/link bar
│   │   ├── RoomSettings.tsx   # Host game settings, custom words & Start! controls
│   │   ├── GameLayout.tsx     # Top strip, server-driven timer bar, word/hint pill, 3-column arena
│   │   ├── PlayerList.tsx     # Ranked players, leader/drawer/guessed badges & host mid-game kick
│   │   ├── DrawingCanvas.tsx  # 4:3 ResizeObserver HTML5 canvas & Pointer Events sync
│   │   ├── DrawingToolbar.tsx # 22-swatch palette, Brush/Eraser/Fill, 4 sizes, Undo/Clear/Save PNG
│   │   ├── ChatPanel.tsx      # Spoiler-safe chat & color-coded guess notifications
│   │   ├── WordSelection.tsx  # Drawer-only word choices & waiting overlay
│   │   ├── RoundSummary.tsx   # Word reveal & per-turn score deltas
│   │   └── Leaderboard.tsx    # Gold/silver/bronze Game Over podium & Play Again controls
│   ├── App.tsx                # Root Socket.IO lifecycle & view orchestration
│   ├── main.tsx
│   └── index.css              # Tailwind CSS v4, blue doodle wallpaper & reduced-motion animations
├── tests/
│   ├── e2e-socket.ts          # 11 multi-client Socket.IO assertions
│   ├── e2e-languages.ts       # 7-language word bank, Unicode/Hindi & customWords tests
│   ├── e2e-game-logic.ts      # 5 suites: fill/clear, chat security, kick/host migration, 15s timer, 2-round replay
│   ├── e2e-edge-cases.ts      # 4 parallel real-timer suites: word auto-pick & disconnected-drawer skip
│   └── e2e-security.ts        # 6 sections: headers, customWords secrecy, tokens, spoofing, rate limits
├── Dockerfile                 # Multi-stage Node 22 Alpine container (exec-form CMD)
├── .dockerignore
└── .env.example               # Optional PORT, NODE_ENV, CORS_ORIGIN, APP_URL
```

---

## Game State Machine

| Phase | Duration | Allowed Actions |
| --- | --- | --- |
| `LOBBY` | Unlimited | Join/leave, toggle ready, host edits settings / kicks / starts game (`>= 2` connected players) |
| `WORD_SELECTION` | 15s (server auto-picks) | Only active drawer receives `game:word-choices` privately and emits `game:select-word` |
| `DRAWING` | 15–240s (configurable) | Drawer draws/fills/undoes/clears; guessers submit words in chat; hints unlock gradually |
| `ROUND_END` | 5s | Reveals secret word and per-turn point deltas; advances to next drawer/round |
| `GAME_OVER` | Unlimited | Shows final ranked standings; host can emit `game:play-again` to reset back to `LOBBY` |

---

## Scoring Formula (Server-Authoritative)

- **Guessers** (first exact match per turn only; duplicate scoring strictly blocked):
  - `points = Math.round(100 + 350 * (timeLeft / drawTime)) + orderBonus`
  - `orderBonus`: `1st = +100`, `2nd = +50`, `3rd = +25`, `4th+ = 0`.
- **Drawer** (awarded when turn ends if at least one guesser solved the word):
  - `drawerPoints = Math.round(120 + 260 * (guessedCount / eligibleCount))`

---

## Socket.IO Events

### Client → Server
`rooms:list`, `room:create`, `room:join`, `room:quick-play`, `room:rejoin`, `room:leave`, `room:update-settings`, `room:toggle-ready`, `room:kick-player`, `game:start`, `game:select-word`, `game:play-again`, `draw:stroke-start`, `draw:stroke-point`, `draw:stroke-end`, `draw:fill`, `draw:undo`, `draw:clear`, `chat:send`

### Server → Client
`rooms:updated`, `room:state`, `room:kicked`, `game:word-choices` *(drawer only)*, `game:secret-word` *(drawer only)*, `game:timer`, `game:hint`, `game:turn-end`, `game:over`, `draw:sync`, `draw:stroke-started`, `draw:stroke-points`, `draw:stroke-ended`, `draw:filled`, `draw:cleared`, `chat:message`, `guess:feedback` *(sender only)*

---

## REST Endpoints

- `GET /api/health` — Returns `{ status: "ok", rooms, players, uptimeSeconds }`.
- `GET /api/rooms` — Returns active public rooms (rate-limited).
- `GET /api/rooms/:code/exists` — Validates code format and checks existence/capacity (rate-limited).

---

## Environment Variables

| Variable | Default | Description |
| --- | --- | --- |
| `PORT` | `3000` | HTTP + Socket.IO listening port |
| `NODE_ENV` | `development` | Set to `production` to serve built `dist/` static assets |
| `CORS_ORIGIN` | Same-origin (`false` in prod; reflected in dev) | Optional comma-separated allowed origins for cross-origin Socket.IO |
| `APP_URL` | — | Optional public URL injected by hosting platform |

---

## Local Development & Verification

```bash
# 1. Install dependencies
npm install

# 2. Start full-stack server (Express + Socket.IO + Vite) on http://localhost:3000
npm run dev

# 3. Type-check
npm run lint

# 4. Build & run production server
npm run build
NODE_ENV=production npm start

# 5. Run automated E2E suites (with server running on port 3000)
npx tsx tests/e2e-socket.ts
npx tsx tests/e2e-languages.ts
npx tsx tests/e2e-security.ts
npx tsx tests/e2e-game-logic.ts
npx tsx tests/e2e-edge-cases.ts
```

## Homepage Information Layout

The homepage uses a responsive official-style information grid below the play panel:

- Desktop (`lg` and wider): About, News, and a compact six-page How to Play carousel in three columns.
- Tablet: About and News in two columns, with How to Play spanning the lower row.
- Mobile: About, News, and How to Play stack vertically.

The How to Play carousel preserves all six illustrated scenes and their existing animations. It includes previous/next controls and page indicators.

## Render Deployment

The repository includes `render.yaml` for a single Web Service deployment:

1. Push this branch to GitHub.
2. In Render, choose **New + > Blueprint** and select the repository.
3. Confirm the generated Web Service.
4. Leave `CORS_ORIGIN` empty when the frontend and Socket.IO backend are served from the same Render URL.
5. Set `APP_URL` to the final Render URL after the first deployment.
6. Verify `https://YOUR-SERVICE.onrender.com/api/health`.

Render settings:

- Build command: `npm install --no-package-lock --ignore-scripts && npm run build`
- Start command: `npm start`
- Health check: `/api/health`
- Required runtime: Node.js 20 or 22

The current in-memory room implementation is intended for a single Render Web Service instance. It does not survive restarts or horizontally scale across replicas.

### Docker Build & Run (Unverified inside sandbox container)

```bash
docker build -t skribbl-clone .
docker run --rm -p 3000:3000 -e NODE_ENV=production skribbl-clone
```

---

## Known Limitations & Optional Backlog

- **Single-instance in-memory state:** Rooms, timers, scores, and canvas histories live inside `GameManager`'s in-memory `Map` and reset on server restart. Multi-instance horizontal scaling requires sticky sessions + `@socket.io/redis-adapter` + shared state storage.
- **Hindi input:** Requires Devanagari script (no Latin transliteration).
- **UI language:** Chrome labels remain English; the language selector controls the word bank and public matchmaking pool.
- **Not yet implemented (optional/bonus backlog):** Word categories, alternate game modes (blind/team/relay), read-only spectator mode, vote-kick/report/mute-user moderation, and time-lapse drawing replay export.
