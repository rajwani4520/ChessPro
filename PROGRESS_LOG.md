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
