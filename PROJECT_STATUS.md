# PROJECT_STATUS.md — Full Project Audit

> **Audit date:** 2026-12-22  
> **Scope:** Read-only inspection of the existing codebase, TypeScript check (`npm run lint`), and live Socket.IO E2E verification (`tests/e2e-socket.ts` against `http://127.0.0.1:3000`).  
> **Important note on verification:** Headless browser automation (Chromium / Playwright) is **not installed** in this container. Backend/protocol behavior verified via `tsc --noEmit`, `curl`, and `tests/e2e-socket.ts` is marked **Fully implemented and verified**. Frontend UI features implemented in source code without a live browser render/click test are marked **Implemented but not verified** for complete accuracy.

---

## Summary Status Overview

| Status | Meaning |
| --- | --- |
| **Fully implemented and verified** | Code exists and was executed/verified in this session (`tsc`, REST, or multi-client Socket.IO test). |
| **Implemented but not verified** | Complete code exists and compiles cleanly, but has not been visually or interactively verified in a real browser / full timer run. |
| **Partially implemented** | Core feature works, with notable missing depth, edge-case coverage, or incomplete data (e.g., UI options not backed by full datasets). |
| **Missing** | Not present in the codebase. |
| **Broken** | Fails compilation, crashes at runtime, or produces wrong behavior. |

---

## 31-Point Feature Audit

| # | Feature | Status | Evidence & Exact Notes |
| --- | --- | --- | --- |
| 1 | React frontend & TypeScript architecture | **Fully implemented and verified** | React 19 + Vite 8 + TypeScript 7 (`npm run lint` / `tsc --noEmit` exits `0`). Clean modular layout under `src/components/`, `src/lib/`, `src/shared/`. |
| 2 | Existing home page (`HomePage.tsx`) | **Implemented but not verified** | Playful InkGuess homepage with hand-drawn zigzag colorful logo + original inline SVG pencil illustration, richer blue doodle wallpaper, clickable 8-avatar showcase row, enhanced name/language inputs, prominent green **Play!** and blue **Create Private Room** buttons, always-visible room-code join bar, open public rooms, and About/News/How to play cards. Compiles cleanly; visual browser render of the redesigned homepage has not yet been screenshot-checked in this container. |
| 3 | Player name and avatar selection (`AvatarSelector.tsx`) | **Implemented but not verified** | Nickname validation (2–20 chars) + 15 colors, 8 eyes, 8 mouths, labeled Eyes/Mouth/Color arrow rows with live counters, non-overlapping top-row **Random** dice button, soft pedestal preview, and subtle volume shading on `CartoonAvatar`. Saved to `localStorage`; backend sanitization and sync verified over Socket.IO. |
| 4 | Play functionality (quick-play public matchmaking) | **Fully implemented and verified** | `HomePage` **Play!** emits `room:quick-play`. Server matches an open public room with the same language (lobby first) or creates one automatically. Verified in live two-client Socket.IO run. |
| 5 | Create Private Room functionality | **Fully implemented and verified** | `HomePage` **Create Private Room** emits `room:create` with `isPublic: false` and selected language. Verified room isolation and creation over Socket.IO. |
| 6 | Join Room functionality | **Fully implemented and verified** | `room:join` validates room existence, player name length, and room capacity (`maxPlayers`). Verified invalid code and full-room rejection in `tests/e2e-socket.ts`. |
| 7 | Room code and invitation link | **Partially implemented** | Server generates collision-free 6-char codes and client reads `?room=CODE` on load, with copy buttons in `Lobby` and `GameLayout`. Code generation verified; clipboard copy & URL deep-link flow not yet browser-verified. |
| 8 | Lobby and player list (`Lobby.tsx`) | **Implemented but not verified** | Two-column skribbl.io lobby with `RoomSettings`, player grid (avatars, host crown, ready status, kick button), lobby chat, and Invite Friends bar. Real-time Socket.IO room state verified; browser UI not yet visually checked. |
| 9 | Host controls (`RoomSettings.tsx`, `Lobby.tsx`) | **Fully implemented and verified** *(backend/socket)* | Server enforces host-only `room:update-settings`, `room:kick-player`, `game:start`, and `game:play-again`. Host-only `game:start`, `room:update-settings`, `room:kick-player` (with rejoin blocks), deterministic host migration, and `game:play-again` are all verified over live Socket.IO. |
| 10 | Node.js and Express backend (`server.ts`) | **Fully implemented and verified** | Express 4 + `http.createServer` serving `/api/health`, `/api/rooms`, `/api/rooms/:code/exists`, Socket.IO, and Vite middleware (dev) / `dist/` (prod). Health check returned HTTP 200 `{ status: "ok" }`. |
| 11 | Socket.IO / WebSocket implementation | **Fully implemented and verified** | `socket.io` + `socket.io-client` `^4.8.4` attached to the same HTTP server on port 3000 with WebSocket + polling fallback and reconnection config. Verified with concurrent clients. |
| 12 | Real multiplayer synchronization | **Fully implemented and verified** | Server-authoritative state broadcast (`room:state`) keeps players, phase, scores, chat, timer, hints, and canvas synced across clients. Verified with multi-client Socket.IO test suites. |
| 13 | Game room management | **Fully implemented and verified** | Isolated `Map<string, InternalRoom>` in `server/gameManager.ts` with empty-room cleanup, 60s mid-game / 8s lobby reconnect grace window, kicked-player rejoin blocking, and deterministic host migration. |
| 14 | Game state management | **Fully implemented and verified** | Clean 5-phase state machine: `LOBBY` → `WORD_SELECTION` → `DRAWING` → `ROUND_END` → `GAME_OVER`. All transitions verified end-to-end in live Socket.IO tests. |
| 15 | Round and turn system | **Fully implemented and verified** *(backend/socket)* | Full 2-player, 2-round (4-turn) progression verified through `GAME_OVER` and `game:play-again` reset + immediate replay in `tests/e2e-game-logic.ts`. |
| 16 | Word selection (`WordSelection.tsx`) | **Fully implemented and verified** *(backend/socket)* | 1–5 choices sent privately only to the drawer; 15s auto-pick timeout verified live in `tests/e2e-edge-cases.ts`; non-drawer selection rejected. **All 7 UI languages** (`English`, `Spanish`, `French`, `German`, `Portuguese`, `Italian`, `Hindi`) have dedicated drawable word banks connected to `room.settings.language`, plus working custom words (mixed or exclusive) and safe fallback for unsupported/empty languages. Verified via `tests/e2e-languages.ts`. *(UI clicks not yet browser-verified.)* |
| 17 | Secret word protection | **Fully implemented and verified** | `RoomStateView` never includes `secretWord`; `game:word-choices` and `game:secret-word` emit strictly to the drawer's socket; drawer typing the secret word in chat is blocked. Verified in `tests/e2e-socket.ts`. |
| 18 | HTML5 Canvas drawing (`DrawingCanvas.tsx`, `src/lib/canvas.ts`) | **Implemented but not verified** | Canonical `800×600` (4:3) canvas using Pointer Events (`setPointerCapture`, `touch-action: none`) for mouse/touch/stylus, stroke replay, and scanline flood fill. Compiles cleanly; real mouse/touch drawing has not been browser-verified. |
| 19 | Real-time drawing synchronization | **Fully implemented and verified** | Normalized `0..1` coordinates, batched point streaming (`draw:stroke-start`, `draw:stroke-point`, `draw:stroke-end`), drawer-only authorization, server-stored action history. Start/points/undo/non-drawer rejection verified in `tests/e2e-socket.ts`. |
| 20 | Brush and color palette (`DrawingToolbar.tsx`) | **Implemented but not verified** | Classic 2-row 22-swatch palette + active color preview + Brush (`B`) and Flood Fill (`G`) tools, color allowlist validated on the server. Not yet browser-verified. |
| 21 | Brush size and eraser | **Implemented but not verified** | 4 brush size presets (`4, 9, 16, 28` px) and Eraser (`E`) tool that draws `#FFFFFF` and is validated on the server. Not yet browser-verified. |
| 22 | Undo and clear canvas | **Fully implemented and verified** *(backend/socket)* | Server enforces drawer-only `draw:undo`, `draw:fill`, and `draw:clear`, sanitizes fill colors, deduplicates action IDs, preserves strict order, resets canvas between turns, and syncs all clients. Verified in `tests/e2e-socket.ts` & `tests/e2e-game-logic.ts`. |
| 23 | Chat and guessing system (`ChatPanel.tsx`) | **Fully implemented and verified** | Normal chat, anti-spam throttle (250ms), guess detection, correct-guess banner, private close-guess alert, spoiler-safe post-guess chat (`guessed_chat`), anti-spoofing, and compact/spaced drawer anti-leak checks verified in `tests/e2e-socket.ts` & `tests/e2e-game-logic.ts`. |
| 24 | Server-side word validation | **Fully implemented and verified** | Case-insensitive, trimmed, whitespace-collapsed, Unicode NFC-normalized matching (`matchesGuess`), Latin diacritic folding (e.g., `avion` matches `avión`, `binoculo` matches `binóculo`), exact Devanagari matra matching for Hindi, and grapheme-aware Damerau-Levenshtein `isCloseGuess` helper (handles adjacent swaps like `avoin` vs `avión`). Verified in `tests/e2e-socket.ts` and `tests/e2e-languages.ts`. |
| 25 | Server-side scoring | **Fully implemented and verified** | Time-weighted guesser points + early-guess bonus (`+100 / +50 / +25`), drawer bonus proportional to connected/guessed players, deterministic tie-breaking, and strict duplicate-scoring prevention. Verified in `tests/e2e-socket.ts` & `tests/e2e-game-logic.ts`. |
| 26 | Timer and hints | **Fully implemented and verified** *(backend/socket)* | Server-owned `setInterval` tickers fenced with `timerGeneration`, tracked `drawerSkipTimer` cleanup, independent multi-room countdowns, real 15s timeout expiry, synchronized gradual hints (drawer excluded), and per-turn hint reset verified in `tests/e2e-game-logic.ts`. |
| 27 | Round end and game over (`RoundSummary.tsx`) | **Fully implemented and verified** *(backend/socket)* | Both `all_guessed` and `timeout` `ROUND_END` summaries, full 2-round `GAME_OVER` transition with `"Game over!"` message, non-host replay rejection, and host `game:play-again` reset + immediate replay verified in `tests/e2e-game-logic.ts`. |
| 28 | Final leaderboard and winner (`Leaderboard.tsx`) | **Implemented but not verified** *(UI)* | Server-computed sorted `winners` list and `GAME_OVER` payload are **verified** over Socket.IO; browser visual rendering of podium/table still requires live browser QA. |
| 29 | Multiple independent rooms | **Fully implemented and verified** | Verified distinct room creation and isolation in `tests/e2e-socket.ts`; room broadcasts target `io.to(room.code)` only. |
| 30 | Responsive design | **Implemented but not verified** | Responsive Tailwind breakpoints across `HomePage`, `Lobby`, and `GameLayout` (3-column desktop → stacked mobile order with canvas prioritized first, `touch-action: none`). Not yet visually verified on real mobile/tablet viewports. |
| 31 | Deployment readiness | **Fully implemented and verified** *(single-instance)* | `package.json` has `build` (`vite build`) and `start` (`node --import tsx server.ts`), `tsx` moved to runtime `dependencies`, unused `@google/genai` removed (`bun audit`: 0 vulnerabilities across 236 packages), `Dockerfile` + `.dockerignore` added, `.env.example` updated, and `NODE_ENV=production` smoke test + graceful `SIGTERM` (`code 0`) passed. Horizontal multi-instance scaling still requires Redis/shared adapter (documented in `DEPLOYMENT_READINESS_REPORT.md`). |

