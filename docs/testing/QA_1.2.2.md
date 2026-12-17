# ChessPro 1.2.2 — persistence bug fix / QA update

> **Publication note:** this report records the pre-publication QA state. ChessPro v1.2.2 was later published on 2026-12-17; the notes preserve the evidence available at that time. This documentation commit does not modify release assets, tags or releases.

## Manual confirmation from user (latest fixed 1.2.2 portable)
- The user manually tested the latest fixed ChessPro 1.2.2 portable build and reports that the game-saving/restoration issue is now working correctly.
- User-confirmed: unfinished games persist and **Resume Game** after restarting works.
- Fixed build configuration: the Electron main process uses fixed loopback port **3111** (`CHESSPRO_PORT` override, default 3111), with no `listen(0)` random-port fallback. Verified in `electron/main.cjs`; the app's localStorage origin is therefore stable across launches.
- The user did not provide a separately recorded FEN/move-history string in this confirmation. I record functional restoration as user-confirmed; I do **not** claim a new independent before/after FEN or move-history diff beyond that.
- Fixed-build SHA-256 (staged and release2 copies):
  - `ChessPro Portable 1.2.2.exe` — `c7b3d5ba239b2390669fedf89b60947c2e7ba357dfbb5910f3c9ff163522030b`
  - `ChessPro Setup 1.2.2.exe` — `cf78c46b9bfeb6e0f842eeca98ca1a6c19ce745550b00bb911e2ace716704743`
- This section records only the user's manual test. It does not replace an independent automated process-exit test from this environment; that attempt remained blocked by packaged-app launch failures. At the time of this note, no v1.2.2 release/tag had been created; v1.2.2 was later published on 2026-12-17.

## Critical bug: unfinished game lost after restart

### Actual root cause
The Electron main process starts its local static server with `server.listen(0)`, which assigns a **random port on every launch**. The app is a browser app (React in Chromium); Chromium scopes `localStorage` by **origin** (`http://127.0.0.1:<port>`). The current game (`chesspro.current.v1`) was therefore saved under the origin of the previous launch (for example `http://127.0.0.1:55183`), and on the next launch the app came up on a new random port (for example `http://127.0.0.1:63924`) with empty localStorage. The app correctly loaded a new game; it was not reading the old origin's data.

Evidence:
- `chesspro-main.log` records different static-server ports on each boot: 55203, 63924, 55306, 62254, 57765, 59792, etc.
- The Chromium LevelDB contains the same keys under many origins: `http://127.0.0.1:50029`, `:52621`, `:55183`, `:55203`, `:55306`, `:57765`, `:58710`, `:59148`, `:59792`, `:60704`, `:61433`, `:62254`, `:62541`, `:63924`, etc.
- `chesspro.current.v1` is present in the leveldb (e.g. a 12-move Very Easy game at `:55183`), but the next launch used a different origin.

### Fix
`electron/main.cjs` now uses a fixed loopback port (`CHESSPRO_PORT` override, default **3111**) and never falls back to a random port. This makes the localStorage origin stable, so `chesspro.current.v1` survives process exit and relaunch. A QA-only `CHESSPRO_USER_DATA` override was added so packaged testing can use a separate userData profile. The normal app still uses `%APPDATA%\ChessPro`.

Files changed:
- `electron/main.cjs` — fixed port; QA userData override; explanatory comment.
- Rebuilt `dist` and repackaged 1.2.2.
- `QA_1.2.2.md` — this update.

### Storage mechanism
Unchanged at the app-data level: Chromium `localStorage` keys:
- `chesspro.current.v1` — unfinished/current game (FEN, moves, PGN, difficulty, player color, result/endedReason, clocks, startedAt).
- `chesspro.history.v1` — completed games.
- `chesspro.profile.v1` — Elo/profile/achievements.
- `chesspro.settings.v1` — settings.
Writes happen through the existing store after completed moves; the fix is origin stability, not a new storage format. For the real packaged test, the QA profile must be the same before/after restart.

