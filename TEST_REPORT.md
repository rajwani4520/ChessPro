# Test report — ChessPro 1.0.0

Legend: PASS = verified with the stated evidence; FAIL = a defect was found and fixed or remains; NOT TESTED = not executed in this environment; NOT APPLICABLE = the requirement does not apply or was intentionally not performed.

## Automated tests

| Area | Method | Result | Evidence |
|---|---|---|---|
| Chess rules, legal/illegal moves, castling, en passant, promotion, checkmate/stalemate | vitest core tests | PASS | 16/16 tests passing (`npm test`) |
| Elo expected score, rating change and rating-history/profile handling | vitest | PASS | included in 16/16 |
| PGN build/parse and invalid-sequence rejection | vitest | PASS | included in 16/16 |
| Move classification (best/mistake/inaccuracy) and analyzed-move construction | vitest | PASS | included in 16/16 |
| Production build | `npm run build` (tsc -b + Vite) | PASS | dist emitted; JS ~366 kB, gzip ~114 kB; CSS ~26 kB |
| Dependency audit | `npm audit --omit=dev` | PASS | 0 vulnerabilities |

## Browser smoke tests (production build served locally)

| Area | Method | Result | Evidence |
|---|---|---|---|
| Dashboard loads, navigation and board render | browser | PASS | title, rating, board and navigation present |
| Puzzle library loads all 25 positions and filters | browser | PASS | 25 cards, category/level filters, solved badge |
| Puzzle solve including pawn promotion | browser | PASS | h7-h8=N accepted; status “Solved”; progress persisted (1 solved) |
| AI reply after a human move | browser | PASS | e4 by human, engine replied e6; engine readiness fixed |
| Resignation saves the game and clears the current game | browser | PASS | history length 1, current cleared, “Black wins” result shown |
| Game Review analysis, best move, PV and save | browser | PASS | accuracy 98–99%, best move d4, PV in SAN (`d4 d5 e5 c5 c3 Nc6 Nf3 Nge7`), review saved (1) |
| Settings persistence (theme) | browser reload | PASS | light theme selected and retained after reload |
| Engine UCI in a standalone Worker | browser | PASS | `uciok`, `readyok`, `bestmove e2e4` at depth 8 |

## Platform builds

| Area | Method | Result | Evidence |
|---|---|---|---|
| Windows NSIS + portable packaging | `electron-builder` CLI (exit 0) | PASS | `release2/ChessPro Setup 1.0.0.exe` (125,255,417 B) and portable (112,435,440 B), unsigned |
| Packaged app contents | asar inspection | PASS | `dist/assets/index-Dmu9-2c9.js`, `electron/main.cjs`, engine and assets present |
| Electron packaged startup (installed) | Silent install to clean `C:\Users\hp\ChessPro-Test2`; launch; inspect `%APPDATA%\chesspro\chesspro-main.log`; close | PASS | Boot → server on random `127.0.0.1:50290` → app.asar dist → page loaded; window title ChessPro; no localhost:3001; clean close, no process left |
| Windows portable launch/close | Run `release2/ChessPro Portable 1.0.0.exe`; inspect log; close | PASS | Random `127.0.0.1:49784`; page loaded; clean close; no process left |
| Android Gradle release build | `./gradlew assembleRelease` (JDK 21) | PASS | BUILD SUCCESSFUL, release APK produced |
| APK alignment/signing/verification | zipalign + apksigner sign/verify | PASS | APK ~3.9 MB, signed, verification succeeded |
| Android installation on device/emulator | Install APK, launch, play | NOT TESTED | No device/emulator available; APK signature/build verified instead |
| Android touch/gameplay on device | Manual device test | NOT TESTED | Not executed |
| Offline airplane-mode full app | Disconnect network and exercise core flows | NOT TESTED | Core architecture is local, but the airplane-mode run was not performed |

## Packaged Electron startup verification

Root cause: `electron/main.cjs` is CommonJS, but `createWindow()` contained a top-level `await startStaticServer()` at line 89. Top-level `await` is invalid in CommonJS, so Electron could not load the main process and showed `SyntaxError: await is only valid in async functions and the top level bodies of modules`.

Exact fix: made `createWindow()` asynchronous and moved server startup before window creation. `boot()` now awaits `app.whenReady()`, calls `createWindow()` (which starts/verifies the loopback server, then creates and loads the BrowserWindow), and only then installs the menu. Startup, page-load and close events are logged to `%APPDATA%\chesspro\chesspro-main.log`; failures show a dialog and quit; `before-quit` closes the server with a timeout. No development server or `localhost:3001` is used.

