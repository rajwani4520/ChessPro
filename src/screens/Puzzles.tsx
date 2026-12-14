import { useEffect, useMemo, useRef, useState } from 'react';
import { ArrowLeft, ArrowRight, Flame, Lightbulb, RotateCcw, Trophy } from 'lucide-react';
import type { Puzzle, PuzzleCategory, PuzzleLevel } from '../types';
import { useApp } from '../core/store';
import { loadPuzzles } from '../core/puzzlesData';
import { createChess } from '../core/chess';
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
  deflection: 'Deflection',
  attraction: 'Attraction',
  'back-rank': 'Back-rank mate',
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

type ChessInstance = ReturnType<typeof createChess>;

export default function Puzzles() {
  const { settings, puzzles: progress, recordPuzzle, navigate } = useApp();
  const [pool, setPool] = useState<Puzzle[]>([]);
  const [category, setCategory] = useState<'all' | PuzzleCategory>('all');
  const [level, setLevel] = useState<'all' | PuzzleLevel>('all');
  const [selected, setSelected] = useState<Puzzle | null>(null);
  const [fullLine, setFullLine] = useState<string[]>([]);
  const [userMoves, setUserMoves] = useState<string[]>([]);
  const [wrong, setWrong] = useState(false);
  const [solved, setSolved] = useState(false);
  const [hint, setHint] = useState(false);
  const [busy, setBusy] = useState(false);
  const [wrongRecorded, setWrongRecorded] = useState(false);
  const timer = useRef<number | null>(null);
  const completeTimer = useRef<number | null>(null);

  useEffect(() => {
    void loadPuzzles().then(setPool);
  }, []);

  useEffect(() => {
    return () => {
      if (timer.current) window.clearTimeout(timer.current);
      if (completeTimer.current) window.clearTimeout(completeTimer.current);
    };
  }, []);

  const filtered = useMemo(
    () =>
      pool.filter(
        (p) => (category === 'all' || p.category === category) && (level === 'all' || p.level === level),
      ),
    [pool, category, level],
  );

  const userTurn = useMemo<'w' | 'b'>(() => {
    if (!selected) return 'w';
    return createChess(selected.fen).turn();
  }, [selected]);

  const current = useMemo<ChessInstance | null>(() => {
    if (!selected) return null;
    const chess = createChess(selected.fen);
    for (const san of fullLine) {
      if (!chess.move(san)) break;
    }
    return chess;
  }, [selected, fullLine]);

  const userSolution = useMemo(
    () => (selected ? selected.solution.filter((_, index) => index % 2 === 0) : []),
    [selected],
  );

  useEffect(() => {
    setFullLine([]);
    setUserMoves([]);
    setWrong(false);
    setSolved(false);
    setHint(false);
    setBusy(false);
    setWrongRecorded(false);
    if (completeTimer.current) {
      window.clearTimeout(completeTimer.current);
      completeTimer.current = null;
    }
    if (timer.current) window.clearTimeout(timer.current);
  }, [selected?.id]);

  function choose(puzzle: Puzzle) {
    setSelected(puzzle);
    playSfx('ui', settings);
  }

  function step(delta: number) {
    if (!selected) return;
    const index = filtered.findIndex((p) => p.id === selected.id);
    // If the selection fell outside the current filter (or the list is empty),
    // fall back to the first puzzle instead of silently doing nothing.
    const base = index === -1 ? 0 : index;
    const next = filtered[(base + delta + filtered.length) % filtered.length];
    if (next && next.id !== selected.id) choose(next);
  }

  function finish() {
    if (!selected) return;
    setSolved(true);
    setWrong(false);
    setBusy(false);
    recordPuzzle(selected.id, selected.category, true);
    playSfx('puzzle-success', settings);
    if (completeTimer.current) window.clearTimeout(completeTimer.current);
    // A short, distinct completion flourish after the solve chime (no overlap).
    completeTimer.current = window.setTimeout(() => {
      completeTimer.current = null;
      if (!wrong) playSfx('puzzle-complete', settings);
    }, 700);
  }

  function playMove(from: string, to: string, promotion?: 'q' | 'r' | 'b' | 'n') {
    if (!selected || solved || wrong || busy) return;
    const chess = createChess(selected.fen);
    for (const san of fullLine) chess.move(san);
    if (chess.turn() !== userTurn) return;
    const mv = promotion
      ? chess.move({ from, to, promotion })
      : chess.move({ from, to });
    if (!mv) return;

    const expected = selected.solution[fullLine.length];
    if (mv.san !== expected) {
      setWrong(true);
      setBusy(false);
      if (!wrongRecorded) {
        recordPuzzle(selected.id, selected.category, false);
        setWrongRecorded(true);
      }
      playSfx('puzzle-failure', settings);
      return;
    }

    const nextLine = [...fullLine, mv.san];
    setFullLine(nextLine);
    setUserMoves((prev) => [...prev, mv.san]);

    if (nextLine.length === selected.solution.length) {
      finish();
      return;
    }

    setBusy(true);
    playSfx('move', settings);
    timer.current = window.setTimeout(() => {
      const opponentSan = selected.solution[nextLine.length];
      if (!opponentSan) {
        setBusy(false);
        return;
      }
      const after = createChess(selected.fen);
      for (const san of [...nextLine, opponentSan]) after.move(san);
      setFullLine([...nextLine, opponentSan]);
      if (after.isCheckmate() || after.isDraw()) {
        setWrong(true);
        setBusy(false);
        if (!wrongRecorded) {
          recordPuzzle(selected.id, selected.category, false);
          setWrongRecorded(true);
        }
        playSfx('puzzle-failure', settings);
        return;
      }
      setBusy(false);
    }, 380);
  }

  function playPromotion(from: string, to: string) {
    if (!selected) return;
    const expected = selected.solution[fullLine.length] ?? '';
    const match = expected.match(/=[qrbn]/i);
    const promotion = (match ? match[0][1].toLowerCase() : 'q') as 'q' | 'r' | 'b' | 'n';
    playMove(from, to, promotion);
  }

  function reset() {
    setFullLine([]);
    setUserMoves([]);
    setWrong(false);
    setSolved(false);
    setHint(false);
    setBusy(false);
    setWrongRecorded(false);
    if (completeTimer.current) {
      window.clearTimeout(completeTimer.current);
      completeTimer.current = null;
    }
    if (timer.current) window.clearTimeout(timer.current);
  }

  function lastMove(): { from: string; to: string } | null {
    if (!selected || fullLine.length === 0) return null;
    const chess = createChess(selected.fen);
    for (const san of fullLine) chess.move(san);
    const move = chess.history({ verbose: true }).pop();
    return move ? { from: move.from, to: move.to } : null;
  }

  const solvedCount = filtered.filter((p) => progress.solvedIds.includes(p.id)).length;
  const accuracy = progress.attempted > 0 ? Math.round((progress.solved / progress.attempted) * 100) : 0;

  if (!selected) {
    return (
      <div className="page">
        <header className="page-head">
          <div>
            <h1>Puzzles</h1>
            <p className="muted">
              {pool.length ? `${pool.length} verified puzzles` : 'Loading puzzles'} · {progress.solved} solved ·{' '}
              {progress.attempted} attempts · best streak {progress.bestStreak}
            </p>
          </div>
          <Button variant="soft" onClick={() => navigate('lessons')}>
            Learn the patterns
          </Button>
        </header>

        <div className="filter-bar">
          <select value={category} onChange={(e) => setCategory(e.target.value as 'all' | PuzzleCategory)}>
            <option value="all">All categories</option>
            {Object.entries(CATEGORY_LABELS).map(([key, value]) => (
              <option key={key} value={key}>
                {value}
              </option>
            ))}
          </select>
          <select value={level} onChange={(e) => setLevel(e.target.value as 'all' | PuzzleLevel)}>
            <option value="all">All levels</option>
            {Object.entries(LEVEL_LABELS).map(([key, value]) => (
              <option key={key} value={key}>
                {value}
              </option>
            ))}
          </select>
          <Badge tone="blue">
            {filtered.length} puzzles · {solvedCount} solved
          </Badge>
        </div>

        {filtered.length === 0 ? (
          <EmptyState icon="🧩" title="No verified puzzles match these filters">
            Try another category or level. The library is generated and verified offline.
          </EmptyState>
        ) : (
          <div className="puzzle-grid">
            {filtered.map((p) => {
              const isSolved = progress.solvedIds.includes(p.id);
              return (
                <button key={p.id} className="puzzle-card" onClick={() => choose(p)}>
                  <div className="puzzle-board-mini">
                    <Board fen={p.fen} disabled showLegal={false} />
                  </div>
                  <div className="puzzle-meta">
                    <Badge tone={isSolved ? 'green' : 'blue'}>{CATEGORY_LABELS[p.category]}</Badge>
                    <strong>{p.title}</strong>
                    <span className="muted small">
                      {LEVEL_LABELS[p.level]} · {p.solution.length} half-move{p.solution.length === 1 ? '' : 's'}
                    </span>
                    {isSolved && <Badge tone="green">Solved</Badge>}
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
            {CATEGORY_LABELS[selected.category]} · {LEVEL_LABELS[selected.level]} · your move
          </p>
        </div>
        <div className="row">
          <Badge tone={progress.streak > 0 ? 'amber' : 'neutral'}>
            <Flame size={14} /> Streak {progress.streak} · best {progress.bestStreak}
          </Badge>
          <Button variant="ghost" onClick={() => setSelected(null)}>
            <ArrowLeft size={16} /> All puzzles
          </Button>
          <Button variant="soft" onClick={reset} disabled={solved || busy}>
            <RotateCcw size={16} /> Retry
          </Button>
        </div>
      </header>

      <div className="puzzle-solver" key={selected.id}>
        <div className="puzzle-board-wrap">
          <Board
            fen={current?.fen() ?? selected.fen}
            onMove={playMove}
            onPromotion={playPromotion}
            disabled={solved || wrong || busy}
            lastMove={lastMove()}
            showLegal={false}
          />
          <div className="puzzle-status">
            {solved ? (
              <Badge tone="green">
                <Trophy size={14} /> Solved
              </Badge>
            ) : wrong ? (
              <Badge tone="red">Not the winning move — try again</Badge>
            ) : busy ? (
              <Badge tone="amber">Opponent replies…</Badge>
            ) : (
              <Badge tone="blue">
                Move {Math.min(userMoves.length + 1, userSolution.length)} of {userSolution.length}
              </Badge>
            )}
            {hint && !solved && (
              <Badge tone="amber">
                Hint: {selected.hint} Next: {userSolution[userMoves.length] ?? '—'}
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
              {fullLine.length === 0 ? (
                <span className="muted small">Make the first move on the board.</span>
              ) : (
                fullLine.map((san, index) => (
                  <span
                    key={`${index}-${san}`}
                    className={`move-san ${index % 2 === 0 ? 'done' : 'opponent'}`}
                  >
                    {index % 2 === 0 ? '' : '...'}
                    {san}
                  </span>
                ))
              )}
              <span className="muted small"> · {userSolution.length} your move{userSolution.length === 1 ? '' : 's'}</span>
            </div>
            <div className="side-actions">
              <Button
                variant="soft"
                size="sm"
                onClick={() => {
                  setHint(true);
                  playSfx('ui', settings);
                }}
                disabled={hint || solved || busy}
              >
                <Lightbulb size={16} /> Hint
              </Button>
              <Button variant="ghost" size="sm" onClick={reset} disabled={solved || busy}>
                Reset
              </Button>
              <Button variant="ghost" size="sm" onClick={() => step(-1)} disabled={busy}>
                <ArrowLeft size={16} /> Previous
              </Button>
              <Button variant="ghost" size="sm" onClick={() => step(1)} disabled={busy}>
                Next <ArrowRight size={16} />
              </Button>
            </div>
          </Card>

          <Card>
            <h3>Explanation</h3>
            <p className="small">{selected.explanation}</p>
            <p className="muted small">
              Full line: {selected.solution.join(' ')}
            </p>
            {solved && (
              <div className="success-box">
                <strong>Correct!</strong>
                <p className="muted small">Progress has been saved locally.</p>
                <div className="row">
                  <Button variant="ghost" size="sm" onClick={() => step(-1)} disabled={busy}>
                    <ArrowLeft size={16} /> Previous
                  </Button>
                  <Button variant="green" size="sm" onClick={() => step(1)}>
                    Next puzzle <ArrowRight size={16} />
                  </Button>
                </div>
              </div>
            )}
          </Card>

          <Card>
            <h3>Puzzle statistics</h3>
            <div className="kv">
              <span>Attempted</span>
              <strong>{progress.attempted}</strong>
            </div>
            <div className="kv">
              <span>Solved</span>
              <strong>{progress.solved}</strong>
            </div>
            <div className="kv">
              <span>Accuracy (all)</span>
              <strong>{accuracy}%</strong>
            </div>
            <div className="kv">
              <span>Current streak</span>
              <strong>{progress.streak}</strong>
            </div>
            <div className="kv">
              <span>Best streak</span>
              <strong>{progress.bestStreak}</strong>
            </div>
            <div className="kv">
              <span>In this filter</span>
              <strong>
                {solvedCount}/{filtered.length}
              </strong>
            </div>
          </Card>
        </aside>
      </div>
    </div>
  );
}