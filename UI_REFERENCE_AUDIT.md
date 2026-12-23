# UI_REFERENCE_AUDIT.md — Official skribbl.io Visual & Instructional Comparison

> **Audit date:** 2026-12-22  
> **Scope:** Read-only code-level visual, illustration, animation, and responsive audit of the existing `skribbl.io` Clone project. **Zero gameplay or UI code was modified in this phase.**

---

## Important Verification Limitations

1. **Reference Screenshot Images Not Accessible in Workspace:** No PNG/JPG/WEBP reference screenshots are stored in the project filesystem or artifact directory (the session resumed after compaction without attached image binaries). Comparison below is performed against the **explicit visual/instructional criteria stated in the user's request** and direct inspection of the real TSX/CSS source files.
2. **No Browser Rendering Engine in Container:** `chromium`, `chromium-browser`, `google-chrome`, `firefox`, `playwright`, `puppeteer`, and `docker` are all absent from this environment. **Visual browser QA, pixel spacing, animation smoothness, `390px` mobile rendering, and live mouse/touch drawing alignment are `NOT VERIFIED`.**

---

## 1. Homepage Visual Comparison (`src/components/HomePage.tsx`, `src/components/AvatarSelector.tsx`, `src/index.css`)

| Element | Current Implementation | Visual / Reference Alignment Assessment | Specific Gap / Risk |
| --- | --- | --- | --- |
| **Wordmark (`skribbl.io`)** | 10 colorful Fredoka letters (`#EF4444`..`#F59E0B`), `WebkitTextStroke: 3px #1B2430`, `paintOrder: stroke fill`, staggered `--sk-y`/`--sk-rot` continuous float (`sk-letter-anim`). | **Strong (code-level)** — Playful zigzag outlined style closely matches the described reference. `aria-label="skribbl.io"` keeps it accessible. | Check `390px` mobile visually: `3px` stroke on `clamp(2.25rem, 9.2vw, 5rem)` (`~36px`) may look slightly heavy on thin letters like `i`, `l`, and `.`. |
| **Pencil Illustration** | Original inline SVG pencil (`84×84`) beside logo with pink eraser, metal ferrule, faceted yellow body, ink trail, and `sk-pencil-dance` animation (pauses & tilts on hover). | **Strong (code-level)** — Original, cohesive hand-drawn outline weight matching logo. | Confirm exact vertical alignment with the wordmark baseline in a real browser. |
| **Blue Doodle Background** | Tileable `240×240` inline SVG doodle pattern (pencil, sun, heart, cloud, chat bubble, paper plane, star, clock, bolt, sparkles, waves) over radial blue gradient (`#6cb0ff` → `#346fd0`). | **Strong (code-level)** — Classic vibrant blue doodle-wallpaper feel with zero external image assets. | Low-contrast opacity (`0.14`) should be checked on bright laptop displays so doodles stay visible without distracting. |
| **Cartoon Avatar Row** | Single horizontal row of 8 clickable preset avatars covering eyes `0..7` and mouths `0..7`, staggered idle bounce/tilt (`sk-avatar-idle`), opt-in blinking (`idleBlink` on eye variants `0, 1, 5, 6`). | **Strong (code-level)** — Expressive, distinct, interactive, accessible (`aria-pressed`, focus ring). | Only 4 of 8 faces blink (`0, 1, 5, 6`); closed/winking/squint eyes (`2, 3, 4, 7`) stay static (reasonable, intentional). Double-check `28px` touch target size at `< 390px`. |
| **Avatar Customizer** | Dedicated non-overlapping top-row **Random** dice button, circular pedestal preview, labeled `Eyes` / `Mouth` / `Color` arrow rows with live counters (`1/8`, `1/15`). | **Strong (code-level)** — Clean, playful, prevents overlap on narrow phones. | Missing optional inline color swatches if quick-picking among the 15 colors is desired (arrow cycling works). |
| **Name & Language Inputs** | Icon-assisted rounded inputs (`User`, `Globe`) with 7 languages (`English`..`Hindi`). | **Strong (code-level)** — Crisp contrast, clear focus ring, responsive grid. | Notice UI chrome stays English even when another word language is selected (expected for word-bank language selector; worth noting clearly in UI tooltip/copy if needed). |
| **Play! & Create Private Room Buttons** | Glossy raised tactile green **Play!** (`h-[54px]`) and blue **Create Private Room** (`h-11`) with bottom bevel press state. | **Strong (code-level)** — Immediately recognizable primary/secondary hierarchy matching classic skribbl.io. | — |
| **Room-Code Join Bar** | Always-visible horizontal form under a hairline divider (`e.g. K7M4PX` + **Join** button). | **Strong (code-level)** — Functional and unobtrusive, keeps central card compact. | — |
| **About Panel** | Rounded white card, soft blue header with original `PaletteIcon` SVG, 3 short paragraphs covering multiplayer rounds, drawing/guessing, and highest score wins. | **Good (code-level)** — Clear, accurate, readable. | Pure text body; a tiny playful inline doodle accent or mini visual cue isn't required but could add warmth matching the rest of the page. |
| **What's New / News Panel** | Rounded white card, soft green header with `SparkBadgeIcon` SVG, scrollable (`max-h-[240px] ink-scroll`) list of **6 real implemented features** with colored inline SVG icons and **zero fake dates**. | **Strong (honest & accurate)** — Avoids inventing release dates or unsupported features. | `max-h-[240px]` clips mid-card until scrolled; confirm visible scrollbar cue on macOS/mobile browsers (overlay scrollbars can hide scrollability). |
| **How to Play Section** | Full-width white panel (`src/components/HowToPlay.tsx`) with 6 connected animated inline SVG scenes following one coherent **`APPLE`** round (Join → Choose → Draw → Guess → Score → Round End/Podium), honoring `prefers-reduced-motion`. | **Resolved (code-level) — see Post-Audit Resolution below.** | Visual playback, animation timing, and `390px` mobile layout remain **NOT VERIFIED** in a real browser. |
| **Footer & Branding Consistency** | Footer shows `skribbl.io — Multiplayer Drawing & Guessing` + live server connection dot. | **Good (code-level)** — Balanced, quiet, clean. | **Minor branding discrepancy:** `HomePage.tsx`, `GameLayout.tsx`, `Lobby.tsx`, `index.html`, `README.md`, and `server.ts` say **`skribbl.io`**, while `metadata.json` *(kept per platform constraint)* and `src/lib/socket.ts` storage key prefixes still say **`InkGuess`** / `inkguess_*`. |

