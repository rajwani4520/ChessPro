import { useEffect, useMemo, useState } from 'react';
import { ArrowRight, Lightbulb, RotateCcw, Trophy } from 'lucide-react';
import type { Puzzle, PuzzleCategory, PuzzleLevel } from '../types';
import { useApp } from '../core/store';
import { loadPuzzles } from '../core/puzzlesData';
import { createChess, pieceUnicode } from '../core/chess';
import { Board } from '../components/Board';
import { Button, Card, Badge, EmptyState } from '../components/UI';
import { playSfx } from '../core/sound';

const CATEGORY_LABELS: Record<PuzzleCategory, string> = {
  'mate-1': 'Mate in 1',
  'mate-2': 'Mate in 2',
  'mate-3': 'Mate in 3',
  forks: 'Forks',
  pins: 'Pins',
  skewers: 'Skewers',
  discovered: 'Discovered attacks',
  'double-attacks': 'Double attacks',
  endgame: 'Endgame',
};

const LEVEL_LABELS: Record<PuzzleLevel, string> = {
  beginner: 'Beginner',
  easy: 'Easy',
  intermediate: 'Intermediate',
  advanced: 'Advanced',
  expert: 'Expert',
  master: 'Master',
};

export default function Puzzles() {
  const { settings, puzzles: progress, recordPuzzle, navigate } = useApp();
  const [pool, setPool] = useState<Puzzle[]>([]);
  const [category, setCategory] = useState<'all' | PuzzleCategory>('all');
  const [level, setLevel] = useState<'all' | PuzzleLevel>('all');
  const [selected, setSelected] = useState<Puzzle | null>(null);
  const [userMoves, setUserMoves] = useState<string[]>([]);
  const [wrong, setWrong] = useState(false);
  const [solved, setSolved] = useState(false);
  const [hint, setHint] = useState(false);

  useEffect(() => {
    void loadPuzzles().then(setPool);
  }, []);

  const filtered = useMemo(() => {
    return pool.filter((p) => (category === 'all' || p.category === category) && (level === 'all' || p.level === level));
  }, [pool, category, level]);

  const current = useMemo(() => {
    if (!selected) return null;
    const chess = createChess(selected.fen);
    for (const san of userMoves) {
      if (!chess.move(san)) break;
    }
    return chess;
  }, [selected, userMoves]);

  useEffect(() => {
    setUserMoves([]);
    setWrong(false);
    setSolved(false);
    setHint(false);
  }, [selected?.id]);

  function choose(p: Puzzle) {
    setSelected(p);
    playSfx('ui', settings);
  }

  function playMove(from: string, to: string, promotion?: 'q' | 'r' | 'b' | 'n') {
    if (!selected || solved || wrong) return;
    const chess = createChess(selected.fen);
    for (const san of userMoves) chess.move(san);
    const mv = promotion
      ? chess.move({ from, to, promotion })
      : chess.move({ from, to });
    if (!mv) return;
    const next = [...userMoves, mv.san];
    setUserMoves(next);
    const expected = selected.solution;
    if (next[next.length - 1] !== expected[next.length - 1]) {
      setWrong(true);
      playSfx('ui', settingsRef());
      return;
    }
    if (next.length === expected.length) {
      setSolved(true);
      setWrong(false);
      recordPuzzle(selected.id, selected.category, true);
      playSfx('puzzle-success', settings);
      return;
    }
    playSfx('move', settings);
  }

  function playPromotion(from: string, to: string) {
    if (!selected) return;
    const expected = selected.solution[userMoves.length] ?? '';
    const match = expected.match(/=[qrbn]/i);
    const promotion = (match ? match[0][1].toLowerCase() : 'q') as 'q' | 'r' | 'b' | 'n';
    playMove(from, to, promotion);
  }

  function reset() {
    setUserMoves([]);
    setWrong(false);
    setHint(false);
  }

  function nextPuzzle() {
    const others = filtered.filter((p) => p.id !== selected?.id);
    const next = others.find((p) => !progress.solvedIds.includes(p.id)) ?? others[0];
    if (next) choose(next);
    else setSelected(null);
  }

  const settingsRef = () => settings;

  if (!selected) {
    return (
      <div className="page">
        <header className="page-head">
          <div>
            <h1>Puzzles</h1>
            <p className="muted">
              {pool.length ? `${pool.length} verified puzzles` : 'Loading puzzles'} · {progress.solved} solved ·{' '}
              {progress.attempted} attempts
            </p>
          </div>
          <Button variant="soft" onClick={() => navigate('lessons')}>
            Learn the patterns
          </Button>
        </header>

        <div className="filter-bar">
          <select value={category} onChange={(e) => setCategory(e.target.value as 'all' | PuzzleCategory)}>
            <option value="all">All categories</option>
            {Object.entries(CATEGORY_LABELS).map(([k, v]) => (
              <option key={k} value={k}>
                {v}
              </option>
            ))}
          </select>
          <select value={level} onChange={(e) => setLevel(e.target.value as 'all' | PuzzleLevel)}>
            <option value="all">All levels</option>
            {Object.entries(LEVEL_LABELS).map(([k, v]) => (
              <option key={k} value={k}>
                {v}
              </option>
            ))}
          </select>
          <Badge tone="blue">{filtered.length} puzzles</Badge>
        </div>

        {filtered.length === 0 ? (
          <EmptyState icon="🧩" title="No puzzles match these filters">
            Try a different category or level. The bundled library is small by design: every puzzle is verified.
          </EmptyState>
        ) : (
          <div className="puzzle-grid">
            {filtered.map((p) => {
              const solved = progress.solvedIds.includes(p.id);
              return (
                <button key={p.id} className="puzzle-card" onClick={() => choose(p)}>
                  <div className="puzzle-board-mini">
                    <Board fen={p.fen} disabled showLegal={false} />
                  </div>
                  <div className="puzzle-meta">
                    <Badge tone={solved ? 'green' : 'blue'}>{CATEGORY_LABELS[p.category]}</Badge>
                    <strong>{p.title}</strong>
                    <span className="muted small">
                      {LEVEL_LABELS[p.level]} · {p.solution.length} move{p.solution.length > 1 ? 's' : ''}
                    </span>
                    {solved && <Badge tone="green">Solved</Badge>}
                  </div>
                </button>
              );
            })}
          </div>
        )}
      </div>
    );
  }

  return (
    <div className="page puzzle-page">
      <header className="page-head">
        <div>
          <h1>Solve</h1>
          <p className="muted">
            {CATEGORY_LABELS[selected.category]} · {LEVEL_LABELS[selected.level]} · make the winning move
          </p>
        </div>
        <div className="row">
          <Button variant="ghost" onClick={() => setSelected(null)}>
            ← All puzzles
          </Button>
          <Button variant="soft" onClick={reset} disabled={solved}>
            <RotateCcw size={16} /> Retry
          </Button>
        </div>
      </header>

      <div className="puzzle-solver">
        <div className="puzzle-board-wrap">
          <Board
            fen={current?.fen() ?? selected.fen}
            onMove={playMove}
            onPromotion={playPromotion}
            disabled={solved || wrong}
            lastMove={
              userMoves.length
                ? (() => {
                    const chess = createChess(selected.fen);
                    for (const san of userMoves) chess.move(san);
                    const h = chess.history({ verbose: true }).pop();
                    return h ? { from: h.from, to: h.to } : null;
                  })()
                : null
            }
            showLegal={false}
          />
          <div className="puzzle-status">
            {solved ? (
              <Badge tone="green">
                <Trophy size={14} /> Solved
              </Badge>
            ) : wrong ? (
              <Badge tone="red">Not the winning move — try again</Badge>
            ) : (
              <Badge tone="blue">
                Move {Math.min(userMoves.length + 1, selected.solution.length)} of {selected.solution.length}
              </Badge>
            )}
            {hint && !solved && (
              <Badge tone="amber">
                Hint: {selected.solution[Math.min(userMoves.length, selected.solution.length - 1)]}
              </Badge>
            )}
          </div>
        </div>

        <aside className="puzzle-side">
          <Card>
            <h3>{selected.title}</h3>
            <p className="muted small">
              {CATEGORY_LABELS[selected.category]} · {LEVEL_LABELS[selected.level]}
            </p>
            <div className="move-list compact">
              {userMoves.length === 0 ? (
                <span className="muted small">Make the first move on the board.</span>
              ) : (
                userMoves.map((san, i) => (
                  <span key={i} className="move-san done">
                    {san}
                  </span>
                ))
              )}
              <span className="muted small"> · {selected.solution.length} moves in the solution</span>
            </div>
            <div className="side-actions">
              <Button
                variant="soft"
                size="sm"
                onClick={() => {
                  setHint(true);
                  playSfx('ui', settingsRef());
                }}
                disabled={hint || solved}
              >
                <Lightbulb size={16} /> Hint
              </Button>
              <Button variant="ghost" size="sm" onClick={reset} disabled={solved}>
                Reset
              </Button>
            </div>
          </Card>

          <Card>
            <h3>Explanation</h3>
            <p className="small">{selected.explanation}</p>
            {solved && (
              <div className="success-box">
                <strong>Correct!</strong>
                <p className="muted small">
                  {selected.explanation} Progress has been saved locally.
                </p>
                <Button variant="green" size="sm" onClick={nextPuzzle}>
                  Next puzzle <ArrowRight size={16} />
                </Button>
              </div>
            )}
          </Card>
        </aside>
      </div>
    </div>
  );
}
