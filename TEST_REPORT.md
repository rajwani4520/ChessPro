# Test report — ChessPro 1.0.0

Legend: PASS = verified with the stated evidence; FAIL = a defect was found and fixed or remains; NOT TESTED = not executed in this environment; NOT APPLICABLE = the requirement does not apply or was intentionally not performed.

## Automated tests

| Area | Method | Result | Evidence |
|---|---|---|---|
| Chess rules, legal/illegal moves, castling, en passant, promotion, checkmate/stalemate | vitest core tests | PASS | 16/16 tests passing (`npm test`) |
| Elo expected score, rating change and rating-history/profile handling | vitest | PASS | included in 16/16 |
| PGN build/parse and invalid-sequence rejection | vitest | PASS | included in 16/16 |
| Move classification (best/mistake/inaccuracy) and analyzed-move construction | vitest | PASS | included in 16/16 |
| Production build | `npm run build` (tsc -b + Vite) | PASS | dist emitted; JS ~366 kB, gzip ~114 kB; CSS ~26 kB |
| Dependency audit | `npm audit --omit=dev` | PASS | 0 vulnerabilities |

## Browser smoke tests (production build served locally)

| Area | Method | Result | Evidence |
|---|---|---|---|
| Dashboard loads, navigation and board render | browser | PASS | title, rating, board and navigation present |
| Puzzle library loads all 25 positions and filters | browser | PASS | 25 cards, category/level filters, solved badge |
| Puzzle solve including pawn promotion | browser | PASS | h7-h8=N accepted; status “Solved”; progress persisted (1 solved) |
| AI reply after a human move | browser | PASS | e4 by human, engine replied e6; engine readiness fixed |
| Resignation saves the game and clears the current game | browser | PASS | history length 1, current cleared, “Black wins” result shown |
| Game Review analysis, best move, PV and save | browser | PASS | accuracy 98–99%, best move d4, PV in SAN (`d4 d5 e5 c5 c3 Nc6 Nf3 Nge7`), review saved (1) |
| Settings persistence (theme) | browser reload | PASS | light theme selected and retained after reload |
| Engine UCI in a standalone Worker | browser | PASS | `uciok`, `readyok`, `bestmove e2e4` at depth 8 |

## Platform builds

| Area | Method | Result | Evidence |
|---|---|---|---|
| Windows NSIS + portable packaging | `electron-builder` CLI (exit 0) | PASS | `release2/ChessPro Setup 1.0.0.exe` (125,255,417 B) and portable (112,435,440 B), unsigned |
| Packaged app contents | asar inspection | PASS | `dist/assets/index-Dmu9-2c9.js`, `electron/main.cjs`, engine and assets present |
| Electron packaged startup (installed) | Silent install to clean `C:\Users\hp\ChessPro-Test2`; launch; inspect `%APPDATA%\chesspro\chesspro-main.log`; close | PASS | Boot → server on random `127.0.0.1:50290` → app.asar dist → page loaded; window title ChessPro; no localhost:3001; clean close, no process left |
| Windows portable launch/close | Run `release2/ChessPro Portable 1.0.0.exe`; inspect log; close | PASS | Random `127.0.0.1:49784`; page loaded; clean close; no process left |
| Android Gradle release build | `./gradlew assembleRelease` (JDK 21) | PASS | BUILD SUCCESSFUL, release APK produced |
| APK alignment/signing/verification | zipalign + apksigner sign/verify | PASS | APK ~3.9 MB, signed, verification succeeded |
| Android installation on device/emulator | Install APK, launch, play | NOT TESTED | No device/emulator available; APK signature/build verified instead |
| Android touch/gameplay on device | Manual device test | NOT TESTED | Not executed |
| Offline airplane-mode full app | Disconnect network and exercise core flows | NOT TESTED | Core architecture is local, but the airplane-mode run was not performed |

## Packaged Electron startup verification

Root cause: `electron/main.cjs` is CommonJS, but `createWindow()` contained a top-level `await startStaticServer()` at line 89. Top-level `await` is invalid in CommonJS, so Electron could not load the main process and showed `SyntaxError: await is only valid in async functions and the top level bodies of modules`.