---

## Current Project Architecture

```text
Browser (React 19 + TypeScript + Tailwind CSS v4 + HTML5 Canvas)
   │
   ├── HTTP REST (/api/health, /api/rooms, /api/rooms/:code/exists)
   └── Socket.IO (WebSocket + polling fallback, same port 3000)
          │
          ▼
Node.js + Express Server (server.ts)
   ├── Dev:  Vite middleware (HMR disabled)
   ├── Prod: Static dist/ + SPA fallback
   └── GameManager (server/gameManager.ts)
          ├── Isolated in-memory rooms: Map<roomCode, InternalRoom>
          ├── Server-authoritative state machine & 1s room timers
          ├── Session-token reconnection (60s mid-game / 8s lobby grace)
          ├── Word bank & hint masking (server/words.ts)
          └── Canvas action history & drawer-only authorization
```

---

## Existing File Inventory

### Root & Config
- `package.json` — Scripts (`dev`, `build`, `start`, `preview`, `clean`, `lint`) and dependencies.
- `server.ts` (242 lines) — Express + HTTP + Socket.IO server entry point.
- `index.html` — Metadata (`InkGuess`) and Google Fonts (`Fredoka`, `Nunito`, `JetBrains Mono`).
- `vite.config.ts` — Vite + React + Tailwind v4 plugin config.
- `tsconfig.json` — TypeScript configuration.
- `metadata.json` — App metadata *(note: still says `"name": "InkGuess"` — cosmetic mismatch with `skribbl.io` UI)*.
- `.env.example` — Template env vars (`GEMINI_API_KEY`, `APP_URL`).
- `README.md` — Architecture, Socket.IO events, scoring, dev commands, and free deploy docs.
- `bun.lock` — Dependency lockfile.

### Backend (`server/`)
- `server/gameManager.ts` — Authoritative room manager, matchmaking, turn engine, timers, hints, canvas sync, scoring, anti-cheat, chat spoiler filtering, and reconnection.
- `server/words.ts` — Multi-language word selection dispatcher, Unicode/grapheme-safe hint masking, accent-folding Latin guess matcher, exact Hindi matcher, and Damerau-Levenshtein close-guess helper.
- `server/wordBanks.ts` — Dedicated drawable word banks for `Spanish`, `French`, `German`, `Portuguese`, `Italian`, and `Hindi` (Devanagari).

### Shared (`src/shared/`)
- `src/shared/constants.ts` (151 lines) — Canvas dimensions (`800×600`), room limits, languages, default settings, 15 avatar colors, 22-swatch palette, 4 brush sizes, Socket.IO event constants.
- `src/shared/types.ts` (148 lines) — Shared TypeScript interfaces for phases, settings, avatars, players, strokes, chat, summaries, rooms, and ack payloads.

### Frontend (`src/`)
- `src/main.tsx` (5 lines) — React root mount.
- `src/index.css` — Tailwind v4, classic skribbl.io light-blue doodle wallpaper (`.skribbl-bg`), button/panel utility classes.
- `src/App.tsx` (543 lines) — Socket.IO lifecycle, session reconnection, URL `?room=CODE` sync, sound trigger wiring, toast notifications, and view switching (`HomePage` / `Lobby` / `GameLayout`).
- `src/lib/socket.ts` (118 lines) — Singleton Socket.IO client + `sessionStorage`/`localStorage` helpers.
- `src/lib/canvas.ts` (189 lines) — Canvas surface clearing, segment/stroke rendering, scanline flood fill, full-history replay.
- `src/lib/sound.ts` (86 lines) — Synthesized Web Audio API chimes (muteable).

### Frontend Components (`src/components/`)
- `HomePage.tsx` (330 lines)
- `AvatarSelector.tsx` (291 lines — exports `CartoonAvatar` & `AvatarSelector`)
- `RoomSettings.tsx` (219 lines)
- `Lobby.tsx` (248 lines)
- `GameLayout.tsx` (296 lines)
- `PlayerList.tsx` (85 lines)
- `DrawingCanvas.tsx` (366 lines)
- `DrawingToolbar.tsx` (195 lines)
- `ChatPanel.tsx` (154 lines)
- `WordSelection.tsx` (62 lines)
- `RoundSummary.tsx` (61 lines)
- `Leaderboard.tsx` (145 lines)

### Tests (`tests/`)
- `tests/e2e-socket.ts` — 11 automated multi-client Socket.IO assertions.
- `tests/e2e-languages.ts` — Unit + live Socket.IO verification across all 7 languages, Unicode/accent matching, Hindi Devanagari graphemes, custom words override, and unsupported language fallback.
- `tests/e2e-game-logic.ts` — 5 live Socket.IO suites (`draw:fill`/`clear`, chat security, kick/host migration, real 15s timer + gradual hints, full 2-round `GAME_OVER` + `game:play-again`).
- `tests/e2e-edge-cases.ts` — 4 parallel real-timer live Socket.IO suites (15s `WORD_SELECTION` auto-pick + secrecy, 12s disconnected-drawer skip, reconnect cancels stale skip timer, `WORD_SELECTION` expiry with disconnected drawer).
- `tests/e2e-security.ts` — 6-section live HTTP + Socket.IO security regression suite (`customWords` isolation, host privileges, invalid tokens, kicked-player blocks, malformed payloads, drawer word-leak bypasses, chat spoofing/sanitization, draw rate limit, join flood limit).

