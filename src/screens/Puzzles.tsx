import { useEffect, useMemo, useRef, useState } from 'react';
import {
  ArrowLeft,
  ArrowRight,
  Flame,
  RotateCcw,
  Search,
  Star,
} from 'lucide-react';
import type { Puzzle, PuzzleCategory, PuzzleLevel } from '../types';
import { useApp } from '../core/store';
import { loadPuzzles } from '../core/puzzlesData';
import { createChess } from '../core/chess';
import { Board } from '../components/Board';
import { PuzzleExperience } from '../components/PuzzleExperience';
import { Button, Card, Badge, EmptyState } from '../components/UI';
import { playSfx } from '../core/sound';
import { CATEGORY_LABELS, LEVEL_LABELS, categoryLabel, levelLabel } from '../core/puzzleLabels';
import {
  expectedMove,
  loadOrientationOverride,
  nextPuzzleId,
  puzzleTurn,
  resolvePuzzleOrientation,
  saveOrientationOverride,
  solverMoveCount,
  squaresForMove,
  validatePuzzle,
  type Turn,
} from '../core/puzzleSession';
import '../components/puzzle.css';

type ChessInstance = ReturnType<typeof createChess>;

function PuzzlesLoading() {
  return (
    <div className="page puzzle-page">
      <header className="page-head">
        <div>
          <h1>Puzzles</h1>
          <p className="muted">Loading the verified puzzle library…</p>
        </div>
      </header>
      <div className="puzzle-loading" role="status" aria-live="polite">
        <div className="puzzle-spinner" aria-hidden="true" />
        <p>Loading puzzles…</p>
      </div>
      <div className="puzzle-skeleton-grid" aria-hidden="true">
        {Array.from({ length: 8 }).map((_, index) => (
          <div key={index} className="puzzle-skeleton" />
        ))}
      </div>
    </div>
  );
}

function PuzzlesLoadError({ onRetry }: { onRetry: () => void }) {
  return (
    <div className="page puzzle-page">
      <header className="page-head">
        <div>
          <h1>Puzzles</h1>
          <p className="muted">The puzzle library could not be loaded.</p>
        </div>
      </header>
      <div className="puzzle-load-error" role="alert">
        <h2>Couldn't load puzzles</h2>
        <p>
          The local puzzle library (puzzles.json) could not be read. Check the build or your browser
          storage, then retry. Nothing has been lost — your progress is stored locally.
        </p>
        <div className="row">
          <Button variant="primary" onClick={onRetry}>
            <RotateCcw size={16} /> Retry loading
          </Button>
          <Button variant="ghost" onClick={() => window.location.assign('./')}>
            Back to app
          </Button>
        </div>
      </div>
    </div>
  );
}

function PuzzleErrorScreen({
  message,
  onBack,
  onSkip,
}: {
  message: string;
  onBack: () => void;
  onSkip: () => void;
}) {
  return (
    <div className="puzzle-error-screen">
      <Card className="puzzle-error-card">
        <h2>Puzzle load error</h2>
        <p>{message}</p>
        <p className="muted small">
          This puzzle is broken in the library. You can skip it and keep playing, or go back to the
          library. Your progress so far is still saved.
        </p>
        <div className="row">
          <Button onClick={onBack}>
            <ArrowLeft size={16} /> Back to library
          </Button>
          <Button variant="primary" onClick={onSkip}>
            Try next puzzle <ArrowRight size={16} />
          </Button>
        </div>
      </Card>
    </div>
  );
}

type PuzzlesProps = {
  initialPuzzleId?: string;
  onExit?: () => void;
  androidExperience?: boolean;
};