Exact fix: made `createWindow()` asynchronous and moved server startup before window creation. `boot()` now awaits `app.whenReady()`, calls `createWindow()` (which starts/verifies the loopback server, then creates and loads the BrowserWindow), and only then installs the menu. Startup, page-load and close events are logged to `%APPDATA%\chesspro\chesspro-main.log`; failures show a dialog and quit; `before-quit` closes the server with a timeout. No development server or `localhost:3001` is used.

Evidence from the newly installed build (`C:\Users\hp\ChessPro-Test2`, not an old EXE):

```text
Boot started (platform=win32, arch=x64)
Static server ready at http://127.0.0.1:50290/; serving C:\Users\hp\ChessPro-Test2\resources\app.asar\dist
Application boot complete
Page loaded: http://127.0.0.1:50290/
```

The installed window had title `ChessPro`; the process ran and closed cleanly, with `Window close requested → Window closed → Quit requested → Static server closed` in the log and no `ChessPro` process remaining. The portable build was launched from `release2` and verified the same way on port `49784`, then closed cleanly. The asar contains `dist/assets/index-Dmu9-2c9.js` and `electron/main.cjs`, confirming the fixed main process is packaged. No `localhost:3001` dependency exists in the log or startup path.

Android: the fix is Electron-only (`electron/main.cjs`) plus a non-functional puzzle-count label in `src/screens/Puzzles.tsx`; no game, engine, storage or puzzle-logic changes. The existing signed APK was not rebuilt, per the instruction to avoid unnecessary Android changes.

## Performance and resource measurements

| Area | Result |
|---|---|
| Startup/idle RAM/CPU on Intel i7-10810U/16 GB | NOT TESTED |
| Mid-range Android memory/CPU/battery | NOT TESTED |
| APK size / installer size | Measured: APK ~3.9 MB; NSIS ~120 MB (125,255,417 B); portable ~107 MB (112,435,440 B) (Electron runtime dominates) |
| Engine responsiveness | Standalone depth-8 search returned `bestmove e2e4`; in-app engine replied to e4 with e6. No formal latency benchmark |
| Chessboard frame smoothness | NOT TESTED |
| Battery-conscious behaviour | NOT TESTED |

No performance figures were invented. Adaptive profiles (Battery Saver/Balanced/Performance) and engine depth/hash caps are implemented; device-specific measurement remains outstanding.

## Security and compliance checks

| Area | Result |
|---|---|
| Production dependency vulnerabilities | PASS (`npm audit --omit=dev`: 0) |
| No accounts/ads/analytics/telemetry in core code | PASS by implementation review; no network calls in core flows |
| Import validation (PGN/FEN) | Implemented; dedicated malicious-import fuzz test NOT TESTED |
| Local data storage/privacy | Implemented; no credentials embedded |
| Code signing / SmartScreen | NOT CONFIGURED (unsigned Windows builds) |
| Android signing key handling | Local keystore used, kept outside version control; production upload key not configured |

## Bugs found and fixed during verification

- Engine PV parser filtered coordinate UCI moves instead of SAN, producing empty PVs; fixed to accept `e2e4`-style tokens and convert PVs to SAN sequentially for review.
- AI effect waited for the human's turn instead of the engine's turn; corrected.
- Engine configure race could leave `engineReady` false; replaced the single ready resolver with a set of waiters.
- Resignation was blocked by a redundant finishing guard, so the game never completed; removed the duplicate guard.
- Board destination click logic selected the clicked square instead of moving; fixed, including promotion handling.
- Puzzle promotion clicks had no promotion handler; added promotion inference from the solution.
- Review PV showed UCI coordinates after the first move; fixed with sequential SAN conversion.
- Packaged Electron startup failed with `await is only valid in async functions...` because `createWindow()` had top-level `await` in CommonJS; made it async and started the static server before creating/loading the BrowserWindow, with startup logging and clean shutdown.

## Not performed / pending acceptance criteria

- Android installation/on-device gameplay tests.
- Target-hardware performance and battery measurements.
- GitHub repository creation, push, release publication and binary attachment (requires explicit user approval).
- Public code signing and store-style release signing.
