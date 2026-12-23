# SECURITY_AUDIT_REPORT.md — Phase 6 Security Summary & Verification

> **Date:** 2026-12-22  
> **Scope:** Read-only audit, targeted fixes, dependency audit, and live HTTP + Socket.IO security regression testing across `server.ts`, `server/gameManager.ts`, `server/words.ts`, `src/lib/socket.ts`, `src/App.tsx`, `src/components/RoomSettings.tsx`, `src/shared/constants.ts`, `package.json`, and `.env.example`.

---

# Security Summary

**Reviewed Areas**: Express HTTP routes, Socket.IO handlers, `GameManager` state machine, drawing/chat ingestion, session reconnection, CORS & headers, dependencies (`bun audit`).  
**Issues Resolved**: 8 verified issues fixed (plus unused `@google/genai` dependency removed).

### Issues Resolved

| Area | File | What Was Happening | Impact | Status | How It Was Fixed |
| --- | --- | --- | --- | --- | --- |
| Custom word pool exposure | `server/gameManager.ts`, `src/components/RoomSettings.tsx` | `room:state` and `room:join` broadcast `settings.customWords` to all players, allowing guessers to inspect custom secret word lists. | Medium | Fixed | Masked `customWords` to `''` for non-host players inside `buildRoomStateView(room, forPlayerId)` and switched `broadcastRoomState()` to per-socket emission; updated non-host placeholder copy. |
| Drawing flood / resource exhaustion | `server/gameManager.ts`, `src/shared/constants.ts` | `lastActionAt` was unused; an active drawer could flood unlimited stroke, fill, undo, and clear events per second, triggering excessive broadcasts and `draw:sync` traffic. | Medium | Fixed | Added lightweight per-player window counters (`15` draw actions/sec, `60` point batches/sec, max `64` points/batch) across all draw handlers, returning `{ ok: false, error: 'Drawing too fast. Please slow down.' }` on ack-able events. |
| Cross-origin CORS reflection in prod | `server.ts` | Default `cors.origin: true` reflected arbitrary `Origin` headers into `Access-Control-Allow-Origin` in production. | Medium | Fixed | Restricted production default to `false` (same-origin only) unless explicit comma-separated origins are configured via `CORS_ORIGIN`; trimmed and dropped blank entries. |
| Unbounded room creation & flood attempts | `server/gameManager.ts`, `src/shared/constants.ts` | No global room cap (`MAX_ROOMS`), no per-socket join/create/rejoin rate limit, and no periodic orphan cleanup sweep existed. | Medium | Fixed | Added `MAX_ROOMS: 200`, per-socket join/create/rejoin limit (`15` per 10s), cleanup on disconnect, and an `unref()`ed 5-minute sweep removing orphaned indexes and abandoned rooms. |
| Invisible/bidi character spoofing & chat burst spam | `server/gameManager.ts` | Names and chat stripped ASCII controls only, permitting zero-width space and bidi control characters (`\u200B`, `\u202E`, etc.), and chat had only a 250ms gap without a burst cap. | Low/Medium | Fixed | Added `stripUnsafeChars()` for names and chat (preserving accents and Devanagari matras) and added a 10-second burst cap (`12` messages/10s). |
| Session token validation & action ID checks | `server/gameManager.ts` | Reconnect matched `sessionToken` via `===` without format validation; action IDs only checked string length. | Low | Fixed | Validated 32-char lowercase hex tokens and matched using `crypto.timingSafeEqual`; restricted client-supplied drawing IDs to `/^[A-Za-z0-9_-]{1,40}$/`. |
| Missing HTTP security headers, REST throttle & error handler | `server.ts` | No `X-Content-Type-Options`, `Referrer-Policy`, `Permissions-Policy`, REST rate limiter, or generic Express error middleware (malformed JSON could return Express default HTML/error details). | Low/Medium | Fixed | Added safe headers (without `X-Frame-Options` so embedded previews still work), per-IP REST limiter (`/api/rooms`, `/api/rooms/:code/exists`), `dotfiles: 'ignore'` on static serving, and a generic JSON/500 error handler with no stack traces. |
| Unused dependency surface | `package.json`, `bun.lock` | `@google/genai` (unused in app source) pulled in 35 unnecessary transitive packages. | Low | Fixed | Removed `@google/genai`; `bun audit` verified `0` vulnerabilities across `236` remaining packages. |

