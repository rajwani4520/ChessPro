import { useMemo, useState } from 'react';
import { Chess } from 'chess.js';
import { OPENINGS, type Opening } from '../core/openingsData';
import { Board } from '../components/Board';
import { Badge, Card } from '../components/UI';

function fenForMoves(moves: string[]): string {
  const chess = new Chess();
  try {
    for (const m of moves) chess.move(m);
  } catch {
    return new Chess().fen();
  }
  return chess.fen();
}

export default function Openings() {
  const [selected, setSelected] = useState<Opening>(OPENINGS[0]);
  const fen = useMemo(() => fenForMoves(selected.moves), [selected]);

  return (
    <div className="page">
      <header className="page-head">
        <div>
          <h1>Openings</h1>
          <p className="muted">A small, offline library of opening lines and the ideas behind them.</p>
        </div>
      </header>

      <div className="openings-layout">
        <aside className="opening-list">
          {OPENINGS.map((o) => (
            <button
              key={`${o.eco}-${o.name}`}
              className={`opening-item ${o.name === selected.name ? 'active' : ''}`}
              onClick={() => setSelected(o)}
            >
              <Badge tone="neutral">{o.eco}</Badge>
              <strong>{o.name}</strong>
              <span className="muted small">{o.moves.join(' ')}</span>
            </button>
          ))}
        </aside>

        <div className="opening-detail">
          <Card className="opening-card">
            <div className="opening-head">
              <div>
                <Badge tone="blue">{selected.eco}</Badge>
                <h2>{selected.name}</h2>
              </div>
            </div>
            <p className="opening-desc">{selected.description}</p>
            <div className="opening-moves">
              {selected.moves.map((m, i) => (
                <span key={i} className="move-san">
                  {m}
                </span>
              ))}
            </div>
            <div className="opening-idea">
              <strong>Plan</strong>
              <p>{selected.idea}</p>
            </div>
            <div className="opening-board">
              <Board fen={fen} disabled showLegal={false} />
              <div className="muted small">
                Position after {selected.moves.length} half-moves. The board is a reference; open Play to try the
                line in a real game.
              </div>
            </div>
          </Card>
        </div>
      </div>
    </div>
  );
}
