# ChessPro Android 1.2.2 — Game Layout and Launcher Icon

Build: Android debug, `com.chesspro.app`, versionCode `2`, versionName `1.2.2`
Device: Redmi Note 11 SE, Android 13 / API 33, 1080 × 2400
Status: implemented, browser-tested, built, installed as a compatible update; no publish/commit/tag/push

## 1. New Android gameplay layout

The active Play vs Computer screen now uses a dedicated `.android-game-page` instead of the old dashboard/side-panel composition:

- **Top header:** back button left, ChessPro logo/name centre, game settings right; 56 px compact header with safe-area top padding.
- **Opponent/status strip:** avatar, opponent name, difficulty/Elo, opponent clock and a status bubble reflecting the actual state (`Your move`, `Opponent is thinking`, `Check!`, `Opponent to move`, `Game started`, etc.). No fake dialogue.
- **Board:** directly below the opponent strip, measured by `ResizeObserver`, capped at 640 px and constrained by both width and remaining height. It is a perfect square with 64 squares and 32 pieces; the prior 2 × 2 px collapse is not reintroduced. Coordinates, last-move highlight, legal targets and check highlighting come from the existing Board component.
- **Player information:** compact row below the board with avatar, name, colour/`You`, clock and an active-turn highlight. Captured material is a compact line with counts and a limited set of piece icons; at 360 px the icons are hidden and the counts remain, so the row does not overflow.
- **Bottom toolbar:** fixed four-action bar — Options, Draw, Resign, Undo. Options contains Redo, Flip board, New game and Review game. The old five-tab bar and app header are hidden while a game is active.
- **Leaving:** Back asks for confirmation when the game has moves and is unfinished; Cancel stays in the game; Leave returns to Play Home and preserves the unfinished game. Leaving cleans up the game screen resources/music through the existing unmount cleanup.
- **Puzzles:** the same Android shell hides the tab bar and side panel; a fixed four-action toolbar provides Options, Abort, Hint and Undo. Options contains Reset, Previous, Next and Flip board. Abort asks for confirmation. Undo now also clears a wrong attempt and is enabled when there is an attempt to undo.

## 2. Old layout problems removed

- Removed the oversized captured-piece panels, dashboard cards, competing side panels and the bottom navigation during active play.
- Reduced vertical spacing; the board is the visual centre and the player/captured row is compact.
- Replaced percentage-only board sizing with a measured flex container plus a square frame and `aspect-ratio: 1`, so the board cannot collapse to a few pixels.
- The page is `100dvh` with hidden overflow; the shell no longer retains the tab-bar bottom padding during a game, so there is no page scroll on 412 × 915 or 360 × 640.
- Toolbar buttons are 44 px (40 px on very short viewports), with safe-area bottom padding.

## 3. ChessPro logo / launcher identity

- The approved in-app logo remains `src/assets/chesspro-logo.png` (512 × 512, SHA-256 `d28f7aaa85669d0694830074920c459f0a7f87a2685791195fe67015ce3c89d6`).
- A separate Android master, `build/icon-android.png` (1024 × 1024), was generated from that logo with a dark `#101815` field. `build/icon.png` and the Windows/Electron branding were **not** modified.
- Adaptive foreground uses the logo with the dark field removed so the adaptive background shows through; the legacy icons use the full logo on the same dark field.
- The old blue/white X launcher art is no longer used by the Android resources.

## 4. Launcher icon resources replaced

- `android/app/src/main/res/values/ic_launcher_background.xml` → `#101815`.
- Adaptive XML `mipmap-anydpi-v26/ic_launcher.xml` and `ic_launcher_round.xml` use that background and the new foreground.
- Legacy `ic_launcher.png` / `ic_launcher_round.png` regenerated at mdpi 48, hdpi 72, xhdpi 96, xxhdpi 144, xxxhdpi 192.
- Adaptive foregrounds regenerated at mdpi 108, hdpi 162, xhdpi 216, xxhdpi 324, xxxhdpi 432.
- APK inspection: extracted `res/mipmap-xxxhdpi-v4/ic_launcher_foreground.png` (432 × 432) and `res/mipmap-mdpi-v4/ic_launcher_foreground.png` (108 × 108) have SHA-256 values matching the source foregrounds (`a4aeab49…` and `702bc840…` respectively). `aapt dump resources` reports `ic_launcher_background` as `#101815`; the manifest points to `@mipmap/ic_launcher` / `@mipmap/ic_launcher_round`. The icons contain emerald/white chess branding, not the blue X.

## 5. Screens/components changed

- `src/screens/Play.tsx` — Android game screen, measured board, compact player/captured row, fixed toolbar, menus/settings/leave confirmation, engine init retry and 30 s init timeout.
- `src/android/AndroidApp.tsx` — game/puzzle active states hide the global header/tab bar and pass the active callbacks.
- `src/android/PlayHome.tsx` / `PuzzleHome.tsx` — active-state callbacks.
- `src/components/PuzzleExperience.tsx` — fixed puzzle toolbar, Options/Abort dialogs, Undo/`canUndo`.
- `src/screens/Puzzles.tsx` — puzzle Undo behavior, `canUndo`, wrong-attempt handling.
- `src/android/android.css` — new game/puzzle layout, safe areas, board sizing, compact player/captured row, fixed toolbar, reduced-motion support.
- `src/core/engine.ts` — init timeout 15 s → 30 s; `Play.tsx` — engine retry/reinitialize.
- `build/icon-android.png`, Android mipmap/adaptive resources, `tests/android-final-polish.test.ts`.
- `docs/android/ANDROID_GAME_LAYOUT_1.2.2.md`, `docs/android/ANDROID_UI_REDESIGN_REPORT.md`, `docs/android/ANDROID_QA_1.2.2.md` updated.

