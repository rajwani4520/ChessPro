# ChessPro 1.2.2 — Android QA / APK preparation

Status: **JDK 21 SETUP COMPLETE (APPROVED, LOCAL PATH). DEBUG BUILD SUCCESSFUL. FUNCTIONAL TEST NOT PERFORMED. RELEASE NOT BUILT.**
Eclipse Temurin JDK 21.0.13.1+2 was downloaded from the official Adoptium API and extracted locally to `%LOCALAPPDATA%\ChessPro\JDK21\extracted\jdk-21.0.13.1+2`. `JAVA_HOME`/`PATH` were configured only for the current build session. The debug APK was built and verified for package/signing/structure; it has not been installed or functionally tested. No global Windows environment variables, system-wide settings, Android SDK component modifications, release build/signing, publication, tag, release, push, or v1.2.1 modification were performed.

**Latest bugfix pass (2026-12-16):** A critical bugfix build was produced for the Redmi Note 11 SE. The board was fixed (`.android-shell .play-page .board-frame` sizing/guard, verified 388 × 388 at 412 × 915 and 240 × 240 at 360 × 640 with 64 squares/32 pieces), music cleanup was added in `Play` (verified pause on leaving), logo asset/path/SHA was verified, and SFX tests were added. Corrected APK: `ChessPro Android Debug 1.2.2 Bugfix.apk`, 8,001,167 bytes, SHA-256 `92909816fded9d86fe2bbb9fd36838def4b469dafafe8d02695b8a857b067c0b`, installed via `adb install -r` and launched with no critical logs; pulled installed base hash matches. The prior `aa07b260…` final-polish APK remains preserved; manual phone visual/touch/audio/performance inspection is still pending. See `ANDROID_BUGFIX_1.2.2.md` for root causes, files, data and remaining issues.

## 1. Environment / JDK report

| Item | Finding |
|---|---|
| `JAVA_HOME` | Was empty; now set only for the current build session to `%LOCALAPPDATA%\ChessPro\JDK21\extracted\jdk-21.0.13.1+2` |
| `java` on PATH | Was not available globally; now available via the scoped build-session `JAVA_HOME\bin` |
| JDK installations found | None initially; Eclipse Temurin 21.0.13.1+2 installed locally at `%LOCALAPPDATA%\ChessPro\JDK21\extracted\jdk-21.0.13.1+2`; no global PATH/JAVA_HOME change |
| Android Studio / bundled JBR | Not found at `C:\Program Files\Android\Android Studio` / `jbr` |
| Android SDK | Exists at `%LOCALAPPDATA%\Android\Sdk`; `local.properties` points to it |
| SDK platforms | `platforms/android-37.0` present |
| Build tools | `build-tools/36.0.0` present |
| Platform tools / emulator / system images | Present; `adb devices` shows no devices; no AVDs listed |
| SDK licenses | Only `licenses/android-sdk-license` present; remaining license status could not be scripted because `sdkmanager` is not installed; no SDK components were modified |
| Gradle wrapper | 9.8.2; launcher/daemon JVM 21.0.13.1 (Eclipse Temurin 21.0.13.1+2-LTS) |
| Android Gradle Plugin | 9.4.1 |
| Capacitor | 9.2.0 (`@capacitor/android` and CLI in devDependencies) |
| Compile/target SDK | 37 |
| Min SDK | 26 |
| Application ID / name | `com.chesspro.app` / `ChessPro` |
| Capacitor config | `capacitor.config.ts`: appId `com.chesspro.app`, appName `ChessPro`, webDir `dist` |
| Manifest permissions | Only `android.permission.INTERNET`; no camera/location/storage/phone/mic permissions |
| Manifest orientation | No explicit `android:screenOrientation`; default behavior applies |
| Backup | `android:allowBackup="true"`; FileProvider configured |
| Existing APK | `android/app/build/outputs/apk/release/app-release-unsigned.apk` exists, but it is an unsigned build artifact and is **not a verified 1.2.2 functional APK**. It must not be treated as release evidence or replaced/overwritten without approval. |

## 2. Compatibility / integration inspection

- Capacitor 9.2.0 and the Android project are present; the web app is bundled from `dist`.
- The app is a WebView-based Capacitor app; Stockfish, audio, puzzles, review and localStorage data are web assets/local browser storage, not native plugins.
- Android WebView storage/origin differs from desktop Electron. The desktop fixed loopback-port 3111 fix is desktop-specific and is **not assumed** to solve Android persistence. Android's WebView origin (Capacitor local server/`https://localhost`) is stable, but persistence/resume after Android process death is **NOT TESTED**.
- Audio uses the web audio assets; mobile audio behavior/output is **NOT TESTED**.
- Local Stockfish compatibility on Android WebView/WASM is **NOT TESTED**.
- JavaScript-to-native communication is the standard Capacitor bridge; no custom native plugin is required for the current features, but runtime behavior is **NOT TESTED**.
- Mobile UI: responsive CSS/touch board logic are part of the web build; actual Android responsive sizing, touch-to-move, coordinates, orientation, dialogs, animations, sound, full-screen and small/large screens are **NOT TESTED** on a device/emulator.
- Security/privacy scan: no mandatory account, ads, telemetry or cloud dependency in the app metadata/scan; the manifest declares only INTERNET; local data storage is intended. No signing keys are present in the project. Runtime privacy on Android is **NOT TESTED**.

