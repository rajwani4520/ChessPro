# Security — ChessPro

## Design assumptions

- Core functionality is offline and local. No account, cloud service, external API, CDN, analytics, advertising or telemetry is used by the core application.
- User data is stored in local browser/application storage on the device.
- The Stockfish engine and game logic run locally; engine analysis does not send positions anywhere.

## Data protection

- Games, ratings, reviews, puzzle progress and settings are stored under versioned `localStorage` keys (`chesspro.*.v1`).
- Data can be exported, imported or reset from Settings. Import is parsed and validated before being applied; malformed data should be rejected rather than trusted.
- No credentials, API keys or private tokens are embedded in the application or repository.
- The Android app uses Capacitor's standard WebView storage; the Windows app uses the Electron/BrowserStorage equivalent in the bundled shell.

## Input handling

- Moves are validated by chess.js before being applied; illegal moves are rejected by the UI and engine interfaces.
- PGN/FEN imports are parsed with strict error handling; invalid input is not executed as game moves.
- The local file import used for backups reads a user-selected JSON file and validates the schema/counts before merging.
- The app does not disable OS security protections or execute untrusted external code.

## Dependencies and supply chain

- Production dependencies are limited (React, React DOM, chess.js, Lucide, Stockfish for the engine package/assets).
- `npm audit --omit=dev` reported 0 vulnerabilities at the time of this build.
- Lockfiles should be committed and dependencies reviewed; regenerate audits before each release.
- Stockfish is bundled under GPLv3; see THIRD_PARTY_LICENSES.md. ChessPro as a whole is GPL-3.0-or-later.

## Build and signing

- Windows builds produced for 1.0.0 are unsigned because no code-signing certificate is configured. Unsigned executables may trigger SmartScreen/warnings. Sign releases with `signtool` before public distribution.
- The Android APK is signed with a local test keystore kept outside version control. Production distribution should use the developer's upload key and, where required, Play App Signing.
- Keep the signing keystore and passwords secure; losing them prevents updating previously signed apps with the same package identity.

## Known limitations

- The web build can be accessed by others in the same browser profile; local storage is not encrypted against OS/browser-level access. Use device encryption and screen locks for sensitive environments.
- The Electron app runs with a context-isolated preload and no node integration; the main process serves local files only.
- The APK release build uses R8/minification per the Capacitor/Gradle configuration; verify the final manifest and permissions for each distribution channel.

## Recommendations before public release

1. Code-sign Windows executables and the Android APK/Play App Signing setup.
2. Run a final dependency audit and SCA scan.
3. Test malicious/oversized backup imports and malformed PGN/FEN inputs.
4. Test on low-memory devices and with the network disabled.
5. Publish a SECURITY.md contact/private reporting process and a release checklist.
