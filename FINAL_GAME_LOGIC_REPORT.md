# FINAL_GAME_LOGIC_REPORT.md

> **Date:** 2026-12-22  
> **Scope:** Focused audit, bug fixes, and real live Socket.IO E2E verification for timers, gradual hints, complete `GAME_OVER` / replay flow, `draw:fill` & `draw:clear`, player kick & host migration, and spoiler-safe chat.  
> **Environment:** Express + Socket.IO + Vite dev server on `http://127.0.0.1:3000` (no mocks, real timers, real concurrent WebSocket clients).

---

## Files Changed

- **`server/gameManager.ts`**
  - Added `timerGeneration` counter on `InternalRoom`, incremented on every `clearRoomTimer()` and checked inside every `setInterval` (`WORD_SELECTION`, `DRAWING`, `ROUND_END`) and `drawerSkipTimer` callback so stale timers can never affect a later round or another room.
  - Tracked `drawerSkipTimer` (the 12-second disconnected-drawer turn-skip `setTimeout`) on `InternalRoom` and cleared it in `clearRoomTimer()`, `rejoinRoom()`, and `shutdown()`.
  - Stopped broadcasting `game:hint` to the active drawer; emitted hints exclusively to connected non-drawer players.
  - Improved short-round (`<= 20s`) hint scheduling so multiple hint thresholds stay strictly spaced apart across the countdown instead of firing together on the same tick.
  - Added `kickedSocketIds`, `kickedSessionTokens`, and `kickedNames` blocklists on `InternalRoom` to prevent kicked players from rejoining via `room:rejoin`, the same socket, a kicked `sessionToken`, or a fresh socket using the kicked player's name in a private room.
  - Updated `eligibleCount` in `finishTurn()` to count `p.connected || p.hasGuessed` instead of penalizing the drawer for temporarily disconnected non-guessers.
  - Fixed `GAME_OVER` ordering so the `"Game over! ..."` system message is pushed *before* building the emitted `RoomStateView`, and added deterministic tie-breaking (`score` → `streak` → `name`).
  - Reset `guessCountThisTurn = 0` and `usedWords.clear()` inside `playAgain()`.
  - Replaced duplicate client-supplied IDs in `handleStrokeStart()` and `handleFill()` with unique server-generated IDs so `canvasActions` ordering never drops actions.
  - Returned an `AckResult` from `handleFill()` so unauthorized or invalid fills can be explicitly rejected.
  - Added `drawerMessageLeaksWord()` (exact substring + compact space/punctuation-stripped matching for words `>= 3` characters) to block spaced/hyphenated drawer leaks such as `"l i g h t h o u s e"` and `"light-house!"`.
- **`server.ts`**
  - Wired optional ack callback on `draw:fill` (`if (typeof cb === 'function') cb(result)`) while remaining backward-compatible with fire-and-forget callers.
- **`tests/e2e-game-logic.ts`** *(new in Phase 4, re-run in Phase 5)*
  - Added 5 real end-to-end live Socket.IO test suites covering all 6 tasks.
- **`server/gameManager.ts`** *(Phase 5 follow-up fix)*
  - Extracted `private scheduleDrawerSkip(room, drawerId, delayMs = 12_000)` so disconnect handling and defensive drawing-phase scheduling share one tracked timer helper.
  - Fixed a genuine stall bug inside `beginWordSelection()`: if the drawer disconnected during `WORD_SELECTION` with `< 12s` left, timer expiry previously entered `DRAWING` and cleared `drawerSkipTimer`, stalling the match for up to `240s`. It now checks `if (drawerNow && !drawerNow.connected)` and immediately calls `this.finishTurn(room, 'drawer_left')`.
  - Added a defensive `scheduleDrawerSkip()` call inside `startDrawingPhase()` if the drawer is already disconnected when drawing begins.
- **`tests/e2e-edge-cases.ts`** *(new in Phase 5)*
  - Added 4 parallel real-timer live Socket.IO suites covering the 15s `WORD_SELECTION` auto-pick timeout, 12s disconnected-drawer skip, reconnect cancellation of stale skip timers, and `WORD_SELECTION` expiry with a disconnected drawer.
- **`PROJECT_STATUS.md`** & **`FINAL_QA_REPORT.md`**
  - Updated feature statuses, test results, and remaining gaps to reflect all verified results.

---

## Features Verified

1. **Server-Side Timer Expiry & Independence (Task 1)**
   - Countdown is strictly server-owned (`setInterval` per room with `timerGeneration` fencing).
   - Verified real 15-second `DRAWING` countdown emitted 15 ticks reaching `0` and automatically ended the turn with `reason: 'timeout'`.
   - Verified two simultaneous rooms have independent timers (Room B still had `16s` left when Room A timed out).
   - Verified `clearRoomTimer()` clears both interval and 12s disconnected-drawer timeout handles on phase change and shutdown.