## 3. Build result

- **BUILD RESULT: BUILD SUCCESSFUL** — `./gradlew.bat assembleDebug` completed using the local Temurin JDK 21.0.13.1+2 (scoped `JAVA_HOME`/`PATH`; no global changes).
- **Debug APK:** `android\app\build\outputs\apk\debug\app-debug.apk`
- **Size:** 7,557,917 bytes
- **SHA-256:** `f4e480eeeb90c9737e163bbe33737f378acf7a6128de17e7a012d3efa6cc180a`
- **Package/version:** `com.chesspro.app`, versionCode `1`, versionName `1.0`
- **SDK:** minSdk 26, target/compile SDK 37
- **Signing:** debug-signed; APK Signature Scheme v2 verified; 1 signer. Debug signing is for testing only, not release.
- **Installability:** structurally valid/debug-signed; actual installation on the Redmi Note 11 SE was attempted but **BLOCKED** by `INSTALL_FAILED_USER_RESTRICTED`; no install, launch, or functional test was completed.
- **Warnings/errors:** Build succeeded. Warnings: unchecked/unsafe operations in some Java inputs; deprecated Gradle features incompatible with Gradle 10; a Gradle problems report was generated. No build errors.
- **Release APK:** not built or signed. The existing unsigned `app-release-unsigned.apk` remains an old artifact and is not verified 1.2.2 evidence.
- **SDK changes:** none; no license acceptance or SDK component installation/update was performed. The build succeeded without them.

## 3a. Device detection and installation attempt (Redmi Note 11 SE)

- ADB serial: `<redacted>`, state: `device` (not unauthorized/offline).
- Brand: Redmi; model code/device ID redacted; user identifies it as Redmi Note 11 SE.
- Android version: 13; API level: 33; MIUI/HyperOS version redacted.
- Device build identifiers redacted; build date 2024-08-21.
- Screen: 1080x2400; density 440; total RAM reported by `dumpsys meminfo`: ~5,725,980K.
- APK SHA-256 matches the expected `f4e480eeeb90c9737e163bbe33737f378acf7a6128de17e7a012d3efa6cc180a`; package `com.chesspro.app`; debug-signed; minSdk 26 compatible with API 33.
- No existing `com.chesspro.app` installation was found; no uninstall, data clear, backup deletion, or protected-file change was performed.
- `adb install -r` failed with `INSTALL_FAILED_USER_RESTRICTED: Install canceled by user`. `development_settings_enabled=1`; `verify_apps_usb`/`install_non_market_apps` were null. This is a device/install restriction, not an authentication failure. Our install attempts did not install the app; the user subsequently installed ChessPro. The installed app is the built debug APK (SHA matches) but contains the stale 1.0 web bundle; see section 3b. No functional testing was performed. No system settings were changed.
- After the user confirmed the Redmi is connected/authorized and checked MIUI USB installation permissions, the exact debug APK was re-verified (SHA-256 matched) and `adb install -r` was retried. It failed again with `INSTALL_FAILED_USER_RESTRICTED: Install canceled by user`. Our installation was not successful; the user installed the app separately. The installed app is the built debug APK but stale; see section 3b. No system security settings were changed or uninstall/data clear performed; per the instruction, our installation was not retried again.
- Wireless ADB is active: `adb-<redacted>` is listed as `device`. The exact debug APK SHA-256 was re-verified as `f4e480eeeb90c9737e163bbe33737f378acf7a6128de17e7a012d3efa6cc180a`. Our `adb install -r` attempts failed with `INSTALL_FAILED_USER_RESTRICTED`; the user then reported installing ChessPro. The pulled installed `base.apk` SHA matches the built debug APK exactly, so the installed app is the built debug APK — but that APK contains the stale 1.0 web bundle; see section 3b. No functional testing was performed.

## 3b. Old-build investigation (installed app)

The user reports the installed app behaves like an older build and has a different logo. Investigation found the installed app is **not a different APK**: the pulled installed `base.apk` SHA-256 is exactly `f4e480eeeb90c9737e163bbe33737f378acf7a6128de17e7a012d3efa6cc180a`, identical to `android/app/build/outputs/apk/debug/app-debug.apk`. The installed package is `com.chesspro.app`, versionCode `1`, versionName `1.0`.

