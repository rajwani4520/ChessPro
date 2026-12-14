import { useMemo, useState } from 'react';
import { Chess } from 'chess.js';
import {
  ArrowLeft,
  ArrowRight,
  FlipHorizontal2,
  Play,
  RotateCcw,
  Sparkles,
} from 'lucide-react';
import type { Opening, Variation } from '../core/openingsData';
import { OPENINGS } from '../core/openingsData';
import type { GameRecord } from '../types';
import { useApp } from '../core/store';
import { Board } from '../components/Board';
import type { ChessArrow } from '../components/ArrowOverlay';
import { Badge, Button, Card } from '../components/UI';

function moveFromTo(fen: string, san: string): { from: string; to: string } | null {
  try {
    const chess = new Chess(fen);
    const move = chess.move(san);
    return move ? { from: move.from, to: move.to } : null;
  } catch {
    return null;
  }
}

function isTactical(move: { captured?: string; promotion?: string; check?: boolean; checkmate?: boolean }): boolean {
  return Boolean(move.captured || move.promotion || move.check || move.checkmate);
}

export default function Openings() {
  const { startGame, navigate, settings } = useApp();
  const [selected, setSelected] = useState<Opening>(OPENINGS[0]);
  const [variation, setVariation] = useState<Variation | null>(null);
  const [moveIndex, setMoveIndex] = useState(0);
  const [orientation, setOrientation] = useState<'white' | 'black'>('white');

  const baseFen = variation?.fen ?? selected.startingFen;
  const line = variation?.moves ?? selected.moves;

  const chess = useMemo(() => {
    const chess = new Chess(baseFen);
    for (let i = 0; i < Math.min(moveIndex, line.length); i++) chess.move(line[i]);
    return chess;
  }, [baseFen, line, moveIndex]);

  const lastMove = useMemo(() => {
    const history = chess.history({ verbose: true });
    return history.length ? history[history.length - 1] : null;
  }, [chess]);

  const arrows = useMemo<ChessArrow[]>(() => {
    const out: ChessArrow[] = [];
    if (moveIndex > 0 && lastMove) {
      out.push({
        from: lastMove.from,
        to: lastMove.to,
        color: isTactical(lastMove) ? 'tactical' : 'played',
      });
    }
    if (moveIndex === 0 && line.length > 0) {
      const first = moveFromTo(baseFen, line[0]);
      if (first) out.push({ from: first.from, to: first.to, color: 'best' });
    }
    return out;
  }, [moveIndex, lastMove, line, baseFen]);

  function chooseOpening(opening: Opening) {
    setSelected(opening);
    setVariation(null);
    setMoveIndex(0);
  }

  function chooseVariation(next: Variation | null) {
    setVariation(next);
    setMoveIndex(0);
  }

  function playThisOpening() {
    const playableLine = variation?.fen ? selected.moves : line;
    const startFen = variation?.fen ? selected.startingFen : baseFen;
    const playableIndex = variation?.fen ? 0 : moveIndex;
    const playChess = new Chess(startFen);
    for (let i = 0; i < playableIndex; i++) playChess.move(playableLine[i]);
    const record: GameRecord = {
      id: crypto.randomUUID(),
      date: Date.now(),
      mode: 'ai',
      difficulty: 'medium',
      playerColor: playChess.turn() === 'w' ? 'white' : 'black',
      result: 'ongoing',
      winner: 'draw',
      pgn: '',
      fen: playChess.fen(),
      moves: playableLine.slice(0, playableIndex),
      durationSec: 0,
      clockWhiteMs: settings.defaultClock * 1000,
      clockBlackMs: settings.defaultClock * 1000,
      startedAt: Date.now(),
      botId: 'tessa',
      botName: 'Tessa',
    };
    startGame(record);
    navigate('play');
  }

  const currentLabel = variation ? `Variation: ${variation.name}` : 'Main line';

  return (
    <div className="page">
      <header className="page-head">
        <div>
          <h1>Openings</h1>
          <p className="muted">
            {OPENINGS.length} offline opening families · main lines, variations, plans and play-the-opening
          </p>
        </div>
        <Button variant="soft" onClick={playThisOpening}>
          <Play size={16} /> Play this opening
        </Button>
      </header>

      <div className="openings-layout">
        <aside className="opening-list">
          {OPENINGS.map((opening) => (
            <button
              key={`${opening.eco}-${opening.name}`}
              className={`opening-item ${opening.name === selected.name && !variation ? 'active' : ''}`}
              onClick={() => chooseOpening(opening)}
            >
              <Badge tone="neutral">{opening.eco}</Badge>
              <strong>{opening.name}</strong>
              <span className="muted small">{opening.moves.join(' ')}</span>
            </button>
          ))}
        </aside>

        <div className="opening-detail">
          <Card className="opening-card">
            <div className="opening-head">
              <div>
                <Badge tone="blue">{selected.eco}</Badge>
                <h2>{selected.name}</h2>
                <p className="muted small">
                  {selected.category} · {selected.difficulty} · {selected.moves.length} main-line half-moves
                </p>
              </div>
              <div className="row">
                <Button size="sm" variant="ghost" onClick={() => setMoveIndex(Math.max(0, moveIndex - 1))} disabled={moveIndex === 0}>
                  <ArrowLeft size={15} /> Previous
                </Button>
                <Button size="sm" variant="ghost" onClick={() => setMoveIndex(Math.min(line.length, moveIndex + 1))} disabled={moveIndex >= line.length}>
                  Next <ArrowRight size={15} />
                </Button>
                <Button size="sm" variant="ghost" onClick={() => setOrientation((v) => (v === 'white' ? 'black' : 'white'))}>
                  <FlipHorizontal2 size={15} /> Flip
                </Button>
                <Button size="sm" variant="ghost" onClick={() => setMoveIndex(0)}>
                  <RotateCcw size={15} /> Reset
                </Button>
              </div>
            </div>

            <p className="opening-desc">{selected.description}</p>

            <div className="opening-board">
              <Board
                fen={chess.fen()}
                lastMove={lastMove ? { from: lastMove.from, to: lastMove.to } : null}
                arrows={arrows}
                orientation={orientation}
                disabled
                showLegal={false}
              />
              <div className="opening-board-caption">
                <Badge tone={moveIndex === 0 ? 'blue' : 'green'}>
                  {moveIndex}/{line.length} half-moves · {currentLabel}
                </Badge>
                <span className="muted small">
                  {variation?.fen ? 'Variation starts from its documented position. ' : 'Main line from the opening start. '}
                  Use Previous/Next or click a move to explore; flip the board or reset to the start.
                </span>
              </div>
            </div>

            <div className="opening-move-list">
              {line.map((san, index) => (
                <button
                  key={`${index}-${san}`}
                  className={`move-san ${index < moveIndex ? 'done' : ''} ${index === moveIndex ? 'current' : ''}`}
                  onClick={() => setMoveIndex(index + 1)}
                  title={`Move ${index + 1}`}
                >
                  {san}
                </button>
              ))}
            </div>

            <div className="opening-sections">
              <Card>
                <h3>Strategic ideas</h3>
                <ul>
                  {selected.strategicIdeas.map((idea) => (
                    <li key={idea}>{idea}</li>
                  ))}
                </ul>
              </Card>
              <Card>
                <h3>Common plans</h3>
                <ul>
                  {selected.commonPlans.map((plan) => (
                    <li key={plan}>{plan}</li>
                  ))}
                </ul>
              </Card>
              <Card>
                <h3>Typical mistakes</h3>
                <ul>
                  {selected.typicalMistakes.map((mistake) => (
                    <li key={mistake}>{mistake}</li>
                  ))}
                </ul>
              </Card>
            </div>

            <Card>
              <h3>Example continuation</h3>
              <p className="small">{selected.example}</p>
            </Card>

            <div className="variation-section">
              <div className="dash-head">
                <h3>Variations</h3>
                <Badge tone="neutral">{selected.variations.length + 1} lines</Badge>
              </div>
              <div className="variation-list">
                <button
                  className={`variation-item ${!variation ? 'active' : ''}`}
                  onClick={() => chooseVariation(null)}
                >
                  <strong>Main line</strong>
                  <span className="muted small">{selected.moves.join(' ')}</span>
                </button>
                {selected.variations.map((item) => (
                  <button
                    key={item.name}
                    className={`variation-item ${variation?.name === item.name ? 'active' : ''}`}
                    onClick={() => chooseVariation(item)}
                  >
                    <strong>{item.name}</strong>
                    <span className="muted small">{item.moves.join(' ')}</span>
                  </button>
                ))}
              </div>
              {variation && (
                <div className="variation-note">
                  <strong>{variation.name}</strong>
                  <p>{variation.description}</p>
                  <p className="muted small">
                    <strong>Idea:</strong> {variation.idea}
                  </p>
                </div>
              )}
            </div>

            <div className="side-actions">
              <Button variant="green" onClick={playThisOpening}>
                <Play size={17} /> Play this opening
              </Button>
              <Button variant="ghost" onClick={() => setMoveIndex(0)}>
                <RotateCcw size={16} /> Reset line
              </Button>
            </div>
            <p className="muted small">
              <Sparkles size={14} /> All opening data is local and offline. Play This Opening starts a practice game
              from the current line (or the main line when a custom-fen variation is selected) against Tessa.
            </p>
          </Card>
        </div>
      </div>
    </div>
  );
}