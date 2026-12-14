import { ShieldCheck, Package, Cpu, Music, Lock, Github } from 'lucide-react';
import { Card, Badge } from '../components/UI';

export default function About() {
  return (
    <div className="page">
      <header className="page-head">
        <div>
          <h1>About ChessPro</h1>
          <p className="muted">A professional, offline-first chess application for Windows and Android.</p>
        </div>
        <Badge tone="green">Version 1.0</Badge>
      </header>

      <div className="about-grid">
        <Card>
          <h2>ChessPro</h2>
          <p>
            ChessPro is a complete desktop and mobile chess experience: local engine play at seven difficulty
            levels, puzzles, lessons, openings, game review, ratings and statistics. Core functionality works without
            an account, internet, ads, telemetry or cloud services.
          </p>
          <div className="kv">
            <span>Engine</span>
            <strong>Stockfish 19 (WASM, bundled)</strong>
          </div>
          <div className="kv">
            <span>Rules</span>
            <strong>Full chess rules via chess.js</strong>
          </div>
          <div className="kv">
            <span>Storage</span>
            <strong>Local only (localStorage)</strong>
          </div>
          <div className="kv">
            <span>Network</span>
            <strong>No core network dependency</strong>
          </div>
        </Card>

        <Card>
          <h2>Technology</h2>
          <ul className="plain-list">
            <li>
              <Cpu size={16} /> React + TypeScript + Vite, shared logic for desktop and mobile
            </li>
            <li>
              <Cpu size={16} /> Chess rules with chess.js (MIT)
            </li>
            <li>
              <Cpu size={16} /> Stockfish 19 WASM engine (GPLv3; see THIRD_PARTY_LICENSES.md)
            </li>
            <li>
              <Cpu size={16} /> Electron/Electron Builder for Windows, Capacitor for Android
            </li>
            <li>
              <Cpu size={16} /> Lucide icons (ISC), generated audio assets
            </li>
          </ul>
        </Card>

        <Card>
          <h2>Privacy & security</h2>
          <p>
            ChessPro does not require login, does not use analytics or advertising, and does not contact a server for
            games, puzzles or analysis. PGN and FEN input is validated before use. Local data can be exported,
            imported, backed up or reset from Settings.
          </p>
          <div className="kv">
            <span>Data location</span>
            <strong>Browser/application local storage</strong>
          </div>
          <div className="kv">
            <span>Permissions (Android)</span>
            <strong>Minimal: no network required for core use</strong>
          </div>
        </Card>

        <Card>
          <h2>Licenses & credits</h2>
          <p>
            Stockfish is licensed under the GNU General Public License v3. Its inclusion means ChessPro as a whole
            must be distributed under GPLv3-or-later; see the licence files and THIRD_PARTY_LICENSES.md. chess.js is
            MIT. Lucide is ISC. All sound effects and the ambient track in ChessPro are generated for this project.
          </p>
          <div className="row">
            <Badge tone="neutral">GPL-3.0-or-later</Badge>
            <Badge tone="neutral">MIT (chess.js)</Badge>
            <Badge tone="neutral">ISC (Lucide)</Badge>
          </div>
          <p className="muted small">
            This project is prepared for public release but has not been published. No repository push, release or
            binary upload has been performed without explicit approval.
          </p>
        </Card>

        <Card className="about-wide">
          <h2>Build & verification</h2>
          <p>
            The application is built with Vite, packaged as a Windows NSIS installer and portable build, and packaged
            for Android via Capacitor. Performance is adaptive (Battery Saver/Balanced/Performance) and engine resources
            are capped per profile. See BUILD_INSTRUCTIONS.md, TEST_REPORT.md and the resource/performance notes in the
            repository for the measured and untested items.
          </p>
          <div className="row">
            <Badge tone="neutral">Windows 10/11</Badge>
            <Badge tone="neutral">Android (Capacitor)</Badge>
            <Badge tone="neutral">Offline-first</Badge>
          </div>
        </Card>
      </div>
    </div>
  );
}