The built debug APK itself contains **stale Capacitor web assets**:
- APK `assets/public/index.html` references `./assets/index-CfoMlTGP.js` and `./assets/index-BbDCouH3.css`.
- The APK contains `assets/public/assets/index-CfoMlTGP.js` (366,358 bytes, SHA prefix `6f86779e...`) and `index-BbDCouH3.css`.
- Current `dist/` contains `assets/index-CmwVd5d4.js` and `assets/index-CuT7okPu.css`; `dist` was built 2026-12-15 21:08.
- `android/app/src/main/assets/public` was last updated 2026-12-14 15:12 and still contains the old `index-CfoMlTGP.js`/css.
- The stale bundle contains `ChessPro 1.0`; the current `dist` bundle contains `ChessPro 1.2.1` and `ChessPro – Created by RW GAMER`.

**Root cause:** the debug build ran `./gradlew.bat assembleDebug` directly against the old Capacitor asset folder. The correct sequence was not followed: `npm run build` → `npm run capacitor:sync` (or `npx cap sync android`) → verify `assets/public` matches `dist` → build. The project has a `capacitor:sync` script and `capacitor.config.ts` with `webDir: dist`, but the Android Gradle build does not itself regenerate/sync `dist`; the debug APK packaged the stale `assets/public` from 2026-12-14. `package.json` `android:build` is `assembleRelease`, not a debug build script.

**Wrong APK installed?** No. The installed APK is the built debug APK (identical SHA); the build output is stale. The old build is inside the APK.

**Logo:** the Android launcher icons and splash resources in the APK match the current source `mipmap-*`/`drawable/splash.png` hashes, so the launcher/splash are not the cause. The in-app logo/brand is stale in the old bundle: `Layout.tsx` uses the `Crown` icon as `.brand-mark` plus the `ChessPro`/`Offline chess` text, and the old bundle embeds the previous branding. The current bundle has 1.2.1 branding. The exact incorrect asset is the stale `assets/public/assets/index-CfoMlTGP.js`/CSS (old in-app brand), not the Android launcher icon or splash.

**Features:** the installed app is the 1.0 web bundle, so the 1.2.1 fixes in the current source/`dist` (resume, board rendering, seven-level AI behavior, history/Elo, result screens, UI improvements) are not present in the installed web bundle. The native Android shell/resources are current. This is a stale-asset/build-sequence problem, not evidence of a native logic regression; full device functional testing has not been started.

**Recommended correction (not executed):** `npm run build`; `npm run capacitor:sync`; verify `android/app/src/main/assets/public/index.html`/asset names/hashes match `dist` (expect `index-CmwVd5d4.js`/`index-CuT7okPu.css`); rebuild the debug APK; install/reinstall with approval; verify the new APK SHA and launch; then test. No APK build, logo change, install, uninstall, or release action was performed.

## 3c. Corrected build and fresh debug APK

The corrected sequence was executed with the local Temurin JDK 21:

1. `npm run build` — **SUCCESS** (Vite 7.3.8; 1630 modules; 16.71s).
2. `npm run capacitor:sync` — **SUCCESS** (`cap sync android` copied `dist` to `android/app/src/main/assets/public`).
3. Asset verification — **MATCH**:
   - `dist/index.html` SHA-256 `fc5b1ccdaceb0ef6fb6305b6870b2a0c6d0ea969d2379df0bd5102acd67e5581` equals the synced `android/app/src/main/assets/public/index.html`.
   - Current bundles are `assets/index-CmwVd5d4.js` (496,321 bytes; SHA `02cb4e7e8357efc363cbf998e7d15674ca855adb57a57c119149d03cf17f47a6`) and `assets/index-CuT7okPu.css` (64,871 bytes; SHA `1525e5312044b29a564c887adead6841365a58535841b4e22576f7255df938e8`).
   - The new APK contains those exact assets and an `index.html` referencing them.
   - Bundle content checks found `ChessPro 1.2.1`, `Created by RW GAMER`, `Very Easy`, `Master`, `stalemate`, `victory`, `defeat`, and `resume`; the current web bundle is included.
4. `cd android; .\gradlew.bat assembleDebug` — **BUILD SUCCESSFUL** (Gradle 9.8.2, Temurin JDK 21.0.13.1+2; warnings only: deprecated Gradle features / problems report; no errors).

**Fresh debug APK:**
- Location: `android\app\build\outputs\apk\debug\app-debug.apk`
- Copy for manual installation: `release\staging-clean-1.2.2\ChessPro Android Debug 1.2.2.apk`
- Size: 7,821,475 bytes
- SHA-256: `aa4aeeb663e80610d1fbfc3f532bd5d0b89e54cc32a6de6a6bfb464abd9cfefc`
- Package: `com.chesspro.app`; versionCode `1`; versionName `1.0`
- minSdk 26; target/compile SDK 37
- Debug-signed; APK Signature Scheme v2 verified; 1 signer
- Old APK backup: `.tmp/app-debug-old-1.0.apk` (SHA `f4e480ee...`), preserved; old installed app remains until the user manually installs the new APK.