## 6. Board sizing / responsive results

Browser inspection of the Android shell at the requested viewports:

| Viewport | Board frame/board | Squares/pieces | Page/scroll | Toolbar |
|---|---:|---:|---:|---|
| 412 × 915 | 396 × 396 at (8, 256.5) | 64 / 32 | 915 / 915, no scroll | 412 × 59 at y 856 |
| 360 × 640 | 344 × 344 at (8, 167.5) | 64 / 32 | 640 / 640, no scroll | 360 × 51 at y 589 |

The board is square at both sizes; it is not the 2 × 2 px regression. The puzzle toolbar is fixed at the bottom of the 60 px app header area (bottom 915 on the 412 × 915 viewport) and the puzzle side panel/tab bar are hidden.

## 7. Gameplay functionality test results

Browser tests (Android shell, dev server; production preview also checked):

- New game: full 8 × 8 board, 64 squares/32 pieces, coordinates, last-move highlight, status `Your move`.
- Move: e2-e4 accepted; AI replied e7-e5; last-move highlight updated; no engine banner after the engine was warm.
- Undo after the AI reply: restored the initial position, 0 moves, Undo disabled, clock reset.
- Back with an unfinished 2-move game: showed “Leave this game?” with Cancel/Leave game; Cancel stayed in the game; Leave returned to Play Home, hid the game page, restored the global header/tab bar, and preserved the unfinished game for resume.
- Options: opened, contained Redo/Flip board/New game/Review game; Flip board changed the board orientation.
- Settings: opened from the header, contained Flip board/legal moves/check highlight/New game; closed correctly.
- Draw: executed and produced a DRAW result overlay (rating −14 in that test), confirming the action.
- Resign: opened “Resign this game?” confirmation with Cancel/Resign.
- Puzzle: daily/practice load; Hint showed “Hint 1 of 1”; a wrong move (Rh6) showed “Not the winning move” with the correct suggestion; Undo became enabled and cleared the wrong attempt; Options menu worked; Abort confirmation worked, Cancel stayed, and Abort puzzle returned to Puzzles home.
- Engine: production preview responded to e4/e5; the dev shell responded after the engine worker was warm. A cold dev engine init hit the old 15 s timeout; the timeout is now 30 s and Retry reinitializes the engine. A physical cold-game engine test was not performed.

## 8. Automated tests / builds

- `npm run typecheck` — PASS.
- `npm test` — PASS: 18 test files / 181 tests.
- `npm run build` — PASS: 1640 modules; `index-BLxHo650.js` (560,605 bytes), `index-Cj0oWbb5.css` (111,085 bytes), logo asset.
- `npm run capacitor:sync` — PASS.
- Gradle `assembleDebug` — BUILD SUCCESSFUL with JDK 21.
- New tests cover the Android layout markers, toolbar actions, puzzle Undo/`canUndo`, and the separate Android icon source/background/manifest. (Static source tests; they do not replace device visual/touch checks.)

## 9. Android build / APK

- APK: `.tmp/staging-android-game-layout/ChessPro Android Debug 1.2.2 Game Layout.apk`
- Size: **8,102,118 bytes**
- SHA-256: **`1ad4447079075c615d00eef4f768b853f3be4c2267c16e07e85cc6cde87d2fca`**
- Package `com.chesspro.app`; versionCode `2`; versionName `1.2.2`; minSdk 26; target/compile SDK 37.
- `aapt dump badging` confirms the package/version/SDK and application label `ChessPro`.
- Installed base pull hash equals the APK hash (`1ad444…`), confirming the installed artifact is this build.
- APK contains the new web assets (`index-BLxHo650.js`, `index-Cj0oWbb5.css`), the new layout/CSS markers, Stockfish worker/WASM and `puzzles.json`.

## 10. Installation / physical launch

- `adb install -r` — **Success** (compatible update; no uninstall, no data clear).
- Post-install package: `com.chesspro.app`, versionCode 2, versionName 1.2.2, `lastUpdateTime=2026-12-16 18:24:38`; `firstInstallTime` unchanged.
- Pulled installed base: hash `1ad4447079075c615d00eef4f768b853f3be4c2267c16e07e85cc6cde87d2fca`, size 8,102,118 bytes.
- Cold/am start launch: resumed `com.chesspro.app/.MainActivity`; no `FATAL EXCEPTION`/`AndroidRuntime`/ANR lines for the app.
- `uiautomator dump` showed the app restored its last screen (a Game Review with existing history), confirming data preservation. No ADB input injection or UI interaction was used, so physical board touch/toolbar gameplay was **not** tested on the phone.

## 11. Known limitations / blockers

- The three supplied screenshots could not be visually inspected: the vision model was unavailable/insufficient credits. The redesign follows the written layout specification; no claim is made that Screenshot 3 was visually copied.
- Physical touch/board interaction, audio, animations and performance on the Redmi were not manually tested; no ADB input injection was used. Browser tests cover the new layout and actions.
- The dev cold engine init timed out at the old 15 s limit before the timeout/retry change; the production preview responded after warm-up. The final APK has the 30 s limit and retry, but a physical cold engine game was not run.
- The installed app restored the previous Game Review screen, not the new gameplay screen; that is last-route restoration, not a navigation failure. Starting/playing on the phone still requires manual taps.
- Windows/Electron was not rebuilt or manually smoked; `build/icon.png` was intentionally left unchanged. Windows defaults preserve prior behavior.
- No release signing, GitHub publish, commit, tag or push was performed. Protected releases/APKs/backups were not overwritten.