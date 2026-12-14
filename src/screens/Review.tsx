import { useEffect, useMemo, useRef, useState } from 'react';
import { Chess } from 'chess.js';
import { Download, Play, Save, Trash2, X } from 'lucide-react';
import type { AnalyzedMove, GameRecord, Review } from '../types';
import { useApp } from '../core/store';
import { ChessEngine, createEngine } from '../core/engine';
import { buildPgn } from '../core/format';
import { accuracyFromLoss } from '../core/elo';
import { buildAnalyzedMoves, infoFromLine } from '../core/analysis';
import { PERFORMANCE_PRESETS } from '../core/settings';
import { Board } from '../components/Board';
import { EvalGraph } from '../components/EvalGraph';
import { Button, Card, Badge, EmptyState } from '../components/UI';
import { playSfx } from '../core/sound';

const LABEL: Record<string, string> = {
  brilliant: 'Brilliant',
  great: 'Great',
  best: 'Best',
  excellent: 'Excellent',
  good: 'Good',
  book: 'Book',
  inaccuracy: 'Inaccuracy',
  mistake: 'Mistake',
  blunder: 'Blunder',
  'missed-opportunity': 'Missed opportunity',
};

const TONE: Record<string, 'green' | 'amber' | 'red' | 'blue'> = {
  brilliant: 'green',
  great: 'green',
  best: 'green',
  excellent: 'green',
  good: 'blue',
  book: 'blue',
  inaccuracy: 'amber',
  mistake: 'amber',
  blunder: 'red',
  'missed-opportunity': 'amber',
};

