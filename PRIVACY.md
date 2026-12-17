# Privacy — ChessPro

ChessPro is an offline-first chess application. It is designed to work without an account, internet connection, advertising, analytics, telemetry or cloud services.

## Related documentation

- [README](README.md) — project overview, downloads, privacy summary and support.
- [SECURITY](SECURITY.md) — security design, input handling and build/signing notes.
- [THIRD_PARTY_LICENSES.md](THIRD_PARTY_LICENSES.md) — component licences and notices.
- [CONTRIBUTING](CONTRIBUTING.md) — development and pull-request guidance.

## What is stored locally
- Game history, ratings, statistics and achievements.
- Puzzle progress, favorites, hints and completed-history data.
- User settings, including board/appearance, sound, orientation and accessibility preferences.
- Saved game/review data, if the user chooses to save or review a game.

This data is stored in the application's local user-data directory or browser storage, depending on the platform. It is not uploaded to a ChessPro server.

## Network
- The core application does not require a network connection.
- Stockfish analysis runs locally in the application/worker.
- No analytics, crash reporting, advertising or third-party telemetry is included in the core application.
- The optional platform/browser updater or store services, if used, are governed by those platforms.

## Your data
- You can export/import supported data if the application provides that feature.
- You can clear local data through the application's storage/reset controls or by uninstalling the application, subject to the platform's behavior.
- ChessPro does not sell or share user data.

## Third-party components
- Stockfish and other bundled/open-source components have their own licenses and privacy terms; see `THIRD_PARTY_LICENSES.md`.
- No third-party telemetry/analytics is bundled in the core application.

## Contact
For privacy questions, contact the project maintainer through the repository's issue/contact channel.