**Version/branding note:** `package.json` is `1.2.2`, the Android manifest/bundle versionName is `1.0`, and the source branding says `1.2.1`. The fresh APK still has versionName `1.0` and 1.2.1 branding; this is a separate versioning/branding mismatch that was not changed. The package version is 1.2.2; the displayed branding is 1.2.1.

**Installation:** not performed. The new APK is staged for manual installation only. The old installed 1.0 app remains; no uninstall/data clear was performed. No release signing, GitHub publication, commit, tag, or push was performed.

## 3d. Android version metadata correction

Inspected:
- `package.json`: version **1.2.2**.
- `android/app/build.gradle`: defaultConfig was `versionCode 1`, `versionName "1.0"`; applicationId `com.chesspro.app`; no custom signing block, so debug used the default debug key.
- `android/variables.gradle`: SDK/AndroidX versions only; no version metadata.
- `capacitor.config.ts`: appId/appName/webDir only; no Android version fields.
- `AndroidManifest.xml`: no hardcoded versionCode/versionName; inherited from Gradle.
- GitHub releases: only `v1.2.1`; no published Android versionCode metadata. Current debug APK was versionCode 1/versionName 1.0; the next appropriate versionCode is **2**.

Changes (not branding/logo):
- `android/app/build.gradle`: `versionCode 2`, `versionName "1.2.2"`.
- applicationId remains `com.chesspro.app`; debug signing config/default debug key preserved.
- In-app branding remains `1.2.1` in `Layout.tsx`/`About.tsx`; it was not changed. This is a separate branding/version mismatch: package 1.2.2, Android versionName 1.2.2, displayed branding 1.2.1.

Rebuild sequence executed: `npm run build` → `npm run capacitor:sync` → `cd android; .\gradlew.bat assembleDebug` with Temurin JDK 21. BUILD SUCCESSFUL.

**Corrected APK:**
- Location: `android\app\build\outputs\apk\debug\app-debug.apk`
- Manual-install copy: `release\staging-clean-1.2.2\ChessPro Android Debug 1.2.2 code2.apk`
- Package: `com.chesspro.app`; **versionCode 2**; **versionName 1.2.2**
- minSdk 26; target/compile SDK 37
- Debug-signed; v2 verified; 1 signer
- Size: **7,812,401 bytes**
- SHA-256: **`c8f17c9528153cede3dd6a860b27c3d59aa2204358a12dba467157ac20b1c40b`**
- Contains current assets: `index-CmwVd5d4.js` / `index-CuT7okPu.css`; `index.html` hash `fc5b1ccd…`
- Previous code-1 APK backup: `.tmp/app-debug-v1.0-code1.apk` (SHA `aa4aeeb6…`); previous staged copy `ChessPro Android Debug 1.2.2.apk` preserved. New code 2 can update over the old debug app because versionCode 2 > 1, same application ID and debug key.
- Installation not performed; no uninstall/data clear; no release signing/publish/commit/tag/push.

## 3e. Installation and launch result

- Wireless ADB device: `adb-<redacted>` — `device`.
- APK SHA-256 verified before install: `c8f17c9528153cede3dd6a860b27c3d59aa2204358a12dba467157ac20b1c40b` — matches the expected code-2 APK.
- `adb install -r` — **Success** (update; no uninstall, no data clear).
- Installed metadata after update: `versionCode=2`, `versionName=1.2.2`, lastUpdateTime `2026-12-16 15:18:04`.
- Launch: `am start -n com.chesspro.app/.MainActivity` — resumed successfully; `topResumedActivity=com.chesspro.app/.MainActivity`.
- UI inspection: the app opened a previous **Game Review** screen with existing local data (Computer · very-easy · 13 moves). Tapping the bottom-bar Home opened the **Play setup** (“Choose an opponent”, Nova/Expert), not the Dashboard. The “ChessPro” brand is visible; the `1.2.1` branding/version string was not shown in the current screens. The latest Dashboard/branding was therefore **not confirmed**; the app did not crash.
- Data preservation: update install with `-r`; no uninstall/data clear. Existing local data remained visible (previous review/history).
- No full functional testing, release build, signing, GitHub publication, commit, tag, or push.

## 4. JDK 21 setup (performed with approval; local path only)

JDK 21 is recommended; AGP 9.4.1/Gradle 9.8.2 require JDK 17+ (JDK 21 is the target). The approved setup was completed locally; no global environment changes or SDK component modifications were made.