### Before/after (old build, observed)
- Before: current game saved at `http://127.0.0.1:55183` with 27 moves:
  FEN `8/3k2K1/3B3p/8/6P1/4n3/PP5P/1N6 w - - 1 44`
  moves `e4 e5 d3 Nf6 Qf3 Nc6 d4 Nxd4 Bc4 Nxc2+ Kd2 Nxa1 Kc3 d5 exd5 Bg4 Qf5 Bb4+ Kxb4 Qd6+ Kc3 Ng8 Qxg4 Nf6 Qxg7 Ne4+ Kd3 Nxf2+ Ke2 O-O-O Qxf7 Nxh1 Nf3 Nc2 Nxe5 Qg6 d6 b6 dxc7 Qd3+ Bxd3 Nd4+ Ke3 Nc2+ Ke4 Rd4+ Kf5 Ng3+ Kf6 Rd6+ Ke7 Rxd3 Kf6 Rd6+ Kg5 h6+ Kg4 Ne3+ Kf4 Nc2 Be3 Rf6+ Qxf6 Nh5+ Kf5 Re8 Bxb6 Nxf6 Bxa7 Nd5 Nc6 Kxc7 g4 Rf8+ Kg6 Rf6+ Kg7 Nb6 Bxb6+ Kxc6 Bd4 Rd6 Be5 Kd7 Bxd6 Ne3`
- After restart on the old build: new port/origin, current not visible → new game. This is the reported bug.

### Fixed-build packaging
- `release\staging-clean-1.2.2\ChessPro Setup 1.2.2.exe` — 401,939,780 bytes — SHA-256 `cf78c46b9bfeb6e0f842eeca98ca1a6c19ce745550b00bb911e2ace716704743`
- `release\staging-clean-1.2.2\ChessPro Portable 1.2.2.exe` — 355,476,083 bytes — SHA-256 `c7b3d5ba239b2390669fedf89b60947c2e7ba357dfbb5910f3c9ff163522030b`

### Actual process-exit restart testing
- The fixed build was packaged and launched attempts were made with a separate QA profile (`%APPDATA%\ChessPro-QA`) and fixed port 3111.
- **The packaged app did not remain running / did not produce a QA log in this environment**, so the full four-move → quit-all → relaunch → Resume → FEN/move-history comparison could not be completed as an independent automated process-exit test.
- Earlier page-reload tests (not a restart) are not counted as PASS for this bug.
- **User manual confirmation (latest fixed portable):** the user reports that the game-saving/restoration issue is fixed, unfinished games persist, and Resume Game after restart works. This is the authoritative manual result for the critical bug; it does not add a new FEN/move-history measurement because none was supplied.
- Unit/build checks before packaging: 162/162 tests; production build pass.

### Status
- Critical persistence bug: fixed in source/build; **manually confirmed by the user** on the latest fixed 1.2.2 portable (game saving/restoration and Resume after restart).
- Independent automated real process-exit test: **NOT COMPLETED / BLOCKED** in this environment by packaged-app launch failures. This is an additional test limitation, not a denial of the user's manual result.
- Remaining: Windows installer install/launch/persist/uninstall QA; full seven-level AI matrix; AI reliability stress/timeout/retry/cancel/rapid; board matrix (castling/capture/check/checkmate/undo/redo/flip/Black/restored); victory/draw/checkmate results and reduced motion; Android JDK/Gradle/SDK assessment/build only if a compatible JDK exists.
- No v1.2.2 tag/release/assets created. v1.2.1 untouched. No protected release overwritten.

## Final QA phase — 15 Dec 2026

### Scope and method
- Automated suite: `npm test` (16 files / 164 tests), `npm run build` (tsc + Vite production build), typecheck/build clean.
- New regression test: `tests/static-port.test.ts` guards the fixed 3111 port, absence of `listen(0)`, and the QA userData override. This is a source-level guard for the persistence/origin root cause; it is not a substitute for a real packaged restart.
- Packaged portable UI QA: built `dist` served in an isolated browser profile on 127.0.0.1:3112 (the Electron app window/process launch was blocked in this environment; the user separately confirmed the packaged portable persistence/resume).
- Installer: staged fixed `ChessPro Setup 1.2.2.exe`; silent install attempt did not create the custom target directory; GUI install not driven.
- Android: inspected only; no JDK/`java` on PATH; no APK built or claimed.

