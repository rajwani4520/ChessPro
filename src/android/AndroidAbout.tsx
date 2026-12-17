import {
  Cpu,
  ExternalLink,
  Github,
  Lock,
  Music,
  Scale,
  ShieldCheck,
} from 'lucide-react';
import chessProLogo from '../assets/chesspro-logo.png';
import { Badge, Card } from '../components/UI';

export default function AndroidAbout() {
  return (
    <div className="android-about-page">
      <header className="android-more-head">
        <div>
          <p className="android-eyebrow">ChessPro</p>
          <h1>About &amp; Credits</h1>
          <p className="muted">
            An offline-first chess experience for Android, built with shared game logic and local data.
          </p>
        </div>
        <Badge tone="green">Version 1.2.2</Badge>
      </header>

      <Card className="android-about-creator">
        <div className="android-creator-top">
          <span className="android-creator-mark">
            <img src={chessProLogo} alt="ChessPro" />
          </span>
          <div>
            <p className="android-eyebrow">Created with passion by</p>
            <h2>RW GAMER</h2>
            <p className="muted small">ChessPro – Created by RW GAMER</p>
          </div>
        </div>
        <div className="android-creator-actions">
          <a
            className="android-creator-btn github"
            href="https://github.com/rajwani4520/ChessPro"
            target="_blank"
            rel="noreferrer"
          >
            <Github size={18} /> Star on GitHub <ExternalLink size={14} />
          </a>
        </div>
        <p className="muted small">
          Star on the official project page — ChessPro does not auto-star, and a GitHub login
          is not required for normal offline play.
        </p>
        <p className="muted small">
          ChessPro was designed and built by RW GAMER as a polished offline chess platform. Original
          characters, interface design and project-specific code belong to this project; third-party
          engines, libraries and assets remain the property of their respective owners.
        </p>
      </Card>

      <div className="android-about-grid">
        <Card>
          <h2>
            <ShieldCheck size={18} /> ChessPro
          </h2>
          <p>
            ChessPro is a complete chess experience: local engine play at seven difficulty levels,
            puzzles, lessons, openings, game review, ratings and statistics. Core functionality works
            without an account, internet, ads, telemetry or cloud services.
          </p>
          <div className="android-kv">
            <span>Engine</span>
            <strong>Stockfish 19 (WASM, bundled)</strong>
          </div>
          <div className="android-kv">
            <span>Rules</span>
            <strong>Full chess rules via chess.js 1.4</strong>
          </div>
          <div className="android-kv">
            <span>Storage</span>
            <strong>Local only on the device</strong>
          </div>
          <div className="android-kv">
            <span>Platforms</span>
            <strong>Android (Capacitor) and Windows (Electron)</strong>
          </div>
        </Card>

        <Card>
          <h2>
            <Cpu size={18} /> Technology stack
          </h2>
          <ul className="plain-list">
            <li>
              <Cpu size={16} /> React 19 + TypeScript 5.9 + Vite 7, with shared rules/engine logic.
            </li>
            <li>
              <Cpu size={16} /> chess.js 1.4 (MIT) for chess rules, moves and FEN/PGN handling.
            </li>
            <li>
              <Cpu size={16} /> Stockfish 19 compiled to WebAssembly and bundled locally.
            </li>
            <li>
              <Cpu size={16} /> Capacitor 9 for Android; Electron 45 for Windows packaging.
            </li>
            <li>
              <Cpu size={16} /> Lucide 0.468 icons (ISC); vanilla CSS with custom properties.
            </li>
            <li>
              <Cpu size={16} /> Original synthesized sound effects and ambient audio generated locally.
            </li>
          </ul>
        </Card>

        <Card>
          <h2>
            <Scale size={18} /> Third-party software &amp; assets
          </h2>
          <p>
            ChessPro uses the following third-party components. They remain under their own licences;
            see <code>THIRD_PARTY_LICENSES.md</code> and the licence files in the repository.
          </p>
          <ul className="plain-list">
            <li>
              <strong>Stockfish 19</strong> — engine by the Stockfish developers, GPLv3. Its inclusion
              means ChessPro as a whole is distributed under GPLv3-or-later.
            </li>
            <li><strong>chess.js</strong> — MIT licence, copyright its respective authors.</li>
            <li><strong>Lucide</strong> — ISC licence, copyright Lucide contributors.</li>
            <li>
              <strong>Electron, Capacitor, Vite, TypeScript, React</strong> — their respective
              open-source licences (MIT/Apache-2.0 as applicable), used as dependencies only.
            </li>
            <li>
              <strong>Original synthesized audio</strong> — generated locally by
              <code> scripts/gen-audio.py</code>; not third-party recordings.
            </li>
          </ul>
          <p className="muted small">
            No proprietary asset is redistributed without its licence. This project does not claim
            ownership of third-party software, engines, icons or fonts.
          </p>
        </Card>

        <Card>
          <h2>
            <Lock size={18} /> Licences
          </h2>
          <div className="android-badges">
            <Badge tone="neutral">ChessPro: GPL-3.0-or-later</Badge>
            <Badge tone="neutral">Stockfish: GPLv3</Badge>
            <Badge tone="neutral">chess.js: MIT</Badge>
            <Badge tone="neutral">Lucide: ISC</Badge>
          </div>
          <p>
            Stockfish is licensed under the GNU General Public License v3. Because ChessPro bundles
            Stockfish, the combined work must be distributed under GPLv3-or-later; see the licence
            files and <code>THIRD_PARTY_LICENSES.md</code>. chess.js is MIT and Lucide is ISC.
          </p>
        </Card>

        <Card>
          <h2>
            <ShieldCheck size={18} /> Privacy &amp; offline-first
          </h2>
          <p>
            ChessPro does not require login, does not use analytics or advertising, and does not
            contact a server for games, puzzles or analysis. All games, puzzles, progress and settings
            are stored locally on the device.
          </p>
          <div className="android-kv">
            <span>Data location</span>
            <strong>Local application storage only</strong>
          </div>
          <div className="android-kv">
            <span>Network use</span>
            <strong>None for core features; optional links are user-initiated</strong>
          </div>
          <div className="android-kv">
            <span>Telemetry / ads</span>
            <strong>None</strong>
          </div>
        </Card>

        <Card>
          <h2>
            <Github size={18} /> Repository &amp; release status
          </h2>
          <p>
            ChessPro source is maintained at the public GitHub repository below. This Android build is a
            debug build for review; it is not a signed release. No release signing or publication is
            performed by this build.
          </p>
          <div className="android-badges">
            <Badge tone="green">Debug build</Badge>
            <Badge tone="neutral">No release signing</Badge>
            <Badge tone="neutral">Local data</Badge>
          </div>
        </Card>

        <Card className="android-about-wide">
          <h2>
            <Music size={18} /> Build &amp; verification
          </h2>
          <p>
            The app is built with Vite and packaged for Android via Capacitor. Performance is adaptive
            and engine resources are capped per profile. See the Android QA and redesign reports for
            build and test details.
          </p>
          <div className="android-badges">
            <Badge tone="neutral">Android</Badge>
            <Badge tone="neutral">Offline-first</Badge>
            <Badge tone="neutral">Version 1.2.2</Badge>
          </div>
        </Card>
      </div>
    </div>
  );
}