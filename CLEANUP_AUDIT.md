# ChessPro cleanup audit — 2026-12-15

## Safety checkpoint
- Project: ChessPro repository (local path omitted)
- Project size before cleanup: 5.4 GB (node_modules 811 MB, release 952 MB, release2 3.0 GB, archive 231 MB, backup 76 MB, .tmp 374 MB, dist 4.2 MB)
- Git status: working tree has intentional app/feature changes plus generated/untracked files; no commit or publish performed.
- Latest 1.2.1 SHA-256:
  - Portable `a8c3fcf21fc9a452d1c20373449b5e2eb748521c18d8ba3c378271214a7643df`
  - Setup `53e591c03cb8614680f56e5c9f962cf97ce33397a17733413c620411d74dc6d9`
  - Setup blockmap `6275f5dddeeddb0516f2d7ebaa1a87bb86d93294e59108ee9c4ae04315f13e65`
- User-data backups present: `backup/user-data-20261214T154916Z`, `backup/2026-12-14-final`, `backup/chesspro-pre-upgrade.bundle`, `backup/premium-ui-2026-12-15`.

## Protected items (not modified)
- `archive`, `release`, `release2`, existing verified installers/portables, `.blockmap` files, user databases/progress, settings/history/Elo/saved reviews, signing keys/keystores.
- `release2/builder-debug.yml` kept for debugging.
- `release2/win-unpacked` kept until packaged-app QA is complete; QA has since started, but it remains a build artifact and is not deleted by this cleanup pass.

## Cleanup candidates and decisions
| Candidate | Size | Reason | Decision |
|---|---:|---|---|
| `.tmp/train-00000-of-00003.parquet` | 294.9 MB | Lichess parquet mirror used only for offline puzzle selection; not referenced by app/build | Remove after confirming no current build/import |
| `.tmp/bench200k.csv` | 17.7 MB | Scratch benchmark export | Remove |
| `.tmp/lichess_db_puzzle.csv.zst` | 7.1 MB | Download attempt; not used by app/build | Remove |
| `.tmp/hf_range.bin`, `.tmp/range_test.bin` | 6.4 MB | Download/range scratch | Remove |
| `.tmp/sample5000.json`, `.tmp/sample2000.json` | 1.5 MB | Puzzle sampling inputs, consumed into validation | Remove |
| `.tmp/puzzles_500.json`, `.tmp/puzzle-500-report.json` | 0.1 MB | 500-puzzle selection artifacts; final data is `public/puzzles.json` | Remove |
| `.tmp/*.cjs`, `*.mjs`, `*.py`, `*.json` QA/validation tools and reports | small | Scratch validation/QA tooling | Remove (keep any report needed in final response) |
| `.tmp/test.txt`, `.tmp/lichess` leftovers | 0 | Empty scratch | Remove |
| `public/puzzles.partial.json` | 3 bytes | Empty partial puzzle file; `public/puzzles.json` is the active library | Remove |
| `gradle-build.log` | 6 KB | Old Android build log | Remove |
| `release2/win-unpacked` | 671 MB | Electron unpacked build leftover; packaged app QA started | Keep for now (not deleted by this pass) |

## Not removed (protected or required)
- `node_modules` (811 MB), `dist` (4.2 MB), `android`, `assets`, `release`, `release2`, `archive`, `backup`, keys/database/config folders.
- `public/puzzles.pre-upgrade.json` (pre-upgrade puzzle backup) and all public audio assets.

## Optimization findings
- Dependencies: all direct dependencies are used (`chess.js`, `lucide-react`, React/React DOM, `stockfish`; Capacitor/Electron/Vite/Vitest/TypeScript/build tooling). No unused direct dependency found.
- Audio: 19 synthesized WAV assets + manifest; all requested events covered; no third-party samples.
- App bundle: production JS ~494 KB / CSS ~64 KB; packaged size dominated by Electron + bundled Stockfish/ASAR.
- No image/font duplication found; pieces use Unicode glyphs in the app.