---

## Existing Dependencies (`package.json`)

**Runtime dependencies:**
- `react` (`^19.0.1`), `react-dom` (`^19.0.1`)
- `socket.io` (`^4.8.4`), `socket.io-client` (`^4.8.4`)
- `express` (`^4.21.2`)
- `lucide-react` (`^0.546.0`)
- `vite` (`^8.3.0`), `@vitejs/plugin-react` (`^6.1.1`), `@tailwindcss/vite` (`^4.3.3`)
- `dotenv` (`^17.2.3`)
- `tsx` (`^4.21.0`) *(moved to runtime dependencies so `--omit=dev` production starts work)*

**Dev dependencies:**
- `typescript` (`^7.0.2`), `esbuild` (`^0.25.0`)
- `tailwindcss` (`^4.3.3`), `autoprefixer` (`^10.4.21`)
- `@types/node` (`^22.14.0`), `@types/express` (`^4.17.21`), `@types/react` (`^19.3.0`), `@types/react-dom` (`^19.3.0`)

---

## Existing Socket.IO Events

### Client → Server
`rooms:list`, `room:create`, `room:join`, `room:quick-play`, `room:rejoin`, `room:leave`, `room:update-settings`, `room:toggle-ready`, `room:kick-player`, `game:start`, `game:select-word`, `game:play-again`, `draw:stroke-start`, `draw:stroke-point`, `draw:stroke-end`, `draw:fill`, `draw:undo`, `draw:clear`, `chat:send`

### Server → Client
`rooms:updated`, `room:state`, `room:kicked`, `game:word-choices` *(drawer only)*, `game:secret-word` *(drawer only)*, `game:timer`, `game:hint`, `game:turn-end`, `game:over`, `draw:sync`, `draw:stroke-started`, `draw:stroke-points`, `draw:stroke-ended`, `draw:filled`, `draw:undone` *(defined in constants, currently unused — server uses `draw:sync`)*, `draw:cleared`, `chat:message`, `guess:feedback` *(sender only)*

---

## Missing Functionality, Gaps & Technical Debt

1. **Automated lifecycle & edge-case coverage (resolved in Phases 4–5)**: Gradual letter hints, real 15s `DRAWING` timeout, full 2-round `GAME_OVER` + `game:play-again`, `draw:clear`/`draw:fill`, `room:kick-player`/host migration, spoiler-safe `guessed_chat`, 15s `WORD_SELECTION` auto-pick timeout, and 12s disconnected-drawer turn skip are now automated and passing (`tests/e2e-game-logic.ts`, `tests/e2e-edge-cases.ts`).
2. **No in-container visual browser check**: Chromium/Playwright/Puppeteer is unavailable in this container, so Home, Lobby, Game, Canvas drawing, Toolbar, Word Selection, Round Summary, Leaderboard, and Mobile responsive layouts still require manual browser QA.
3. **Minor server housekeeping (`server/gameManager.ts`)**:
   - `drawerSkipTimer` is now tracked and cleared on `clearRoomTimer()`, `rejoinRoom()`, and `shutdown()`, and `eligibleCount` filters to `p.connected || p.hasGuessed` (fixed in Phases 4–5).
   - `lastActionAt` field on `InternalPlayer` (line 59) is unused — drawing stroke rate-limiting could be added.
   - `SOCKET_EVENTS.DRAW_UNDONE` and `ROOM_ERROR` are defined in constants but unused (server emits `draw:sync` and uses ack callbacks instead).
   - `server.ts` logs still say `"InkGuess server..."` and `metadata.json` still has `"name": "InkGuess"`.
4. **Deployment polish**:
   - No `NODE_ENV=production npm start` smoke check has been executed yet.
   - No `Dockerfile` or `render.yaml` deployment blueprint committed yet.
   - `.env.example` lists template `GEMINI_API_KEY` (unused by this app) and does not list `PORT`, `NODE_ENV`, or `CORS_ORIGIN`.

---

## Multi-Language Word Bank Update (2026-12-22)

### Files Changed
- **Added** `server/wordBanks.ts` — Dedicated drawable word lists for `Spanish`, `French`, `German`, `Portuguese`, `Italian`, and `Hindi`.
- **Updated** `server/words.ts` — Added `WORD_BANKS`, `resolveLanguage()`, `getWordBankForLanguage()`, `splitGraphemes()` (via `Intl.Segmenter` so Devanagari syllables stay intact in hints), `normalizeForComparison()` (Latin diacritic folding while keeping Devanagari matras exact), `matchesGuess()`, `containsSecretWord()`, empty-bank fallback, and Damerau-Levenshtein adjacent-swap support in `levenshteinDistance()`.
- **Updated** `server/gameManager.ts` — Passed `room.settings.language` to `pickWordChoices()` and switched exact-guess, drawer anti-leak, and close-guess checks to `matchesGuess()`, `containsSecretWord()`, and `isCloseGuess()`.
- **Added** `tests/e2e-languages.ts` — Unit and live Socket.IO E2E checks across all 7 languages.
- **Updated** `PROJECT_STATUS.md` — Recorded findings and verified test results.

### Languages Supported & Verified
| Language | Unique Words | Word Selection (Live Socket.IO) | Secret Protection (Live) | Guess Validation (Live) |
| --- | --- | --- | --- | --- |
| English | 511 | PASS (picked `"pear"`) | PASS | PASS |
| Spanish | 253 | PASS (picked `"oso"`) | PASS | PASS (plus unit checks for `avión`/`avion` & `avoin`) |
| French | 252 | PASS (picked `"perroquet"`) | PASS | PASS (plus unit check for `café`/`cafe`) |
| German | 252 | PASS (picked `"stern"`) | PASS | PASS (plus unit check for `könig`/`konig`) |
| Portuguese | 250 | PASS (picked `"binóculo"`) | PASS | PASS (matched unaccented `"BINOCULO"`) |
| Italian | 250 | PASS (picked `"maschera"`) | PASS | PASS (plus unit check for `falò`/`falo`) |
| Hindi | 221 | PASS (picked `"कंगन"`) | PASS | PASS (exact Devanagari + unit check for `किताब` graphemes `'कि _ _'`) |

### Tests Executed & Results
- `npm run lint` (`tsc --noEmit`) — **PASS** (0 errors)
- `vite build` (`compile_applet`) — **PASS**
- `npx tsx tests/e2e-socket.ts` — **PASS (11/11 assertions)**
- `npx tsx tests/e2e-languages.ts` — **PASS** (all unit checks, all 7 live Socket.IO language rounds, unsupported language fallback to `English`, and French `customWords` exclusive mode)

### Remaining Language Limitations
- **English/Latin transliteration for Hindi is not enabled** (Hindi guesses require Devanagari script, e.g., `कंगन`).
- **UI labels remain in English** — the language selector changes the game word bank and matchmaking room language, not interface chrome translations.
- **No native-speaker editorial review** was performed; words are everyday concrete drawable nouns and occasional regional synonyms may be worth expanding later.
- **Visual rendering of Devanagari hints** in the browser (`GameLayout.tsx`) has not yet been screenshot-verified (Chromium/Playwright unavailable in this container).

---

## Frontend Visual & Interactive Quality Audit (2026-12-22)

### Components & Files Inspected
All 12 components in `src/components/` plus supporting frontend entry files were inspected end-to-end:
- **Home & Entry**: `HomePage.tsx` (player name input, language selection, Play!, Create Private Room, join code input, open public rooms, info cards), `AvatarSelector.tsx` (avatar customizer + `CartoonAvatar` SVG renderer)
- **Lobby**: `Lobby.tsx` (player grid, host controls, ready toggle, invite code/link bar, lobby chat), `RoomSettings.tsx` (players, language, draw time, rounds, word count, visibility, custom words, Start!)
- **Gameplay Arena**: `GameLayout.tsx` (top header, timer, round indicator, word blanks / secret word, mute toggle, 3-column grid), `PlayerList.tsx` (ranked list, drawing/guessed indicators, host crown), `DrawingCanvas.tsx` (HTML5 canvas, pointer capture, normalized coords, keyboard shortcuts, PNG export), `DrawingToolbar.tsx` (22-swatch palette, Brush/Eraser/Fill, 4 brush sizes, Undo/Clear/Save), `ChatPanel.tsx` (chat/guess feed, spoiler-safe post-guess channel, input + send)
- **Phase Overlays**: `WordSelection.tsx`, `RoundSummary.tsx`, `Leaderboard.tsx`
- **Shell & Helpers**: `src/App.tsx`, `src/index.css`, `index.html`, `src/lib/canvas.ts`, `src/lib/socket.ts`, new `src/lib/clipboard.ts`