### Automated results
| Test | Action | Expected | Actual | Status |
|---|---|---|---|---|
| TypeScript/build | `npm run build` | Clean typecheck + production build | Passed; dist 496.32 kB JS / 64.87 kB CSS | PASS |
| Regression suite | `npm test` | All tests pass | 16 files / 164 tests passed | PASS |
| Fixed-port regression | `tests/static-port.test.ts` | Fixed 3111, no `listen(0)`, QA override present | Passed | PASS |

### AI difficulty — configuration vs strength
The task brief said six levels. The actual implementation has **seven displayed levels**: Very Easy, Easy, Casual, Medium, Advanced, Expert, Master. All seven are configured in `src/core/engine.ts` and are exercised by `tests/ai-difficulty.test.ts`.

| Level | Stockfish skill | Depth | Movetime | Notes |
|---|---:|---:|---:|---|
| Very Easy | 0 | 1 | 100 ms | `blunderChance: 0.35` declared, but `Play.tsx` does not use it; no random fallback |
| Easy | 4 | 2 | 250 ms | `blunderChance: 0.12` declared, not used |
| Casual | 8 | 4 | 450 ms | `blunderChance: 0.05` declared, not used |
| Medium | 12 | 7 | 800 ms | deterministic |
| Advanced | 15 | 10 | 1400 ms | deterministic |
| Expert | 18 | 14 | 2200 ms | deterministic |
| Master | 20 | 22 | 3500 ms | deterministic |

- Configuration verification: **PASS** — every level has distinct skill/depth/movetime; the levels are progressive; master is depth 22 / 3500 ms; no random-move fallback is used by the AI request path.
- Unit tests: **PASS** — 7 distinct levels; monotonic depth/movetime/skill; beginner levels shallow; master serious.
- Playing-strength evaluation: **NOT STATISTICALLY MEASURED**. The brief explicitly requires separating configuration from strength; this report does not claim Easy is too hard or Master is strong enough from configuration alone. Browser smoke observed legal AI replies at Very Easy after resume/play; a full 7-level playing sweep was not completed because the app's difficulty control is behind the start/new-game modal and the scripted UI sequence did not reliably reach it. That UI sweep is **NOT TESTED / PARTIAL**.
- No random-move fallback; no level renaming without behavior changes; Easy remains configured shallow (depth 2 / 250 ms / skill 4).

### AI reliability and recovery
- Code inspection: request guard keyed by FEN, `aiThinking` lock, timeout (max 5000 ms above movetime), abort/cleanup, `retryAi`, engine-error UI. No duplicate search or permanent lock found in code.
- Browser smoke: resumed a 2-move unfinished game, played c2/c4, AI replied Nc6; 4 plies recorded; board 64; no illegal move observed in that smoke.
- Repeated responses, long sequences, engine initialization failure, search timeout, retry, cancellation, rapid interactions, restart-during-game, engine error recovery: **NOT TESTED** as explicit stress scenarios. The automated suite and code review cover parts; the full matrix is still required.

### Chessboard / UI regression
- Browser smoke: 64 squares; restored unfinished game at e4/e5; played c4; AI Nc6; 4 plies; no missing/duplicate pieces observed in that smoke.
- Normal movement, captures, castling, check indicators, checkmate, stalemate/draws, undo/redo, board flipping, White/Black perspectives, move highlights, rapid consecutive moves, saved-game restoration beyond the one 2-move resume: **NOT TESTED / PARTIAL** in the browser. Existing unit tests cover chess logic/history; the full browser matrix is not complete.
- No flickering/missing/duplicate pieces were observed in the smoke; absence in a smoke is not a full regression PASS.

### Result experience
- Earlier packaged smoke: resignation produced a DEFEAT overlay with 14 particles, stats/actions; the user separately confirmed persistence/resume.
- Actual checkmate victory/defeat, stalemate/draw, reduced-motion, sound disabled/enabled, animation-blocking-controls, incorrect result messages: **NOT TESTED**. The resignation-only overlay must not be treated as the full result-experience PASS.