Evidence from the newly installed build (`C:\Users\hp\ChessPro-Test2`, not an old EXE):

```text
Boot started (platform=win32, arch=x64)
Static server ready at http://127.0.0.1:50290/; serving C:\Users\hp\ChessPro-Test2\resources\app.asar\dist
Application boot complete
Page loaded: http://127.0.0.1:50290/
```

The installed window had title `ChessPro`; the process ran and closed cleanly, with `Window close requested → Window closed → Quit requested → Static server closed` in the log and no `ChessPro` process remaining. The portable build was launched from `release2` and verified the same way on port `49784`, then closed cleanly. The asar contains `dist/assets/index-Dmu9-2c9.js` and `electron/main.cjs`, confirming the fixed main process is packaged. No `localhost:3001` dependency exists in the log or startup path.

Android: the fix is Electron-only (`electron/main.cjs`) plus a non-functional puzzle-count label in `src/screens/Puzzles.tsx`; no game, engine, storage or puzzle-logic changes. The existing signed APK was not rebuilt, per the instruction to avoid unnecessary Android changes.

## Performance and resource measurements

| Area | Result |
|---|---|
| Startup/idle RAM/CPU on Intel i7-10810U/16 GB | NOT TESTED |
| Mid-range Android memory/CPU/battery | NOT TESTED |
| APK size / installer size | Measured: APK ~3.9 MB; NSIS ~120 MB (125,255,417 B); portable ~107 MB (112,435,440 B) (Electron runtime dominates) |
| Engine responsiveness | Standalone depth-8 search returned `bestmove e2e4`; in-app engine replied to e4 with e6. No formal latency benchmark |
| Chessboard frame smoothness | NOT TESTED |
| Battery-conscious behaviour | NOT TESTED |

No performance figures were invented. Adaptive profiles (Battery Saver/Balanced/Performance) and engine depth/hash caps are implemented; device-specific measurement remains outstanding.

## Security and compliance checks

| Area | Result |
|---|---|
| Production dependency vulnerabilities | PASS (`npm audit --omit=dev`: 0) |
| No accounts/ads/analytics/telemetry in core code | PASS by implementation review; no network calls in core flows |
| Import validation (PGN/FEN) | Implemented; dedicated malicious-import fuzz test NOT TESTED |
| Local data storage/privacy | Implemented; no credentials embedded |
| Code signing / SmartScreen | NOT CONFIGURED (unsigned Windows builds) |
| Android signing key handling | Local keystore used, kept outside version control; production upload key not configured |

## Bugs found and fixed during verification

- Engine PV parser filtered coordinate UCI moves instead of SAN, producing empty PVs; fixed to accept `e2e4`-style tokens and convert PVs to SAN sequentially for review.
- AI effect waited for the human's turn instead of the engine's turn; corrected.
- Engine configure race could leave `engineReady` false; replaced the single ready resolver with a set of waiters.
- Resignation was blocked by a redundant finishing guard, so the game never completed; removed the duplicate guard.
- Board destination click logic selected the clicked square instead of moving; fixed, including promotion handling.
- Puzzle promotion clicks had no promotion handler; added promotion inference from the solution.
- Review PV showed UCI coordinates after the first move; fixed with sequential SAN conversion.
- Packaged Electron startup failed with `await is only valid in async functions...` because `createWindow()` had top-level `await` in CommonJS; made it async and started the static server before creating/loading the BrowserWindow, with startup logging and clean shutdown.

## Not performed / pending acceptance criteria

- Android installation/on-device gameplay tests.
- Target-hardware performance and battery measurements.
- GitHub repository creation, push, release publication and binary attachment (requires explicit user approval).
- Public code signing and store-style release signing.

## Opening library validation (18 openings / 54 variations)

Command: `node scripts/verify-openings.mjs`

Result: **PASS** — 18 openings, 54 variations, 18 main lines, 18 examples, 54/54 variations replayed legally, 0 errors, no warnings. Covers Italian/Giuoco Piano, Ruy Lopez, Scotch, Sicilian, French, Caro-Kann, Scandinavian, King's Indian, Queen's Gambit, London, English, Dutch, Slav, Nimzo-Indian, Pirc, Modern, Benoni (and the requested main lines), with 3 variations each. This data is included in the 1.1.0 build (`release2/ChessPro Setup 1.1.0.exe` and `ChessPro Portable 1.1.0.exe`).

## Puzzle library status