### Visual & Interactive Issues Found
1. **Canvas pointer coordinate mismatch & invisible letterbox bounds (`DrawingCanvas.tsx`)** — **Critical**: `<canvas>` used `w-full h-full aspect-[4/3] object-contain`. Whenever the canvas frame wasn't strictly 4:3 (which happens on `1920x1080`, `1366x768`, `768x1024`, and `390x844`), `getBoundingClientRect()` returned the stretched element box instead of the letterboxed 4:3 bitmap, shifting strokes and flood-fill clicks away from the pointer.
2. **Mobile `390px` word-hint truncation (`GameLayout.tsx`)** — **High**: Timer + `Round 1 of 3` + mute button left only ~`129px` in the single-row header on `390px` phones, truncating word blanks (e.g., `_ _ _ _ _ _ _`) with `...`.
3. **Unscrollable / clipping mobile overlays (`WordSelection.tsx`, `RoundSummary.tsx`, `Leaderboard.tsx`)** — **High**: Inside a `~277px`-tall 4:3 canvas overlay on `390px` mobile, `RoundSummary` and `WordSelection` (with up to 5 word choices) lacked outer `max-h-full overflow-y-auto`, and `Leaderboard`'s podium bars pushed past the visible fold.
4. **Custom words blur-only sync race (`RoomSettings.tsx`)** — **High**: Edits in the custom words textarea only emitted on `onBlur`, creating a race if the host edited words and immediately clicked **Start!**.
5. **Silent clipboard copy failures & missing fallback (`Lobby.tsx`, `GameLayout.tsx`)** — **Medium**: `navigator.clipboard.writeText()` errors inside sandboxed iframes or non-HTTPS origins were silently swallowed.
6. **Stale queued canvas actions on leave/kick (`App.tsx`)** — **Medium**: `pendingCanvasSyncRef.current` was not cleared in `handleLeaveRoom` or `onRoomKicked`.
7. **Mobile crowding & accessibility polish (`HomePage.tsx`, `AvatarSelector.tsx`, `DrawingToolbar.tsx`, `ChatPanel.tsx`, `PlayerList.tsx`, `index.html`)** — **Low/Medium**: Tight `390px` open public rooms rows, `min-w-0` missing on some flex/grid inputs (`HomePage`, `Lobby` invite input), small `28px` avatar cycling buttons, missing `aria-pressed` states on toolbar buttons & eraser preview icon, missing `role="log"` / `aria-live="polite"` on chat feed, missing `title` tooltip on truncated player names, and `maximum-scale=1.0, user-scalable=no` blocking mobile pinch-zoom in `index.html`.

### Fixes Implemented
- **Added `src/lib/clipboard.ts`** — `copyTextToClipboard()` using the Clipboard API with a legacy hidden-textarea `execCommand('copy')` fallback.
- **Updated `src/components/DrawingCanvas.tsx`** — Added a `ResizeObserver`-driven exact 4:3 CSS size fit for `<canvas>` (no `object-contain` coordinate offset), subtle `#E6EEF9` frame mat so drawable bounds are unambiguous, and `aspect-[4/3]` container sizing on `< lg`.
- **Updated `src/components/GameLayout.tsx`** — Made the top header 2-row on `< sm` (`390px`) so word hint blanks / secret word get the full unclipped width; switched guesser hints to `break-words` with tighter mobile tracking; removed excessive `min-h-[320px]` on mobile canvas wrapper; bounded mobile chat height (`max-h-[300px] lg:max-h-none`); wired `copyTextToClipboard` + toast fallback; added `whitespace-nowrap`/`aria-label` on top strip actions.
- **Updated `src/components/WordSelection.tsx`** — Added `max-h-full overflow-y-auto` and compact mobile typography/button sizing for 1–5 word choices.
- **Updated `src/components/RoundSummary.tsx`** — Added `max-h-full overflow-y-auto` on outer container and tighter mobile inner standings list height (`max-h-[140px] sm:max-h-[220px]`).
- **Updated `src/components/Leaderboard.tsx`** — Compacted mobile typography, avatars, podium bar heights, and button padding so rankings stay easy to view/scroll inside a mobile 4:3 overlay.
- **Updated `src/components/RoomSettings.tsx`** — Added 300ms debounced `customWords` sync with a `lastSentRef` duplicate guard and explicit flush before `onStartGame()`, plus `flex-wrap` on the custom words label row.
- **Updated `src/components/Lobby.tsx`** — Wired `copyTextToClipboard` + toast feedback, added `min-w-0` and focus auto-select to the invitation link input, and expanded desktop lobby chat max height (`lg:max-h-[320px]`).
- **Updated `src/components/HomePage.tsx`** — Added `min-w-0` to name/language inputs, flex-wrap safety on the logo/showcase avatars, and mobile-friendly wrapping on open public room rows.
- **Updated `src/components/DrawingToolbar.tsx`** — Added `aria-pressed` on palette/tool/brush-size buttons, an eraser icon inside the active swatch preview when erasing, and `max-w-full overflow-x-auto` safety on the palette container.
- **Updated `src/components/AvatarSelector.tsx`** — Increased cycling arrow and randomize dice buttons from `28px` to `32px` for touch accuracy.
- **Updated `src/components/ChatPanel.tsx`** — Added `role="log"`, `aria-live="polite"`, and `aria-relevant="additions"` to the chat feed.
- **Updated `src/components/PlayerList.tsx`** — Added `title={p.name}` on truncated player names.
- **Updated `src/App.tsx`** — Cleared `pendingCanvasSyncRef.current` in `handleLeaveRoom` and `onRoomKicked`; passed `onNotify={showToast}` to `Lobby` and `GameLayout`.
- **Updated `index.html`** — Removed `maximum-scale=1.0, user-scalable=no` to allow pinch-zoom accessibility while the canvas retains `touch-action: none`.

### Browser & Responsive Testing Performed *(Important Limitation)*
- **Automated headless browser testing was NOT performed**: `which chromium chromium-browser google-chrome firefox playwright` returned empty — no headless browser or screenshot engine is installed in this container.
- **Server HTTP check**: `curl http://127.0.0.1:3000/api/health` returned `{"status":"ok","rooms":0,"players":0,...}` and `GET /` returned `HTTP 200`.
- **Responsive layout audit (`1920x1080`, `1366x768`, `768x1024`, `390x844`)**: Performed via **static CSS/layout geometry calculation** (not live browser screenshots):
  - `1920x1080` (Desktop): 3-column grid (`220px` players | `~924px` canvas | `280px` chat); single-row toolbar (`~741px` wide); fitted 4:3 canvas `~924×693px` with exact 1:1 pointer mapping.
  - `1366x768` (Laptop): `124px` chrome overhead leaves `644px` main height (`580px` canvas height above `64px` single-row toolbar); fitted 4:3 canvas `~773×580px` with zero clipping.
  - `768x1024` (Tablet): Single-column stacked layout (`aspect-[4/3]` canvas prioritized first, followed by capped `PlayerList` and `ChatPanel`), horizontal single-row header with unclipped word hints.
  - `390x844` (Mobile): 2-row header prevents word-hint truncation; `~370×277px` 4:3 canvas fits cleanly with scrollable compact overlays; palette (`~305px`) fits inside `374px` with overflow guard; `HomePage` public rooms & `Lobby` invite bar wrap cleanly without horizontal push.

### Tests Passed (Post-Fix)
- `npm run lint` (`tsc --noEmit`) — **PASS** (0 errors)
- `vite build` (`compile_applet`) — **PASS**
- `npx tsx tests/e2e-socket.ts` — **PASS (11/11 assertions)**
- `npx tsx tests/e2e-languages.ts` — **PASS** (all unit checks, all 7 live Socket.IO language rounds, unsupported language fallback, French `customWords` exclusive mode)
- Live HTTP smoke check (`/api/health` & `/`) — **PASS (HTTP 200)**

### Remaining Issues
- **Live browser visual & pointer QA still required**: Because headless Chromium/Playwright is unavailable in this container, manually verify in a real browser (desktop + mobile viewport): pointer stroke alignment on the 4:3 canvas, touch drawing, Devanagari Hindi hint typography, `WordSelection`/`RoundSummary`/`Leaderboard` overlays, clipboard copy in your target browser, and Web Audio chime playback after user interaction.
- **Unchanged backend/deployment backlog**: Full multi-round timeout/`GAME_OVER`/`game:play-again` E2E test coverage, `draw:fill` / `draw:clear` / `room:kick-player` / `game:hint` E2E assertions, minor `server/gameManager.ts` cleanup items noted above, and `NODE_ENV=production npm start` smoke check.