### Safeguards Verified

| Area | File | How It's Protected |
| --- | --- | --- |
| HTML/XSS Safety | `src/` | Zero uses of `dangerouslySetInnerHTML`, `innerHTML`, `outerHTML`, `document.write`, `eval`, or `new Function`; React escapes all chat/name text. |
| Secret Word Protection | `server/gameManager.ts` | `secretWord` and `wordChoices` are never included in `RoomStateView`, `/api/rooms`, or public listings; emitted strictly to the active drawer socket. |
| Drawer Anti-Leak | `server/gameManager.ts` | Blocks exact, spaced, hyphenated, and zero-width-split secret word leaks in drawer chat. |
| Host & Turn Authorization | `server/gameManager.ts` | Host-only checks guard `updateSettings`, `kickPlayer`, `startGame`, and `playAgain`; drawer-only checks guard word selection and all drawing events. |
| Identity & Chat Anti-Spoofing | `server/gameManager.ts` | Server ignores client-supplied `senderId`, `senderName`, `kind`, `pointsEarned`, `score`, and `isHost`. |
| Kicked Player Isolation | `server/gameManager.ts` | Tracks `kickedSocketIds`, `kickedSessionTokens`, and (in private rooms) `kickedNames`. |
| Payload Caps | `server.ts`, `server/gameManager.ts` | `express.json({ limit: '16kb' })`, Socket.IO `maxHttpBufferSize: 100_000`, `MAX_CHAT_LENGTH: 160`, `MAX_CUSTOM_WORDS_CHARS: 4000`, `MAX_STROKES_PER_TURN: 600`, `MAX_POINTS_PER_STROKE: 2500`. |
| Dependency Audit | `bun.lock` | `bun audit v1.4.5` returned **No vulnerabilities found (checked 236 packages)**. |
| Secrets Management | `.env.example` | No hardcoded keys or secrets in code or env template; no API keys or DB credentials required to run the app. |

---

## PoC Verification

### 1. Custom Word Pool Leakage in `room:state`
| Field | Value |
| --- | --- |
| Issue Type | Sensitive Gameplay Data Exposure |
| Impact | Medium |
| Affected File | `server/gameManager.ts` (`buildRoomStateView`, `broadcastRoomState`) |
| Test Scenario | Host creates private room with `customWords: "pineapple,submarine,volcano"`, `useCustomWordsOnly: true`; guest joins and inspects both join ack and `room:state`. |
| Outcome | **PASS (verified live in `tests/e2e-security.ts` Section 2)** — Host sees `"pineapple,submarine,volcano"`; guest receives `""` in both payloads. |

### 2. Drawing Flood Rate Limit
| Field | Value |
| --- | --- |
| Issue Type | Unthrottled Real-Time Event Flood |
| Impact | Medium |
| Affected File | `server/gameManager.ts` (`consumeDrawAction`, `handleFill`) |
| Test Scenario | Active drawer sends `25` simultaneous `draw:fill` events inside 1 second, waits `1.1s`, then sends `draw:clear`. |
| Outcome | **PASS (verified live in `tests/e2e-security.ts` Section 5)** — `12` fills allowed, `13` rejected with `'Drawing too fast. Please slow down.'`, and `draw:clear` succeeded after cooldown. |

### 3. Production CORS Origin Reflection
| Field | Value |
| --- | --- |
| Issue Type | Overly Permissive Cross-Origin Configuration |
| Impact | Medium |
| Affected File | `server.ts` (Socket.IO CORS config) |
| Test Scenario | Send polling handshake with `Origin: https://evil.example.com` against `NODE_ENV=production` server on port `3099`. |
| Outcome | **PASS (verified live)** — `Access-Control-Allow-Origin` header was omitted (`null`). |