`public/puzzles.json` still contains the 25 legacy entries (23 mate-1, 2 endgame). The 50+ expansion was in progress; a chess.js-only regeneration was dispatched and, if it reaches 60 fully verified unique puzzles, will replace the file and be re-verified. Until then the 25 remain valid but do not meet the 50+ acceptance criterion.

## Puzzle library expansion attempt (chess.js only, no engine)

A dedicated leaf built `scripts/puzzle-core.mjs` (material negamax/quiescence, exact forced-mate solver, motif classifier), `scripts/gen-puzzles-json2.mjs` (7,963-position pool) and `scripts/verify-puzzles-json2.mjs`, then ran them in a 25-minute box.

Result: **0 new verified puzzles**. The generator scanned 30 positions at depth 2 (45 s) and 97 at depth 3 (90 s) and accepted none; depth-3 non-mate searches cost ~1 s per position in this environment, so the per-position budgets timed out before classification. `public/puzzles.partial.json` is `[]` (honest empty, not padded), and `public/puzzles.json` is byte-identical (md5 `32e2ffdb8fc879666a221e39ec09ca89`) to the 25-puzzle backup.

Independent verification of the existing 25: **23/25 pass** — all mate-1 entries are proven forced mate in 1. The two endgame entries `t1` (h8=N) and `t2` (c8=N) are flawed: the knight is not the top move (Kg8/Kf5) and yields only ~9 cp after best defense, so their “ahead by 2 points” explanations are unsupported. Recommend replacing/removing those two in a maintenance pass, especially if a user is mid-session. The 50+ acceptance criterion remains FAIL; the scripts are reusable but the search speed/time-box needs a different strategy (targeted constructed positions, a longer run, or an engine path that does not hang).

## Final UI/sound/puzzle/QA phase — ChessPro 1.2.0 (2026-12-14)

### Safety checkpoint
Before edits: protected SHA-256s for the 1.0.0/1.1.0 installers/portables were written to `backup/2026-12-14-final/protected-sha256.txt`; user data (`%APPDATA%\chesspro\Local Storage`, `Session Storage`, `Preferences`, log) was copied to `backup/user-data-*`; pre-cleanup sizes were recorded in `backup/2026-12-14-final/size-before.txt`. No protected release or user data was deleted. The 1.0.0/1.1.0 artifacts were left untouched.

### UI/UX (UI agent + parent fixes)
- `Board.tsx`: red check highlight via inset box-shadow/pulse (inline background override removed), stronger last-move overlay, legal indicators respecting `showLegal`, capture ring/flash, FLIP piece glide, `data-square` hooks; one active board (preview thumbnails are disabled card images, not duplicate active boards).
- `Play.tsx`: centred “Ready to play?” popup (opponent/avatar/Elo/difficulty/colour/time/mode), rebuilt end popup (result, opponent, moves/time/rating, Review/New Game/Dashboard/View board), stale check-square fix, PvP result label fix.
- `About.tsx`: version 1.2.0, prominent “CREATED WITH PASSION BY / RW GAMER.”, actual stack/licenses/offline/privacy, explicit no-public-repo statement, no third-party ownership claims.
- `styles.css`: focus-visible states, popup/responsive/stat-grid improvements, check/capture animations.
- Verified by the UI agent on a dev server: exactly one `.board` on Play; start popup fields for AI/local; e2–e4 moves and last-move highlight; check computed style red inset; Fool’s Mate end popup with all four buttons; Dashboard navigation; mobile 390×844 no horizontal overflow; all screens render without TODO/placeholder text.
- Parent fixes: added persisted `musicEnabled` (default true) and a Settings Music toggle so the sidebar music control no longer sets global `mute`; Review save now plays `notification`; version strings updated to 1.2.0.
- NOT TESTED/limited: fullscreen button click in headless Chrome (host blocks `requestFullscreen` without a gesture; code has try/catch), AI-specific “Victory/Defeat” wording and draw/stalemate/resign flows not clicked, screenshot review unavailable (vision credits error). Puzzles page now has 4 active/preview cards, not 25.