---

## 2. Main Game Screen & Lobby Visual Comparison

| Screen / Component | Current Implementation | Alignment & Gaps |
| --- | --- | --- |
| **Game Header (`GameLayout.tsx`)** | Mini colorful outlined **`skribbl.io`** wordmark + `MiniPencilIcon`, bordered room-code copy pill, Leave button, elevated white status bar with **real server-authoritative countdown progress bar** (`room.timer / room.phaseDuration`, green → amber → red + `sk-timer-urgent` pulse at `<= 10s`), round badge, word/hint/guessed pill, mute toggle. | **Strong (code-level)** — Consistent with homepage theme, uncrowded 2-row mobile header at `< sm`. |
| **Drawing Canvas (`DrawingCanvas.tsx`)** | Exact 4:3 `ResizeObserver`-locked `<canvas>` (`800×600` logical bitmap) inside `#DCE7F6` mat + `border-2 border-[#20406d]` rounded frame; `touch-action: none`; translucent navy overlay scrim (`backdrop-blur-[2px]`). | **Strong (code-level)** — Prominent white sheet, unmistakable bounds against blue doodle wallpaper. Live pointer alignment **NOT VERIFIED** in browser. |
| **Drawing Toolbar (`DrawingToolbar.tsx`)** | Tactile tray with prominent active swatch box (eraser icon / white-dot cue), 2-row 22-swatch palette, Brush (`B`) / Eraser (`E`) / Fill (`G`), 4 live-colored brush size dots, Undo / Clear / Save PNG. Calculated to fit **1 row on `1366px`** (`~752px` inside `782px`) and wrap cleanly on `390px`. | **Strong (code-level)** — Playful art-kit aesthetic, crisp active states, `aria-pressed`, keyboard shortcut tooltips. Real `390px` & `1366px` wrap **NOT VERIFIED** visually. |
| **Player List (`PlayerList.tsx`)** | Header with player count, gold `#1` leader badge, blue highlighted drawing row + animated `sk-pencil-scribble` badge, green guessed row + check badge, host crown, `(You)` tag, `reconnecting...` notice, and **host-only inline two-click `Kick?` button** (reusing `room:kick-player`, hidden for self). | **Strong (code-level)** — Mid-game host kick gap is now resolved. Interactive click QA remains **NOT VERIFIED** in browser. |
| **Chat & Guessing (`ChatPanel.tsx`)** | Header bar with spoiler-safe `Private` badge when chatting with winners/drawer, left-accent rows distinguishing `system`, `guess_correct`, `guess_close`, `guessed_chat`, and regular `chat`, avatar color dots beside high-contrast dark sender names, rounded guess input + Send button. | **Strong (code-level)** — Clear message differentiation, spoiler-safe UX, accessible `role="log"`. |
| **Word Selection (`WordSelection.tsx`)** | Raised white→yellow hover word-choice buttons + countdown pill; framed drawer avatar waiting screen for guessers. | **Strong (code-level)** — Readable, clickable, private to drawer. |
| **Round End (`RoundSummary.tsx`)** | Reason pill, highlighted yellow word-reveal card, crisp standings table with `#rank`, avatar, drawer pencil tag, `+roundScore` pill, total score, next-turn countdown pill. | **Strong (code-level)** — Scrollable on `390px` mobile overlays. |
| **Game Over Leaderboard (`Leaderboard.tsx`)** | Celebratory inline SVG stars, gold/silver/bronze 1st/2nd/3rd podium, ranked table with medal badges, tactile **Play Again** (host-only) & **Return to Home** buttons. | **Strong (code-level)** — Clean, festive, scrollable on mobile. |
| **Lobby & Settings (`Lobby.tsx`, `RoomSettings.tsx`)** | Functional 2-column layout with settings, player grid, host kick, ready toggle, invite code/link bar, lobby chat. | **Minor Visual Consistency Gap:** `Lobby.tsx` and `RoomSettings.tsx` still use the **older lighter `.sk-panel` (`border: 1.5px solid #aec3e2; rounded-[4px]` inputs)** and plain text logo without the mini pencil, rather than the bolder Phase 3 `.sk-game-card` (`border: 2px solid #20406d; rounded-[10px]`) used on `HomePage` and `GameLayout`. |