export default function Puzzles({
  initialPuzzleId,
  onExit,
  androidExperience = false,
}: PuzzlesProps = {}) {
  const { settings, puzzles: progress, recordPuzzle, toggleFavorite, navigate, updateSettings } = useApp();
  const [pool, setPool] = useState<Puzzle[]>([]);
  const [loadState, setLoadState] = useState<'loading' | 'ready' | 'error'>('loading');
  const [reloadKey, setReloadKey] = useState(0);
  const [category, setCategory] = useState<'all' | PuzzleCategory>('all');
  const [level, setLevel] = useState<'all' | PuzzleLevel>('all');
  const [selected, setSelected] = useState<Puzzle | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [errorPuzzleId, setErrorPuzzleId] = useState<string | null>(null);
  const [search, setSearch] = useState('');
  const [favoritesOnly, setFavoritesOnly] = useState(false);
  const [page, setPage] = useState(1);
  const PAGE_SIZE = 48;
  const [fullLine, setFullLine] = useState<string[]>([]);
  const [userMoves, setUserMoves] = useState<string[]>([]);
  const [wrong, setWrong] = useState(false);
  const [solved, setSolved] = useState(false);
  const [hint, setHint] = useState(false);
  const [hintIndex, setHintIndex] = useState(0);
  const [busy, setBusy] = useState(false);
  const [wrongRecorded, setWrongRecorded] = useState(false);
  const [lastAttempt, setLastAttempt] = useState<string | null>(null);
  const [orientationOverride, setOrientationOverride] = useState<'white' | 'black' | null>(() =>
    loadOrientationOverride(),
  );
  const selectedIdRef = useRef<string | null>(null);
  const timer = useRef<number | null>(null);
  const completeTimer = useRef<number | null>(null);

  useEffect(() => {
    let active = true;
    setLoadState('loading');
    void loadPuzzles(reloadKey > 0).then((items) => {
      if (!active) return;
      setPool(items);
      setLoadState(items.length > 0 ? 'ready' : 'error');
    });
    return () => {
      active = false;
    };
  }, [reloadKey]);

  useEffect(() => {
    return () => {
      if (timer.current) window.clearTimeout(timer.current);
      if (completeTimer.current) window.clearTimeout(completeTimer.current);
    };
  }, []);

  useEffect(() => {
    if (!initialPuzzleId || loadState !== 'ready' || selected) return;
    const puzzle = pool.find((p) => p.id === initialPuzzleId);
    if (puzzle) goTo(puzzle);
  }, [initialPuzzleId, pool, loadState, selected]);

  const filtered = useMemo(
    () =>
      pool.filter((p) => {
        if (category !== 'all' && p.category !== category) return false;
        if (level !== 'all' && p.level !== level) return false;
        if (favoritesOnly && !progress.favorites.includes(p.id)) return false;
        if (search.trim()) {
          const q = search.trim().toLowerCase();
          const haystack = `${p.title} ${p.category} ${p.level} ${p.rating} ${p.themes.join(' ')} ${p.id}`.toLowerCase();
          if (!haystack.includes(q)) return false;
        }
        return true;
      }),
    [pool, category, level, favoritesOnly, search, progress.favorites],
  );

  useEffect(() => {
    setPage(1);
  }, [category, level, favoritesOnly, search]);

  const pageCount = Math.max(1, Math.ceil(filtered.length / PAGE_SIZE));
  const safePage = Math.min(page, pageCount);
  const pageItems = filtered.slice((safePage - 1) * PAGE_SIZE, safePage * PAGE_SIZE);
  const favoriteCount = progress.favorites.length;

  const solverTurn = useMemo<Turn>(() => puzzleTurn(selected) ?? 'w', [selected]);
  const position = useMemo(() => {
    if (!selected) return null;
    const chess = createChess(selected.fen);
    for (const san of fullLine) {
      if (!chess.move(san)) return null;
    }
    return chess;
  }, [selected, fullLine]);
  const fen = position?.fen() ?? selected?.fen ?? '';
  const turn: Turn = position?.turn() ?? solverTurn;
  const orientation = useMemo(() => {
    if (orientationOverride) return orientationOverride;
    return resolvePuzzleOrientation({
      turn: solverTurn,
      mode: settings.puzzleOrientation,
      boardOrientation: settings.boardOrientation,
    });
  }, [orientationOverride, solverTurn, settings.puzzleOrientation, settings.boardOrientation]);

  const expected = useMemo(() => (selected ? expectedMove(selected, fullLine) : null), [selected, fullLine]);
  const solverMoves = selected ? solverMoveCount(selected) : 0;
  const hintMove = useMemo(() => {
    if (!selected || !hint || !expected || busy || solved || (androidExperience && hintIndex < 2)) return null;
    return squaresForMove(selected, fullLine, expected);
  }, [selected, hint, expected, busy, solved, fullLine, hintIndex, androidExperience]);

  const solvedCount = filtered.filter((p) => progress.solvedIds.includes(p.id)).length;
  const validIds = useMemo(() => new Set(pool.filter((p) => validatePuzzle(p).valid).map((p) => p.id)), [pool]);
  const invalidCount = pool.length - validIds.size;
  const accuracy = progress.attempted > 0 ? Math.round((progress.solved / progress.attempted) * 100) : 0;

  function clearTimers() {
    if (timer.current) {
      window.clearTimeout(timer.current);
      timer.current = null;
    }
    if (completeTimer.current) {
      window.clearTimeout(completeTimer.current);
      completeTimer.current = null;
    }
  }

  function goTo(p: Puzzle) {
    if (!p) return;
    const check = validatePuzzle(p);
    if (!check.valid) {
      // Cancel any in-flight opponent reply and clear session state in the same
      // event handler as the selection change. The previous implementation kept
      // fullLine/userMoves in the parent until an effect ran, so the new puzzle
      // could briefly be rendered with the old move line (black/incorrect board).
      clearTimers();
      setFullLine([]);
      setUserMoves([]);
      setWrong(false);
      setSolved(false);
      setHint(false);
      setHintIndex(0);
      setBusy(false);
      setWrongRecorded(false);
      setLastAttempt(null);
      setError(`Puzzle ${p.id} could not be loaded: ${check.reason}. The position or solution is invalid.`);
      setErrorPuzzleId(p.id);
      setSelected(null);
      selectedIdRef.current = null;
      return;
    }
    clearTimers();
    setFullLine([]);
    setUserMoves([]);
    setWrong(false);
    setSolved(false);
    setHint(false);
    setHintIndex(0);
    setBusy(false);
    setWrongRecorded(false);
    setLastAttempt(null);
    setError(null);
    setErrorPuzzleId(null);
    selectedIdRef.current = p.id;
    setSelected(p);
    playSfx('ui', settings);
  }

  function choose(puzzle: Puzzle) {
    goTo(puzzle);
  }

  function step(delta: number) {
    if (!selected || busy || error || loadState !== 'ready') return;
    if (filtered.length <= 1) return;
    const nextId = nextPuzzleId(filtered, selectedIdRef.current ?? selected.id, delta);
    if (!nextId) return;
    const next = filtered.find((p) => p.id === nextId);
    if (next) goTo(next);
  }

  function skipError() {
    const start = errorPuzzleId ? filtered.findIndex((p) => p.id === errorPuzzleId) : -1;
    const next =
      filtered.find((p, index) => index > start && validatePuzzle(p).valid) ??
      filtered.find((p) => p.id !== errorPuzzleId && validatePuzzle(p).valid);
    if (next) {
      setErrorPuzzleId(null);
      goTo(next);
    } else {
      setError('No valid puzzle remains in this filter. Back to the library.');
    }
  }

  function backToLibrary() {
    if (onExit) {
      onExit();
      return;
    }
    setError(null);
    setErrorPuzzleId(null);
    setSelected(null);
  }

  function finish() {
    if (!selected) return;
    setSolved(true);
    setWrong(false);
    setBusy(false);
    setLastAttempt(null);
    recordPuzzle(selected.id, selected.category, true);
    playSfx('puzzle-success', settings);
    if (completeTimer.current) window.clearTimeout(completeTimer.current);
    // A short, distinct completion flourish after the solve chime (no overlap:
    // puzzle-success is < 0.6 s and this fires 0.8 s after the solve).
    completeTimer.current = window.setTimeout(() => {
      completeTimer.current = null;
      if (!wrong) playSfx('puzzle-complete', settings);
    }, 800);
  }

  function playMove(from: string, to: string, promotion?: 'q' | 'r' | 'b' | 'n') {
    if (!selected || solved || wrong || busy) return;
    const chess = createChess(selected.fen);
    for (const san of fullLine) chess.move(san);
    if (chess.turn() !== solverTurn) return;
    const mv = promotion
      ? chess.move({ from, to, promotion })
      : chess.move({ from, to });
    if (!mv) return;

    const expectedSan = selected.solution[fullLine.length];
    if (mv.san !== expectedSan) {
      setWrong(true);
      setLastAttempt(mv.san);
      setBusy(false);
      if (!wrongRecorded) {
        recordPuzzle(selected.id, selected.category, false);
        setWrongRecorded(true);
      }
      playSfx('puzzle-incorrect', settings);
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
    // Mirror Play.tsx: give captures/checks/castling/promotions their own cues.
    playSfx(
      mv.san.includes('#')
        ? 'checkmate'
        : mv.captured !== undefined
          ? 'capture'
          : mv.promotion !== undefined
            ? 'promotion'
            : mv.san === 'O-O' || mv.san === 'O-O-O'
              ? 'castling'
              : mv.san.includes('+')
                ? 'check'
                : 'move',
      settings,
    );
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
        playSfx('puzzle-incorrect', settings);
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
    setHintIndex(0);
    setBusy(false);
    setWrongRecorded(false);
    setLastAttempt(null);
    clearTimers();
  }

  function retry() {
    setWrong(false);
    setBusy(false);
    setWrongRecorded(true);
    setLastAttempt(null);
    if (timer.current) {
      window.clearTimeout(timer.current);
      timer.current = null;
    }
  }

  function undo() {
    if (!selected || busy || solved) return;
    clearTimers();
    if (wrong) {
      setWrong(false);
      setLastAttempt(null);
      setWrongRecorded(true);
      setBusy(false);
      return;
    }
    if (fullLine.length === 0) return;
    // fullLine starts with the solver's move. An odd length ends on a user
    // move; an even length includes the opponent's reply to that move.
    const remove = fullLine.length % 2 === 1 ? 1 : 2;
    if (fullLine.length < remove) return;
    setFullLine(fullLine.slice(0, -remove));
    setUserMoves(userMoves.slice(0, -1));
    setWrong(false);
    setLastAttempt(null);
    setBusy(false);
    playSfx('ui', settings);
  }

  function showHint() {
    if (!selected) return;
    setHint(true);
    setHintIndex((current) => Math.min(current + 1, solverMoveCount(selected)));
    playSfx('ui', settings);
  }

  function flipOrientation() {
    const next = orientation === 'white' ? 'black' : 'white';
    setOrientationOverride(next);
    saveOrientationOverride(next);
  }

  function autoOrientation() {
    setOrientationOverride(null);
    saveOrientationOverride(null);
  }

  function lastMove(): { from: string; to: string } | null {
    if (!selected || fullLine.length === 0) return null;
    const chess = createChess(selected.fen);
    for (const san of fullLine) chess.move(san);
    const move = chess.history({ verbose: true }).pop();
    return move ? { from: move.from, to: move.to } : null;
  }

  if (error) {
    return (
      <PuzzleErrorScreen
        message={error}
        onBack={backToLibrary}
        onSkip={() => {
          skipError();
        }}
      />
    );
  }

  if (!selected) {
    if (loadState === 'loading') return <PuzzlesLoading />;
    if (loadState === 'error') return <PuzzlesLoadError onRetry={() => setReloadKey((key) => key + 1)} />;

    return (
      <div className="page">
        <header className="page-head">
          <div>
            <h1>Puzzles</h1>
            <p className="muted">
              {pool.length
                ? invalidCount
                  ? `${pool.length} puzzles · ${invalidCount} invalid`
                  : `${pool.length} verified puzzles`
                : 'No puzzles loaded'}{' '}
              · {progress.solved} solved · {progress.attempted} attempts · best streak {progress.bestStreak}
            </p>
          </div>
          <Button variant="soft" onClick={() => navigate('lessons')}>
            Learn the patterns
          </Button>
        </header>

        <div className="filter-bar">
          <label className="search-field">
            <Search size={16} />
            <input
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search title, theme, rating or id"
              aria-label="Search puzzles"
            />
          </label>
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
          <Button
            variant={favoritesOnly ? 'primary' : 'soft'}
            size="sm"
            onClick={() => setFavoritesOnly((v) => !v)}
            aria-pressed={favoritesOnly}
          >
            <Star size={16} /> Favorites ({favoriteCount})
          </Button>
          <Badge tone="blue">
            {filtered.length} puzzles · {solvedCount} solved
          </Badge>
        </div>

        {filtered.length === 0 ? (
          <EmptyState icon="🧩" title="No verified puzzles match these filters">
            Try another category, level or search term. The library is generated and verified offline.
          </EmptyState>
        ) : (
          <>
            <div className="puzzle-grid">
              {pageItems.map((p) => {
                const isSolved = progress.solvedIds.includes(p.id);
                const isFavorite = progress.favorites.includes(p.id);
                return (
                  <div key={p.id} className="puzzle-card" role="button" tabIndex={0} onClick={() => choose(p)} onKeyDown={(e) => {
                    if (e.key === 'Enter' || e.key === ' ') {
                      e.preventDefault();
                      choose(p);
                    }
                  }}>
                    <div className="puzzle-board-mini">
                      {validIds.has(p.id) ? (
                        <Board fen={p.fen} disabled showLegal={false} />
                      ) : (
                        <div className="puzzle-mini-invalid" role="img" aria-label="Invalid puzzle position">
                          ⚠
                        </div>
                      )}
                    </div>
                    <div className="puzzle-meta">
                      <Badge tone={isSolved ? 'green' : 'blue'}>{categoryLabel(p.category)}</Badge>
                      <strong>{p.title}</strong>
                      <span className="muted small">
                        {p.rating} · {p.themes[0] ?? p.category} · {levelLabel(p.level)} · {p.solution.length} half-move
                        {p.solution.length === 1 ? '' : 's'}
                      </span>
                      <div className="row">
                        {isSolved && <Badge tone="green">Solved</Badge>}
                        {isFavorite && <Badge tone="amber">Favorite</Badge>}
                        {!validIds.has(p.id) && <Badge tone="red">Invalid position</Badge>}
                      </div>
                    </div>
                    <button
                      type="button"
                      className={`puzzle-favorite ${isFavorite ? 'is-favorite' : ''}`}
                      onClick={(e) => {
                        e.stopPropagation();
                        toggleFavorite(p.id);
                      }}
                      aria-label={isFavorite ? 'Remove from favorites' : 'Add to favorites'}
                      aria-pressed={isFavorite}
                      title={isFavorite ? 'Remove from favorites' : 'Add to favorites'}
                    >
                      <Star size={16} fill={isFavorite ? 'currentColor' : 'none'} />
                    </button>
                  </div>
                );
              })}
            </div>
            <div className="puzzle-pagination">
              <Button variant="ghost" size="sm" onClick={() => setPage((p) => Math.max(1, p - 1))} disabled={safePage <= 1}>
                <ArrowLeft size={16} /> Previous
              </Button>
              <span className="muted small">
                Page {safePage} of {pageCount} · showing {pageItems.length} of {filtered.length}
              </span>
              <Button variant="ghost" size="sm" onClick={() => setPage((p) => Math.min(pageCount, p + 1))} disabled={safePage >= pageCount}>
                Next <ArrowRight size={16} />
              </Button>
            </div>
            {progress.history.length > 0 && (
              <Card className="puzzle-history">
                <h3>Completed history</h3>
                <div className="history-list">
                  {[...progress.history]
                    .slice()
                    .reverse()
                    .slice(0, 20)
                    .map((entry) => {
                      const puzzle = pool.find((p) => p.id === entry.id);
                      return (
                        <div key={`${entry.id}-${entry.date}`} className="history-row">
                          <Badge tone={entry.solved ? 'green' : 'red'}>{entry.solved ? 'Solved' : 'Attempted'}</Badge>
                          <span>{puzzle?.title ?? entry.id}</span>
                          <span className="muted small">
                            {new Date(entry.date).toLocaleDateString()} · {categoryLabel(entry.category as PuzzleCategory) ?? entry.category}
                          </span>
                        </div>
                      );
                    })}
                </div>
              </Card>
            )}
          </>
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
            {progress.solved} solved · {progress.attempted} attempts · best streak {progress.bestStreak}
          </p>
        </div>
        <div className="row">
          <Badge tone={progress.streak > 0 ? 'amber' : 'neutral'}>
            <Flame size={14} /> Streak {progress.streak} · best {progress.bestStreak}
          </Badge>
          <Button variant="ghost" onClick={() => (onExit ? onExit() : setSelected(null))}>
            <ArrowLeft size={16} /> All puzzles
          </Button>
        </div>
      </header>

      <div className="puzzle-solver" key={selected.id}>
        <PuzzleExperience
          puzzle={selected}
          fen={fen}
          orientation={orientation}
          orientationOverride={orientationOverride !== null}
          solverTurn={solverTurn}
          turn={turn}
          busy={busy}
          solved={solved}
          wrong={wrong}
          lastAttempt={lastAttempt}
          fullLine={fullLine}
          userMoves={userMoves}
          expected={expected}
          hint={hint}
          hintIndex={hintIndex}
          hintComplete={hintIndex >= solverMoves}
          hintMove={hintMove}
          androidHintStages={androidExperience}
          androidExperience={androidExperience}
          onExit={onExit}
          theme={settings.boardColor}
          favorite={progress.favorites.includes(selected.id)}
          lastMove={lastMove()}
          solverMoves={solverMoves}
          solvedInFilter={solvedCount}
          filterTotal={filtered.length}
          accuracy={accuracy}
          streak={progress.streak}
          bestStreak={progress.bestStreak}
          solvedTotal={progress.solved}
          onMove={playMove}
          onPromotion={playPromotion}
          onHint={showHint}
          onReset={reset}
          onRetry={retry}
          onUndo={undo}
          canUndo={userMoves.length > 0 || wrong}
          onPrevious={() => step(-1)}
          onNext={() => step(1)}
          onFlip={flipOrientation}
          onAutoOrientation={autoOrientation}
          onTheme={(theme) => updateSettings({ boardColor: theme })}
          onToggleFavorite={() => toggleFavorite(selected.id)}
          onBack={() => setSelected(null)}
        />
      </div>
    </div>
  );
}