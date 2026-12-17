<p align="center">
  <img src="docs/assets/chesspro-banner.png" alt="ChessPro — offline-first chess for Android and Windows" width="100%">
</p>

# ChessPro

**Chess smarter. Play better. Improve every move.**

A modern, offline-first chess application for Android and Windows. ChessPro combines a local Stockfish engine, seven difficulty levels, 504 puzzles, lessons, openings, game review, a local rating, history, statistics and achievements in one responsive application.

No account, advertisement, analytics, telemetry or mandatory internet connection is used by the core application.

[![React 19](https://img.shields.io/badge/React-19-61DAFB?logo=react&logoColor=black)](https://react.dev)
[![TypeScript 5.9](https://img.shields.io/badge/TypeScript-5.9-3178C6?logo=typescript&logoColor=white)](https://www.typescriptlang.org)
[![Vite 7](https://img.shields.io/badge/Vite-7-646CFF?logo=vite&logoColor=white)](https://vite.dev)
[![chess.js](https://img.shields.io/badge/chess.js-1.4-E01E5A?logo=chessdotcom&logoColor=white)](https://github.com/jhlywa/chess.js)
[![Stockfish 19](https://img.shields.io/badge/Stockfish-19-F58C00?logo=chessdotcom&logoColor=white)](https://stockfishchess.org)
[![Capacitor 9](https://img.shields.io/badge/Capacitor-9-2EC4B6?logo=capacitor&logoColor=white)](https://capacitorjs.com)
[![Electron 45](https://img.shields.io/badge/Electron-45-4784E5?logo=electron&logoColor=white)](https://www.electronjs.org)
[![License: GPL-3.0-or-later](https://img.shields.io/badge/license-GPL--3.0--or-later-blue)](LICENSE)

## Latest release

**ChessPro 1.2.2 – Windows Release** is the current release (`v1.2.2`, 2026-12-17).

The v1.2.2 Windows installer and portable build are the release assets. The v1.2.1 release and its public assets remain intact. No Android APK is published.

### Verification boundary

Automated verification: `npm run typecheck`, `npm test` (187/187), and `npm run build` pass. The candidate Windows EXEs were built and packaged, the portable launched with an isolated profile, and the default profile was not written. Automated UI navigation/persistence was not independently completed in this pass.

User-reported manual testing: the user reports complete manual game testing. This agent did not independently witness the manual UI actions.

Windows EXEs are unsigned; SmartScreen may display a warning.

## Screenshots

Real screenshots are not embedded in this draft yet. The gallery is a checklist, not a set of mockups or invented images. Decorative SVG artwork is separate and is labeled illustrative; it is not a screenshot.

| Screen | Status |
|---|---|
| Android Dashboard | To provide |
| Android Play screen / gameplay board | To provide |
| Puzzles | To provide |
| Game Review | To provide |
| About & Credits | To provide |
| Windows application (if a genuine capture exists) | To provide |

See [Screenshot checklist](docs/assets/screenshots/README.md) for required screens, capture guidance and file-naming conventions. Use real device/desktop captures with consistent dimensions; do not use mockups or fake application screens.

## Artwork

The top banner is the original ChessPro banner (`docs/assets/chesspro-banner.png`) and is preserved unchanged.

The SVG files below are AI-generated decorative artwork created for this documentation pass. They are illustrative only: not screenshots, product captures, mockups, or evidence of app features.

![ChessPro decorative chess motif](docs/assets/svg/chesspro-hero-decorative.svg)

*Illustrative decorative artwork — not a screenshot.*

![ChessPro decorative pattern](docs/assets/svg/chesspro-pattern.svg)

*Illustrative decorative pattern — not a screenshot.*

The pattern is intended as a lightweight decorative strip; it is not a UI capture.

## Features

- Player vs Computer at Very Easy, Easy, Casual, Medium, Advanced, Expert and Master.
- Local Player vs Player with clocks, undo/redo, board rotation, move confirmation and legal-move indicators.
- Full chess rules: castling, en passant, promotion, check, checkmate, stalemate, threefold repetition and the fifty-move rule.
- Save/resume an unfinished game; PGN/FEN import and export; game history with filtering and deletion.
- Game Review with Stockfish evaluations, accuracy, an evaluation graph, best moves, principal variations, move classifications and saved/reopenable reviews.
- **504 puzzles** — 500 CC0 Lichess positions plus 4 curated positions — across mate-in-one, endgame, tactical and other categories, with hints, retry, explanations and local progress.
- Nine lessons and an eighteen-opening reference library (18 openings, 54 example continuations, 72 catalogue entries).
- Local Elo-style rating, rating history, per-difficulty statistics and achievements.
- Bundled sound effects and ambient music, volume/mute controls, reduced-motion support and adaptive performance profiles.
- Light/dark/system themes, board colours, piece styles, interface scaling, engine settings and data export/import/reset.

## Android and Windows

- **Android:** Capacitor 9 + Android Gradle, sharing the same web bundle and core logic. The public v1.2.1 release does not include an Android APK; build from source for Android. The local development build uses a test keystore kept outside version control.
- **Windows:** Electron 45 with a loopback static server and context-isolated preload. Public v1.2.1 ships an NSIS installer and a portable build; both are unsigned because no code-signing certificate is configured. SmartScreen may warn.
- Both platforms share the chess rules, rating, review and storage logic. This avoids a second implementation while still producing genuine native-installed packages.

## Installation

### Windows (public v1.2.2)

Download from the [v1.2.2 release page](https://github.com/rajwani4520/ChessPro/releases/tag/v1.2.2):

- [ChessPro Setup 1.2.2.exe](https://github.com/rajwani4520/ChessPro/releases/download/v1.2.2/ChessPro Setup 1.2.2.exe) — NSIS installer.
- [ChessPro Portable 1.2.2.exe](https://github.com/rajwani4520/ChessPro/releases/download/v1.2.2/ChessPro Portable 1.2.2.exe) — portable build.

The release contains exactly these two Windows EXEs. Verify the downloaded files against the hashes published with the release. Windows builds are unsigned; see [BUILD_INSTRUCTIONS.md](BUILD_INSTRUCTIONS.md) for signing context.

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
```

Windows package:

```bash
npm run pack:win
```

Android release build (after `npm run capacitor:sync` and a completed environment):

```bash
cd android
./gradlew assembleRelease
```

## Technology stack

- **React 19 + TypeScript 5.9 + Vite 7** for the shared UI and application logic.
- **chess.js 1.4** for authoritative move generation and rule validation.
- **Stockfish 19 (lite-single WASM)** bundled locally and loaded in a web Worker; no engine service or network dependency.
- **Electron 45** for the standalone Windows application.
- **Capacitor 9 + Android Gradle** for the Android APK.
- **Lucide 0.468** icons; vanilla CSS with design tokens.
- Local persistence through versioned storage keys; ratings, history, reviews, puzzle progress and settings stay on the device by default.

The desktop and Android apps share the same web bundle and core modules. Electron provides a native window, tray/menu and file/system integration; Capacitor provides the Android shell, permissions model and app lifecycle.

## Offline-first and privacy

- All user data is stored locally on the device or in browser/application storage.
- The core app does not require login, internet, advertising, analytics, telemetry or cloud services.
- Games, positions, puzzle progress and settings are not uploaded to a ChessPro server.
- Data can be exported, imported or reset from Settings. Import is validated before being applied.
- Optional external links (for example, the project's GitHub page) are user-initiated and require internet access; core chess functionality does not.
- See [PRIVACY.md](PRIVACY.md) and [SECURITY.md](SECURITY.md) for details and limitations. Local storage is not encrypted against OS/browser-level access; use device encryption and screen locks where appropriate.

## AI and Stockfish

- Stockfish 19 runs locally in a Worker from bundled WASM/JS files. There is no engine service or network dependency.
- Seven difficulty levels use engine skill/depth settings; Master is not weakened by this project.
- Game Review uses the same local engine for evaluations, best moves, principal variations and classifications.
- The ChessPro rating is a local estimate, not an official FIDE, Chess.com or Lichess rating.
- Stockfish is licensed under GPLv3; because ChessPro bundles it, the combined work is distributed under GPLv3-or-later.

## Project structure

```text
README.md
LICENSE
NOTICE
THIRD_PARTY_LICENSES.md
CHANGELOG.md
SECURITY.md
CONTRIBUTING.md
PRIVACY.md
COPYRIGHT.md
DEPENDENCIES.md
BUILD_INSTRUCTIONS.md
TEST_REPORT.md

docs/
  README.md                 documentation map
  github-metadata.md        recommended GitHub metadata (not applied)
  android/                  Android QA/evidence reports
  testing/                  QA, progress, cleanup and research reports
  assets/
    chesspro-banner.png     original GitHub banner (preserved)
    svg/
      chesspro-hero-decorative.svg  AI-generated decorative artwork (illustrative)
      chesspro-pattern.svg          AI-generated decorative pattern
    screenshots/README.md   screenshot checklist

src/
  components/   Board, MoveList, Clock, EvalGraph, UI primitives, dialogs
  core/         chess rules, engine wrapper, Elo, analysis, storage, settings, data
  screens/      Dashboard, Play, Puzzles, Lessons, Openings, Review, History,
                Statistics, Achievements, Settings, About
  android/      Android-specific shell/game/puzzle presentation

electron/       Electron main process and preload
android/        Capacitor Android platform
public/         Stockfish WASM/JS, puzzles, audio, fonts
tests/          core, UI, navigation, sound and Android regression tests
scripts/        build/audio/puzzle helper scripts
```

Local build/staging outputs such as `dist/`, `release/` and `.tmp/` are not public release assets. Use the GitHub release pages for public downloads.

## Documentation

- [Documentation map](docs/README.md) — where each report and reference lives.
- [Android reports](docs/android/README.md) — bugfix, game-layout, Play/puzzles, QA and UI-redesign notes.
- [Testing/report index](docs/testing/README.md) — QA 1.2.2, progress log, cleanup audit and open-source research.
- [GitHub metadata recommendation](docs/github-metadata.md) — description, topics, homepage, license and release presentation.
- [Screenshot checklist](docs/assets/screenshots/README.md) — required real screenshots and capture guidance.
- [Artwork assets](docs/assets/svg/chesspro-hero-decorative.svg) — AI-generated decorative artwork; illustrative only, not screenshots.
- [THIRD_PARTY_LICENSES.md](THIRD_PARTY_LICENSES.md) — component licences and notices.
- [NOTICE](NOTICE) — copyright and third-party notices.

Historical QA reports are evidence, not substitute release notes.

## Licence

ChessPro is distributed under the **GNU General Public License v3-or-later** because it bundles Stockfish, which is licensed under GPLv3. See [LICENSE](LICENSE), [THIRD_PARTY_LICENSES.md](THIRD_PARTY_LICENSES.md), [DEPENDENCIES.md](DEPENDENCIES.md) and [NOTICE](NOTICE).

If you distribute a modified version, comply with GPLv3 and provide the corresponding source and notices. This project does not change the licence terms.

## Third-party credits

- **Stockfish 19** — GPLv3; engine by the Stockfish developers. Bundled locally.
- **chess.js 1.4** — MIT; chess rules, move generation and SAN/FEN handling.
- **500 Lichess CC0 puzzle positions** — CC0 puzzle library, plus 4 curated positions. See the puzzle manifest/source notes.
- **Lucide** — ISC; icons.
- **React / React DOM** — MIT; **Electron** — MIT; **Capacitor** — MIT; **Vite** — MIT; **Vitest** — MIT; **electron-builder** — MIT; **TypeScript** — Apache-2.0. Used as dependencies under their respective licences.
- **Android SDK / build-tools / JDK** — used at build time under their own licences; not redistributed in the app.
- **Original synthesized audio** — generated locally by `scripts/gen-audio.py`; no third-party samples. Chess piece glyphs are standard Unicode symbols rendered by system fonts; no third-party artwork is bundled.

See [THIRD_PARTY_LICENSES.md](THIRD_PARTY_LICENSES.md) for the full table and [COPYRIGHT.md](COPYRIGHT.md) for provenance.

## Creator

**Created by RW GAMER.**

- GitHub: [ChessPro repository](https://github.com/rajwani4520/ChessPro)

No sponsorships, awards, download counts, user numbers or other claims are invented. ChessPro is an independent project and is not affiliated with Chess.com, Lichess, FIDE, the Stockfish founders or any platform partner.

## Limitations and honest status

- Windows 1.2.1 and the prepared 1.2.2 builds are unsigned; no Authenticode certificate was available, so SmartScreen may warn. Signing is documented in [BUILD_INSTRUCTIONS.md](BUILD_INSTRUCTIONS.md).
- The Android build uses a local test keystore kept outside version control; production distribution should use the developer's upload key/Play App Signing. There is no public Android APK in v1.2.1.
- The Android Game Layout build was manually tested and approved by the project owner on the Redmi Note 11 SE (Android 13/API 33). Windows installer silent install/launch and portable launch were tested in the preparation environment; uninstall, Defender, full GUI, AI-strength and performance checks are recorded in [TEST_REPORT.md](TEST_REPORT.md) with PASS/NOT TESTED classifications and limitations.
- The ChessPro rating is a local estimate, not an official rating.
- The screenshot gallery is intentionally a checklist until genuine captures are available; no mockups or fake screenshots are included.
- Decorative SVG artwork is illustrative and labeled as such; it is not a screenshot. Genuine screenshots remain outstanding; the screenshot checklist is preserved.
- The latest public release is 1.2.1. Working-source changes beyond that release are not published, and no new release/tag has been created.

## Repository metadata

- Description: `ChessPro — A modern offline-first chess application for Android and Windows.`
- Topics: `chess`, `chess-engine`, `stockfish`, `android`, `windows`, `electron`, `react`, `typescript`, `open-source`
- Website: leave empty; do not invent a URL.
- License: GPL-3.0-or-later, matching `LICENSE`; align GitHub metadata without changing the licence text.
- Release presentation: v1.2.1 public; unpublished working-source changes are not presented as a release.

See [docs/github-metadata.md](docs/github-metadata.md) for the full recommendation and the note that no remote metadata has been changed.