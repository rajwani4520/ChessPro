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

## Original assets

- ChessPro source code, UI design, lessons/openings text, puzzle verification tooling and generated audio are original work of the ChessPro project (© 2026 ChessPro contributors), licensed GPL-3.0-or-later.
- Sound effects and the ambient track were generated locally by `scripts/gen-audio.py` for this project; they are not third-party recordings.
- Chess piece glyphs use standard Unicode chess symbols rendered by system fonts; no third-party piece artwork is bundled.
- Icons are from Lucide (ISC) and are used under that licence.

## License texts

- GPL-3.0: [LICENSE](LICENSE) and https://www.gnu.org/licenses/gpl-3.0.txt
- MIT/ISC/Apache-2.0 texts: see the respective node_modules packages and the URLs above. MIT and ISC are permissive; Apache-2.0 includes a patent grant and notice requirements.