2. **Gradual Word Hints (Task 2)**
   - Verified server-scheduled gradual reveals for `"telescope"` during a real 15s turn: `_ _ _ E _ _ _ _ _` → `_ _ _ E _ _ _ _ E` → `_ _ _ E S _ _ _ E` → `_ _ _ E S _ O _ E`.
   - Verified both guessers received identical synchronized hint sequences.
   - Verified the active drawer received **0** `game:hint` events.
   - Verified no hint exposed the full secret word (underscores always remained).
   - Verified hint progression reset to 0 revealed letters on the next turn.
3. **Complete Game Over & Replay Flow (Task 3)**
   - Verified duplicate `game:start` is rejected while a match is running.
   - Verified all 4 turns of a 2-player, 2-round match completed cleanly (`"apple"` → `"cherry"` → `"dragon"` → `"banana"`).
   - Verified `GAME_OVER` event and `RoomStateView` (`phase: 'GAME_OVER'`, sorted `winners`, `"Game over!"` system message included in `state.messages`, winner `ChampAlice` with `1860 pts`).
   - Verified non-host `game:play-again` is rejected.
   - Verified host `game:play-again` reset `phase` to `'LOBBY'`, `currentRound: 0`, `winners: []`, `lastTurnSummary: null`, all player scores/streaks/`hasGuessed`, emitted `draw:cleared`, and allowed starting a fresh game immediately without refreshing.
4. **Drawing Fill & Clear Events (Task 4)**
   - Verified non-drawer `draw:fill` and `draw:clear` are rejected and never broadcast.
   - Verified invalid fill colors outside the palette allowlist are sanitized to `#000000`.
   - Verified duplicate fill action IDs receive unique server IDs so all actions stay ordered (`stroke` → `fill` → `fill`).
   - Verified active-drawer `draw:clear` broadcasts `draw:cleared` to all clients and empties server `canvasActions`.
   - Verified canvas resets automatically between turns.
5. **Player Kick & Host Migration (Task 5)**
   - Verified non-host kick and host self-kick are rejected.
   - Verified host kick emits `room:kicked`, updates remaining players' `room:state`, and blocks rejoin via old `sessionToken`, kicked socket, or fresh socket using the kicked player's name on a private room (and blocks kicked `sessionToken` on `room:join`).
   - Verified disconnecting the host (Alice) deterministically migrated host privileges to the earliest-joined connected player (Bob, not Dave).
   - Verified reconnecting the former host leaves Bob as host without flip-flopping.
6. **Spoiler-Safe Chat & Anti-Spoofing (Task 6)**
   - Verified whitespace-only and non-string chat payloads are rejected.
   - Verified drawer anti-leak blocks exact (`"lighthouse"`), spaced (`"l i g h t h o u s e"`), and punctuated/hyphenated (`"light-house!"`) messages.
   - Verified client-spoofed `kind: 'system'`, `senderName`, `senderId`, and `pointsEarned` fields are ignored by the server.
   - Verified close-guess feedback (`status: 'close'`) is emitted strictly to the sender.
   - Verified post-guess `guessed_chat` reaches only the winner and drawer — unguessed players never receive it.

---

## Tests Added & Executed

| Command | Scope | Result |
| --- | --- | --- |
| `lint_applet` (`tsc --noEmit`) | Full TypeScript typecheck | **PASS** (0 errors) |
| `compile_applet` (`vite build`) | Production frontend bundle | **PASS** |
| `npx tsx tests/e2e-socket.ts` | Existing 11-assertion multiplayer E2E suite | **PASS** (11/11) |
| `npx tsx tests/e2e-languages.ts` | Existing 7-language word bank unit + live E2E suite | **PASS** (7/7 + fallbacks + custom words) |
| `npx tsx tests/e2e-game-logic.ts` | 5-suite live E2E tests (re-run after Phase 5 fix) | **PASS** (5/5 suites) |
| `npx tsx tests/e2e-edge-cases.ts` | Phase 5 parallel real-timer edge-case suites (15s auto-pick, 12s drawer skip, reconnect cancel, `WORD_SELECTION` disconnect expiry) | **PASS** (4/4 suites) |

*Note on `tests/e2e-game-logic.ts` Suite 4 output (Phase 5 re-run):* Random word selection produced a 4-hint progression `_ _ _ E _ _ _ _ _ -> _ E _ E _ _ _ _ _ -> _ E _ E _ C _ _ _ -> T E _ E _ C _ _ _` with 0 hints sent to the drawer; Suite 5 completed 4 turns (`dragon`, `apple`, `cherry`, `banana`) with winner `ChampAlice` (`1860 pts`).

---

## Remaining Bugs & Limitations

- **No known critical game-logic bugs remaining** in the tested flows.
- **Not yet verified:**
  - `NODE_ENV=production npm start` production serving smoke test.
  - Real-browser visual/interactive QA (no headless Chromium/Playwright/Puppeteer available in this container). See `FINAL_QA_REPORT.md` for the manual checklist.
- **Kicked-player name reuse on private rooms:** Blocking `kickedNames` prevents a kicked user from immediately rejoining a private room under the same display name; a brand-new user with a completely different name could still join if they have the room code (no invite password/approval queue exists).
- **Minor housekeeping (unchanged):** `server.ts` startup log and `metadata.json` still reference `"InkGuess"`, and unused starter dependency `@google/genai` remains in `package.json`.
