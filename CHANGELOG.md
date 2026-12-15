# Changelog

All notable changes to ChessPro are documented here. The format follows Keep a Changelog where practical, and the project uses semantic versioning.

## [1.2.1] — 2026-12-15
- Premium UI polish: consistent design system, navigation/active states, responsive layouts, puzzle turn indicator and solver-side orientation, review explanation hierarchy, and check highlighting for both colours.
- Puzzle reliability: validated turn indicators, rapid Next/Previous safety, loading/error states, and recoverable invalid-FEN handling.
- Game Review: expanded explanations/expandable analysis, board annotation limits/arrow clarity, and review-specific fixes.
- Board: check rings derived from FEN for both colours, corrected coordinates, castling last-move highlighting, and animation stability.
- Sound: 19 original synthesized assets, manifest, overlap/mute controls, and canonical puzzle-incorrect cue.
- Cleanup: removed temporary scratch data; added `CLEANUP_AUDIT.md`; staged clean Windows build.

## [1.0.0] — 2026-12-14

### Added

- Complete offline-first chess application with Dashboard, Play, Puzzles, Lessons, Openings, Game Review, History, Statistics, Achievements, Settings and About.
- Player vs Computer at seven difficulty levels and Local Player vs Player, with clocks, undo/redo, board rotation, move confirmation, legal-move indicators, check indicators and save/resume.
- Full chess rules through chess.js: castling, en passant, promotion, check, checkmate, stalemate, threefold repetition and the fifty-move rule.
- PGN/FEN import/export, history filtering/deletion, local rating changes and rating history, per-difficulty statistics and achievements.
- Game Review with Stockfish evaluations, accuracy, evaluation graph, best moves, principal variations, ten classification labels and saved/reopenable reviews.
- 25 verified puzzles with categories, levels, hints, retry, explanations and progress tracking.
- Nine lessons and a twelve-opening reference library with example positions.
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