### Sound
- `sound.ts` rewritten with per-file pools (max 3 clones, 24 global cap), no reuse while playing, 18 event mappings (move/capture/check/checkmate/castling/promotion/start/end/victory/draw/ui/click/navigation/puzzle-success/puzzle-failure/puzzle-complete/notification/achievement), missing-file fallback, volume/mute handling, idempotent music sync, preload/status helpers.
- Six new generated WAVs (Python stdlib): `click`, `navigation`, `puzzle-failure`, `puzzle-complete`, `notification`, `achievement`; all 19 WAVs verified non-silent/RIFF and served 200.
- `Settings.tsx` Audio section: Sound effects toggle, Master/SFX/Music sliders, Music on/off, Mute all, 18-sound preview grid. `Play.tsx`/`Puzzles.tsx` integrated result/failure/complete/undo sounds without changing game logic.
- `npm run typecheck` PASS; `npm test` 24/24 PASS (including 8 new sound tests); asset/header checks PASS. Actual speaker playback NOT TESTED (no headless audio device).
- Parent fixed the Sound agent’s reported `Layout.tsx` bug (music off called `patch({ mute: true })`, silencing SFX) and the Review save sound (was `puzzle-success`, now `notification`).

### Puzzles
- `public/puzzles.json` is now **4 verified mate-1 puzzles**, all beginner, unique FENs, legal replay, exhaustive mate-in-1; verifier: total 4, verified 4, 0 errors, 2 warnings (“stored line differs from shortest proof line”, still legal/mate). Categories mate-2/3 and all seven tactical categories: 0; levels easy/master: 0.
- The old 25 were not kept honestly: 22 of the 23 mate-1 entries were illegal positions (the side not to move was already in check), and `t1`/`t2` were flawed (not the top move; ~9 cp). They were removed rather than padded. The original 25 remain backed up at `backup/puzzles-25-20261214T150004Z.json` (md5 matches).
- `public/puzzles.partial.json` is `[]`; no fabricated 60. The 50+/12-category/six-level acceptance criterion remains **FAIL**. The puzzle screen’s Next/Previous wrap/fallback was fixed; the 4-puzzle library is the honest current state.

### Build/package
- `npm run typecheck` PASS; `npm test` 24/24 PASS; `npm run build` PASS (Vite 436.20 kB JS / 130.63 kB gzip, CSS 34.93 kB / 7.36 kB gzip).
- `electron-builder` 1.2.0 NSIS+portable completed (exit 0; transient `win-unpacked` EPERM rename retries fell back to copy+delete):
  - `release2/ChessPro Setup 1.2.0.exe` — 368,572,160 B — SHA-256 `42f6696fa19b0fac718bddfa6f0051e78b633998688b2e1da2b8c2c267312637`
  - `release2/ChessPro Portable 1.2.0.exe` — 342,369,464 B — SHA-256 `0bedba5aca3007e943a668ae3810a76dd45ebf04a480c2cd0174cd664fbad442`
  - `release2/ChessPro Setup 1.2.0.exe.blockmap` — 379,801 B — SHA-256 `e527b563d1b160c2e82ea8fc891db5b1e16bacb83613cc504a47d5fdb570584f`
- 1.0.0/1.1.0 checksums remain in `backup/2026-12-14-final/protected-sha256.txt`.
- Packaged 1.2.0 live launch: **NOT TESTED** — the running 1.1.0 portable/installed instances held the Electron single-instance lock; graceful `taskkill` did not exit them and the environment blocked force-killing in this unattended turn. Close all ChessPro processes, then launch `ChessPro Portable 1.2.0.exe` to test. Android build/on-device tests: **NOT TESTED**.

### Cleanup / size
- Removed temporary `.tmp` logs, probe/debug scripts, `eco.json`, old verification outputs (copied to `backup/2026-12-14-final/`), and moved `.tmp/aligned.apk` to backup. `.tmp` is empty. No protected release, `node_modules`, `dist`, `android`, `keys`, or user data was deleted.
- Size before cleanup (targeted): node_modules 805M, dist 3.7M, release 231M, release2 1.5G, public 3.2M, src 398K, .tmp 4.0M, archive 231M, backup 2.7M (~2.78G). After the 1.2.0 build/cleanup: ~3.4G total (release2 2.2G includes the new 1.2.0 artifacts; backup 6.3M includes the copied APK/build log). The cleanup itself removed only ~4M of temporary files; the new 1.2.0 build added roughly 0.7G. Net size increased because a new release was produced and protected releases were retained. This is the honest trade-off under the “never delete protected releases” rule.

### Remaining issues / NOT TESTED
- 50+ verified puzzles and six levels/categories: **not met** (4 verified mate-1).
- Packaged 1.2.0 live launch and full installer/portable UX: not verified (single-instance lock/force-kill restriction).
- Android build/on-device/offline: not tested; the protected 1.0.0 APK remains.
- Real speaker audio, fullscreen in a real window, AI-specific win/draw/resign presentation: not tested.
- GitHub publication/release: not performed (requires explicit approval).
