# Changelog

All notable changes to ChessPro are documented here. The format follows Keep a Changelog where practical, and the project uses semantic versioning.

## Related documentation

- [README](README.md) — project overview, downloads, features and support.
- [BUILD_INSTRUCTIONS](BUILD_INSTRUCTIONS.md) — build and packaging context.
- [SECURITY](SECURITY.md) — security and signing context.
- [PRIVACY](PRIVACY.md) — local data and network behavior.
- [CONTRIBUTING](CONTRIBUTING.md) — development and pull-request guidance.

## [1.2.1] — 2026-12-15
- Premium UI polish: consistent design system, navigation/active states, responsive layouts, puzzle turn indicator and solver-side orientation, review explanation hierarchy, and check highlighting for both colours.
- Puzzle reliability: validated turn indicators, rapid Next/Previous safety, loading/error states, and recoverable invalid-FEN handling.
- Game Review: expanded explanations/expandable analysis, board annotation limits/arrow clarity, and review-specific fixes.
- Board: check rings derived from FEN for both colours, corrected coordinates, castling last-move highlighting, and animation stability.
- Sound: 19 original synthesized assets, manifest, overlap/mute controls, and canonical puzzle-incorrect cue.
- Puzzle library: expanded from 25 to 504 positions (500 CC0 Lichess plus 4 curated), with selection/verification scripts.
- Openings: expanded from 12 to 18 reference openings, each with three example continuations (54 variations; 72 catalogue entries).
- Cleanup: removed temporary scratch data; added `docs/testing/CLEANUP_AUDIT.md`; staged clean Windows build.

## [1.2.2] — 2026-12-17

### Fixed
- Electron static server now uses fixed port 3111 (no random `listen(0)` fallback), stabilising the localStorage origin so unfinished games and Resume survive restart.
- Fixed Electron userData initialization order: `CHESSPRO_USER_DATA` is now applied before `app.whenReady()` and before default-session initialization, so logs, Chromium localStorage and the app window use the same profile. Invalid/unusable paths fail safely; default behavior is unchanged when the variable is unset.
- Android engine initialisation timeout raised from 15 s to 30 s.
- Android: dedicated responsive game layout, Play start dialog, puzzle completion overlay, Streamer mode, current logo/launcher assets.
- Version metadata aligned to 1.2.2 (package.json; Android versionCode 2 / versionName 1.2.2).

### Added
- Automated regressions for AI level configuration, Android navigation/final polish, history dedupe, fixed-port/storage origin, the retired puzzle archive guard, and the new userData initialization-order/override-path tests.

### Changed
- Removed the retired 25-puzzle `puzzles.pre-upgrade.json` from the web/Android bundle; `puzzles.json` remains 504 entries.
- Packaging exclusions consolidated in `electron-builder.json`; candidate build output kept isolated.

### Verification
- `npm run typecheck`: PASS.
- `npm test`: 19/19 files, 187/187 tests PASS.
- `npm run build`: PASS.
- Candidate Windows installer/portable built with hashes/sizes recorded; portable launched with an isolated profile; default localStorage unchanged.
- Automated UI navigation/persistence was not independently completed in this pass; user-reported manual game testing is recorded separately. This agent did not independently witness the manual UI actions.
- Windows EXEs are unsigned; SmartScreen may warn.

### Release
v1.2.2 Windows installer and portable assets; no Android APK published.

## [1.0.0] — 2026-12-14

### Added

- Complete offline-first chess application with Dashboard, Play, Puzzles, Lessons, Openings, Game Review, History, Statistics, Achievements, Settings and About.
- Player vs Computer at seven difficulty levels and Local Player vs Player, with clocks, undo/redo, board rotation, move confirmation, legal-move indicators, check indicators and save/resume.
- Full chess rules through chess.js: castling, en passant, promotion, check, checkmate, stalemate, threefold repetition and the fifty-move rule.
- PGN/FEN import/export, history filtering/deletion, local rating changes and rating history, per-difficulty statistics and achievements.
- Game Review with Stockfish evaluations, accuracy, evaluation graph, best moves, principal variations, ten classification labels and saved/reopenable reviews.
- 25 verified puzzles with categories, levels, hints, retry, explanations and progress tracking.
- Nine lessons and a twelve-opening reference library at 1.0.0; the library was later expanded to 18 openings, 54 example continuations and 72 catalogue entries (see 1.2.1).
- Bundled sound effects and ambient music, volume/mute controls, reduced motion, adaptive performance profiles and engine settings.
- Windows NSIS installer and portable build via Electron; Android release APK via Capacitor/Gradle.
- Automated core tests, build/type-check scripts, SHA-256 checksums and project documentation.

### Fixed

- Engine PV parsing now retains UCI coordinate moves; review converts PVs to SAN sequentially.
- AI now moves when it is the engine's turn (previous condition waited for the human).
- Engine configure handshake supports multiple concurrent waiters, preventing readiness stalls.
- Resignation no longer blocked by a duplicate finishing guard; completed games are saved and current games cleared.
- Board destination clicks now move instead of re-selecting the square; promotion clicks are handled in puzzles.
- Review PV no longer mixes UCI coordinates after the first move.
- Packaged Electron startup no longer fails with `await is only valid in async functions...`: `createWindow()` is async, the static server starts and is verified before the BrowserWindow is created/loaded, startup failures show a dialog and quit, and shutdown closes the server cleanly.
- Puzzles screen now reports the actual loaded puzzle count instead of an unsupported level/category claim.

### Packaging

- Windows installer/portable artifacts are unsigned (no code-signing certificate configured).
- Android APK is signed with a local test keystore; installation/on-device testing is not included in this environment.