### Windows installer
- Staged fixed installer: `release\staging-clean-1.2.2\ChessPro Setup 1.2.2.exe`, 401,939,780 bytes, SHA-256 `cf78c46b9bfeb6e0f842eeca98ca1a6c19ce745550b00bb911e2ace716704743`.
- Silent install attempt with `/S /D=C:\Users\hp\ChessPro-QA-Install` exited 0 but did not create the custom target directory; GUI install/shortcuts/installed launch/persistence/shutdown/uninstall/data-preservation were **NOT TESTED**.
- Existing 1.2.1 installation/protected releases were not overwritten or modified. No installer PASS is claimed.

### Android
- No `java` on PATH; `JAVA_HOME` empty. Android SDK directory exists (`build-tools`, `platforms`, `platform-tools`, etc.).
- Android project: Capacitor 9.2.0, AGP 9.4.1, Gradle 9.8.2, compile/target SDK 37, min SDK 26, appId `com.chesspro.app`.
- Local persistence implementation present in the web app/Android Capacitor project; no APK built or functionally tested.
- Exact safe requirement: a compatible JDK 17+ (AGP 9.x/Gradle 9.8.2; JDK 21 recommended) with `JAVA_HOME` set, plus the existing Android SDK/accept/licenses; do not download/install without approval. Android is **PENDING / NOT TESTED**.

### Performance and security
- Static scan: no telemetry/analytics/credentials/secrets found in `src`, `electron`, `public`, or package metadata; onboarding/About state local-only/no-account/no-telemetry.
- Runtime startup/memory/CPU/AI-thinking/CPU and animation smoothness: **NOT MEASURED** because the packaged app window/process launch was blocked in this environment.
- Local-only storage confirmed by architecture (Electron/Chromium localStorage, no cloud/account); no accidental publication of backups/private data observed.

### Final release readiness
- Critical persistence bug: fixed in source/build; **user manual confirmation** on the latest fixed portable (game saving/restoration and Resume after restart).
- Independent automated process-exit test: still **NOT COMPLETED / BLOCKED** in this environment by packaged-app launch failures; the new source-level regression test guards the origin fix.
- Remaining before release readiness: installer GUI/custom-dir/shortcuts/launch/persistence/shutdown/uninstall/data-preservation; full 7-level AI playing sweep; AI reliability stress matrix; full board matrix; actual checkmate/draw/result endings/reduced-motion/sound; runtime performance; Android JDK/build/device test.
- No v1.2.2 GitHub tag/release/assets; v1.2.1 untouched; protected releases untouched.

## Practical QA completion — prepared procedures (15 Dec 2026)

### Status legend used below
- **AUTOMATED PASS:** reproducible suite/build result.
- **PACKAGED-PORTABLE PASS:** verified in the packaged fixed build/portable, not just source/page reload.
- **USER-CONFIRMED PASS:** the user manually tested it.
- **NOT TESTED:** the test was not performed.
- **BLOCKED:** the test could not be performed in this environment or requires a decision/approval.

### 1. Windows installer investigation
- NSIS config (`electron-builder.json`): `oneClick: false`, `perMachine: false`, desktop/start-menu shortcuts enabled, custom directory supported. This is a normal GUI installer, not a one-click/uninstall-only stub.
- The silent attempt `ChessPro Setup 1.2.2.exe /S /D=C:\Users\hp\ChessPro-QA-Install` returned exit 0 but left the target directory empty (no installed files/shortcuts). `/S` silent install did not complete or did not honor the custom directory in this run; exit 0 must not be read as success.
- `/D` must be the last parameter and unquoted for NSIS; the GUI uses its own directory field. The installer should be tested through its GUI, not assumed from the exit code.
- Safe GUI procedure:
  1. Do not run the installer as an upgrade to the existing 1.2.1 installation. Close any running ChessPro process only for the test; do not uninstall/overwrite 1.2.1.
  2. Back up `%APPDATA%\ChessPro` (current user profile) and `%LOCALAPPDATA%\Programs\ChessPro` (1.2.1 install) if available; record their sizes/hashes.
  3. Run `release\staging-clean-1.2.2\ChessPro Setup 1.2.2.exe`; choose Install; browse to the isolated QA directory `C:\Users\hp\ChessPro-QA-Install`; complete installation.
  4. Verify files, desktop/start-menu shortcuts, and the installed `ChessPro.exe`; launch it with `CHESSPRO_USER_DATA=%APPDATA%\ChessPro-QA-Install` (or an equivalent isolated profile) to avoid mixing with the 1.2.1 profile.
  5. Play at least four moves, record FEN/moves, close all ChessPro processes, relaunch the installed executable with the same QA profile, verify Resume/FEN/moves/turn/difficulty/orientation, then close.
  6. Run uninstall; verify it asks/warns before deleting user data and does not silently delete the QA profile or 1.2.1 data. Restore/clean the QA profile/directory only after the test; do not delete user data without a clear warning.
