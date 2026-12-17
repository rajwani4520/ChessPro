# ChessPro 1.2.2 — Critical Android Bugfix Pass

**Status:** Corrected debug APK built, installed with `adb install -r`, and verified on the Redmi Note 11 SE. The phone now runs the bugfix build. The prior final-polish APK (`aa07b260…`) is preserved and was not overwritten. Manual visual/touch/audio/performance inspection on the phone is still pending and is not claimed.

**Project:** `D:\ChessPro-New`  
**App:** ChessPro 1.2.2, versionCode `2`, versionName `1.2.2`  
**Device:** Redmi Note 11 SE, Android 13 / API 33, 1080 × 2400, hardware serial `<redacted>`

## 1. Root causes found

### A. Board collapsed to 2 px — the main “missing chessboard” cause

The board DOM was present: 64 squares and 32 pieces rendered. The failure was CSS layout:

- `.android-shell .play-page .board-frame` was a flex item inside `.board-wrap` with no explicit width/height/flex sizing.
- The board used a percentage-based width (`width: min(100%, 560px, calc(100dvh - 440px))`).
- The percentage was resolved against the auto-sized/zero-width flex item, so `.board-frame` and `.board` collapsed to about **2 × 2 px** while remaining `display: grid` and visible in the DOM. Taps landed nowhere, so the game looked unplayable.
- This also explained why piece selection/move sounds appeared absent: there was no clickable board.

**Fix:** `src/android/android.css` now gives the Android board frame a real flex box (`width:100%`, `min-width:0`, `min-height:0`, `flex:1 1 auto`, centered) and uses a guarded board width:

```css
width: min(100%, 560px, max(240px, calc(100dvh - 440px))) !important;
```

The `max(240px, …)` guard prevents a negative/zero width on very short landscape viewports.

**Verified in the local Android-shell browser build:**

- 412 × 915: board **388 × 388**, 64 squares, 32 pieces; `.play-page` remains `overflow:hidden`.
- 360 × 640: board **240 × 240**, 64 squares, 32 pieces; board visible; the page itself does not scroll.
- 2 × 2 px failure reproduced before the fix and is gone after it.

### B. Logo — no separate logo defect found; asset/path is correct

The approved logo is `src/assets/chesspro-logo.png`, SHA-256:

`d28f7aaa85669d0694830074920c459f0a7f87a2685791195fe67015ce3c89d6`

It is imported by `PlayHome`, `PlayGame`, the start/result overlays and `AndroidAbout`; the Android header uses the same asset. The prior final APK contained `chesspro-logo-UMjTYWbI.png` (15,291 bytes, hash above). Browser inspection showed the PlayHome logo at 40 × 40, the game header logo at 38 × 38, and the start-dialog logo at 84 × 84, all loaded from the correct asset.

No source/logo replacement was made. The rebuilt APK includes the same approved logo. If the phone still shows an old image after this install, it is a WebView/launcher cache issue rather than a missing source asset; a cold app restart/manual re-check is required.

### C. Sound effects — assets/mapping/volume were correct; the invisible board blocked most interaction

- All 19 original WAVs are present in the APK (`move`, `capture`, `check`, `checkmate`, `start`, `end`, `victory`, `draw`, `ui`, `click`, `navigation`, `notification`, `achievement`, puzzle sounds, `ambient`).
- `src/core/sound.ts` maps events to those files, applies master × SFX volume, respects mute/Streamer mode, and uses a single-voice pool.
- With a trusted mouse click on e2/e4, the app logged a real `play()` of `audio/move.wav` at volume `0.56` (master 80 × SFX 70). The move was accepted and the last move highlighted.
- The earlier apparent total audio failure was largely the 2 px board: the user could not click pieces/UI game controls. Settings presets and the move sound were functional in the browser.
- No audio engine/asset replacement was needed. Regression tests now cover volume, mute, Streamer mode and `stopMusic`.

### D. Music continuing after leaving the game — missing unmount cleanup

`Play` started music on mount but had no cleanup when the game screen unmounted. `Layout` also starts/stops ambient music from global settings, so after navigating away the `Play` cleanup was the missing piece.

**Fix:** `Play` now imports and calls `stopMusic()` in its effect cleanup:

```ts
useEffect(() => {
  setMusic(settings, true);
  syncMusic(settings);
  return () => stopMusic();
}, [settings]);
```

**Verified:** with the audio hooks installed, playing a move then pressing **Play Home** produced an `ambient.wav` `pause` event and returned to Play Home. Re-entering the game restarts music only if settings allow it. SFX remain independent; Streamer mode suppresses music only.

### E. Engine / AI

The game engine and Stockfish configuration were not changed. In one browser session the first engine initialization timed out and the app showed **Engine issue / Engine initialisation timed out**; pressing **Retry** reinitialized the engine successfully and moves could be evaluated. This was not consistently reproducible on a clean reload. It is noted as a remaining manual check; no AI strength/depth/config was weakened.

## 2. Files changed

