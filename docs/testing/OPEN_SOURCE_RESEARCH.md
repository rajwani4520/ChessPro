# ChessPro — Open-Source Research

**Verification date:** 2026-12-16  
**Project:** ChessPro 1.2.2 (`D:\ChessPro-New`)  
**Rule applied:** research only. No candidate was integrated, no code was copied, and no new dependency was added. GPL-3.0 candidates are listed for approval only.

## Summary

The existing ChessPro board and interaction layer remains in use. The new Android shell reuses the existing chess logic, board, engine, storage, puzzles, reviews and screens. No chessboard dependency was replaced because no prototype has been approved and the existing board is working.

Best permissive candidate for a future isolated board prototype: **Mirasen Chessboard / `@mirasen/react-chessboard` 2.0.3** (MIT, 23 kB, one dependency, chess.js integration, built-in promotion/animation). **Clariity/react-chessboard 5.12.4** (MIT) is the second candidate. Both require an isolated prototype and approval before replacing the current board.

Chessground and Open Chess are GPL-3.0; they are research/inspiration only and must not be integrated without a separate licence review and explicit approval. shadcn/ui, Motion and Recharts are permissive but were not justified for this change. Lucide is already a project dependency.

## Candidate evaluations

| Repository | URL | Inspected commit / version | Licence | Maintenance / status | Dependencies & compatibility | Bundle / performance | Security / offline | Recommendation |
|---|---|---|---|---|---|---|---|---|
| Clariity/react-chessboard | https://github.com/Clariity/react-chessboard | `aeba55e99f1d92cb3081fe779dc692ac8ef50181` (main, 2026-11-22); npm `5.12.4` | MIT (verified LICENSE) | Active, not archived | React/TypeScript component; peer React; compatible with Vite/Capacitor web assets | Modern responsive board; needs bundle measurement in prototype | MIT permissive; no network dependency | Candidate prototype; compare touch, legal moves, promotion, castling, en passant, animation and performance |
| mirasen-io/chessboard / `@mirasen/react-chessboard` | https://github.com/mirasen-io/chessboard | `3f50364bd819bf8878c20885e882e73379a7c6b5` (main, 2026-12-11); npm `2.0.3` | MIT (verified LICENSE) | Active monorepo; not archived | 1 dependency; React 18+ peer; chess.js adapter; framework-agnostic core for WebView | ~23 kB reported; built-in interaction/animation/promotion; low download count | MIT; Chessnut artwork Apache-2.0 with attribution | Strongest prototype candidate; isolate and benchmark; approval required before replacing board |
| lichess-org/chessground | https://github.com/lichess-org/chessground | `b4f605018e1043640c917e82a74b214cb58e4a05` (master, 2026-12-13) | GPL-3.0 (verified LICENSE) | Active; not archived | TypeScript, no runtime dependencies; mobile/Cordova heritage | ~10 kB gzipped / ~31 kB unpacked; custom DOM diff | GPL-3.0 copyleft; integrating creates distribution obligations | Rejected for this build without explicit licence approval; strong feature set for future review |
| jupiutrera/open-chess | https://github.com/jupiutrera/open-chess | `fcce5ca6ad9254244321a8ae65c0a7843a7af6ac` (main, 2026-12-16) | GPL-3.0 (verified LICENSE) | Active; not archived | Full chess training application; not a drop-in component | Large application; not suitable as a small dependency | GPL-3.0; copyleft; do not copy code | Inspiration/reference only; not integrated |
| shadcn-ui/ui | https://github.com/shadcn-ui/ui | `e6e247e855b0a72d056db5645541a39399ddf6da` (main, 2026-12-15) | MIT (verified LICENSE.md) | Active; not archived | Component collection/registry; uses Radix/Base UI/React Aria depending on component; adds dependencies | Would add UI dependency weight; not needed for this shell | MIT; component code can be copied with notice; registry terms review | Not integrated; design patterns informed the cards/sheets, but custom CSS keeps the bundle lean |
| motiondivision/motion | https://github.com/motiondivision/motion | `95c12c662dafdc03a923567d930a132b33e585f4` (main, 2026-12-15) | MIT (GitHub API; root `LICENSE` path returned 404 during check — verify package licence before any integration) | Active; not archived | React/JS animation; peer React; TypeScript | Larger than CSS transitions; tree-shakable but not justified | MIT metadata; no network | Not integrated; lightweight CSS animations and existing reduced-motion handling are sufficient |
| lucide-icons/lucide | https://github.com/lucide-icons/lucide | `7e027285fd2520ec01a238009b53aece7957d794` (main, 2026-12-16) | ISC (verified LICENSE) | Active; not archived | Icon package; React peer; already used at 0.468 | Tiny individual icons; tree-shakable | ISC; permissive | Already integrated; use consistent icons; no new dependency |
| recharts/recharts | https://github.com/recharts/recharts | `625b3cf3168cdf20bef6ec4b8e963d324b2200e4` (main, 2026-12-16) | MIT (verified LICENSE) | Active; not archived | React charting; D3-style dependencies depending on imports | Adds chart runtime/weight; not needed for local stats | MIT; permissive | Not integrated; existing custom SVG rating chart keeps the bundle lean |

## Licence review

- **Permissive / acceptable without a separate copyleft review:** Clariity (MIT), Mirasen (MIT; Chessnut artwork Apache-2.0 with attribution), shadcn/ui (MIT), Motion (MIT metadata), Lucide (ISC), Recharts (MIT).
- **Copyleft / approval required:** Chessground (GPL-3.0) and Open Chess (GPL-3.0). Do not integrate or copy code without a separate licence review and explicit user approval. ChessPro already bundles Stockfish (GPLv3) and is distributed under GPL-3.0-or-later; this does not make additional GPL components automatically acceptable without review.
- No GPL code was copied. No new dependency was installed. Existing MIT/ISC/Apache notices and `THIRD_PARTY_LICENSES.md` remain preserved.

## Proposed future integration order

1. Create an isolated branch/feature branch (without publishing) and a standalone board prototype using one permissive candidate, preferably Mirasen 2.0.3.
2. Compare against the current Board for touch, drag/click, legal targets, captures, castling, en passant, promotion, check highlighting, orientation, animation stability, Stockfish integration, memory and bundle size.
3. Add attribution/licence files and run typecheck/tests; do not replace the production board until the prototype passes and the user approves.
4. Only then consider a small Motion/Recharts addition if a concrete accessibility/performance need is proven; otherwise keep CSS/SVG.

## Rejected / deferred

- Full shadcn/ui install: unnecessary dependency weight; the new Android shell uses custom scoped components.
- Motion: not needed; CSS transitions plus reduced-motion support are sufficient.
- Recharts: not needed; the existing rating chart is custom and local.
- Chessground/Open Chess: GPL-3.0; no integration without approval.
- No new chessboard dependency in this build; the existing Board remains the tested production board.

## Third-party notes

Lucide is already a dependency. The new Android UI uses Lucide icons and scoped CSS; no new runtime dependency. Stockfish remains GPLv3 and bundled; chess.js remains MIT; all existing notices and licence files remain in place.