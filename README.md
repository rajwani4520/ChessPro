# ChessPro 1.2.1

A complete, offline-first chess application for Windows and Android. ChessPro combines a local Stockfish engine, seven difficulty levels, puzzles, lessons, openings, game review, a local rating, history, statistics and achievements in one responsive application.

No account, advertisement, analytics, telemetry or mandatory internet connection is used by the core application.

## Status

- Web build and logic: verified locally with automated tests and browser smoke tests.
- Windows: NSIS installer and portable build produced (unsigned; see limitations).
- Android: release APK built, aligned and signed; signature verified. Installation on a physical device/emulator was not performed in this environment.
- GitHub publication: not performed. No repository, release or binary upload has been made.

The application is prepared for release, but the final acceptance criteria that require hardware installation or performance measurement are recorded as NOT TESTED in [TEST_REPORT.md](TEST_REPORT.md).

## Features

- Player vs Computer at Very Easy, Easy, Casual, Medium, Advanced, Expert and Master.
- Local Player vs Player, multiple clocks, undo/redo, board rotation, move confirmation and legal-move indicators.
- Full chess rules: castling, en passant, promotion, check, checkmate, stalemate, threefold repetition and the fifty-move rule.
- Save/resume an unfinished game, PGN/FEN import and export, game history with filtering and deletion.
- Game Review with Stockfish evaluations, accuracy, an evaluation graph, best moves, principal variations, move classifications and saved/reopenable reviews.
- 25 verified puzzles across mate-in-one, endgame and other categories, with hints, retry, explanations and local progress.
- Nine lessons and a twelve-opening reference library with example positions.
- Local Elo-style rating, rating history, per-difficulty statistics and achievements.
- Bundled sound effects and ambient music, volume/mute controls, reduced-motion support and adaptive performance profiles.
- Light/dark/system themes, board colours, piece styles, interface scaling, engine settings and data export/import/reset.

## Architecture

- **React 19 + TypeScript + Vite** for the shared UI and application logic.
- **chess.js** for authoritative move generation and rule validation.
- **Stockfish 19 (lite-single WASM)** bundled locally and loaded in a web Worker; no engine service or network dependency.
- **Electron** for the standalone Windows application, with a loopback static server and context-isolated preload.
- **Capacitor 9 + Android Gradle** for the Android APK, sharing the same web build and logic.
- Local persistence through versioned `localStorage` keys; ratings, history, reviews, puzzle progress and settings never leave the device by default.

The desktop and Android apps share the same web bundle and core modules. Electron provides a native window, tray/menu and file/system integration; Capacitor provides the Android shell, permissions model and app lifecycle. This was chosen over separate native implementations to keep chess rules, rating, review and storage logic single-sourced while still producing genuine native-installed packages.

## Quick start

```bash
npm install
npm run dev          # web development server
npm test             # automated core tests
npm run build        # TypeScript + production web build
npm run preview      # serve the production build
```

Windows package:

```bash
npm run pack:win
```

Android (after `npx cap sync android` and a completed Gradle build):

```bash
cd android
./gradlew assembleRelease
```

## Project structure

```
src/
  components/   Board, MoveList, Clock, EvalGraph, UI primitives, dialogs
  core/         chess rules, engine wrapper, Elo, analysis, storage, settings, data
  screens/      Dashboard, Play, Puzzles, Lessons, Openings, Review, History,
                Statistics, Achievements, Settings, About
tests/          core rule, Elo, PGN, classification and analysis tests
electron/       Electron main process and preload
android/        Capacitor Android platform
public/         stockfish WASM/JS, puzzles, audio
release/        final installers, APK and SHA-256 checksums
```

## Data and privacy

All user data is stored locally in the browser/application storage. The app does not require login and does not send games, positions or analytics to a server. Data can be exported, imported or reset from Settings.

## Limitations and honest status

- Windows builds are unsigned because no code-signing certificate is configured. SmartScreen may warn; signing is documented in BUILD_INSTRUCTIONS.md.
- The Android APK is signed with a local test keystore kept outside version control. Production releases should use the developer's upload key.
- Installation and gameplay on a physical Windows/Android device were not executed in the build environment; see TEST_REPORT.md.
- Performance on the specified Intel i7-10810U/16 GB and mid-range Android devices was not measured. No performance numbers are invented.
- The ChessPro rating is a local estimate, not an official FIDE, Chess.com or Lichess rating.
- The puzzle library contains 25 verified positions; tactical diversity is intentionally conservative rather than padded with unverified positions.

## Licence

ChessPro is distributed under the GNU General Public License v3-or-later because it bundles Stockfish, which is licensed under GPLv3. See [LICENSE](LICENSE), [THIRD_PARTY_LICENSES.md](THIRD_PARTY_LICENSES.md) and [DEPENDENCIES.md](DEPENDENCIES.md).
