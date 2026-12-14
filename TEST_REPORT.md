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
| Windows NSIS + portable packaging | `npm run pack:win` | PASS | `release2/ChessPro Setup 1.0.0.exe` (~125 MB) and portable (~112 MB), unsigned |
| Packaged app contents | asar inspection | PASS | `dist/`, Electron main/preload, engine and assets present; app.asar ~7 MB plus runtime |
| Android Gradle release build | `./gradlew assembleRelease` (JDK 21) | PASS | BUILD SUCCESSFUL, release APK produced |
| APK alignment/signing/verification | zipalign + apksigner sign/verify | PASS | APK ~3.9 MB, signed, verification succeeded |
| Windows installer installation/launch | Install on Windows | NOT TESTED | No Windows installation/test run in this environment |
| Windows portable launch | Run portable EXE | NOT TESTED | Not executed |
| Android installation on device/emulator | Install APK, launch, play | NOT TESTED | No device/emulator available; signature/build verified instead |
| Android touch/gameplay on device | Manual device test | NOT TESTED | Not executed |
| Offline airplane-mode full app | Disconnect network and exercise core flows | NOT TESTED | Core architecture is local, but the airplane-mode run was not performed |

## Performance and resource measurements

| Area | Result |
|---|---|
| Startup/idle RAM/CPU on Intel i7-10810U/16 GB | NOT TESTED |
| Mid-range Android memory/CPU/battery | NOT TESTED |
| APK size / installer size | Measured: APK ~3.9 MB; NSIS ~125 MB; portable ~112 MB (Electron runtime dominates) |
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

## Not performed / pending acceptance criteria

- Windows and Android installation/on-device gameplay tests.
- Target-hardware performance and battery measurements.
- GitHub repository creation, push, release publication and binary attachment (requires explicit user approval).
- Public code signing and store-style release signing.
