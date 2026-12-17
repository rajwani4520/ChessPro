# Progress log — ChessPro (new project)

All work is in `D:\ChessPro-New`. The old ChessPro project was removed earlier and was not modified.

## Milestone 1 — inspection and safety

- Confirmed the new project directory and toolchain; old project removal report reviewed; old directory left untouched.
- Node 26/npm 12, JDK 17 then 21, Android SDK/platform 37/build-tools 36, Electron/electron-builder, Capacitor 9 available.

## Milestone 2 — architecture

- React 19 + TypeScript + Vite shared web app; chess.js rules; Stockfish 19 lite-single WASM in a Worker; Electron for Windows; Capacitor 9/Gradle for Android.
- Documented rationale: shared logic/rules/storage, native shells, offline engine, no cloud.

## Milestone 3 — foundation

- Project skeleton, types, design system/theme, storage, settings, audio assets, engine assets, puzzles data.
- Layout/navigation, dashboard, boards, clocks, move list, evaluation graph, UI primitives/modals.

## Milestone 4 — chess and engine

- Play vs AI and local PvP, clocks, undo/redo, promotion, save/resume, PGN/FEN, history.
- Seven Stockfish difficulty levels; engine worker with UCI handshake, configure and analysis.
- Browser testing exposed and fixed: empty PVs from UCI filtering, AI waiting for the wrong turn, engine configure race, board destination click/promotion handling.

## Milestone 5 — advanced features

- Game Review with classification, accuracy, graph, PV/SAN conversion, saved reviews.
- Puzzles (25 verified positions), lessons, openings, local Elo/profile, statistics, achievements, settings, about.
- Sound/music, reduced motion, adaptive performance settings, data export/import/reset.
- Fixed resignation completion (duplicate finishing guard) and review PV SAN conversion.

## Milestone 6 — platform builds

- Electron main/preload loopback server, packaging config, icons; NSIS + portable builds produced unsigned.
- Capacitor Android project, JDK 21, Gradle release build, zipalign/apksigner signing and verification; APK copied to `release/`.
- Rebuilt Windows/Android after fixes; checksums generated.

## Milestone 7 — optimisation

- Engine resources and adaptive profiles implemented; bundle ~366 kB (gzip ~114 kB), CSS ~26 kB, APK ~3.9 MB.
- Device performance/battery profiling on the specified i7-10810U and mid-range Android hardware was NOT TESTED (no hardware/measurement run).

## Milestone 8 — QA

- `npm test`: 16/16 PASS.
- `npm run build`: PASS.
- `npm audit --omit=dev`: 0 vulnerabilities.
- Browser smoke: dashboard, 25 puzzles, promoted puzzle solve, AI reply (e4 → e6), resign persistence (history 1/current cleared), review analysis + SAN PV + save, theme persistence.
- Windows/Android packaging builds PASS; installation/on-device tests NOT TESTED; performance measurements NOT TESTED.

## Milestone 9 — release preparation

- Documentation: README, BUILD_INSTRUCTIONS, TEST_REPORT, SECURITY, THIRD_PARTY_LICENSES, DEPENDENCIES, COPYRIGHT, CHANGELOG, CONTRIBUTING, PROGRESS_LOG, LICENSE (GPL-3.0), .gitignore.
- Final artifacts in `release/` with SHA-256SUMS.
- Remaining before public release: Windows/Android install and gameplay tests, target-hardware performance measurements, code signing, optional GitHub repository/release (requires explicit user approval; no publishing performed).

## Milestone 10 — packaged Electron startup fix

- Root cause: `electron/main.cjs` is CommonJS, but `createWindow()` contained top-level `await startStaticServer()` at line 89. Electron could not parse/load the main process and showed `SyntaxError: await is only valid in async functions and the top level bodies of modules`.
- Fix: made `createWindow()` async; `boot()` awaits `app.whenReady()`, starts/verifies the loopback static server, then creates and loads the BrowserWindow. Added startup/page-load/close logging to `%APPDATA%\chesspro\chesspro-main.log`, failure dialogs, a runtime server error handler, and a timed `before-quit` server shutdown. No dev server or `localhost:3001`.
- Rebuilt typecheck/tests/build and produced a new NSIS installer and portable EXE. Installed the new installer into a clean location (`C:\Users\hp\ChessPro-Test2`), launched it, and verified from the log: boot → random `127.0.0.1:50290` → `resources\app.asar\dist` → page loaded; window title `ChessPro`; clean close with no process left. The portable build was launched and closed cleanly on port `49784`.
- Also corrected the Puzzles screen header to report the actual loaded puzzle count instead of an unsupported six-level/nine-category claim.
- New hashes: Setup `c4b915818d0cc9886ba718058f6bf4825c0c0e9182e1051a9994a1db91f56ff0`; Portable `2cccc1628e4c3dbd5d911ef2fb60b5114c802e3e3dd49c566d6a00550111442e`; APK `009d3e56a08cc65035d7771733f4802b7a4aa29dba61a27816e6f613a650241b` (unchanged, still signed).
- Android: no shared game/engine/storage logic changed; the APK was not rebuilt per the no-unnecessary-rebuild instruction. The APK signature and checksum remain valid.