- Actual GUI install/launch/persistence/shutdown/uninstall/data preservation: **NOT TESTED / BLOCKED** in this environment; the silent attempt was not a valid PASS.

### 2. AI testing procedure — all seven levels
Actual implementation has seven levels: Very Easy, Easy, Casual, Medium, Advanced, Expert, Master. Configuration is in `src/core/engine.ts`; the automated test verifies 7 distinct/progressive settings. The procedure below is for real-app UI testing and does not modify gameplay.

Simple repeatable procedure:
1. Launch the fixed fixed-port build/portable with a separate QA profile (`CHESSPRO_USER_DATA` for the packaged build; a browser QA profile for the built-dist UI test).
2. Play vs Computer; choose White; set the target level; start a new game; discard any unfinished game only through the app's explicit confirmation.
3. Play this short, legal opening and record the AI's replies:
   `1. e4 e5 2. Nf3 Nc6 3. Bb5 a6 4. Ba4 Nf6 5. O-O Be7 6. Re1 b5 7. Bb3 d6 8. c3 O-O 9. h3 Nb8 10. d4 Nbd7`
4. For each level: verify the selected level is shown in the Play header; verify the AI reply is a legal move (use chess.js or a board FEN validator); verify the board unlocks for the player after the reply; verify no “Analyzing…”/thinking indicator remains after the engine movetime + a short margin; verify the move list has no duplicate/lost ply and the search was not restarted repeatedly; verify no “engine returned no move/invalid move” error.
5. Repeat for Very Easy, Easy, Casual, Medium, Advanced, Expert, Master. Use one new game per level; reset the QA profile or use the app's explicit new-game confirmation between levels.
6. Record: level, selected setting shown, AI reply SAN, FEN after the reply, whether the board unlocked, time to reply, any error, any duplicate search/stuck indicator, and the move count.
7. Do not claim playing strength from configuration alone. For strength, run suitable repeatable games/positions and record results; this report only covers configuration and smoke/legal-response behavior unless such games are actually played.

Expected: each level's selected configuration reaches Stockfish; the AI returns a legal move; the board is not stuck; no duplicate searches; Easy remains shallow/beginner-friendly; Master is depth 22/3500 ms/skill 20. Actual playing-strength ranking: **NOT MEASURED / NOT CLAIMED** unless games are played.

Current automated configuration result: **PASS** (164/164 includes the 7-level config test). Real-app seven-level UI sweep: **NOT TESTED/PARTIAL**; only a Very Easy browser smoke (resume/play; AI Nc6) was completed.

### 3. Gameplay test scenarios (validated with chess.js)
These are legal sequences/FENs prepared for the real-app UI or a QA board harness. They are not claims that the UI matrix was executed.

