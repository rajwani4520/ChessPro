# Third-party licences and notices

ChessPro bundles the following third-party components. This file is a notice; the full licence texts are in the respective packages or at the URLs below. ChessPro's own source and original assets are licensed under the GNU GPL v3-or-later (see LICENSE).

| Component | Version used | Licence | Notice / source |
|---|---|---|---|
| Stockfish | 19 (lite-single WASM, `public/engine/`) | GPL-3.0-only | Copyright by the Stockfish developers. Required source/licence notices apply. Stockfish is GPLv3; ChessPro as a whole must be GPLv3-or-later. Source: https://github.com/official-stockfish/Stockfish |
| chess.js | ^1.4.0 | MIT | Copyright (c) the chess.js authors (jhlywa). Permission is hereby granted, free of charge, to any person obtaining a copy... (full MIT text in the package). https://github.com/jhlywa/chess.js |
| React / React DOM | ^19.2.0 | MIT | Copyright (c) Facebook, Inc. and its affiliates. https://react.dev |
| Lucide Icons / lucide-react | ^0.468.0 | ISC | Copyright (c) Lucide contributors. ISC permissive licence. https://lucide.dev |
| Vite | ^7.2.0 | MIT | Copyright (c) Vite contributors. https://vite.dev |
| TypeScript | ~5.9.0 | Apache-2.0 | Copyright (c) Microsoft Corporation. https://www.typescriptlang.org |
| Electron | ^45.7.0 | MIT | Copyright (c) Electron contributors. https://www.electronjs.org |
| electron-builder | ^26.0.0 | MIT | Copyright (c) electron-builder contributors. https://www.electron.build |
| Capacitor | ^9.2.0 | MIT | Copyright (c) Capacitor Team. https://capacitorjs.com |
| Vitest | ^4.0.0 | MIT | Copyright (c) Vitest contributors. https://vitest.dev |
| Android Gradle/Platform/Build-tools | Android SDK 37 / build-tools 36.0.0 | Android SDK terms / Apache-2.0 components | See the Android SDK licence and the components' notices. |
| JDK (Temurin) | 21 | GPLv2+CE | Used at build time; not redistributed in the app. https://adoptium.net |

## Stockfish GPL compliance

Stockfish is licensed under the GNU General Public License v3.0. Because ChessPro includes Stockfish, ChessPro as a whole is distributed under GPLv3-or-later. The corresponding source for Stockfish 19 is available from the upstream repository and the Stockfish distribution; the bundled WASM/JS files retain their upstream notices. If you modify Stockfish and redistribute it, you must comply with GPLv3 for that component and provide the corresponding source.

## Original assets and audio provenance

- ChessPro source code, UI design, lessons/openings text, puzzle verification tooling and generated audio are original work of the ChessPro project (© 2026 ChessPro contributors), licensed GPL-3.0-or-later.
- Chess piece glyphs use standard Unicode chess symbols rendered by system fonts; no third-party piece artwork is bundled.
- Icons are from Lucide (ISC) and are used under that licence.

### Original audio assets (all synthesized; no third-party samples)

All 19 files in `public/audio` (18 sound effects plus the ambient loop) were generated locally by
`scripts/gen-audio.py` from synthesized sine/triangle tones, envelopes and filtered noise. They are
original work of the ChessPro project, not third-party recordings, and are licensed GPL-3.0-or-later
with the project. Because no CC0, public-domain, commercial or other third-party sample is bundled,
no third-party audio attribution is required. `public/audio/MANIFEST.json` records each file's event,
duration, format, SHA-256 and licence; the generator is deterministic (fixed seed `20261215`), so a
rebuild produces byte-identical WAVs and manifest.

| Event | File | Duration | Use |
|---|---|---|---|
| move | `move.wav` | 0.055 s | quiet piece move |
| capture | `capture.wav` | 0.140 s | capture with body/noise impact |
| check | `check.wav` | 0.396 s | giving check |
| checkmate | `checkmate.wav` | 1.056 s | checkmate sting |
| castling | `castling.wav` | 0.594 s | castling |
| promotion | `promotion.wav` | 0.704 s | pawn promotion |
| start | `start.wav` | 0.792 s | new game / game start |
| end | `end.wav` | 0.968 s | game end sting |
| victory | `victory.wav` | 1.320 s | victory fanfare |
| draw | `draw.wav` | 1.320 s | draw sting |
| ui | `ui.wav` | 0.025 s | UI tick |
| click | `click.wav` | 0.040 s | UI click |
| navigation | `navigation.wav` | 0.308 s | screen navigation |
| notification | `notification.wav` | 0.528 s | notification/save |
| achievement | `achievement.wav` | 1.100 s | achievement unlock |
| puzzle-success | `puzzle-success.wav` | 0.594 s | correct puzzle move |
| puzzle-incorrect | `puzzle-incorrect.wav` | 0.528 s | incorrect puzzle move (legacy alias `puzzle-failure`) |
| puzzle-complete | `puzzle-complete.wav` | 0.792 s | puzzle solved/completed |
| ambient | `ambient.wav` | 24.000 s | looped ambient music |

`scripts/gen-audio.py` is the single source of truth for these files; deleting and rerunning it
regenerates the full set plus the manifest. The legacy event alias `puzzle-failure` maps to
`puzzle-incorrect.wav` for older builds/labels, but no `puzzle-failure.wav` is shipped.

### Investigation of CC0 / properly licensed assets

Web searches for CC0/royalty-free chess SFX (OpenGameArt CC0 packs, Freesound CC0, RouteNote/
Pixabay royalty-free pools) returned suitable candidates, but no specific project, author, file or
credit reference was provided, and adopting a downloaded pack would require verifying each file's
author/source/licence/redistribution terms and adding notices before redistribution. The task
explicitly permits original synthesized assets when no suitable legally cleared asset is used.
All sounds here are original synthesis, so the app bundles no third-party audio and carries no
sample-clearance risk. If a CC0 pack is adopted later, record its author, source URL, SPDX/licence
identifier and any attribution requirement in this file and in `MANIFEST.json` before shipping.

## Android final polish: Streamer mode and logo

- **Streamer mode** is an Android-only UI setting (`streamerMode`, default `false`) added by the final 1.2.2 polish pass. It mutes background music while keeping sound effects enabled; the master volume, Sound effects, Music and Mute controls remain unchanged. It is persisted through the existing settings store. It introduces no new audio files and changes no audio licence.
- **Logo:** the original project logo is `build/icon.png` (512×512, 19,712 bytes, SHA-256 `d28f7aaa85669d0694830074920c459f0a7f87a2685791195fe67015ce3c89d6`). The final pass copied it unchanged to `src/assets/chesspro-logo.png`; the original was not overwritten. It is original ChessPro branding (© 2026 ChessPro contributors), not a third-party image.
- No additional third-party audio, logo or icon was added for this pass. The audio manifest remains the original `public/audio/MANIFEST.json` (19 synthesized assets); the `streamerMode` setting is application state, not an audio asset.

## License texts

- GPL-3.0: [LICENSE](LICENSE) and https://www.gnu.org/licenses/gpl-3.0.txt
- MIT/ISC/Apache-2.0 texts: see the respective node_modules packages and the URLs above. MIT and ISC are permissive; Apache-2.0 includes a patent grant and notice requirements.