- `src/android/android.css` — board frame sizing/guard (board restore).
- `src/screens/Play.tsx` — import `stopMusic`; add unmount cleanup (music lifecycle).
- `tests/android-final-polish.test.ts` — board-frame CSS regression, music-cleanup regression, logo SHA-256 regression.
- `tests/sound.test.ts` — `stopMusic` reset and Streamer-mode/SFX independence tests.
- `tests/board.test.tsx` — full 64-square/32-piece rendering test.
- `ANDROID_BUGFIX_1.2.2.md` — this report.
- Report/status notes updated in `docs/android/ANDROID_QA_1.2.2.md`, `docs/android/ANDROID_UI_REDESIGN_REPORT.md`, `docs/android/ANDROID_PLAY_PUZZLES_REPORT.md`.

No Windows/Electron screen, AI difficulty, Stockfish config, storage schema, audio asset/licence, package ID, signing key, or protected release was changed.

## 3. Automated / build results

- `npm run typecheck` — **PASS**.
- `npm test` — **PASS**: 18 test files / **178 tests** (was 174; new board/CSS/music/logo/streamer tests).
- `npm run build` — **PASS**: 1640 modules; `dist/assets/index-B96Hl9Jk.js` (550,250 bytes) and `dist/assets/index-B6OlwTYE.css` (101,266 bytes); logo `chesspro-logo-UMjTYWbI.png`.
- `npm run capacitor:sync` — **PASS**; Android assets copied from `dist`.
- Gradle `assembleDebug` — **BUILD SUCCESSFUL** with Temurin JDK 21.0.13.1+2.
- Browser Android-shell checks: board 388 × 388 at 412 × 915 and 240 × 240 at 360 × 640; 64 squares/32 pieces; move sound played; ambient paused on leaving; no page scroll in the game page.

## 4. APK and installation

- New staging directory: `.tmp/staging-android-bugfix/`
- APK: `ChessPro Android Debug 1.2.2 Bugfix.apk`
- Size: **8,001,167 bytes**
- SHA-256: **`92909816fded9d86fe2bbb9fd36838def4b469dafafe8d02695b8a857b067c0b`**
- Package/version: `com.chesspro.app`, versionCode `2`, versionName `1.2.2`
- minSdk 26; target/compile SDK 37
- Debug-signed; certificate SHA-256 `a69937f729343a5b247c05618dd7666f8bc0cc2aed5c7b933bd4f34b137fc06a` (matches the expected debug certificate and the prior installed app).
- `aapt verify` passed; the APK contains the updated CSS/JS, logo, audio and `puzzles.json`.
- Prior final-polish APK `aa07b260…20ed6` (8,001,154 bytes) is preserved in `.tmp/staging-android-final-polish/` and was not overwritten.

Installation:

- `adb install -r` → **Success**
- `lastUpdateTime=2026-12-16 17:35:20`; `firstInstallTime=2026-12-16 14:56:38` unchanged; `dataDir=/data/user/0/com.chesspro.app`
- Pulled installed `base.apk` SHA-256: `92909816fded9d86fe2bbb9fd36838def4b469dafafe8d02695b8a857b067c0b` — exact match to the staged bugfix APK.
- Installed certificate: `a69937f729343a5b247c05618dd7666f8bc0cc2aed5c7b933bd4f34b137fc06a`
- Launch: `am start -W` → **Status: ok**, app focused (`com.chesspro.app/.MainActivity`), PID `22512`; no `FATAL EXCEPTION`, `AndroidRuntime`, or ANR lines.
- No uninstall, data clear, reset, ADB input injection, signing change, publish/commit/tag/push, or protected-release overwrite.

## 5. Data / preservation evidence

The install was an in-place update (`-r`), not an uninstall/reset. The app data directory and first install time were preserved. Before/after leveldb snapshots show the same profile/history/settings keys:

- `chesspro.profile.v1`
- `chesspro.history.v1`
- `chesspro.settings.v1`

`chesspro.current.v1` and `chesspro.puzzles.v1` were **not present** in the leveldb snapshot before this bugfix install (and remain absent after); this pass did not clear or recreate them. Profile/history/settings were not reset. No manual UI interaction was performed on the phone.

## 6. Remaining issues / manual checks

- Visual/touch/audio/performance on the physical Redmi is **not verified**; the browser layout/audio checks are not a substitute for the phone.
- The start dialog is scrollable on very short viewports (its action row sits below the fold at 360 × 640; scrolling the card reaches it). The game board itself is visible and the page does not scroll.
- Engine first-init timeout was observed once in the browser; Retry recovered. A clean first-load engine test was not conclusively reproduced; manual phone check recommended.
- Current/puzzles keys were absent in the leveldb snapshot before/after; if the phone is expected to have an unfinished game or puzzle progress, check that data separately. This pass did not clear it.
- The prior final-polish APK remains installed-compatible but the phone now runs the bugfix build; roll back only by reinstalling the preserved `aa07b260…` APK if needed (data preserved by `-r`).