| Test | Sequence / position | Result |
|---|---|---|
| Short castling | `1. e4 e5 2. Nf3 Nc6 3. Bc4 Bc5 4. O-O` | Legal; FEN `r1bqk1nr/pppp1ppp/2n5/2b1p3/2B1P3/5N2/PPPP1PPP/RNBQ1RK1 b kq - 5 4` |
| Capture | `1. e4 e5 2. Nf3 Nc6 3. Nxe5` | Legal; FEN `r1bqkbnr/pppp1ppp/2n5/4N3/4P3/8/PPPP1PPP/RNBQKB1R b KQkq - 0 3` |
| Check / checkmate | `1. f3 e5 2. g4 Qh4#` | Legal; checkmate; FEN `rnb1kbnr/pppp1ppp/8/4p3/6Pq/5P2/PPPPP2P/RNBQKBNR w KQkq - 1 3` |
| Undo/redo | `1. e4 e5 2. Nf3 Nc6 3. Bb5 a6` | Legal; FEN `r1bqkbnr/1ppp1ppp/p1n5/1B2p3/4P3/5N2/PPPP1PPP/RNBQK2R w KQkq - 0 4` |
| Flip / black perspective | `1. e4 e5 2. Nf3 Nc6` | Legal; FEN `r1bqkbnr/pppp1ppp/2n5/4p3/4P3/5N2/PPPP1PPP/RNBQKBNR w KQkq - 2 3` |
| Rapid consecutive moves | `1. e4 e5 2. Nf3 Nc6 3. Bb5 a6 4. Ba4 Nf6 5. O-O Be7 6. Re1 b5` | Legal; FEN `r1bqk2r/2ppbppp/p1n2n2/1p2p3/B3P3/5N2/PPPP1PPP/RNBQR1K1 w kq - 0 7` |
| Stalemate / draw | `7k/5Q2/6K1/5B2/8/8/8/8 b - - 0 1` | Valid stalemate/draw position; no legal black moves; `isStalemate`/`isDraw` true |

Use the app's Local Player vs Player mode or a QA board harness for both-side sequences; the packaged app's Play screen is Player vs Computer. The stalemate FEN has no legal moves, so a QA harness/FEN loader is required if the app cannot load positions directly. Full UI matrix: **NOT TESTED/PARTIAL**; unit tests cover chess logic/history.