function download(filename: string, text: string) {
  const blob = new Blob([text], { type: 'text/plain;charset=utf-8' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  a.click();
  URL.revokeObjectURL(url);
}

function accuracyOf(moves: AnalyzedMove[]): number {
  if (moves.length === 0) return 100;
  let total = 0;
  moves.forEach((m) => {
    const mover: 'w' | 'b' = m.ply % 2 === 1 ? 'w' : 'b';
    const loss = mover === 'w' ? m.evalBefore - m.evalAfter : m.evalAfter - m.evalBefore;
    total += Math.max(0, Math.min(1000, loss));
  });
  return accuracyFromLoss(total / moves.length);
}

function fenAt(game: GameRecord, ply: number): string {
  const chess = new Chess();
  for (let i = 0; i < Math.min(ply, game.moves.length); i++) chess.move(game.moves[i]);
  return chess.fen();
}

function lastMoveAt(game: GameRecord, ply: number): { from: string; to: string } | null {
  const chess = new Chess();
  for (let i = 0; i < Math.min(ply, game.moves.length); i++) chess.move(game.moves[i]);
  const h = chess.history({ verbose: true }).pop();
  return h ? { from: h.from, to: h.to } : null;
}

function checkSquareAt(game: GameRecord, ply: number): string | null {
  const chess = new Chess();
  for (let i = 0; i < Math.min(ply, game.moves.length); i++) chess.move(game.moves[i]);
  if (!chess.isCheck()) return null;
  for (let r = 0; r < 8; r++)
    for (let f = 0; f < 8; f++) {
      const p = chess.board()[r][f];
      if (p?.type === 'k' && p.color === chess.turn()) return `${String.fromCharCode(97 + f)}${8 - r}`;
    }
  return null;
}

export default function Review() {
  const {
    reviewGame,
    reviews,
    history,
    addReview,
    deleteReview,
    clearReviewGame,
    navigate,
    settings,
  } = useApp();

  const [target, setTarget] = useState<GameRecord | null>(reviewGame);
  const [view, setView] = useState<Review | null>(null);
  const [analysis, setAnalysis] = useState<AnalyzedMove[] | null>(null);
  const [currentPly, setCurrentPly] = useState(0);
  const [progress, setProgress] = useState(0);
  const [saved, setSaved] = useState<Review | null>(null);
  const [error, setError] = useState<string | null>(null);
  const engineRef = useRef<ChessEngine | null>(null);

  useEffect(() => {
    setTarget(reviewGame);
    setView(null);
    setSaved(null);
    setAnalysis(null);
  }, [reviewGame]);

  useEffect(() => {
    const engine = createEngine();
    engineRef.current = engine;
    engine
      .init()
      .then(() => engine.configure({ threads: settings.engineThreads, hashMb: settings.engineHashMb }))
      .catch(() => undefined);
    return () => {
      engine.dispose();
      engineRef.current = null;
    };
  }, [settings.engineThreads, settings.engineHashMb]);

  useEffect(() => {
    if (!target) {
      setAnalysis(null);
      return;
    }
    let active = true;
    setAnalysis(null);
    setProgress(0);
    setError(null);
    void (async () => {
      const engine = engineRef.current;
      if (!engine) return;
      const depth = Math.min(settings.analysisDepth, PERFORMANCE_PRESETS[settings.performanceProfile].engineDepthCap);
      const chess = new Chess();
      for (const m of target.moves) chess.move(m);
      const infos: ReturnType<typeof infoFromLine>[] = [];
      for (let i = 0; i < target.moves.length; i++) {
        if (!active) return;
        const fen = chess.fen();
        const line = await engine.analyze(fen, { depth, movetime: 900 });
        infos.push(line ? infoFromLine(fen, line) : null);
        setProgress(Math.round(((i + 1) / target.moves.length) * 100));
      }
      const finalLine = await engine.analyze(chess.fen(), { depth, movetime: 900 });
      const finalInfo = finalLine ? infoFromLine(chess.fen(), finalLine) : null;
      if (!active) return;
      setAnalysis(buildAnalyzedMoves({ moves: target.moves, infos, final: finalInfo }));
      setCurrentPly(target.moves.length);
    })().catch((e) => {
      if (active) setError(e?.message ?? 'Analysis failed.');
    });
    return () => {
      active = false;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [target?.id, settings.analysisDepth]);

  const graph = useMemo(
    () =>
      (analysis ?? []).map((m) => ({ cp: m.evalAfter, mate: null })),
    [analysis],
  );

  function save() {
    if (!target || !analysis) return;
    const existing = reviews.find((r) => r.gameId === target.id);
    if (existing) {
      setSaved(existing);
      return;
    }
    const review: Review = {
      id: crypto.randomUUID(),
      gameId: target.id,
      createdAt: Date.now(),
      moves: analysis,
      accuracy: Math.round(accuracyOf(analysis)),
      opening: 'ChessPro game',
      depth: settings.analysisDepth,
    };
    addReview(review);
    setSaved(review);
    playSfx('puzzle-success', settings);
  }

  function removeSaved(id: string) {
    deleteReview(id);
    if (saved?.id === id) setSaved(null);
  }

  if (view) {
    return (
      <div className="page">
        <header className="page-head">
          <div>
            <h1>Saved review</h1>
            <p className="muted">
              {new Date(view.createdAt).toLocaleString()} · accuracy {view.accuracy}% · depth {view.depth}
            </p>
          </div>
          <div className="row">
            <Button variant="ghost" onClick={() => setView(null)}>
              ← Back
            </Button>
            <Button variant="danger" onClick={() => removeSaved(view.id)}>
              <Trash2 size={16} /> Delete
            </Button>
          </div>
        </header>
        <ReviewGame
          moves={view.moves}
          accuracy={view.accuracy}
          title="Saved review"
          onClose={() => setView(null)}
        />
      </div>
    );
  }

  if (!target) {
    return (
      <div className="page">
        <header className="page-head">
          <div>
            <h1>Game Review</h1>
            <p className="muted">Analyze a finished game with Stockfish, or open a saved review.</p>
          </div>
          <Button variant="soft" onClick={() => navigate('history')}>
            <Play size={16} /> Choose from history
          </Button>
        </header>

        <section className="review-section">
          <h2>Saved reviews</h2>
          {reviews.length === 0 ? (
            <EmptyState icon="🔍" title="No saved reviews">
              Finish a game, choose Review game, and save the analysis here.
            </EmptyState>
          ) : (
            <div className="review-list">
              {reviews.map((r) => (
                <Card key={r.id} className="review-row">
                  <div>
                    <strong>Game {r.gameId.slice(0, 8)}</strong>
                    <p className="muted small">
                      {r.moves.length} moves · accuracy {r.accuracy}% · {new Date(r.createdAt).toLocaleString()}
                    </p>
                  </div>
                  <div className="row">
                    <Button variant="soft" size="sm" onClick={() => setView(r)}>
                      Open
                    </Button>
                    <Button variant="ghost" size="sm" onClick={() => removeSaved(r.id)}>
                      <Trash2 size={16} />
                    </Button>
                  </div>
                </Card>
              ))}
            </div>
          )}
        </section>

        <section className="review-section">
          <h2>Choose a game</h2>
          {history.length === 0 ? (
            <EmptyState icon="📚" title="No finished games">
              Play a game first; finished games appear in history and can be reviewed here.
            </EmptyState>
          ) : (
            <div className="review-list">
              {history.slice(0, 30).map((g) => (
                <Card key={g.id} className="review-row">
                  <div>
                    <strong>{g.mode === 'ai' ? `Computer · ${g.difficulty ?? '—'}` : 'Local game'}</strong>
                    <p className="muted small">
                      {g.moves.length} moves · {new Date(g.date).toLocaleDateString()} · {g.result}
                    </p>
                  </div>
                  <Button variant="soft" size="sm" onClick={() => setTarget(g)}>
                    Analyze
                  </Button>
                </Card>
              ))}
            </div>
          )}
        </section>
      </div>
    );
  }

  return (
    <div className="page">
      <header className="page-head">
        <div>
          <h1>Game Review</h1>
          <p className="muted">
            {target.mode === 'ai' ? `Computer · ${target.difficulty ?? '—'}` : 'Local game'} ·{' '}
            {target.moves.length} moves · {new Date(target.date).toLocaleDateString()}
          </p>
        </div>
        <div className="row">
          <Button
            variant="ghost"
            onClick={() => {
              download(`chesspro-review-${target.id}.pgn`, buildPgn(target.moves, target.result === 'draw' ? 'draw' : target.result === 'win' ? 'win' : 'loss'));
            }}
          >
            <Download size={16} /> PGN
          </Button>
          <Button variant={saved || reviews.some((r) => r.gameId === target.id) ? 'soft' : 'green'} onClick={save} disabled={!analysis}>
            <Save size={16} /> {saved || reviews.some((r) => r.gameId === target.id) ? 'Saved' : 'Save review'}
          </Button>
          <Button variant="ghost" onClick={() => { setTarget(null); clearReviewGame(); }}>
            <X size={16} /> Back
          </Button>
        </div>
      </header>

      {error && <Card className="notice notice-warn">{error}</Card>}

      <div className="review-layout">
        <div className="review-board-col">
          <div className="review-meta">
            <Badge tone="blue">Accuracy {analysis ? Math.round(accuracyOf(analysis)) : '—'}%</Badge>
            <Badge tone="neutral">Depth {settings.analysisDepth}</Badge>
            <div className="progress">
              <span style={{ width: `${progress}%` }} />
            </div>
            <span className="muted small">{progress}% analyzed</span>
          </div>
          <Board
            fen={fenAt(target, currentPly)}
            lastMove={lastMoveAt(target, currentPly)}
            checkSquare={checkSquareAt(target, currentPly)}
            disabled
            showLegal={false}
          />
        </div>

        <aside className="review-side">
          <Card>
            <h3>Current position</h3>
            {analysis && analysis[currentPly - 1] ? (
              <>
                <p>
                  <strong>{analysis[currentPly - 1].san}</strong> ·{' '}
                  <Badge tone={TONE[analysis[currentPly - 1].classification]}>
                    {LABEL[analysis[currentPly - 1].classification]}
                  </Badge>
                </p>
                <p className="muted small">{analysis[currentPly - 1].note}</p>
                <div className="kv">
                  <span>Evaluation</span>
                  <strong>
                    {analysis[currentPly - 1].evalBefore > 0 ? '+' : ''}
                    {analysis[currentPly - 1].evalBefore} →{' '}
                    {analysis[currentPly - 1].evalAfter > 0 ? '+' : ''}
                    {analysis[currentPly - 1].evalAfter}
                  </strong>
                </div>
                <div className="kv">
                  <span>Best move</span>
                  <strong>{analysis[currentPly - 1].bestSan}</strong>
                </div>
                <div className="pv">
                  <strong>Principal variation</strong>
                  <span>{analysis[currentPly - 1].pv.slice(0, 8).join(' ')}</span>
                </div>
              </>
            ) : (
              <p className="muted">Analysis will appear here.</p>
            )}
          </Card>

          <Card>
            <h3>Evaluation graph</h3>
            <EvalGraph data={graph} height={160} />
          </Card>
        </aside>
      </div>

      <Card className="review-moves-card">
        <div className="dash-head">
          <h3>Move-by-move</h3>
          <Badge tone="neutral">{analysis?.length ?? 0} moves</Badge>
        </div>
        <div className="review-moves">
          {analysis?.map((m) => (
            <button
              key={m.ply}
              className={`review-move ${currentPly === m.ply ? 'active' : ''}`}
              onClick={() => setCurrentPly(m.ply)}
            >
              <span className="move-ply">{m.ply}.</span>
              <span className="move-san">{m.san}</span>
              <span className={`class-dot ${m.classification}`} title={`${LABEL[m.classification]} — ${m.note}`} />
            </button>
          ))}
        </div>
      </Card>
    </div>
  );
}

function ReviewGame({
  moves,
  accuracy,
  title,
  onClose,
}: {
  moves: AnalyzedMove[];
  accuracy: number;
  title: string;
  onClose: () => void;
}) {
  const [ply, setPly] = useState(moves.length);
  const game: GameRecord = {
    id: 'saved',
    date: 0,
    mode: 'pvp',
    playerColor: 'both',
    result: 'draw',
    winner: 'draw',
    pgn: '',
    fen: '',
    moves: moves.map((m) => m.san),
    durationSec: 0,
  };
  return (
    <div className="review-layout">
      <div className="review-board-col">
        <div className="review-meta">
          <Badge tone="blue">Accuracy {accuracy}%</Badge>
          <Badge tone="neutral">{title}</Badge>
        </div>
        <Board fen={fenAt(game, ply)} lastMove={lastMoveAt(game, ply)} checkSquare={checkSquareAt(game, ply)} disabled showLegal={false} />
      </div>
      <aside className="review-side">
        <Card>
          <h3>Moves</h3>
          <div className="review-moves">
            {moves.map((m) => (
              <button key={m.ply} className={`review-move ${ply === m.ply ? 'active' : ''}`} onClick={() => setPly(m.ply)}>
                <span className="move-ply">{m.ply}.</span>
                <span className="move-san">{m.san}</span>
                <span className={`class-dot ${m.classification}`} />
              </button>
            ))}
          </div>
        </Card>
        <Card>
          <Button variant="ghost" onClick={onClose}>
            ← All reviews
          </Button>
        </Card>
      </aside>
    </div>
  );
}
