# DEPLOYMENT_READINESS_REPORT.md — Phase 6 Deployment Review

> **Date:** 2026-12-22  
> **App:** skribbl.io Multiplayer Drawing & Guessing Game  
> **Runtime:** Node.js `v22.24.0`, Express 4, Socket.IO 4, React 19, Vite 8, TypeScript 7, Tailwind CSS v4

---

## Readiness Verdict

| Target | Status | Notes |
| --- | --- | --- |
| **Local Demo** | **Ready** | Verified in both dev and `NODE_ENV=production` modes with zero build/type errors and all 5 E2E suites passing. |
| **Technical Assessment Submission** | **Ready** *(with manual browser QA recommended)* | All core features, multi-language word banks, security hardening, automated E2E suites, and documentation are complete. Open in two real browser tabs before submitting to confirm visual rendering and mouse/touch drawing (browser QA is `NOT VERIFIED` in this container). |
| **Public Single-Instance Deployment** | **Ready with known constraints** | Runs cleanly on any persistent Node.js host with WebSocket support (Render, Railway, Fly.io, Cloud Run). **Not ready for multi-instance horizontal scaling** without adding shared state + a Socket.IO Redis adapter. |

---

## Deployment Checklist Inspection

| Item | Status | Details |
| --- | --- | --- |
| `package.json` scripts | **PASS** | `dev`: `tsx server.ts`, `build`: `vite build`, `start`: `node --import tsx server.ts`, `lint`: `tsc --noEmit`. |
| Runtime `tsx` availability | **PASS (fixed)** | Moved `tsx` from `devDependencies` to `dependencies` so hosts that prune dev dependencies (`npm install --omit=dev`) still start cleanly. |
| Production Vite isolation | **PASS (fixed)** | `server.ts` dynamically imports `vite` only when `NODE_ENV !== 'production'`, keeping production startup lighter. |
| Node version compatibility | **PASS** | Tested on Node `v22.24.0` (`Intl.Segmenter`, `crypto.timingSafeEqual`, ESM, `fetch`). Recommend Node 20+ or 22 LTS on hosting providers. |
| `PORT` environment variable | **PASS** | Reads `Number(process.env.PORT) || 3000` and binds to `0.0.0.0` (verified on `3099` and `3098`). |
| `NODE_ENV=production` smoke test | **PASS** | Verified serving built `dist/index.html` + `assets/`, `/api/health` (`200`), security headers, CORS rejection for unknown origin, Socket.IO room create/join, and clean `SIGTERM` shutdown (`code: 0` when running `node --import tsx server.ts` directly). |
| `.env.example` | **PASS (updated)** | Documents optional `PORT`, `NODE_ENV`, `CORS_ORIGIN`, and `APP_URL`; no secrets or unused API key placeholders. |
| `.gitignore` | **PASS** | Ignores `node_modules/`, `build/`, `dist/`, `coverage/`, `*.log`, `.env*` while keeping `!.env.example`. |
| `Dockerfile` & `.dockerignore` | **Added (`NOT VERIFIED` build)** | Multi-stage Node 22 Alpine `Dockerfile` using exec-form `CMD ["node", "--import", "tsx", "server.ts"]` so container `SIGTERM` reaches Node directly. Docker CLI build was not executed in this container. |
| WebSocket requirements | **Note** | Host must support persistent HTTP/WebSocket upgrades on a single port (`/socket.io/`). Serverless/static-only hosts (e.g., Vercel static, Netlify static) cannot run this Socket.IO backend as-is. |
| Unused starter dependency | **PASS (fixed)** | Removed unused `@google/genai` from `package.json` and `bun.lock` (`bun audit`: 0 vulnerabilities across 236 packages). |
| Remaining starter metadata | **Documented** | `metadata.json` still has `"name": "InkGuess"` and `MAJOR_CAPABILITY_SERVER_SIDE_GEMINI_API` (kept intact per AI Studio environment constraints — never rename or strip platform capabilities). `src/lib/socket.ts` storage keys retain `inkguess_*` prefixes (harmless, preserves saved user profiles). `server.ts` startup logs updated to `skribbl.io server`. `README.md` still uses `"InkGuess"` title/copy. |

---

## Local Production Verification Commands

To verify production mode locally on your own machine:

```bash
npm run build
NODE_ENV=production PORT=3000 npm start
# In another terminal:
curl -i http://127.0.0.1:3000/api/health
```

*(Note on graceful shutdown: calling `npm start` wraps Node in an `npm` child process; pressing Ctrl+C or sending signals directly to `node --import tsx server.ts` — as the `Dockerfile` does — ensures exit code `0`.)*

---

## Hosting Limitations & Scaling Notes

1. **In-Memory Room State (By Design):**
   - Rooms, scores, timers, and canvas history live in `GameManager`'s in-memory `Map`.
   - **If the server restarts or redeploys**, all active rooms and ongoing matches are lost immediately and players return to the home screen.
   - No paid database is required or configured.
2. **Single-Instance Requirement for Current Architecture:**
   - Running **2+ replicas** behind a load balancer will break room joins, broadcasts, and turns because each instance holds its own `Map` and Socket.IO connections.
   - To scale horizontally in the future, you would need:
     - Sticky sessions (or WebSocket-only routing),
     - A shared Socket.IO adapter (e.g., `@socket.io/redis-adapter`), and
     - Shared room/timer state in Redis (or a relational store for history/leaderboards).
3. **Reverse Proxy Note (`trust proxy`):**
   - On platforms like Render, Railway, Fly.io, or Cloud Run, consider adding `app.set('trust proxy', 1)` if you want the lightweight per-IP REST limiter to distinguish individual clients behind the platform's proxy.
4. **Cold Starts / Idle Sleep:**
   - Free tiers that spin down after inactivity (e.g., Render Free) will drop active rooms when sleeping; keep-alive or paid always-on instances avoid mid-game drops.

---

## Remaining Blockers / Open Items

- **No blockers for local demo or assessment submission.**
- **Before public launch, verify manually:**
  1. Run the real-browser & `390×844` mobile QA checklist in `FINAL_QA_REPORT.md` (currently **NOT VERIFIED** in this container).
  2. Test `docker build` / `docker run` if deploying via `Dockerfile` (currently **NOT VERIFIED** in this container).
  3. Set `CORS_ORIGIN` only if serving frontend and backend from separate domains; leave unset for same-origin deployments.
  4. Do not commit `.env` files or secrets (`.gitignore` already excludes `.env*`).

## 2026-12-23 Verification Update

- `npm run lint`: **PASS** (`tsc --noEmit`, 0 errors).
- `npm run build`: **PASS** (clean Vite production build; no build warnings after `vite.config.ts` was updated).
- Production static SPA: **PASS** (`/` and a non-API fallback route both returned HTTP 200).
- Production health endpoint: **PASS** (`/api/health` returned HTTP 200).
- Production Socket.IO polling handshake: **PASS**.
- Core, language, game-logic, edge-case, and security E2E suites: **PASS**.
- Docker CLI build: **NOT RUN** because Docker is unavailable in this environment.
- Live browser and screenshot QA: **NOT VERIFIED**.
- Added [Dockerfile](Dockerfile) and [render.yaml](render.yaml) for Render and container deployment.
