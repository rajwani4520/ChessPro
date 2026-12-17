<p align="center">
  <img src="docs/assets/chesspro-banner.png" alt="ChessPro — offline-first chess for Windows and Android" width="100%">
</p>

# ChessPro

**Offline-first chess. Local AI. Serious improvement.**

ChessPro is a modern chess application for Windows, with an Android build sharing the same core logic. It combines local Stockfish AI, 504 puzzles, lessons and openings, game review, game history, a local rating, statistics and achievements in one application.

There is no account, advertising, analytics, telemetry or mandatory internet connection in the core application. ChessPro is not an online multiplayer service and is not affiliated with Chess.com, Lichess, FIDE or the Stockfish founders.

[![Latest release](https://img.shields.io/github/v/release/rajwani4520/ChessPro?label=latest%20release&color=2e7d32)](https://github.com/rajwani4520/ChessPro/releases/tag/v1.2.2)
[![License: GPL-3.0-or-later](https://img.shields.io/badge/license-GPL--3.0--or-later-blue)](LICENSE)
[![Platform: Windows](https://img.shields.io/badge/platform-Windows-2e7d32)](https://github.com/rajwani4520/ChessPro/releases/tag/v1.2.2)
[![Offline-first](https://img.shields.io/badge/offline--first-yes-2e7d32)](PRIVACY.md)
[![Issues](https://img.shields.io/github/issues/rajwani4520/ChessPro)](https://github.com/rajwani4520/ChessPro/issues)

**Built with:** [React 19](https://react.dev) · [TypeScript 5.9](https://www.typescriptlang.org) · [Vite 7](https://vite.dev) · [chess.js 1.4](https://github.com/jhlywa/chess.js) · [Stockfish 19](https://stockfishchess.org) · [Electron 45](https://www.electronjs.org) · [Capacitor 9](https://capacitorjs.com)

## Contents

- [Download ChessPro](#download-chesspro)
- [Screenshots](#screenshots)
- [Key features](#key-features)
- [AI difficulty levels](#ai-difficulty-levels)
- [Puzzles and chess gameplay](#puzzles-and-chess-gameplay)
- [Game history and rating](#game-history-and-rating)
- [Windows installation](#windows-installation)
- [System requirements](#system-requirements)
- [Technology stack](#technology-stack)
- [Privacy and offline operation](#privacy-and-offline-operation)
- [License and third-party credits](#license-and-third-party-credits)
- [Contribution guidelines](#contribution-guidelines)
- [Support and issue reporting](#support-and-issue-reporting)
- [Documentation](#documentation)
- [Scope and limitations](#scope-and-limitations)

## Download ChessPro

**Current public release: ChessPro 1.2.2 for Windows (2026-12-17).**

[**Download ChessPro 1.2.2**](https://github.com/rajwani4520/ChessPro/releases/tag/v1.2.2)

| Build | What it is | Choose it when | Direct download |
|---|---|---|---|
| **Windows Installer** | NSIS installer that installs ChessPro and provides normal uninstall/shortcut behavior. | You want a standard installed application. | [ChessPro.Setup.1.2.2.exe](https://github.com/rajwani4520/ChessPro/releases/download/v1.2.2/ChessPro.Setup.1.2.2.exe) |
| **Windows Portable** | Standalone EXE that runs without an installer. | You want to run ChessPro without installing it, or keep the app in a folder. | [ChessPro.Portable.1.2.2.exe](https://github.com/rajwani4520/ChessPro/releases/download/v1.2.2/ChessPro.Portable.1.2.2.exe) |

The v1.2.2 release contains exactly these two Windows EXEs. The v1.2.1 release and its public assets remain intact. No Android APK is published.

Both Windows builds are unsigned because no code-signing certificate is configured. Windows SmartScreen may display a warning. Download only from the official release page and verify the hashes published with the release.

## Screenshots

Genuine application screenshots are not yet embedded. This repository does not use mockups, AI-generated UI captures, or invented screens. The screenshot checklist defines the required screens and capture guidance; see [Screenshot checklist](docs/assets/screenshots/README.md).

The top banner is the original ChessPro branding. Any decorative SVG artwork under `docs/assets/svg/` is illustrative only and is not a screenshot or product capture.

## Key features

### Chessplay and AI
- Player vs Computer at seven difficulty levels, plus local Player vs Player with clocks, undo/redo, board rotation, move confirmation and legal-move indicators.
- Full chess rules: castling, en passant, promotion, check, checkmate, stalemate, threefold repetition and the fifty-move rule.
- Save/resume an unfinished game; PGN/FEN import and export; game history with filtering and deletion.
- Game Review with Stockfish evaluations, accuracy, an evaluation graph, best moves, principal variations, move classifications and saved/reopenable reviews.

### Puzzles and learning
- **504 puzzles** — 500 CC0 Lichess positions plus 4 curated positions — across mate-in-one, endgame, tactical and other categories, with hints, retry, explanations and local progress.
- Nine lessons and an eighteen-opening reference library (18 openings, 54 example continuations, 72 catalogue entries).
- Local persistence for puzzle progress, favorites, hints and completed-history data.

### History, review and rating
- Local Elo-style rating, rating history, per-difficulty statistics and achievements.
- Game Review uses the same local engine for evaluations, best moves, principal variations and classifications.
- The ChessPro rating is a local estimate, not an official FIDE, Chess.com or Lichess rating.

### Platform and accessibility
- Light/dark/system themes, board colours, piece styles, interface scaling, engine settings and data export/import/reset.
- Bundled sound effects and ambient music, volume/mute controls, reduced-motion support and adaptive performance profiles.
- Local persistence through versioned storage keys; ratings, history, reviews, puzzle progress and settings stay on the device by default.

## AI difficulty levels

ChessPro offers **seven Player vs Computer levels**: Very Easy, Easy, Casual, Medium, Advanced, Expert and Master. Higher levels use stronger engine settings; Master is not weakened by this project. Game Review uses the same local engine for analysis. The ChessPro rating is a local estimate, not an official rating.

## Puzzles and chess gameplay

- 504 puzzles with hints, retry, explanations and local progress across mate-in-one, endgame, tactical and other categories.
- Nine lessons and an eighteen-opening reference library with example continuations and catalogue entries.
- Full chess rules, PGN/FEN import/export, unfinished-game save/resume, and local Player vs Player with clocks, undo/redo and board rotation.
- Game Review with Stockfish evaluations, accuracy, an evaluation graph, best moves, principal variations and move classifications.

## Game history and rating

- Local Elo-style rating, rating history, per-difficulty statistics and achievements.
- Game history with filtering and deletion; saved/reopenable reviews; data export/import/reset from Settings.
- The rating is a local estimate, not an official FIDE, Chess.com or Lichess rating.

## Windows installation

### Windows Installer

1. Download [ChessPro.Setup.1.2.2.exe](https://github.com/rajwani4520/ChessPro/releases/download/v1.2.2/ChessPro.Setup.1.2.2.exe) from the [v1.2.2 release page](https://github.com/rajwani4520/ChessPro/releases/tag/v1.2.2).
2. Run the installer. Windows may request permission through UAC; follow the prompts and choose the install location you want.
3. If SmartScreen appears, choose **More info → Run anyway** only when you trust the official release and have verified the published hash.
4. Launch ChessPro from the Start menu or the shortcut created by the installer. Use **Settings → Apps** on Windows to uninstall it.

### Windows Portable

1. Download [ChessPro.Portable.1.2.2.exe](https://github.com/rajwani4520/ChessPro/releases/download/v1.2.2/ChessPro.Portable.1.2.2.exe).
2. If Windows requires extraction, extract the file to a folder and keep the executable with any files it needs.
3. Run the EXE. No installer is required.
4. Close ChessPro before moving or copying the folder. Use the application's export/import controls for backups; Windows may still store application data in the user profile.

Both builds are unsigned. SmartScreen may warn. Verify the hashes published with the release before use.

### Android

There is no public Android APK in v1.2.2. Build from source with JDK 21, the Android SDK and Android Studio/Command-line tools:

```bash
npm install
npm run capacitor:sync
cd android
./gradlew assembleDebug
```

For a signed release, use a production upload key and follow the signing notes in [BUILD_INSTRUCTIONS.md](BUILD_INSTRUCTIONS.md). Do not distribute the local test keystore.

### Development

```bash
npm install
npm run dev          # web development server
npm run typecheck
npm test             # automated tests
npm run build        # TypeScript + production web build
npm run preview      # serve the production build
npm run pack:win     # Windows package build
```

## System requirements

| Requirement | Minimum | Recommended |
|---|---|---|
| Operating system | Windows 10/11 64-bit | Windows 11 64-bit |
| Memory | 4 GB RAM | 8 GB RAM |
| Storage | Several hundred MB free, about 1 GB is comfortable | About 2 GB free |
| Display | 1280 × 720 | 1920 × 1080 |
| Internet | Not required for core play | Optional for external links |

The Android source build requires JDK 21, the Android SDK and Android Gradle tooling; no public Android APK is published. See [BUILD_INSTRUCTIONS.md](BUILD_INSTRUCTIONS.md) for build details.

## Technology stack

- **React 19 + TypeScript 5.9 + Vite 7** for the shared UI and application logic.
- **chess.js 1.4** for authoritative move generation and rule validation.
- **Stockfish 19 (lite-single WASM)** bundled locally and loaded in a web Worker; no engine service or network dependency.
- **Electron 45** for the standalone Windows application.
- **Capacitor 9 + Android Gradle** for the Android build.
- **Lucide 0.468** icons; vanilla CSS with design tokens.
- Local persistence through versioned storage keys; ratings, history, reviews, puzzle progress and settings stay on the device by default.

The desktop and Android apps share the same web bundle and core modules. Electron provides a native window, tray/menu and file/system integration; Capacitor provides the Android shell, permissions model and app lifecycle.

## Privacy and offline operation

- All user data is stored locally on the device or in browser/application storage.
- The core app does not require login, internet, advertising, analytics, telemetry or cloud services.
- Games, positions, puzzle progress and settings are not uploaded to a ChessPro server.
- Data can be exported, imported or reset from Settings. Import is validated before being applied.
- Optional external links (for example, the project's GitHub page) are user-initiated and require internet access; core chess functionality does not.
- See [PRIVACY.md](PRIVACY.md) and [SECURITY.md](SECURITY.md) for details and limitations. Local storage is not encrypted against OS/browser-level access; use device encryption and screen locks where appropriate.

## License and third-party credits

ChessPro is distributed under the **GNU General Public License v3-or-later** because it bundles Stockfish, which is licensed under GPLv3. See [LICENSE](LICENSE), [THIRD_PARTY_LICENSES.md](THIRD_PARTY_LICENSES.md), [DEPENDENCIES.md](DEPENDENCIES.md) and [NOTICE](NOTICE).

If you distribute a modified version, comply with GPLv3 and provide the corresponding source and notices. This project does not change the licence terms.

Third-party credits include Stockfish 19 (GPLv3), chess.js 1.4 (MIT), 500 CC0 Lichess puzzle positions plus 4 curated positions, Lucide (ISC), and the React/Electron/Capacitor/Vite/Vitest/electron-builder/TypeScript dependencies under their respective licences. See [THIRD_PARTY_LICENSES.md](THIRD_PARTY_LICENSES.md) for the full table and [COPYRIGHT.md](COPYRIGHT.md) for provenance.

## Contribution guidelines

Read [CONTRIBUTING.md](CONTRIBUTING.md) before opening an issue or pull request. Keep changes focused, preserve the offline-first/no-account/no-telemetry design, and add or update tests for chess rules, Elo, PGN, analysis classification or persistence changes. Run `npm run typecheck`, `npm test` and `npm run build` before submitting. Do not commit credentials, keystores, personal data, build junk or temporary files.

## Support and issue reporting

Use [GitHub Issues](https://github.com/rajwani4520/ChessPro/issues) for bugs, feature requests and installation questions. Include the OS/build, steps to reproduce, expected and actual behaviour, and any relevant logs; redact personal data or secrets. For security concerns, follow [SECURITY.md](SECURITY.md). There is no guaranteed response time.

## Documentation

- [Documentation map](docs/README.md) — where each report and reference lives.
- [Android reports](docs/android/README.md) — Android QA/evidence reports.
- [Testing/report index](docs/testing/README.md) — QA, progress, cleanup and research notes.
- [GitHub metadata](docs/github-metadata.md) — description, topics, homepage, license and release presentation.
- [Screenshot checklist](docs/assets/screenshots/README.md) — required real screenshots and capture guidance.
- [THIRD_PARTY_LICENSES.md](THIRD_PARTY_LICENSES.md) — component licences and notices.
- [NOTICE](NOTICE) — copyright and third-party notices.

Historical QA reports are evidence, not substitute release notes.

## Scope and limitations

- v1.2.2 is the current public Windows release; v1.2.1 remains available. No Android APK is published.
- ChessPro is offline-first and is not an online multiplayer service.
- Windows builds are unsigned; SmartScreen may warn. Signing is documented in [BUILD_INSTRUCTIONS.md](BUILD_INSTRUCTIONS.md).
- The Android build uses a local test keystore kept outside version control; production distribution should use the developer's upload key/Play App Signing.
- Genuine screenshots are still being collected; the screenshot checklist is preserved. No mockups or fake screenshots are included.
- Decorative SVG artwork is illustrative and labeled as such; it is not a screenshot.
- The ChessPro rating is a local estimate, not an official rating.

## Creator

**Created by RW GAMER.**

- GitHub: [ChessPro repository](https://github.com/rajwani4520/ChessPro)

No sponsorships, awards, download counts, user numbers or other claims are invented. ChessPro is an independent project.