- Distribution: Eclipse Temurin (Adoptium), official Adoptium API binary for JDK 21 Windows x64.
- Installed path: `%LOCALAPPDATA%\ChessPro\JDK21\extracted\jdk-21.0.13.1+2`.
- Build-session variables: `JAVA_HOME=%LOCALAPPDATA%\ChessPro\JDK21\extracted\jdk-21.0.13.1+2`; `PATH=%JAVA_HOME%\bin;%PATH%`. These were set only in the current build session, not globally.
- Verification: `java -version` → 21.0.13.1 (Temurin 21.0.13.1+2-LTS); `javac -version` → 21.0.13.1.
- Gradle: `cd android; .\gradlew.bat --version` → Gradle 9.8.2; launcher/daemon JVM 21.0.13.1 (Eclipse Temurin).
- Android SDK: platform `android-37.0` and build-tools `36.0.0` present; platform-tools/emulator/system-images present; `adb devices` shows no devices; no AVDs listed. Only `android-sdk-license` is present; remaining license status could not be scripted because `sdkmanager` is not installed. No SDK components were modified.
- Next build step: `cd android; .\gradlew.bat assembleDebug` after the user confirms; do not build/sign release until the debug APK is installed and tested successfully.

## 5. Functional test plan (not executed)

- Build debug APK, install on a device/emulator, verify launch, app name/icon, splash, orientation/responsive board, touch movement, all seven AI levels, legal replies, timeout/retry, persistence after app kill/relaunch, Resume/New Game, history/Elo/stats, board stability, castling/captures/check/checkmate, puzzles/review, victory/defeat/draw screens, audio, offline operation.
- Test WebView persistence separately from desktop; do not assume the Windows port fix applies.
- Measure startup, board rendering, AI thinking, memory, touch responsiveness, animation smoothness and battery on a mid-range device/emulator.
- Security/privacy: confirm no unnecessary permissions/telemetry/cloud/signing-key exposure; preserve local data.

## 6. Final status

- **BUILD SUCCESS:** YES for the corrected debug build; versionCode **2**, versionName **1.2.2**, SHA-256 `c8f17c9528153cede3dd6a860b27c3d59aa2204358a12dba467157ac20b1c40b`, size 7,812,401 bytes; release not built/signed.
- **INSTALLATION:** SUCCESS as an update via `adb install -r`; no uninstall/data clear. Installed versionCode **2**, versionName **1.2.2**; app launched/resumed (`com.chesspro.app/.MainActivity`).
- **FUNCTIONAL TEST SUCCESS:** NO full testing yet. Dashboard route/content was verified after a cold restart (`force-stop` + `am start`): “Welcome back”, stats, daily puzzle, recent games, achievements, and bottom nav were visible. Interactive taps are blocked by the device shell’s `INJECT_EVENTS` permission (`adb shell input`/`keyevent`/`run-as` all return SecurityException), so play/puzzle/AI/settings interactions were not tested. Dashboard does not display `1.2.1` or RW GAMER credits; source/sidebar/About contain them. Full functional/performance tests remain.
- **APK:** new debug at `android\app\build\outputs\apk\debug\app-debug.apk`; manual-install copy `release\staging-clean-1.2.2\ChessPro Android Debug 1.2.2 code2.apk`; previous code-1 APK preserved at `.tmp/app-debug-v1.0-code1.apk` (SHA `aa4aeeb6…`).
- **Version metadata:** `android/app/build.gradle` versionCode 2/versionName 1.2.2; app ID and debug signing preserved; in-app branding remains 1.2.1 (not changed).
- **Remaining:** manual/interactive Android QA (Play, all seven AI levels, game logic, puzzles, lessons/openings, review, history/statistics, settings, achievements/about, unfinished-game persistence) and visual/clipping/keyboard checks; then decide on branding/version alignment and release. No release signing/publish/commit/tag/push.
- No v1.2.2 Android/Windows publication, tag, release or push. v1.2.1 and protected Windows builds untouched. No user data deleted.

## 7. Android v1.2.2 QA — Dashboard/branding and functional test

### 7.1 Device and APK identity
- Device: Redmi Note 11 SE, Android 13 / API 33, 1080x2400, density 440; model/MIUI/ADB serial redacted. Wireless ADB state: `device`.
- Installed package: `com.chesspro.app`; `versionCode=2`; `versionName=1.2.2`; last update `2026-12-16 15:18:04`; `minSdk=26`, `targetSdk=37`; debug flags present.
- APK: `release\staging-clean-1.2.2\ChessPro Android Debug 1.2.2 code2.apk`; size 7,812,401 bytes; SHA-256 `c8f17c9528153cede3dd6a860b27c3d59aa2204358a12dba467157ac20b1c40b`; debug-signed, v2 verified. Previous code-1 APK preserved; no uninstall/data clear.