---

## 3. How to Play: Deep Visual Illustration Audit (`src/components/HomePage.tsx:251–366, 737–884`)

### Detailed Inspection of the 4 Existing Inline SVG Illustrations

| Scene | Lines | What It Actually Shows | Visual Story & Quality Verdict |
| --- | --- | --- | --- |
| **1. Choose a Word (`WordSelectIllustration`)** | `252–267` | Three overlapping cards: left & right cards are **blank white rectangles with plain grey placeholder bars**; center yellow card reads `"APPLE"` with a green checkmark pill. | **PARTIAL** — Recognizable concept, **but** side cards lack actual word options (e.g., `"house"`, `"cat"`), making it feel schematic rather than playful hand-drawn choices. |
| **2. Draw (`CanvasDrawIllustration`)** | `269–307` | White canvas frame with a **yellow circle sun, blue wavy hill, red random squiggle**, a small angled pencil, and a 6-dot mini toolbar strip. | **PARTIAL — Story Mismatch!** Step 3 chose **`APPLE`**, yet Step 4 draws a **sun and wavy hills** instead of an apple! Also uses geometric circle/sine-wave curves with no animated stroke reveal. |
| **3. Guess (`GuessChatIllustration`)** | `309–338` | Two chat bubbles: `"tomato?"` (grey) → `"APPLE! +350"` (green with check circle). | **PARTIAL** — Communicates guessing clearly, **but** shows **no guessing player avatar**, **no word-hint blanks** (e.g. `_ _ P _ E`), and **no link to the drawn image** (and `"tomato?"` only makes sense if Step 4 actually showed a round red apple!). |
| **4. Score / Winner (`TrophyIllustration`)** | `340–366` | Yellow trophy cup on blue base with white star, 2 small stars, and 4 confetti dots/squares. | **GOOD (decorative)** — Clean, cute winner icon, **but** static and **does not demonstrate score progression or a player scoreboard** (Step 6 "Earn points" has no illustration at all!). |

