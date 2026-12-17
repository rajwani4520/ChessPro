# Contributing

Thanks for helping improve ChessPro. This project is prepared for public development; no external changes have been merged or published yet.

## Before contributing

- Read [README.md](README.md), [docs/README.md](docs/README.md), [BUILD_INSTRUCTIONS.md](BUILD_INSTRUCTIONS.md), [SECURITY.md](SECURITY.md), [PRIVACY.md](PRIVACY.md) and [CHANGELOG.md](CHANGELOG.md).
- Check that the issue you are addressing is relevant and, for larger changes, discuss the approach first.
- Do not commit credentials, signing keys, personal data, build junk or temporary files.
- Do not delete or move QA/protected evidence without checking references and build scripts. Technical reports live under `docs/android/` and `docs/testing/`; `TEST_REPORT.md` and `BUILD_INSTRUCTIONS.md` remain at the root because application guidance links to them.
- For security-sensitive reports, follow [SECURITY.md](SECURITY.md) rather than opening a public issue.

## Development setup

```bash
npm install
npm run dev
npm run typecheck
npm test
npm run build
```

Android builds require JDK 17/21, the Android SDK and `npx cap sync android`; see BUILD_INSTRUCTIONS.md.

## Changes

- Keep changes focused and scoped.
- Preserve the offline-first, no-account, no-telemetry design.
- Do not add cloud dependencies, analytics or advertising without a major design review.
- Add or update tests for chess rules, Elo, PGN, analysis classification or persistence changes.
- Run `npm run typecheck`, `npm test` and `npm run build` before opening a pull request.
- For UI changes, test desktop and narrow/mobile layouts, keyboard access and reduced motion.

## Code style

- TypeScript strict mode; no `any` unless justified with a comment.
- Keep chess logic in `src/core` and presentation in `src/components`/`src/screens`.
- Use the existing design-system components and CSS variables; avoid heavy blur/animations.
- Do not commit generated assets or binaries unless they are intentional release inputs.

## Commits and pull requests

- Use clear, imperative commit messages (e.g. "Fix engine PV SAN conversion").
- Describe the change, testing performed and any platform limitations in the pull request.
- Mention whether the change affects Windows, Android, both, or logic only.
- Confirm that no secrets, keystores or personal files are included.

## Licensing

By contributing, you agree that your contributions are licensed under the project's GPL-3.0-or-later licence (or another licence explicitly approved by the maintainers), consistent with the bundled Stockfish GPLv3 component.
