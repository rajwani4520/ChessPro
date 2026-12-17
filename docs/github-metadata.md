# GitHub repository metadata — applied

This file records the repository metadata configuration for the GitHub presentation. The description and topics were applied through the GitHub API on 2026-12-17. The homepage was intentionally left empty. Social preview is not changed by this commit; see the manual guidance below.

## Repository

- Repository: `rajwani4520/ChessPro`
- Default branch: `master`
- Visibility: public
- Applied description: `ChessPro — A modern offline-first chess application for Android and Windows.`
- Website/homepage: empty. Do not invent a URL; the project is presented through the GitHub repository, README and release pages.
- Applied topics: `chess`, `chess-engine`, `electron`, `react`, `typescript`, `stockfish`, `desktop-application`, `windows`, `open-source`, `offline-chess`
- Local `LICENSE`: GNU General Public License v3-or-later
- GitHub license metadata: currently reported as `Other` / `NOASSERTION` because the license is `GPL-3.0-or-later`; GitHub's picker cannot express “or later”. Do not replace the LICENSE text or change the project licence. Keep the or-later notice in README/NOTICE/COPYRIGHT plus the LICENSE preamble.

## Description rationale

The description states the platform and core value without claiming online multiplayer, a hosted service, or features that are not available. The README and release pages carry the detailed feature and limitation information.

## Topics rationale

The topics are limited to accurate project characteristics: chess/engine/Stockfish, Electron/React/TypeScript/desktop, Windows, open source, and offline-first. `android` was intentionally omitted from the applied topic set because there is no public Android APK and the Android build is source-only for this release. Add `android` later only if an Android release is published.

## Website

Leave the website/homepage empty. Do not invent a URL. The project is presented through the GitHub repository, README and release pages.

## License

The repository `LICENSE` is GPL-3.0-or-later because ChessPro bundles Stockfish (GPLv3). Keep the actual licence terms unchanged. GitHub currently reports `Other` / `NOASSERTION`; that is a metadata detection limitation, not a licence change. Do not replace the LICENSE text or change the project licence. The or-later grant is stated in the README, NOTICE, COPYRIGHT and the LICENSE preamble.

## Release presentation

- Current public release: **ChessPro v1.2.2 — Windows Release**, published 2026-12-17, with exactly two Windows EXEs: setup and portable.
- Previous release: **ChessPro 1.2.1 – Premium UI & Stability Update** (`v1.2.1`), published 2026-12-15, with its original assets intact.
- No new release, draft, prerelease or tag is created by this documentation commit.
- No release assets were replaced or modified by this commit.
- No Android APK is published.

## Social preview (manual)

GitHub's social preview is a repository setting, not a file in this repository. If it is not already configured, configure it manually:

1. Open **Settings → General → Social preview**.
2. Upload a 1280 × 640 image (or the largest supported image) with the ChessPro logo/banner and a short title.
3. Use the original ChessPro branding or a genuine capture; do not use a mockup or an AI-generated UI screenshot as proof of the application.
4. Save the setting and verify the repository card preview.

The existing banner is `docs/assets/chesspro-banner.png` (1600 × 600). It can be cropped/resized for the social preview if the result remains readable; no replacement binary or release asset is involved.

## README preview

The README is the main landing page. It uses the original banner at `docs/assets/chesspro-banner.png`; it links to the public v1.2.2 release and does not embed fake screenshots. Genuine screenshots are still pending; the screenshot checklist is at `docs/assets/screenshots/README.md`. Decorative SVG artwork is illustrative only and is not a screenshot.