---

## Phase 5 — Final Edge-Case Verification & Browser QA (2026-12-22)

- **Bug fixed in `server/gameManager.ts`**: If the drawer disconnected during `WORD_SELECTION` with `< 12s` remaining, timer expiry previously entered `DRAWING` and called `clearRoomTimer()`, canceling `drawerSkipTimer` and stalling the turn for the full `drawTime` (up to `240s`). Extracted `scheduleDrawerSkip()` (line 814), checked `if (drawerNow && !drawerNow.connected)` on `WORD_SELECTION` expiry (lines 1162–1163) to immediately trigger `finishTurn(room, 'drawer_left')`, and added a defensive `scheduleDrawerSkip()` call inside `startDrawingPhase()` (line 1258).
- **Added `tests/e2e-edge-cases.ts`**: Verified 4 parallel real-timer live Socket.IO cases (15s `WORD_SELECTION` auto-pick + secrecy + canceled stale timer; 12s disconnected-drawer skip + room isolation; drawer reconnect at 2s cancels skip timer; `WORD_SELECTION` expiry w/ disconnected drawer skips immediately without stalling).
- **Browser availability check**: Confirmed no browser binary or automation package exists in this container (`chromium`, `google-chrome`, `firefox`, `playwright`, `puppeteer`, `electron`, `xvfb-run` all absent). Browser visual QA remains **NOT VERIFIED**.
- **See `FINAL_QA_REPORT.md`** for the complete verification matrix, exact results, manual testing checklist, and remaining risks.

---

## Phase 6 — Security Audit & Production Deployment Readiness (2026-12-22)

- **Security hardening implemented**: Masked host `customWords` from non-host `room:state` and join payloads; added per-player drawing rate limits (`15` actions/s, `60` point batches/s), chat burst cap (`12`/10s) + invisible/bidi char stripping, per-socket room join/create flood limit (`15`/10s), global `MAX_ROOMS` (`200`), strict action ID validation, constant-time `crypto.timingSafeEqual` session token checks, periodic orphan-room/index cleanup sweep, production CORS restriction (`false` same-origin default unless `CORS_ORIGIN` set), HTTP security headers, per-IP REST rate limiting, and generic Express JSON/error handler preventing stack-trace leakage.
- **Deployment & dependency cleanup**: Removed unused `@google/genai` (dropped 35 transitive packages; `bun audit` verified `0` vulnerabilities across `236` packages), moved `tsx` into runtime `dependencies`, dynamically imported Vite only in dev mode, updated `.env.example`, added `Dockerfile` (exec-form `node --import tsx server.ts`) and `.dockerignore`, and renamed `server.ts` startup logs to `skribbl.io server`.
- **Production smoke test passed**: Verified `NODE_ENV=production` serves built `dist/` assets, responds `200` on `/api/health`, sets security headers, rejects arbitrary cross-origin CORS requests, accepts Socket.IO room create/join, and exits cleanly with code `0` on `SIGTERM`.
- **Reports added**: `SECURITY_AUDIT_REPORT.md` and `DEPLOYMENT_READINESS_REPORT.md`.

---

## InkGuess Homepage Redesign (2026-12-22)

- **Files changed**: `src/components/HomePage.tsx`, `src/components/AvatarSelector.tsx`, `src/index.css`, `index.html`, `PROJECT_STATUS.md`.
- **Changes made**: Playful zigzag outlined **InkGuess** logo with original tilted inline SVG pencil illustration; richer hand-drawn blue doodle wallpaper with radial depth gradient; neat single horizontal row of 8 clickable cartoon avatars showcasing every eye and mouth variant; upgraded avatar customizer with labeled `Eyes` / `Mouth` / `Color` arrow controls, live counters, circular pedestal preview, and non-overlapping top-row **Random** dice button; crisp icon-assisted name/language fields; prominent glossy green **Play!** and blue **Create Private Room** buttons; always-visible room-code join bar; updated **InkGuess** info cards and HTML title/meta tags.
- **Backend/contracts**: Untouched (zero changes to `server.ts`, `server/`, `src/shared/`, or Socket.IO event contracts; no new dependencies added).
- **Verification**: `tsc --noEmit` (**PASS**, 0 errors) and `vite build` (**PASS**). Visual browser QA for the updated homepage is **NOT VERIFIED** inside this container (no browser engine installed); please inspect desktop and `390px` mobile width directly in your browser.

---

## Animated skribbl.io Homepage Polish (2026-12-22)

