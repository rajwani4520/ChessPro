import { Cpu, Lock, Package, ShieldCheck, Music, Scale } from 'lucide-react';
import { Card, Badge } from '../components/UI';

export default function About() {
  return (
    <div className="page">
      <header className="page-head">
        <div>
          <h1>About ChessPro</h1>
          <p className="muted">
            A professional, offline-first chess application for Windows and Android. Version 1.2.0.
          </p>
        </div>
        <Badge tone="green">Version 1.2.0</Badge>
      </header>

      <div className="about-grid">
        <Card>
          <h2>
            <ShieldCheck size={18} /> ChessPro
          </h2>
          <p>
            ChessPro is a complete desktop and mobile chess experience: local engine play at seven difficulty
            levels, puzzles, lessons, openings, game review, ratings and statistics. Core functionality works
            without an account, internet, ads, telemetry or cloud services.
          </p>
          <div className="kv">
            <span>Engine</span>
            <strong>Stockfish 19 (WASM, bundled)</strong>
          </div>
          <div className="kv">
            <span>Rules</span>
            <strong>Full chess rules via chess.js 1.4</strong>
          </div>
          <div className="kv">
            <span>Storage</span>
            <strong>Local only (application/browser storage)</strong>
          </div>
          <div className="kv">
            <span>Network</span>
            <strong>No core network dependency</strong>
          </div>
          <div className="kv">
            <span>Platforms</span>
            <strong>Windows 10/11 (Electron), Android (Capacitor)</strong>
          </div>
        </Card>

        <Card className="about-credit">
          <p className="about-credit-kicker">Created with passion by</p>
          <h2>RW GAMER.</h2>
          <p>
            ChessPro was designed and built by RW GAMER as a polished offline chess platform. The welcome
            screen, this page, the README and the interface credits acknowledge RW GAMER as the creator. All
            original characters, interface design and project-specific code belong to this project; third-party
            engines, libraries and assets remain the property of their respective owners and are used under
            their own licences.
          </p>
          <div className="row">
            <Badge tone="green">Created with passion by RW GAMER.</Badge>
            <Badge tone="neutral">Original characters</Badge>
            <Badge tone="neutral">GPL-3.0-or-later</Badge>
          </div>
        </Card>

        <Card>
          <h2>
            <Cpu size={18} /> Technology stack
          </h2>
          <ul className="plain-list">
            <li>
              <Cpu size={16} /> React 19 + TypeScript 5.9 + Vite 7, with shared rules/engine logic for desktop
              and mobile
            </li>
            <li>
              <Cpu size={16} /> chess.js 1.4 (MIT) for chess rules, move generation and FEN/PGN handling
            </li>
            <li>
              <Cpu size={16} /> Stockfish 19 compiled to WebAssembly and bundled locally for analysis and bots
            </li>
            <li>
              <Cpu size={16} /> Electron 45 + electron-builder 26 for Windows packaging; Capacitor 9 for Android
            </li>
            <li>
              <Cpu size={16} /> Lucide 0.468 icons (ISC); vanilla CSS with custom properties, no UI framework
            </li>
            <li>
              <Cpu size={16} /> Generated sound effects and ambient audio for the project; local storage and
              optional export/import
            </li>
          </ul>
        </Card>

        <Card>
          <h2>
            <Scale size={18} /> Third-party software &amp; assets
          </h2>
          <p>
            ChessPro uses the following third-party components. They are not owned by this project and remain
            under their own licences; see THIRD_PARTY_LICENSES.md and the licence files in the repository.
          </p>
          <ul className="plain-list">
            <li>
              <strong>Stockfish 19</strong> — engine by the Stockfish developers, GPLv3. Its inclusion means
              ChessPro as a whole is distributed under GPLv3-or-later.
            </li>
            <li>
              <strong>chess.js</strong> — MIT licence, copyright its respective authors.
            </li>
            <li>
              <strong>Lucide</strong> — ISC licence, copyright Lucide contributors.
            </li>
            <li>
              <strong>Electron, Capacitor, Vite, TypeScript, React</strong> — their respective open-source
              licences (MIT/Apache-2.0 as applicable), used as dependencies only.
            </li>
            <li>
              <strong>Generated audio</strong> — sound effects and the ambient track were generated for this
              project; no third-party music or assets are claimed.
            </li>
          </ul>
          <p className="muted small">
            This project does not claim ownership of third-party software, engines, icons or fonts. No
            proprietary asset is redistributed without its licence.
          </p>
        </Card>

        <Card>
          <h2>
            <Lock size={18} /> Licences
          </h2>
          <div className="row">
            <Badge tone="neutral">ChessPro: GPL-3.0-or-later</Badge>
            <Badge tone="neutral">chess.js: MIT</Badge>
            <Badge tone="neutral">Lucide: ISC</Badge>
            <Badge tone="neutral">Stockfish: GPLv3</Badge>
          </div>
          <p>
            Stockfish is licensed under the GNU General Public License v3. Because ChessPro bundles Stockfish,
            the combined work must be distributed under GPLv3-or-later; see the licence files and
            THIRD_PARTY_LICENSES.md. chess.js is MIT and Lucide is ISC. Full texts are included in the
            repository and in the packaged application’s licence screen/files.
          </p>
        </Card>

        <Card>
          <h2>
            <Lock size={18} /> Privacy &amp; offline-first
          </h2>
          <p>
            ChessPro does not require login, does not use analytics or advertising, and does not contact a
            server for games, puzzles or analysis. All games, puzzles, progress and settings are stored locally
            (application storage on desktop, browser storage on web builds). PGN and FEN input is validated
            before use. Local data can be exported, imported, backed up or reset from Settings.
          </p>
          <div className="kv">
            <span>Data location</span>
            <strong>Local application/browser storage only</strong>
          </div>
          <div className="kv">
            <span>Network use</span>
            <strong>None for core features; optional updates are user-initiated</strong>
          </div>
          <div className="kv">
            <span>Permissions (Android)</span>
            <strong>Minimal; no network required for core use</strong>
          </div>
          <div className="kv">
            <span>Telemetry / ads</span>
            <strong>None</strong>
          </div>
        </Card>

        <Card>
          <h2>
            <Package size={18} /> Repository &amp; release status
          </h2>
          <p>
            No public GitHub repository has been published for this project, so no repository URL is shown or
            claimed. This project has not been pushed, released or uploaded anywhere without explicit approval.
            The packaged 1.2.0 builds are local artefacts prepared by the project team.
          </p>
          <div className="row">
            <Badge tone="neutral">Not published</Badge>
            <Badge tone="neutral">No repository link</Badge>
            <Badge tone="neutral">Local builds only</Badge>
          </div>
        </Card>

        <Card className="about-wide">
          <h2>
            <Music size={18} /> Build &amp; verification
          </h2>
          <p>
            The application is built with Vite, packaged as Windows NSIS installer and portable builds, and
            packaged for Android via Capacitor. Performance is adaptive (Battery Saver/Balanced/Performance) and
            engine resources are capped per profile. See BUILD_INSTRUCTIONS.md, TEST_REPORT.md and the
            resource/performance notes for measured and untested items.
          </p>
          <div className="row">
            <Badge tone="neutral">Windows 10/11</Badge>
            <Badge tone="neutral">Android (Capacitor)</Badge>
            <Badge tone="neutral">Offline-first</Badge>
            <Badge tone="neutral">Version 1.2.0</Badge>
          </div>
        </Card>
      </div>
    </div>
  );
}