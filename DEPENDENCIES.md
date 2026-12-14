# Dependencies

## Runtime dependencies

| Package | Version | Purpose |
|---|---|---|
| react | ^19.2.0 | UI runtime |
| react-dom | ^19.2.0 | DOM rendering |
| chess.js | ^1.4.0 | Authoritative chess rules, move generation and SAN/FEN handling |
| lucide-react | ^0.468.0 | Icon set |
| stockfish | ^19.0.2 | Engine package/source used to bundle the local Stockfish 19 WASM build (the app loads the bundled `public/engine` files) |

## Development dependencies

| Package | Version | Purpose |
|---|---|---|
| typescript | ~5.9.0 | Type checking/build |
| vite | ^7.2.0 | Bundler/dev server |
| @vitejs/plugin-react | ^5.1.0 | React plugin for Vite |
| @types/react, @types/react-dom | ^19.2.0 | TypeScript types |
| electron | ^45.7.0 | Desktop shell |
| electron-builder | ^26.0.0 | Windows packaging |
| @capacitor/core, @capacitor/cli, @capacitor/android | ^9.2.0 | Android shell/sync |
| vitest | ^4.0.0 | Unit/integration test runner |

## Notes

- No analytics, advertising, cloud SDK or external API client is included.
- The Stockfish WASM/JS and `.wasm` file are bundled in `public/engine/` so the engine works offline; the npm `stockfish` package supports the build/verification workflow.
- Android assets are built from `dist/`; no desktop-only resources are required at runtime.
- Keep the lockfile (`package-lock.json`) committed and run `npm audit` before releases.