- **Files changed**: `src/index.css`, `src/components/AvatarSelector.tsx`, `src/components/HomePage.tsx`, `index.html`, `PROJECT_STATUS.md`.
- **Changes made**:
  - Restored visible zigzag animated logo text to **`skribbl.io`** (10 vibrant letters with staggered `--sk-y`, `--sk-y-alt`, `--sk-rot`, `--sk-rot-alt`, `--sk-dur`, `--sk-delay` float animation) alongside the subtly dancing original inline SVG pencil (`sk-logo-pencil`), respecting `prefers-reduced-motion`.
  - Added gentle staggered idle bounce/tilt (`sk-avatar-idle`) to the 8 clickable cartoon avatar presets and opt-in blinking (`idleBlink` prop defaulting to `false` on `CartoonAvatar`, covering open-eyed variants `0, 1, 5, 6` so Lobby/PlayerList/RoundSummary/Leaderboard remain unaffected).
  - Replaced the old 3-column bottom info row with two visually distinct panels (**About** with hand-drawn palette icon + scrollable **What's New** panel capped at `max-h-[240px]` listing **only real implemented features** with original inline SVG icons and zero fake dates), followed by a full-width balanced **7-step illustrated How to Play** guide featuring **4 original inline SVG illustrations** (word selection, canvas drawing with mini toolbar, guessing/chat bubbles, and winner trophy).
  - Balanced footer showing branding and live server connection indicator; aligned `index.html` title/meta tags to `skribbl.io` *(note: `metadata.json` remains `"InkGuess"` per platform constraint)*.
- **Backend/contracts**: Untouched (zero changes to `server.ts`, `server/`, `src/shared/`, or Socket.IO event contracts; no new dependencies added).
- **Verification**: `tsc --noEmit` and `vite build` run post-edit; live browser visual/animation QA remains **NOT VERIFIED** in this container (no Chromium/Playwright/Puppeteer installed).

---

## Phase 3 — Main Game Screen Visual Polish (2026-12-22)

- **Files changed**: `src/index.css`, `src/components/GameLayout.tsx`, `src/components/DrawingCanvas.tsx`, `src/components/DrawingToolbar.tsx`, `src/components/PlayerList.tsx`, `src/components/ChatPanel.tsx`, `src/components/WordSelection.tsx`, `src/components/RoundSummary.tsx`, `src/components/Leaderboard.tsx`, `PROJECT_STATUS.md`.
- **Changes made**:
  - **Game Header (`GameLayout.tsx`)**: Playful outlined **`skribbl.io`** mini wordmark + original inline SVG mini pencil, dark-navy bordered Room Code copy pill and Leave button, elevated white status bar with a real server-authoritative countdown progress bar (`room.timer / room.phaseDuration`) shifting green → amber → red (`sk-timer-urgent` pulse at `<= 10s`), clearer secret word / guessed / blank-tile hint pills, and responsive 2-row header on `< sm` mobile.
  - **Canvas Frame (`DrawingCanvas.tsx`)**: Elevated dark-navy drafting border and soft `#DCE7F6` mat clearly framing the crisp white drawing sheet, plus refined translucent navy overlay scrim (`backdrop-blur-[2px]`). Pointer coordinate mapping, `ResizeObserver` 4:3 sizing, stroke batching, undo/clear/fill, and PNG download logic were left strictly untouched.
  - **Drawing Toolbar & Palette (`DrawingToolbar.tsx`)**: Tactile white art-kit tray housing the prominent active swatch box (with eraser icon and white-dot cue), 2-row 22-swatch grid with high-contrast selection rings, raised active Brush (`B`) / Eraser (`E`) / Fill (`G`) tools, live-colored brush size dots, and Undo / Clear / Save PNG buttons. Sized to stay single-row at `1366px` laptops and wrap cleanly with zero horizontal clipping at `390px` mobile.
  - **Player List (`PlayerList.tsx`)**: Header bar with live player count, gold `#1` leader badge, highlighted drawing row (`border-l-4` blue + animated `sk-pencil-scribble` badge), green guessed row + check badge, host crown, `(You)` highlight, and `reconnecting...` status.
  - **Chat Panel (`ChatPanel.tsx`)**: Header bar with spoiler-safe `Private` badge when chatting with winners/drawer, color-coded left-accent rows distinguishing `system`, `guess_correct`, `guess_close`, `guessed_chat`, and regular chat, high-contrast sender names with avatar color dots, and rounded accessible guess input + Send button.
  - **Overlays (`WordSelection.tsx`, `RoundSummary.tsx`, `Leaderboard.tsx`)**: Playful raised word-choice buttons with countdown pill, framed drawer waiting avatar, crisp reveal/standings round-end card, and celebratory gold/silver/bronze Game Over podium with inline SVG stars and tactile Play Again / Return to Home buttons.
  - **Reduced Motion (`src/index.css`)**: Added `.sk-game-card`, `.sk-tool-btn`, `.sk-pencil-scribble`, and `.sk-timer-urgent`, all disabled cleanly under `@media (prefers-reduced-motion: reduce)`.
- **Backend/contracts**: Zero changes to `server.ts`, `server/`, `src/shared/`, `src/App.tsx`, Socket.IO event contracts, scoring, timer authority, word privacy, or dependencies.
- **Verification**: Run results recorded below; live browser visual/touch/animation QA remains **NOT VERIFIED** inside this container (no browser engine installed).

---

## Phase 4 — Evidence-Based Assessment & UI Reference Audit (2026-12-22)

> **Important Source Limitation:** The **original assessment PDF** is **NOT present / NOT accessible** in this workspace (only code, configs, and `.md` reports exist), and **no reference screenshot image files** (`.png`/`.jpg`/`.webp`) are stored in the project or artifact directory. Requirements below are audited strictly from the criteria listed in the user prompt and direct inspection of the actual codebase—no unseen PDF rubric items are invented.  
> **See `UI_REFERENCE_AUDIT.md`** for the full homepage, game screen, lobby, How to Play illustration, animation, and responsive audit.  
> **Zero gameplay code was modified in this phase.**

### Audit Summary Counts (34 Requirements Audited)

| Status | Count |
| --- | --- |
| **PASS** | **20** |
| **PARTIAL** | **7** |
| **MISSING** | **4** |
| **NOT VERIFIED** | **3** |
| **Total** | **34** |

### Complete Assessment Compliance Matrix

| # | Requirement | Category | Status | Actual File(s) / Component(s) | Verification Evidence | Missing / Incomplete | Recommended Next Action |
| --- | --- | --- | --- | --- | --- | --- | --- |
| 1 | Homepage & entry flow | Must-Have | **PARTIAL** | `src/components/HomePage.tsx`, `src/components/HowToPlay.tsx`, `src/index.css`, `index.html` | Compiles cleanly (`tsc` + `vite build`); all forms wired to real Socket.IO events; 6-step animated **`APPLE`** How to Play storyboard rebuilt with `prefers-reduced-motion` | Live browser QA `NOT VERIFIED`; `metadata.json` still `"InkGuess"` (kept per platform rule) | Run real browser QA on desktop & `390px` mobile |
| 2 | Public room creation & quick-play matchmaking | Must-Have | **PASS** | `server.ts`, `server/gameManager.ts`, `HomePage.tsx` | `room:quick-play` & `room:create` verified in `tests/e2e-socket.ts` (carried forward) | — | None |
| 3 | Private room creation | Must-Have | **PASS** | `server/gameManager.ts`, `HomePage.tsx` | `isPublic: false` isolation verified in `tests/e2e-socket.ts` & `tests/e2e-security.ts` (carried forward) | — | None |
| 4 | Room joining & capacity/code validation | Must-Have | **PASS** | `server.ts`, `server/gameManager.ts`, `HomePage.tsx` | Invalid code & full-room rejection verified in `tests/e2e-socket.ts` (carried forward) | — | None |
| 5 | Room code & shareable invite link | Should-Have | **PARTIAL** | `Lobby.tsx`, `GameLayout.tsx`, `src/lib/clipboard.ts`, `src/App.tsx` | Collision-free 6-char codes generated; `?room=CODE` parsed in `App.tsx` | Clipboard copy fallback & deep-link browser flow not interactively tested in a browser | Manually verify copy + `?room=CODE` open in two tabs |
| 6 | Lobby & player list UI | Must-Have | **NOT VERIFIED** | `src/components/Lobby.tsx`, `src/components/RoomSettings.tsx` | Complete 2-column UI compiles cleanly with zero errors | Browser render/interaction `NOT VERIFIED`; visual style still uses older `.sk-panel` instead of Phase 3 `.sk-game-card` | Visually verify & harmonize borders/logo with `GameLayout` |
| 7 | Ready toggle vs host start enforcement | Should-Have | **PARTIAL** | `Lobby.tsx`, `RoomSettings.tsx`, `server/gameManager.ts` | `room:toggle-ready` updates & broadcasts `isReady`; Lobby now shows live `{readyCount}/{connectedCount} ready` badge + honest host note (non-blocking instant-start preserves classic UX & all 5 E2E suites) | Browser click QA `NOT VERIFIED`; intentionally non-blocking | Visually verify badge updates in two tabs |
| 8 | Host-only game start & settings authority | Must-Have | **PASS** | `server/gameManager.ts:1087-1101`, `server.ts` | Verified in `tests/e2e-socket.ts` & `tests/e2e-security.ts` (carried forward) | — | None |
| 9 | Configurable game settings | Configurable Settings | **PASS** | `src/shared/constants.ts`, `RoomSettings.tsx`, `server/gameManager.ts` | 2–20 players, 2–10 rounds, 15–240s draw time, 1–5 word choices, visibility, 7 languages, custom words | — | None |
| 10 | Turn rotation & multi-round state machine | Must-Have | **PASS** | `server/gameManager.ts` | Full 2-player, 2-round cycle (`LOBBY` → `GAME_OVER`) verified in `tests/e2e-game-logic.ts` (carried forward) | — | None |
| 11 | Word selection & 15s auto-pick timeout | Must-Have | **PASS** | `WordSelection.tsx`, `server/gameManager.ts:1258-1318` | Drawer-only choices & 15s auto-pick verified in `tests/e2e-edge-cases.ts` (carried forward) | UI click flow not browser-verified | Manually verify word choice card clicks |
| 12 | Secret word privacy & non-drawer isolation | Must-Have | **PASS** | `server/gameManager.ts`, `RoomStateView` | Verified in `tests/e2e-socket.ts`, `tests/e2e-edge-cases.ts`, `tests/e2e-security.ts` (carried forward) | — | None |
| 13 | HTML5 Canvas drawing & 4:3 pointer mapping | Must-Have | **NOT VERIFIED** | `src/components/DrawingCanvas.tsx`, `src/lib/canvas.ts` | Compiles cleanly; `ResizeObserver` exact 4:3 box + `touch-action: none` | Live mouse/touch drawing alignment `NOT VERIFIED` (no browser binary) | Verify pointer/touch strokes on desktop + `390px` mobile |
| 14 | Real-time drawing sync & drawer-only auth | Must-Have | **PASS** | `server/gameManager.ts`, `DrawingCanvas.tsx` | Stroke start/points/end/undo & non-drawer rejection verified in `tests/e2e-socket.ts` (carried forward) | — | None |
| 15 | Drawing tools (Brush, Eraser, Fill, 22 colors, 4 sizes, Undo, Clear, PNG) | Must-Have / Should-Have | **PARTIAL** | `DrawingToolbar.tsx`, `DrawingCanvas.tsx`, `server/gameManager.ts` | Server `fill`, `undo`, `clear`, and color allowlist verified in E2E suites | Toolbar clicks, keyboard shortcuts (`B`/`E`/`G`/`Ctrl+Z`), and PNG export not browser-verified | Test all tools & PNG download in a real browser |
| 16 | Guessing & Unicode/accent-friendly validation | Must-Have | **PASS** | `server/words.ts`, `server/gameManager.ts` | Latin accent folding, exact Hindi Devanagari, close-guess swap verified in `tests/e2e-languages.ts` (carried forward) | No Latin transliteration for Hindi | Document Devanagari input requirement clearly |
| 17 | Server-authoritative scoring & duplicate block | Must-Have | **PASS** | `server/gameManager.ts` | Time-weighted points, early bonuses (`+100/+50/+25`), drawer bonus, duplicate block verified in E2E suites (carried forward) | — | None |
| 18 | Chat & spoiler-safe post-guess channel | Must-Have | **PASS** | `ChatPanel.tsx`, `server/gameManager.ts` | Normal chat, close-guess alerts, anti-spoofing, and `guessed_chat` isolation verified in E2E suites (carried forward) | Browser scroll/render not visually verified | Check visually in 2 browser tabs |
| 19 | Gradual server-scheduled letter hints | Should-Have | **PASS** | `server/gameManager.ts:1398-1404`, `server/words.ts` | Gradual reveal & drawer exclusion verified in `tests/e2e-game-logic.ts`; Devanagari grapheme safety in `e2e-languages.ts` (carried forward) | Visual Devanagari rendering not browser-verified | Spot-check Hindi hints in a real browser |
| 20 | Server-authoritative countdown timer & cleanup | Must-Have | **PASS** | `server/gameManager.ts` | `timerGeneration` fencing, multi-room isolation, real 15s expiry & skip cleanup verified in `e2e-game-logic.ts` & `e2e-edge-cases.ts` (carried forward) | — | None |
| 21 | Round end summary & Game Over leaderboard | Must-Have | **PARTIAL** | `RoundSummary.tsx`, `Leaderboard.tsx`, `server/gameManager.ts` | Server `ROUND_END` / `GAME_OVER` / sorted `winners` verified in `tests/e2e-game-logic.ts` (carried forward) | Browser visual podium & overlay scroll not verified | Inspect overlays on desktop & `390px` mobile |
| 22 | Replay / Play Again rematch reset | Should-Have | **PASS** | `server/gameManager.ts:1132-1165`, `Leaderboard.tsx` | Host-only `game:play-again` reset & immediate rematch verified in `tests/e2e-game-logic.ts` (carried forward) | — | None |
| 23 | Moderation: host kick & vote-kick | Nice-to-Have / Should-Have | **PARTIAL** | `server/gameManager.ts:1055-1083`, `Lobby.tsx`, `GameLayout.tsx`, `PlayerList.tsx` | Backend host-only kick + socket/token/name rejoin blocks verified in `tests/e2e-security.ts`; mid-game host-only `UserX` kick button with inline 3s `"Kick?"` confirm now wired in `PlayerList.tsx` (no self-kick) | Browser click QA `NOT VERIFIED`; no vote-kick, report, or mute-user | Optional future vote-kick/report/mute; verify kick UI in two tabs |
| 24 | Custom words & custom-words-only mode | Should-Have | **PASS** | `RoomSettings.tsx`, `server/gameManager.ts:442`, `server/words.ts` | Non-host masking verified in `e2e-security.ts`; exclusive mode verified in `e2e-languages.ts` (carried forward) | — | None |
| 25 | Word categories / themed word packs | Nice-to-Have | **MISSING** | `server/words.ts`, `server/wordBanks.ts` | Code comments group nouns by theme only | No selectable category UI or filter parameter | Optional future enhancement |
| 26 | Multi-language word banks (7 languages) | Nice-to-Have / Should-Have | **PASS** | `server/words.ts`, `server/wordBanks.ts`, `src/shared/constants.ts` | 1,989 total unique words (`511` EN, `253` ES, `252` FR, `252` DE, `250` PT, `250` IT, `221` HI) verified live in `tests/e2e-languages.ts` (carried forward) | UI chrome remains English | Keep clearly labeled as word-bank language |
| 27 | Additional game modes (blind/quick/team/relay) | Bonus / Nice-to-Have | **MISSING** | `server/gameManager.ts`, `src/shared/types.ts` | Classic draw-and-guess mode only | No alternate modes implemented | Optional future enhancement |
| 28 | Cartoon avatars & customization | Should-Have | **NOT VERIFIED** | `src/components/AvatarSelector.tsx`, `HomePage.tsx` | 15 colors × 8 eyes × 8 mouths + randomizer + 8 presets + opt-in blinking compile cleanly | Visual rendering & blink animation `NOT VERIFIED` in browser | Inspect in real browser incl. `prefers-reduced-motion` |
| 29 | Reconnection & disconnect handling | Should-Have / Bonus | **PASS** | `server/gameManager.ts:812+`, `src/lib/socket.ts` | 60s mid-game grace, 12s drawer skip, reconnect timer cancel, host migration verified in `e2e-edge-cases.ts` & `e2e-game-logic.ts` (carried forward) | — | None |
| 30 | Spectator mode (read-only) | Nice-to-Have / Bonus | **MISSING** | `server/gameManager.ts:785-787` | Late joiners are auto-added to `room.turnOrder` | No read-only spectator role or UI | Optional future enhancement |
| 31 | Drawing time-lapse replay / export | Bonus | **MISSING** | `DrawingCanvas.tsx:325-333` | Static PNG snapshot download only | No animated replay playback or video export | Optional future enhancement |
| 32 | Security protections (auth, CORS, limits, XSS, tokens) | Must-Have / Should-Have | **PASS** | `server.ts`, `server/gameManager.ts` | Verified in `tests/e2e-security.ts` (carried forward): headers, rate limits, `timingSafeEqual`, masked `customWords`, anti-leak, spoofing blocked | — | None |
| 33 | Production build, Docker & deployment readiness | Deployment / Deliverables | **PARTIAL** | `package.json`, `server.ts`, `Dockerfile`, `.env.example` | `vite build` & `tsc` PASS; earlier `NODE_ENV=production` + `SIGTERM` `code 0` smoke test passed | `Dockerfile` build **NOT VERIFIED** (no Docker CLI); single-instance in-memory state only (no Redis/DB) | Verify `docker build` locally; note single-instance scaling in docs |
| 34 | README, documentation & walkthrough accuracy | Deliverables / Walkthrough | **PASS** | `README.md`, `PROJECT_STATUS.md`, `UI_REFERENCE_AUDIT.md`, phase reports | `README.md` rewritten to match real codebase (`800×600`, `22` colors, `4` brush sizes, `7` languages / `1,989` words, actual file tree incl. `HowToPlay.tsx`, exact scoring formulas, `CORS_ORIGIN` default `false`, `room:quick-play`, all 5 E2E suites, `Dockerfile`, backlog) | — | Keep in sync with future feature changes |

### Tests Executed in This Audit Phase vs Carried Forward
- **Executed NOW (Phase 4 audit):**
  - `tsc --noEmit` (`lint_applet`) — **PASS** (0 errors)
  - `vite build` (`compile_applet`) — **PASS**
  - `curl http://127.0.0.1:3000/api/health` — **PASS** (`{"status":"ok","rooms":0,"players":0,"uptimeSeconds":236}`)
  - Environment tool check (`chromium`, `chrome`, `firefox`, `playwright`, `puppeteer`, `docker`) — **None installed**
- **Carried Forward (no backend/shared code changed since last run):**
  - `tests/e2e-socket.ts` — **PASS (11/11)** *(Phase 3)*
  - `tests/e2e-languages.ts` — **PASS (7/7 languages + fallbacks + custom words)** *(Phase 3)*
  - `tests/e2e-security.ts` — **PASS (6/6 sections)** *(Phase 3)*
  - `tests/e2e-game-logic.ts` — **PASS (5/5 suites)** *(Phase 4/5)*
  - `tests/e2e-edge-cases.ts` — **PASS (4/4 parallel real-timer suites)** *(Phase 5)*
- **NOT VERIFIED:** Live browser visual QA, `390px` mobile visual QA, SVG/logo/blink animations, mouse/touch canvas drawing accuracy, Devanagari font rendering, clipboard copy in target browser, Web Audio chime playback, `docker build` / `docker run`.

---

## Current Errors

- **TypeScript (`lint_applet` / `tsc --noEmit`)**: **0 errors**.
- **Production build (`compile_applet` / `vite build`)**: **PASS** (0 errors).
- **HTTP health check (`/api/health`)**: **PASS** (`status: "ok"`).
- **Dependency audit (`bun audit`)**: **PASS** (0 vulnerabilities across 236 packages — carried forward from Phase 6).
- **E2E Socket.IO tests (`tests/e2e-socket.ts`)**: **PASS (11/11 assertions)** *(carried forward from Phase 3)*.
- **Multi-language unit & E2E tests (`tests/e2e-languages.ts`)**: **PASS (7/7 languages + fallbacks + custom words)** *(carried forward from Phase 3)*.
- **Security regression E2E tests (`tests/e2e-security.ts`)**: **PASS (6/6 sections)** *(carried forward from Phase 3)*.
- **Game logic E2E tests (`tests/e2e-game-logic.ts`)**: **PASS (5/5 suites)** *(carried forward from earlier phase)*.
- **Edge-case timer & disconnect E2E tests (`tests/e2e-edge-cases.ts`)**: **PASS (4/4 parallel real-timer suites)** *(carried forward from Phase 5)*.
- **Production startup & graceful shutdown (`NODE_ENV=production`)**: **PASS** (`SIGTERM` exited with code `0` — carried forward from Phase 6).
- **Runtime / console errors**: None detected in server or build logs. Browser-side visual rendering and console errors remain **NOT VERIFIED** (no browser engine available in this container).

---

## Phase 5 / Storytelling & Assessment Gap Fixes (2026-12-22)

### Files Changed
- **Added** `src/components/HowToPlay.tsx` — 6 connected, playful, original inline SVG + CSS animated scenes following one coherent **`APPLE`** round:
  1. `JoinRoomScene` (avatar hopping into `Play!` door toward `ROOM: K7M4PX` with 3 waiting friends)
  2. `ChooseWordScene` (drawer avatar with `15s` timer choosing between `cat`, **`APPLE`** selected + pulsing `PICKED!`, and `house`)
  3. `DrawAppleScene` (mini canvas with `APPLE` tag, under-sketch, animated red apple `stroke-dashoffset` draw-in + stem/leaf/shine, moving pencil, and mini toolbar)
  4. `GuessChatScene` (mini apple canvas + drawer avatar + `_ P P _ E` blanks beside avatars + staggered `"tomato?"` → `"apple!"` bubbles)
  5. `EarnPointsScene` (mini scoreboard matching real server scoring math: 1st fast guess **`+450`**, Drawer bonus **`+380`**, 2nd guess **`+310`**, with growing score bars)
  6. `RoundEndScene` (`THE WORD WAS APPLE` reveal → `Next turn! Round 2 of 3` → gold/silver/bronze `1/2/3` winner podium with stars)
- **Updated** `src/index.css` — Added `htp-draw-stroke`, `htp-draw-pencil`, `htp-card-pick`, `htp-bubble-1`, `htp-bubble-2`, `htp-score-bar`, and `htp-hop` animations, all disabled cleanly under `@media (prefers-reduced-motion: reduce)` with `.htp-draw-stroke { stroke-dashoffset: 0; }`.
- **Updated** `src/components/HomePage.tsx` — Replaced the old 4 static SVGs and 7-step text section with `<HowToPlay />` and removed unused `HelpCircle` import.
- **Updated** `src/App.tsx`, `src/components/GameLayout.tsx`, `src/components/PlayerList.tsx` — Wired existing `handleKickPlayer` / `room:kick-player` into in-game `PlayerList` (host-only, hidden for self, inline two-click `"Kick?"` confirmation with 3s auto-reset cleanup, zero modals or new Socket.IO events).
- **Updated** `src/components/Lobby.tsx`, `src/components/RoomSettings.tsx` — Added live `{readyCount}/{connectedCount} ready` badge when `connectedCount >= 2` and honest non-blocking readiness message under **Start!** (preserves classic instant-start UX and all 5 existing E2E suites that emit `game:start` directly).
- **Updated** `README.md` — Completely rewritten to accurately match the live codebase.
- **Backend / Socket.IO contracts**: Untouched (`server.ts`, `server/`, `src/shared/` unchanged; zero new dependencies).

### Prioritized Optional / Bonus Feature Backlog
1. **Lobby & RoomSettings visual polish** *(Low effort, UI consistency)* — Upgrade `.sk-panel` borders/radii and plain text logo to match Phase 3 `.sk-game-card` + mini pencil.
2. **Read-only Spectator Mode** *(Nice-to-Have / Bonus)* — Let late joiners or idle users watch without entering `room.turnOrder`.
3. **Word Categories / Themed Packs** *(Nice-to-Have)* — Add selectable category filters on top of existing word banks.
4. **Drawing Time-Lapse Replay** *(Bonus)* — Animated stroke playback in addition to static PNG export.
5. **Alternate Game Modes** *(Bonus)* — Blind draw, quick round, team/relay modes alongside classic mode.
6. **Vote-Kick / Report / Mute-User** *(Nice-to-Have)* — Expand moderation beyond host-only kick.
7. **Multi-Instance Persistence & Scaling** *(Deployment enhancement)* — Redis / `@socket.io/redis-adapter` + optional DB (not required for single-instance demo; rooms are currently in-memory `Map`).

### Verification Executed NOW vs Carried Forward
- **Executed NOW:**
  - `tsc --noEmit` (`lint_applet`) — **PASS** (0 errors)
  - `vite build` (`compile_applet`) — **PASS**
  - `curl -s http://127.0.0.1:3000/api/health` — **PASS** (`{"status":"ok","rooms":0,"players":0,"uptimeSeconds":284}`)
  - `npx tsx tests/e2e-socket.ts` — **PASS (11/11 assertions)**
  - `npx tsx tests/e2e-languages.ts` — **PASS (7/7 languages + unsupported fallback + French customWords exclusive mode)**
  - `npx tsx tests/e2e-security.ts` — **PASS (6/6 sections)**
- **Carried Forward (no server/shared files modified):**
  - `tests/e2e-game-logic.ts` — **PASS (5/5 suites)** *(earlier phase)*
  - `tests/e2e-edge-cases.ts` — **PASS (4/4 parallel real-timer suites)** *(Phase 5)*
  - `bun audit` — **PASS (0 vulnerabilities across 236 packages)** *(Phase 6)*
  - `NODE_ENV=production` startup & `SIGTERM` (`code 0`) — **PASS** *(Phase 6)*
- **NOT VERIFIED:** Live browser visual QA, `390px` mobile visual QA, SVG/CSS animation smoothness, mouse/touch canvas drawing accuracy, Devanagari Hindi rendering, clipboard copy in target browser, Web Audio chimes, mid-game kick button click QA, and `docker build` / `docker run` (no browser binary or Docker CLI in this container).

---

## Exact Recommended Next Steps

1. **Interactive browser & mobile QA** — Run the manual checklist in `FINAL_QA_REPORT.md` in two real browser tabs (desktop + `390px` mobile devtools), including the new animated 6-step How to Play scenes, Lobby ready counter, and mid-game host kick confirmation.
2. **Optional UI harmony pass** — Align `Lobby.tsx` and `RoomSettings.tsx` borders/inputs/logo with Phase 3 `.sk-game-card`.
3. **Docker build test (optional)** — Verify `docker build` / `docker run` locally if deploying as a container.
4. **Public deployment notes** — Deploy to a single-instance WebSocket-capable Node host (Render, Railway, Fly.io, Cloud Run). Multi-instance scaling requires Redis + `@socket.io/redis-adapter`.

---

## 2026-12-23 Homepage & Deployment Update

### Audit Limitation

The original assessment PDF/brief is not present in the repository. The requirement matrix therefore uses the criteria and feature areas supplied in the current task prompt, cross-checking the implementation and existing evidence reports.

### Verified Changes

| Area | Status | Evidence |
| --- | --- | --- |
| Homepage three-column information layout | Implemented | `src/components/HomePage.tsx` now renders About, News, and How to Play inside one responsive information grid. |
| Compact How to Play | Implemented | `src/components/HowToPlay.tsx` uses a one-page-at-a-time six-step carousel with previous/next controls, dots, existing SVG scenes, and existing CSS animations. |
| Responsive behavior | Implemented but browser-not-verified | Desktop uses three columns; tablet uses two columns with How to Play spanning the lower row; mobile stacks vertically. |
| TypeScript check | PASS | `npm run lint` completed with 0 errors. |
| Production build | PASS | `npm run build` completed with 0 errors and no build warnings after the Vite config update. |
| Production server | PASS | Static SPA, SPA fallback, `/api/health`, and Socket.IO polling were verified over HTTP. |
| Core E2E suites | PASS | Socket, language, game-logic, edge-case, and security suites all passed before the final UI-only carousel refinement. |
| Deployment files | Added | `Dockerfile` and `render.yaml` now prepare container and Render Web Service deployment. |

### Remaining Verification Limitations

- No Docker CLI is available, so container build/run remains unverified.
- No Chromium, Firefox, Playwright, or Puppeteer is available, so desktop/tablet/mobile screenshot comparison and pointer/touch visual QA remain manual.
- GitHub and Render account operations require the user's dashboard credentials and confirmation.
- Live deployment URL is not created or claimed until Render deployment succeeds.