### 7.2 Phase 1 — Dashboard/branding
- Navigation source: `Dashboard` route is `dashboard`; mobile bottom bar `Home` maps to `dashboard`; `Play` maps to `play`; sidebar also has Dashboard. App routing renders `<Dashboard />` for `dashboard`.
- Actual Dashboard reached via cold restart (`am force-stop com.chesspro.app` then `am start -n com.chesspro.app/.MainActivity`; data preserved). UI dump showed:
  - `ChessPro`, `1204` rating, `Offline-first · No account`, `Welcome back`
  - Play/Puzzles; `Local rating 1204`, `100% Win rate`, `1 Puzzles solved`, `2 Games played`, This week `100%`
  - `Puzzle of the day` / `Daily` / `Mate in 1 — 1196` / `mate-1 · easy` / `Solve`
  - `Recent games` / `win Computer · very-easy 13 moves · 16 Dec 2026` / `View all`
  - `Achievements` / `First Steps` / `Swift Hands` / `All`
  - `Quick start`: Lessons, Openings, Statistics, Settings; bottom bar `Play`, `Puzzles`, `Review`, `Home`, `Settings`.
- Result: **PASS** for Dashboard route/content and navigation labels. The Dashboard is not the Play setup screen; the earlier normal relaunch opened a previous Game Review screen (app restores prior screen/state), which is not a navigation failure.
- Branding: app name `ChessPro` and brand mark are visible; Dashboard does **not** display `ChessPro 1.2.1` or `ChessPro – Created by RW GAMER`. Those strings exist in `src/components/Layout.tsx` sidebar/footer; About/Credits were not reached because taps are blocked. Result: **PARTIAL** — app name/logo confirmed; version label/credits not displayed on Dashboard and NOT CONFIRMED via About. No branding/logo was changed.

### 7.3 Phase 2 — Functional test results
| Test area | Result | Evidence / notes |
|---|---|---|
| Dashboard navigation and bottom navigation | PASS route/content; taps BLOCKED | Dashboard content verified; bottom labels/mapping verified from source/UI. `adb shell input tap`/`keyevent` return SecurityException (INJECT_EVENTS) on MIUI; actual taps cannot be automated. |
| Play setup and starting a local game | BLOCKED / NOT TESTED | Play screen not reached; no game started. |
| Legal moves, captures, check, checkmate, stalemate, undo/restart | NOT TESTED / BLOCKED | No board interaction; do not claim pass. |
| All seven AI levels | NOT TESTED — 0 of 7 tested | No AI game started; explicitly not a pass. |
| AI response reliability, timeout/error/retry | NOT TESTED / BLOCKED | No AI interaction. |
| Board orientation and touch interaction | NOT TESTED / BLOCKED | No board interaction. |
| Puzzles: loading, feedback, next, turn, orientation | PARTIAL for loading; remaining BLOCKED / NOT TESTED | Daily puzzle “Mate in 1 — 1196” loaded on Dashboard. Puzzle screen/answer/next/turn/orientation not tested. |
| Lessons and Openings: loading/navigation | BLOCKED / NOT TESTED | Not reached. |
| Game Review: existing review, moves/arrows/classifications/controls | BLOCKED / NOT TESTED | Existing history data is present (recent win); review screen not opened/controlled. Earlier pre-code2 session showed a Game Review, but this is not a controlled code2 result. |
| History and Statistics: existing records/navigation/consistency | PARTIAL for Dashboard stats/history; screens NOT TESTED | Dashboard shows 1204 rating, 100% win rate, 2 games, recent win, achievements. History/Statistics screens not opened; full consistency not verified. |
| Settings and sound controls | BLOCKED / NOT TESTED | Settings screen not reached. |
| Achievements and About/Credits | PARTIAL for achievement chips; screens NOT TESTED | Dashboard shows First Steps/Swift Hands and achievement count; Achievements/About screens not reached. Source has 1.2.1/RW GAMER; not verified on mobile. |
| Restart persistence (history/settings/unfinished game) | PASS for profile/history; unfinished game NOT TESTED | After force-stop/start: rating 1204, 100% win rate, 2 games, achievements, recent game still present. No active unfinished game existed; Play navigation blocked, so unfinished-game resume was not created/tested. No data clear/uninstall. |
| Crashes, frozen UI, clipped controls, keyboard overlap, display | PASS launch/no crash/frozen observed; visual clipping/keyboard NOT CONFIRMED | App resumed, Dashboard visible, no crash. Bounds: topbar ~63–123, bottom nav ~2208–2263 on 2400 height, within screen. Visual screenshot/vision unavailable; keyboard overlap not exercised. |
| Data preservation on update | PASS | `adb install -r`; no uninstall/data clear; existing review/history/data remained visible. |

### 7.4 Bugs and environment blockers
- No ChessPro app bug reproduced in this phase. The Dashboard route/content, launch, version metadata, update data preservation, and basic persistence checks passed.
- Environment/test blocker: MIUI shell rejects injected input events: `SecurityException: Injecting input events requires the caller ... INJECT_EVENTS permission` for `adb shell input tap/keyevent` and `run-as ... input tap`. This prevents automated taps/keyboard navigation. It is a test-harness/device restriction, not evidence of an app defect. Manual tapping or a permitted automation method is required for the blocked screens.
- Display/label gap: Dashboard does not show the `1.2.1` version or RW GAMER credit; these are in the desktop sidebar/footer/source, not the mobile Dashboard. This was not treated as a crash/bug and no branding was changed.