### 4. Drawer Secret Leak with Zero-Width & Spaced Bypass + Chat Spoofing
| Field | Value |
| --- | --- |
| Issue Type | Chat Spoofing & Hidden Word Leakage |
| Impact | Medium |
| Affected File | `server/gameManager.ts` (`stripUnsafeChars`, `handleChat`, `drawerMessageLeaksWord`) |
| Test Scenario | Drawer sends secret word split with `\u200B`, spaces, and hyphens; guesser sends `kind: 'system'`, spoofed `senderId`/`senderName`/`pointsEarned`, and `hi\u200Bthere\u202E`. |
| Outcome | **PASS (verified live in `tests/e2e-security.ts` Section 4)** — All 3 leak attempts blocked; spoofed message broadcast as normal `chat` from `'SecGuest'` with sanitized text `'hithere'`. |

---

## Automated Test Suite Results (Post-Fix)

| Suite / Command | Status | Actual Result |
| --- | --- | --- |
| `lint_applet` (`tsc --noEmit`) | **PASS** | `0` errors |
| `compile_applet` (`vite build`) | **PASS** | Build succeeded |
| `bun audit` | **PASS** | `0` vulnerabilities (236 packages) |
| `npx tsx tests/e2e-security.ts` | **PASS** | 6/6 sections passed (HTTP headers/errors, `customWords` hiding, host auth, invalid tokens/kick blocks, malformed payloads/leaks/spoofing, draw rate limit `12` ok / `13` throttled, join flood limit `5` blocked) |
| `npx tsx tests/e2e-socket.ts` | **PASS** | 11/11 multiplayer assertions passed |
| `npx tsx tests/e2e-languages.ts` | **PASS** | 7/7 languages (`English`, `Spanish`, `French`, `German`, `Portuguese`, `Italian`, `Hindi`) + fallbacks + custom words |
| `npx tsx tests/e2e-game-logic.ts` | **PASS** | 5/5 suites passed (fill/clear, chat security, kick/host migration, real 15s timer + gradual hints, 2-round `GAME_OVER` + replay) |
| `npx tsx tests/e2e-edge-cases.ts` | **PASS** | 4/4 parallel real-timer suites passed (15s auto-pick, 12s drawer skip, reconnect cancel, `WORD_SELECTION` disconnect expiry) |
| Production smoke test (`NODE_ENV=production`) | **PASS** | Served built `dist/`, `/api/health` 200, security headers present, CORS rejected unknown origin, Socket.IO room create/join worked, direct `SIGTERM` exited cleanly with code `0` |
| Real-browser visual & interactive QA | **NOT VERIFIED** | No browser engine/automation installed in this container (see `FINAL_QA_REPORT.md` manual checklist) |

---

## Remaining Security Risks & Honest Limitations

- **No authentication / accounts (by design):** Players use display names and per-room session tokens; appropriate for a casual skribbl.io clone without user accounts.
- **Session token in browser `sessionStorage`:** Scoped to a single tab and ephemeral room session (cleared on leave/kick/expiry), but readable by same-origin scripts if an XSS bug were ever introduced.
- **Private room kick bypass with new name + new socket:** Blocked by socket ID, session token, and lowercase display name on private rooms, but a brand-new connection using a different name who knows the 6-character code can still join (no room password or host approval queue).
- **Per-IP REST limiter uses `req.ip` without `trust proxy`:** Behind reverse proxies (Render/Railway/Cloud Run), `app.set('trust proxy', 1)` may be desirable so rate limits key on the client IP instead of the proxy IP.
- **Not a penetration test / not 100% guarantee:** Automated regression tests and static review cover the known risk areas, not every theoretical attack (e.g., distributed multi-IP socket floods should be mitigated at the CDN/reverse-proxy layer in public deployments).
- **Browser QA:** Still **NOT VERIFIED** inside this container.