### Evaluation Against the 5 Required Instructional Criteria

| Criterion | Status | Evidence & Finding |
| --- | --- | --- |
| **1. Choose a Word scene** | **PARTIAL** | Exists (`WordSelectIllustration`), but two side choice cards are blank grey bars instead of real playful word choices, and there is no pointer/selection cue or subtle animation. |
| **2. Miniature Draw canvas scene** | **PARTIAL** | Exists (`CanvasDrawIllustration`), but depicts a generic sun/hill squiggle that **contradicts `"APPLE"`** from Steps 3 & 5. Static (no animated drawing stroke). |
| **3. Guess via chat scene** | **PARTIAL** | Exists (`GuessChatIllustration`), but lacks player avatar(s), live hint blanks (`_ _ P _ E`), and a visual tie-in to the drawing/countdown. |
| **4. Score progression scene** | **MISSING (for Step 6)** / **PARTIAL (for Step 7)** | Step 6 (**"Earn points"**) is text-only with **no illustration**. Step 7 shows only a static trophy — no mini scoreboard/point-bar visual showing fast guessers earning higher points + drawer bonus. |
| **5. Coherent animated gameplay flow** | **PARTIAL** | **Major coherence gap:** Step 3 = `"APPLE"` → Step 4 = sun & hill → Step 5 = `"tomato?" / "APPLE! +350"` → Step 6 = text-only → Step 7 = trophy. Additionally, **zero animations** exist inside How to Play (all 4 SVGs are completely static), and Steps 1, 2, and 6 are plain text cards. |

---

## 4. Responsive, Accessibility & Animation Audit

- **Reduced Motion (`src/index.css`):** **PASS (code-level)** — `@media (prefers-reduced-motion: reduce)` cleanly disables `animate-sk-pop`, `sk-avatar-bounce`, `sk-avatar-idle`, `sk-letter-anim`, `sk-logo-pencil`, `sk-pencil-scribble`, `sk-timer-urgent`, `sk-blink-lid`, `sk-tool-btn`, `sk-btn-green`, and `sk-btn-blue`.
- **Keyboard & ARIA:** **PASS (code-level)** — Proper `aria-label`, `aria-pressed`, `role="log"`, `aria-live="polite"`, focus-visible rings, and zoom-friendly viewport meta in `index.html`.
- **Static Geometry Calculations (`390×844` mobile & `1366×768` laptop):**
  - `HomePage` logo (`skribbl.io` + pencil) and 8-avatar showcase row fit on single lines at `390px` (code-level math; live browser **NOT VERIFIED**).
  - `GameLayout` 2-row header prevents blank-hint truncation at `390px`.
  - `DrawingToolbar` 22 swatches fit inside `354px` inner width at `390px` and stay single-row (`~752px` inside `782px`) at `1366px`.
- **Potential Visual Regression Check:** None found in static code inspection from Phases 2–3; `DrawingCanvas` coordinate mapping (`getNormalizedPoint` + `ResizeObserver`) was untouched.
- **Decorative vs Functional Controls:** All buttons/inputs on `HomePage`, `Lobby`, and `GameLayout` are wired to real state/Socket.IO handlers (zero fake/dead controls).

---

## 5. Exact Recommended Improvements (For Next Phase — Do Not Implement Yet)