### 7.5 Persistence/restart
- Force-stop + relaunch preserved profile/history data: rating 1204, win rate 100%, 2 games, achievements First Steps/Swift Hands, recent win. No data clear/uninstall.
- Unfinished-game resume was NOT TESTED because no unfinished game was created and Play navigation is blocked. Settings persistence was NOT TESTED because Settings was not reached.

### 7.6 Remaining release blockers
- Full manual/interactive QA is required: Play setup/start, legal moves/captures/check/checkmate/stalemate/undo/restart, all seven AI levels, AI timeout/retry, board orientation/touch, puzzle feedback/next/turn, lessons/openings, Game Review, History/Statistics, Settings/sound, Achievements/About, and unfinished-game persistence.
- Visual/clipping/keyboard/display verification still needs a real screenshot/manual inspection.
- Dashboard does not display 1.2.1/RW GAMER; decide whether mobile branding/version display is intended before release.
- Do not mark AI/game-logic/puzzle/settings items PASS until actually tested; no release until these are complete.

### 7.7 Safety/actions
- No source changes; no build/release; no release signing; no GitHub publish/commit/tag/push; no uninstall; no data clear; no protected Windows release/previous APK overwritten.

## 8. Final Android polish pass — APK installed and verified

This final 1.2.2 polish pass was installed with `adb install -r` on the Redmi Note 11 SE; the phone now runs the final APK. The prior APKs remain in staging/backups; no uninstall or data clear was performed. Manual visual/touch/audio/performance inspection remains for the user.

### Installation and launch result

- APK hash/size: `aa07b26042ede76c3adc084876a1e2032d7ac2d7f62114a181aaac7f25a20ed6` / 8,001,154 bytes; package `com.chesspro.app`; versionCode 2; versionName 1.2.2; minSdk 26; target/compile SDK 37. The pre-install installed base was `b6463fbe5c5548609d8c7de9f09b4d87021ea1bf00f3046581719e170a9fd815` / 7,999,110 bytes. APK and installed base certificate SHA-256: `a69937f729343a5b247c05618dd7666f8bc0cc2aed5c7b933bd4f34b137fc06a`.
- Device: hardware serial/model/ADB serial redacted, Android 13/API 33; `adb devices` showed `device` (authorized). Hardware serial matched `ro.serialno`.
- `adb install -r`: **Success**. Post-install `dumpsys package`: versionCode 2, versionName 1.2.2, `lastUpdateTime=2026-12-16 17:00:04`, `firstInstallTime=2026-12-16 14:56:38` unchanged, `dataDir=/data/user/0/com.chesspro.app`.
- Pulled installed `base.apk`: hash exactly `aa07b26042ede76c3adc084876a1e2032d7ac2d7f62114a181aaac7f25a20ed6`, size 8,001,154 bytes; certificate SHA-256 `a69937f729343a5b247c05618dd7666f8bc0cc2aed5c7b933bd4f34b137fc06a`.
- Launch: `am start -W -n com.chesspro.app/.MainActivity` — **Status: ok**, `LaunchState: COLD`, `Activity: com.chesspro.app/.MainActivity`, `TotalTime: 1244`, `WaitTime: 1267`; `topResumedActivity=com.chesspro.app/.MainActivity`; PID `19254`.
- Logs after launch: no `FATAL EXCEPTION`, `AndroidRuntime`, or ANR lines for `com.chesspro.app`.
- Data: before launch the leveldb had 10 files / 32,934 bytes; after launch 10 files / 33,653 bytes. Keys present before and after: `chesspro.profile.v1`, `chesspro.history.v1`, `chesspro.current.v1`, `chesspro.settings.v1`, `chesspro.puzzles.v1` (plus internal leveldb keys). The data directory is unchanged; no uninstall/data clear/reset. The small byte increase is from app launch/WebView cache writes. Prior verified profile data: rating 1166, 9 games (5W/3L/1D), puzzles 5/5 and streak 5. No manual UI check was performed.
- Errors: none. The only note is the ADB transport serial vs hardware serial above; the hardware serial matches the expected value. No ADB input injection or UI interaction was used.
- **Verified:** final APK install/update, package/version, pulled base hash/cert, cold launch/resumed activity, no critical logs, local data keys/dataDir preserved.
- **Not verified:** visual/touch/audio/performance/board fit on the phone; manual testing required. No ADB input injection or UI interaction was used.

### Final pass status

