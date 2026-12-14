import { useEffect, useMemo, useRef, useState } from 'react';
import { Chess } from 'chess.js';
import { Download, Play, Save, Trash2, X, FlipHorizontal2, Eye, ArrowLeft, ArrowRight } from 'lucide-react';
import type { AnalyzedMove, GameRecord, Review } from '../types';
import type { ChessArrow } from '../components/ArrowOverlay';
import { useApp } from '../core/store';
import { ChessEngine, createEngine } from '../core/engine';
import { Board } from '../components/Board';
import { buildPgn } from '../core/format';
import { accuracyFromLoss } from '../core/elo';
import { buildAnalyzedMoves, infoFromLine } from '../core/analysis';
import { PERFORMANCE_PRESETS } from '../core/settings';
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

function accuracyBySide(moves: AnalyzedMove[]): { white: number; black: number } {
  const side = (mover: 'w' | 'b') => {
    const relevant = moves.filter((m) => (m.ply % 2 === 1 ? 'w' : 'b') === mover);
    if (relevant.length === 0) return 100;
    let total = 0;
    relevant.forEach((m) => {
      const loss = mover === 'w' ? m.evalBefore - m.evalAfter : m.evalAfter - m.evalBefore;
      total += Math.max(0, Math.min(1000, loss));
    });
    return accuracyFromLoss(total / relevant.length);
  };
  return { white: side('w'), black: side('b') };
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

function moveFromTo(fen: string, san: string): { from: string; to: string } | null {
  try {
    const chess = new Chess(fen);
    const move = chess.move(san);
    return move ? { from: move.from, to: move.to } : null;
  } catch {
    return null;
  }
}

function moveIsTactical(game: GameRecord, ply: number, san: string): boolean {
  try {
    const chess = new Chess();
    for (let i = 0; i < Math.min(ply - 1, game.moves.length); i++) chess.move(game.moves[i]);
    const move = chess.move(san);
    if (!move) return false;
    return Boolean(
      (move as { captured?: string }).captured ||
        move.promotion ||
        (move as { check?: boolean }).check ||
        (move as { checkmate?: boolean }).checkmate,
    );
  } catch {
    return false;
  }
}

function ReviewBoard({
  game,
  ply,
  currentEval,
  currentSan,
  orientation,
  showPlayed,
  showBest,
  showTactical,
}: {
  game: GameRecord;
  ply: number;
  currentEval: { bestSan: string; pv: string[]; evalAfter: number } | null;
  currentSan?: string;
  orientation: 'white' | 'black';
  showPlayed: boolean;
  showBest: boolean;
  showTactical: boolean;
}) {
  const fen = fenAt(game, ply);
  const lastMove = lastMoveAt(game, ply);
  const arrows: ChessArrow[] = [];

  if (ply > 0 && lastMove && showPlayed) {
    const tactical = currentSan ? moveIsTactical(game, ply, currentSan) : false;
    arrows.push({
      from: lastMove.from,
      to: lastMove.to,
      color: showTactical && tactical ? 'tactical' : 'played',
    });
  }

  if (showBest && currentEval?.bestSan) {
    const best = moveFromTo(fen, currentEval.bestSan);
    if (best && !(lastMove && best.from === lastMove.from && best.to === lastMove.to)) {
      arrows.push({ from: best.from, to: best.to, color: 'best' });
    }
  }

  return (
    <Board
      fen={fen}
      lastMove={lastMove}
      checkSquare={checkSquareAt(game, ply)}
      arrows={arrows}
      orientation={orientation}
      disabled
      showLegal={false}
    />
  );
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
  const [currentEval, setCurrentEval] = useState<{
    bestSan: string;
    pv: string[];
    evalAfter: number;
  } | null>(null);
  const [showPlayed, setShowPlayed] = useState(true);
  const [showBest, setShowBest] = useState(true);
  const [showTactical, setShowTactical] = useState(true);
  const [orientation, setOrientation] = useState(settings.boardOrientation);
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

  useEffect(() => {
    if (!target || !analysis || analysis.length === 0) {
      setCurrentEval(null);
      return;
    }
    const engine = engineRef.current;
    if (!engine) return;
    let active = true;
    const fen = fenAt(target, currentPly);
    const depth = Math.min(settings.analysisDepth, 14);
    engine
      .analyze(fen, { depth, movetime: 700 })
      .then((line) => {
        if (!active) return;
        if (!line) {
          setCurrentEval(null);
          return;
        }
        const info = infoFromLine(fen, line);
        if (!active) return;
        if (!info) {
          setCurrentEval(null);
          return;
        }
        setCurrentEval({ bestSan: info.best, pv: info.pv, evalAfter: info.cp });
      })
      .catch(() => setCurrentEval(null));
    return () => {
      active = false;
    };
  }, [target?.id, currentPly, analysis?.length, settings.analysisDepth]);

  const currentSan = analysis && currentPly > 0 ? analysis[currentPly - 1]?.san : undefined;

  const counts = useMemo(() => {
    const result: Record<string, number> = {};
    for (const move of analysis ?? []) result[move.classification] = (result[move.classification] ?? 0) + 1;
    return result;
  }, [analysis]);

  const mistakes = useMemo(
    () => (analysis ?? []).filter((m) => ['blunder', 'mistake', 'inaccuracy'].includes(m.classification)),
    [analysis],
  );
  const bestMoves = useMemo(
    () => (analysis ?? []).filter((m) => ['brilliant', 'great', 'best', 'excellent'].includes(m.classification)),
    [analysis],
  );

  const graph = useMemo(
    () => (analysis ?? []).map((m) => ({ cp: m.evalAfter, mate: null })),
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
    playSfx('notification', settings);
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

      <Card className="review-summary-card">
        <h2>Review summary</h2>
        <div className="review-summary">
          <div>
            <span>White accuracy</span>
            <strong>{Math.round(accuracyBySide(analysis ?? []).white)}%</strong>
          </div>
          <div>
            <span>Black accuracy</span>
            <strong>{Math.round(accuracyBySide(analysis ?? []).black)}%</strong>
          </div>
          <div>
            <span>Moves</span>
            <strong>{target.moves.length}</strong>
          </div>
          <div>
            <span>Mistakes</span>
            <strong>{mistakes.length}</strong>
          </div>
          <div>
            <span>Best moves</span>
            <strong>{bestMoves.length}</strong>
          </div>
        </div>
        <div className="review-summary-lists">
          <div>
            <h4>Important mistakes</h4>
            {mistakes.length === 0 ? (
              <p className="muted small">No inaccuracies, mistakes or blunders found.</p>
            ) : (
              <ul>
                {mistakes.slice(0, 6).map((move) => (
                  <li key={move.ply}>
                    <strong>{move.san}</strong>{' '}
                    <Badge tone={TONE[move.classification]}>{LABEL[move.classification]}</Badge>{' '}
                    <span className="muted small">{move.note}</span>
                  </li>
                ))}
              </ul>
            )}
          </div>
          <div>
            <h4>Best moves & suggestions</h4>
            {bestMoves.length === 0 ? (
              <p className="muted small">No particularly notable best moves in this game.</p>
            ) : (
              <ul>
                {bestMoves.slice(0, 6).map((move) => (
                  <li key={move.ply}>
                    <strong>{move.san}</strong>{' '}
                    <Badge tone={TONE[move.classification]}>{LABEL[move.classification]}</Badge>{' '}
                    <span className="muted small">{move.note}</span>
                  </li>
                ))}
              </ul>
            )}
          </div>
        </div>
      </Card>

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
          <div className="review-toolbar">
            <div className="arrow-toggle-row">
              <Button size="sm" variant={showPlayed ? 'soft' : 'ghost'} onClick={() => setShowPlayed((v) => !v)}>
                <Eye size={14} /> Played
              </Button>
              <Button size="sm" variant={showBest ? 'soft' : 'ghost'} onClick={() => setShowBest((v) => !v)}>
                <Eye size={14} /> Best
              </Button>
              <Button size="sm" variant={showTactical ? 'soft' : 'ghost'} onClick={() => setShowTactical((v) => !v)}>
                <Eye size={14} /> Tactical
              </Button>
            </div>
            <Button
              size="sm"
              variant="ghost"
              onClick={() => setOrientation((value) => (value === 'white' ? 'black' : 'white'))}
            >
              <FlipHorizontal2 size={15} /> Flip
            </Button>
          </div>
          <ReviewBoard
            game={target}
            ply={currentPly}
            currentEval={currentEval}
            currentSan={currentSan}
            orientation={orientation}
            showPlayed={showPlayed}
            showBest={showBest}
            showTactical={showTactical}
          />
        </div>

        <aside className="review-side">
          <Card>
            <h3>Current position</h3>
            {currentPly > 0 && analysis?.[currentPly - 1] ? (
              <>
                <p>
                  <strong>{analysis[currentPly - 1].san}</strong> ·{' '}
                  <Badge tone={TONE[analysis[currentPly - 1].classification]}>
                    {LABEL[analysis[currentPly - 1].classification]}
                  </Badge>
                </p>
                <p className="muted small">{analysis[currentPly - 1].note}</p>
                <div className="kv">
                  <span>Move evaluation</span>
                  <strong>
                    {analysis[currentPly - 1].evalBefore > 0 ? '+' : ''}
                    {analysis[currentPly - 1].evalBefore} →{' '}
                    {analysis[currentPly - 1].evalAfter > 0 ? '+' : ''}
                    {analysis[currentPly - 1].evalAfter}
                  </strong>
                </div>
                <div className="kv">
                  <span>Best move</span>
                  <strong>{currentEval?.bestSan ?? analysis[currentPly - 1].bestSan}</strong>
                </div>
                <div className="kv">
                  <span>Position evaluation</span>
                  <strong>
                    {currentEval
                      ? `${currentEval.evalAfter > 0 ? '+' : ''}${currentEval.evalAfter}`
                      : 'Analyzing…'}
                  </strong>
                </div>
                <div className="pv">
                  <strong>Principal variation</strong>
                  <span>{[currentEval?.pv.slice(0, 8), analysis[currentPly - 1].pv.slice(0, 4)].flat().join(' ')}</span>
                </div>
              </>
            ) : currentEval ? (
              <>
                <p>Starting position</p>
                <div className="kv">
                  <span>Best move</span>
                  <strong>{currentEval.bestSan}</strong>
                </div>
                <div className="kv">
                  <span>Position evaluation</span>
                  <strong>{currentEval.evalAfter > 0 ? '+' : ''}{currentEval.evalAfter}</strong>
                </div>
                <div className="pv">
                  <strong>Principal variation</strong>
                  <span>{currentEval.pv.slice(0, 10).join(' ')}</span>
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
          <div>
            <h3>Move-by-move</h3>
            <Badge tone="neutral">{analysis?.length ?? 0} moves</Badge>
          </div>
          <div className="row">
            <Button size="sm" variant="ghost" onClick={() => setCurrentPly(0)} disabled={currentPly === 0}>
              Start
            </Button>
            <Button
              size="sm"
              variant="ghost"
              onClick={() => setCurrentPly(Math.max(0, currentPly - 1))}
              disabled={currentPly === 0}
            >
              <ArrowLeft size={15} /> Previous
            </Button>
            <Button
              size="sm"
              variant="ghost"
              onClick={() => setCurrentPly(Math.min(analysis?.length ?? 0, currentPly + 1))}
              disabled={currentPly >= (analysis?.length ?? 0)}
            >
              Next <ArrowRight size={15} />
            </Button>
            <Button
              size="sm"
              variant="ghost"
              onClick={() => setCurrentPly(analysis?.length ?? 0)}
              disabled={currentPly >= (analysis?.length ?? 0)}
            >
              End
            </Button>
          </div>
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
  const [orientation, setOrientation] = useState<'white' | 'black'>('white');
  const [showPlayed, setShowPlayed] = useState(true);
  const [showTactical, setShowTactical] = useState(true);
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
        <div className="review-toolbar">
          <div className="arrow-toggle-row">
            <Button size="sm" variant={showPlayed ? 'soft' : 'ghost'} onClick={() => setShowPlayed((v) => !v)}>
              <Eye size={14} /> Played
            </Button>
            <Button size="sm" variant={showTactical ? 'soft' : 'ghost'} onClick={() => setShowTactical((v) => !v)}>
              <Eye size={14} /> Tactical
            </Button>
          </div>
          <Button size="sm" variant="ghost" onClick={() => setOrientation((value) => (value === 'white' ? 'black' : 'white'))}>
            <FlipHorizontal2 size={15} /> Flip
          </Button>
        </div>
        <ReviewBoard
          game={game}
          ply={ply}
          currentEval={null}
          currentSan={moves[ply - 1]?.san}
          orientation={orientation}
          showPlayed={showPlayed}
          showBest={false}
          showTactical={showTactical}
        />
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