### 4. Result animation test procedures
Prepare separate runs, not a single resignation test:
- Player victory/checkmate: play a legal mate sequence (e.g. Fool's Mate from the defender side or a forced mate in the QA profile) and verify the victory overlay, reason, particles, victory sound if enabled, statistics/Elo change, Review Game, New Game.
- Player defeat/checkmate: play the corresponding loss; verify defeat overlay, reason, particles/sound/stats, Review/Play Again.
- Draw: use the stalemate FEN or a legal drawn position; verify the distinct draw overlay/reason, statistics, actions, and no victory/defeat text.
- Resignation: resign deliberately; verify the resignation overlay/reason/statistics/actions.
- Reduced motion: enable reduced motion and repeat each ending; verify particles/animations are reduced/skipped and controls remain usable.
- Sound off/on: verify the result sounds respect the sound settings and that silence does not block controls.
- Check animations/controls: verify animations do not block buttons/Review/New Game/Home.
Current: resignation overlay smoke only; actual checkmate/draw/victory/defeat/reduced-motion/sound matrix: **NOT TESTED**.

### 5. Android JDK 21 preparation (no installation performed)
Do not install a JDK without approval. Exact safe instructions for the user:
1. Use a reputable JDK 21 distribution (Eclipse Temurin/Adoptium or another vendor-supported JDK 21). Download the Windows x64 JDK 21 installer/archive from the vendor's official site; do not use an unknown bundle.
2. Verify the archive/signature if the vendor provides one; install to a local path (e.g. `C:\Java\temurin-21`). Do not change global Windows settings without approval.
3. For a scoped build, set a temporary/user environment variable rather than a permanent global change if policy requires:
   - PowerShell temporary: `$env:JAVA_HOME = 'C:\Java\temurin-21'`; `$env:Path = "$env:JAVA_HOME\bin;$env:Path"`.
   - Or a user-level `JAVA_HOME`/`Path` update only with explicit approval.
4. Verify: `java -version` shows 21.x; `javac -version` shows 21.x; `& "$env:JAVA_HOME\bin\java" -version`.
5. Verify Gradle: `cd android; .\gradlew.bat --version`; it should report Gradle 9.8.2 and a compatible JVM. Gradle 9.8.2/AGP 9.4.1 require JDK 17+; JDK 21 is the recommended target. If Gradle reports an unsupported JVM, do not force it; report the exact error.
6. Verify Android SDK: `ANDROID_HOME`/`ANDROID_SDK_ROOT` points to the installed SDK; `sdkmanager --list`/licenses accepted; build-tools/platforms present.
7. Only then: `npm run android:build` or `cd android; .\gradlew.bat assembleRelease`; install/test on a device/emulator; an APK must be functionally tested, not merely generated.
Current: no JDK/`java`; no APK; Android is **PENDING/NOT TESTED**.

### Final status by category
- **AUTOMATED PASS:** typecheck/build; 164/164 tests; 7-level AI configuration test; fixed-port regression test.
- **USER-CONFIRMED PASS:** fixed portable game saving/restoration and Resume after restart.
- **PACKAGED-PORTABLE PASS:** limited smoke (launch/Play/64 squares, Very Easy AI reply, resume 2 moves + c4/Nc6 4 plies, resignation DEFEAT/14 particles/stats from earlier smoke). Not a full matrix.
- **NOT TESTED:** installer GUI/custom dir/shortcuts/launch/persistence/shutdown/uninstall/data preservation; full seven-level AI UI sweep; AI reliability stress; full castling/capture/check/checkmate/stalemate/draw/undo/redo/flip/black/rapid UI matrix; actual victory/defeat/draw/checkmate animations/sound/reduced motion; runtime performance; Android build/device.
- **BLOCKED:** packaged app window/process launch in this environment for independent automated restart/performance tests; GUI installer execution; Android JDK/SDK build (no JDK; no installation without approval).
- No v1.2.2 tag/release/assets; v1.2.1 and protected releases untouched.

### Builds/locations/checksums
- `release\staging-clean-1.2.2\ChessPro Setup 1.2.2.exe` — 401,939,780 bytes — `cf78c46b9bfeb6e0f842eeca98ca1a6c19ce745550b00bb911e2ace716704743`
- `release\staging-clean-1.2.2\ChessPro Portable 1.2.2.exe` — 355,476,083 bytes — `c7b3d5ba239b2390669fedf89b60947c2e7ba357dfbb5910f3c9ff163522030b`
- Same copies in `release2/`. v1.2.1 release assets untouched.

### 8. Android final polish pass — APK installed and verified (separate from this Windows QA record)

The final Android 1.2.2 polish pass was installed with `adb install -r` on the Redmi Note 11 SE and verified: package/version 2/1.2.2, installed base hash equals the final APK, debug certificate matches, cold MainActivity launch OK, no FATAL/AndroidRuntime/ANR lines, and local data keys/dataDir preserved. No uninstall/data clear/manual UI interaction was used; visual/touch/audio/performance remain for manual checking. It is not a Windows package and does not change any Windows protected release.

- Implemented Android-only: Play vs Computer primary (Quick Play removed), start/resume/New Game overlays, board fit/no page scrolling, captured pieces, compact controls, collapsible panels, logo branding, puzzle completion overlay, and Streamer mode (music off, SFX on).
- Preserved: seven AI levels/Stockfish settings, chess logic, saved games/ratings/puzzle/history/settings/reviews, data, signing keys, package ID, protected releases/backups.
- Checks: typecheck PASS; 18 test files / 174 tests PASS; build 1640 modules PASS; capacitor:sync PASS; Gradle assembleDebug BUILD SUCCESSFUL with JDK 21.
- Final APK: `.tmp/staging-android-final-polish/ChessPro Android Debug 1.2.2 Final Polish.apk`; 8,001,154 bytes; SHA-256 `aa07b26042ede76c3adc084876a1e2032d7ac2d7f62114a181aaac7f25a20ed6`; package/version 2/1.2.2; minSdk 26; target/compile SDK 37; verified with `aapt dump badging`.
- **Not verified:** visual/touch/audio/performance/board fit on the phone; manual testing required. No final install/data clear/uninstall/sign/publish/commit/tag/push beyond the required `adb install -r` update.
- Windows: this record remains Windows QA; no Windows packaging/manual smoke was run for the Android-only pass. A Windows packaging check remains recommended before any release.
