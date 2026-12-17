# Build instructions

## Related documentation

- [README](README.md) — project overview, downloads and support.
- [SECURITY](SECURITY.md) — security and signing context.
- [CONTRIBUTING](CONTRIBUTING.md) — development and pull-request guidance.
- [CHANGELOG](CHANGELOG.md) — release history.

## Prerequisites

- Windows 10/11 for building Windows packages.
- Node.js 20+ and npm 10+ (the project was built with Node 26/npm 12).
- JDK 17 or 21 with `keytool`, `jarsigner` and `apksigner` access (the project used Temurin 21).
- Android SDK with platform 37, build-tools 36.0.0 and accepted licenses for the Android build.
- For code signing (optional): a Windows code-signing certificate and an Android upload keystore.

## Web application

```bash
npm install
npm run dev        # development server
npm run typecheck
npm test           # vitest core tests
npm run build      # tsc -b && vite build -> dist/
npm run preview    # preview dist/ on localhost
```

## Windows desktop package

```bash
npm run pack:win
```

`electron-builder.json` configures the NSIS installer and x64 portable build, output to `release2/`. The package includes `dist/`, the Electron main/preload scripts, icons and the app bundle. The build is unsigned unless `CSC_LINK`/`CSC_KEY_PASSWORD` (or a configured certificate) is supplied.

Copy the final artifacts to `release/` if desired:

```bash
cp "release2/ChessPro Setup 1.2.2.exe" release/
cp "release2/ChessPro Portable 1.2.2.exe" release/
sha256sum release/*.exe > release/SHA256SUMS.txt
```

The Electron app serves `dist/` from a loopback server inside the packaged app, so it has no external localhost dependency and no development server requirement.

## Android

1. Ensure `android/local.properties` contains:

   ```properties
   sdk.dir=C:/Users/<you>/AppData/Local/Android/Sdk
   ```

2. Set `JAVA_HOME` to a JDK 17/21 installation and `ANDROID_HOME`/`ANDROID_SDK_ROOT` to the SDK.

3. Build the web bundle and sync it:
   ```bash
   npm run build
   npx cap sync android
   ```
   Verify `android/app/src/main/assets/public/index.html` references the same hashed assets as `dist/` (compare SHA-256). Gradle does not sync `dist/` automatically.

4. Debug build (JDK 21, local path only):
   ```bash
   cd android
   ./gradlew assembleDebug --console=plain
   ```

5. Release build: `./gradlew assembleRelease` produces an UNSIGNED `app-release-unsigned.apk` because `android/app/build.gradle` has no `signingConfig`. Sign it manually with the ignored local keystore (do not commit the keystore or passwords):
   ```bash
   zipalign -f -p 4 android/app/build/outputs/apk/release/app-release-unsigned.apk aligned.apk
   apksigner sign --ks keys/chesspro-release.jks --ks-pass pass:... --key-pass pass:... \
     --out ChessPro-1.2.2-android.apk aligned.apk
   apksigner verify --verbose --print-certs ChessPro-1.2.2-android.apk
   ```

Create a keystore with:

```bash
keytool -genkeypair -keystore chesspro-release.jks -alias chesspro -keyalg RSA \
  -keysize 2048 -validity 10000 -storepass <password> -keypass <password> \
  -dname "CN=ChessPro, O=ChessPro, C=SL"
```

The existing local keystore is at `keys/chesspro-release.jks` and is ignored by Git. Keep it backed up and out of version control. The `keytool` command below is only for creating a new keystore if needed; do not overwrite the existing release keystore without approval. For Play Store or public distribution, replace it with the project's uploaded signing key.

The app's Android manifest is configured for the Capacitor WebView with minimal core permissions; verify the final manifest before publishing.

## Checksums and verification

```bash
sha256sum release/*.exe release/*.apk > release/SHA256SUMS.txt
apksigner verify --verbose release/ChessPro-1.2.2-android.apk
```

Windows artifacts are not code-signed in the delivered build. To sign:

```powershell
signtool sign /fd SHA256 /tr <timestamp-url> /td SHA256 /a "release\ChessPro Setup 1.2.2.exe"
```

## Test before release

```bash
npm run typecheck
npm test
npm run build
npm run pack:win
```

Then install the Windows build and the APK on representative devices, launch the engine, play a game, resign/finish it, open Game Review, solve a puzzle, change a setting and restart to confirm persistence. Record results in TEST_REPORT.md using PASS, FAIL, NOT TESTED or NOT APPLICABLE.