1. **Make How to Play tell one cohesive, playful animated `"APPLE"` story (highest visual impact):**
   - **Step 3 (`Choose a word`)**: Replace the two blank grey side cards with real playful word options (e.g., `"house"`, **`"apple"`**, `"cat"`), subtle hand-drawn click cursor / highlight pulse.
   - **Step 4 (`Draw on the canvas`)**: Replace the mismatched sun-and-hills squiggle with a **charming hand-drawn red apple sketch with green leaf & tiny shine**, drawn smoothly with a gentle looping CSS `stroke-dashoffset` animation (`prefers-reduced-motion` static fallback) and a tiny moving pencil tip + mini color palette bar.
   - **Step 5 (`Guess in chat`)**: Add a mini guessing `CartoonAvatar` + hint-blanks pill (`_ P P _ E`), showing `"tomato?"` → `"APPLE!"` (`+350` check bubble) with a subtle staggered fade-in cycle.
   - **Step 6 (`Earn points`)**: Add an **original mini scoreboard illustration** showing 2–3 tiny colored player bars with avatars (`+350` fast guess, `+220`, `+250` drawer bonus) so players visually grasp *why* speed matters.
   - **Step 1 (`Join a game`) & Step 2 (`Wait for your turn`)**: Optional compact playful inline SVG doodles (mini green `Play!` button + tiny avatar turn-ring arrow) so the entire 7-step section reads as one cohesive illustrated comic strip!
2. **Harmonize `Lobby.tsx` and `RoomSettings.tsx` styling** with `HomePage` and `GameLayout`: upgrade `.sk-panel` borders/radius to `.sk-game-card`, add the mini pencil beside the Lobby logo, and polish inputs/header icons to match the in-game screen.
3. **Add optional mid-game Host Kick UI in `PlayerList.tsx` / `GameLayout.tsx`** (backend `room:kick-player` already works in any phase — just wire the host-only icon button cleanly with confirmation/accessibility).
4. **Update `README.md`** so canvas dimensions (`800×600`), palette (`22` colors, `4` brush sizes), 7 languages, current component names, `CORS_ORIGIN` prod default, `room:quick-play`, `Dockerfile`, and all 5 E2E test suites accurately reflect the codebase.
5. **Re-check real browser visuals** at `1920×1080`, `1366×768`, `768×1024`, and `390×844` — especially `3px` stroke weight on `skribbl.io` at `390px`, scrollbar visibility on **What's New**, Devanagari Hindi hints, and `DrawingToolbar` single-row desktop fit.

---

## 6. Post-Audit Resolution Update (2026-12-22)

- **Resolved — How to Play Storytelling (`src/components/HowToPlay.tsx`, `src/index.css`, `src/components/HomePage.tsx`):** Replaced the old 4 static SVGs (mismatched sun/hill canvas, blank grey side cards, missing Step 1/2/6 illustrations) with **6 connected animated inline SVG scenes** following one coherent **`APPLE`** round (`JoinRoomScene`, `ChooseWordScene`, `DrawAppleScene`, `GuessChatScene`, `EarnPointsScene` matching exact server math `+450` / `+380` / `+310`, and `RoundEndScene` reveal + next turn + podium). Added CSS animations (`htp-draw-stroke`, `htp-draw-pencil`, `htp-card-pick`, `htp-bubble-1/2`, `htp-score-bar`, `htp-hop`) with `@media (prefers-reduced-motion: reduce)` support.
- **Resolved — Mid-Game Host Kick UI (`src/App.tsx`, `src/components/GameLayout.tsx`, `src/components/PlayerList.tsx`):** Wired the existing `room:kick-player` handler into `PlayerList.tsx` with a host-only `UserX` button (hidden for self) and inline 3s auto-resetting `"Kick?"` confirmation.
- **Resolved — Lobby Ready Clarity (`src/components/Lobby.tsx`, `src/components/RoomSettings.tsx`):** Added live `{readyCount}/{connectedCount} ready` badge and honest non-blocking host note beneath **Start!** (preserving instant-start and all existing E2E suites).
- **Resolved — README Accuracy (`README.md`):** Rewritten to match actual constants (`800×600`, `22` colors, `4` brush sizes, `7` languages / `1,989` words), file tree, `CORS_ORIGIN` prod default `false`, `room:quick-play`, `Dockerfile`, and all 5 E2E suites.
- **Remaining Open Gaps:**
  - `Lobby.tsx` and `RoomSettings.tsx` still use older `.sk-panel` styling instead of Phase 3 `.sk-game-card` + mini pencil.
  - `metadata.json` remains `"InkGuess"` (kept per platform constraint).
  - Live browser visual QA (desktop + `390px` mobile, animations, Devanagari hints, clipboard copy, touch drawing, and mid-game kick click flow) remains **NOT VERIFIED** because no browser binary is installed in this container.