- **Implemented:** Play vs Computer primary (Quick Play removed), start/resume/new-game overlays, Android board fit/no page scrolling, captured pieces, compact controls, collapsible panels, logo branding in headers/start/result/about, puzzle completion overlay, and Android-only Streamer mode (mutes music, keeps sound effects). Audio assets remain the original synthesized set; no third-party audio downloaded.
- **Not changed:** seven AI difficulties/Stockfish settings, chess logic, orientation/legal moves/coordinates/touch, saved games/ratings/puzzle/history/settings/reviews, data, signing keys, package ID, protected releases/backups.
- **Checks:** `npm run typecheck` PASS; `npm test` 18 test files / 174 tests PASS; `npm run build` 1640 modules PASS; `capacitor:sync` PASS; Gradle `assembleDebug` BUILD SUCCESSFUL with JDK 21.
- **Final APK:** `.tmp/staging-android-final-polish/ChessPro Android Debug 1.2.2 Final Polish.apk`; size 8,001,154 bytes; SHA-256 `aa07b26042ede76c3adc084876a1e2032d7ac2d7f62114a181aaac7f25a20ed6`; package `com.chesspro.app`; versionCode 2; versionName 1.2.2; minSdk 26; target/compile SDK 37; verified with `aapt dump badging`; contains the new logo/CSS/JS and `puzzles.json`.
- **Verified installation:** `adb install -r` Success; post-install version 2/1.2.2; pulled installed base hash equals the final APK hash; certificate matches the expected debug cert; cold `MainActivity` launch/resumed activity OK; no FATAL/AndroidRuntime/ANR lines; profile/history/current/settings/puzzles data keys and dataDir preserved before/after. Visual/touch/audio/performance/board fit were not manually inspected; no ADB input injection/UI interaction was used.
- **Windows:** source defaults preserve old Windows/Electron behavior; Windows was not rebuilt/packaged/manual-smoked. A Windows packaging check remains recommended before release.
- **Safety:** final install was performed only with `adb install -r`; no uninstall, data clear, release signing, GitHub publish/commit/tag/push, protected release/APK overwrite, or backup modification.

## 9. Android gameplay layout and launcher icon — installed 1.2.2 Game Layout

The 1.2.2 Game Layout build was installed with `adb install -r` and launched; the phone now runs the new build. The prior APKs remain in staging/backups; no uninstall, data clear or protected release overwrite was performed.

### Build/install identity

- APK: `.tmp/staging-android-game-layout/ChessPro Android Debug 1.2.2 Game Layout.apk`; size **8,102,118 bytes**; SHA-256 **`1ad4447079075c615d00eef4f768b853f3be4c2267c16e07e85cc6cde87d2fca`**.
- Package `com.chesspro.app`; versionCode `2`; versionName `1.2.2`; minSdk 26; target/compile SDK 37; application label `ChessPro`.
- `adb install -r`: **Success**; post-install versionCode 2/versionName 1.2.2, `lastUpdateTime=2026-12-16 18:24:38`, `firstInstallTime` unchanged; data dir unchanged.
- Pulled installed `base.apk`: hash exactly `1ad4447079075c615d00eef4f768b853f3be4c2267c16e07e85cc6cde87d2fca`, 8,102,118 bytes.
- Launch: `am start` resumed `com.chesspro.app/.MainActivity`; no `FATAL EXCEPTION`/`AndroidRuntime`/ANR lines for the app.
- `uiautomator dump` showed the app restored its previous Game Review screen with existing history; data preservation confirmed. No ADB input injection or UI interaction was used, so physical board/toolbar gameplay was not tested.
- APK contains the new web assets (`index-BLxHo650.js`, `index-Cj0oWbb5.css`), new layout/CSS markers, Stockfish worker/WASM and `puzzles.json`.
- Launcher resources: adaptive background `#101815`; extracted APK foregrounds match the new source hashes (`702bc840…` mdpi, `a4aeab49…` xxxhdpi); legacy 48/192 icons use the dark/emerald/white ChessPro mark; `build/icon.png`/Windows art untouched.

### Checks

- `npm run typecheck` PASS; `npm test` **18 files / 181 tests PASS**; `npm run build` PASS; `capacitor:sync` PASS; Gradle `assembleDebug` BUILD SUCCESSFUL with JDK 21.
- Browser Android-shell checks: 412 × 915 board 396 × 396 (64/32), page 915 with no scroll, toolbar 59 px; 360 × 640 board 344 × 344 (64/32), page 640 with no scroll, toolbar 51 px. Global header/tab hidden; e2-e4 → AI e7-e5; Undo restored the initial position; Back/Leave confirmation and unfinished-game preservation verified; Options/Flip/Settings verified; Draw produced a DRAW result; Resign opened its confirmation; puzzle Hint/wrong-attempt Undo/Options/Abort verified; puzzle toolbar fixed at the bottom and side/tab hidden.
- Limits: screenshots could not be visually inspected (vision credits/model unavailable); physical touch/audio/performance and a cold physical engine game were not tested; the installed app restored the previous Game Review screen, not the new gameplay screen. The cold dev engine init hit the old 15 s timeout before the 30 s/retry change; the final build has that fix.
- No publish/commit/tag/push, signing change, uninstall, data clear, protected release overwrite or Windows rebuild.
