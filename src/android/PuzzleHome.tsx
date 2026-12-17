import { useEffect, useMemo, useState } from 'react';
import {
  ArrowRight,
  Flame,
  Lightbulb,
  RotateCcw,
  Sparkles,
  Star,
  Target,
  Trophy,
} from 'lucide-react';
import { useApp } from '../core/store';
import { loadPuzzles } from '../core/puzzlesData';
import type { Puzzle } from '../types';
import { categoryLabel, levelLabel } from '../core/puzzleLabels';
import { validatePuzzle } from '../core/puzzleSession';
import Puzzles from '../screens/Puzzles';
import { Button, Card, Badge, EmptyState } from '../components/UI';

const TACTICAL_CATEGORIES = new Set([
  'forks',
  'pins',
  'skewers',
  'discovered',
  'double-attacks',
  'deflection',
  'attraction',
  'back-rank',
  'double-check',
  'sacrifice',
  'clearance',
  'interference',
  'quiet-move',
  'trapped-piece',
]);

function hashString(value: string): number {
  let hash = 2166136261;
  for (let index = 0; index < value.length; index += 1) {
    hash ^= value.charCodeAt(index);
    hash = Math.imul(hash, 16777619);
  }
  return hash >>> 0;
}

function sameDay(timestamp: number): boolean {
  const date = new Date(timestamp);
  const now = new Date();
  return (
    date.getFullYear() === now.getFullYear() &&
    date.getMonth() === now.getMonth() &&
    date.getDate() === now.getDate()
  );
}

type PuzzleGroup = {
  key: string;
  label: string;
  icon: string;
  count: number;
  puzzle: Puzzle | null;
};

export default function PuzzleHome({
  onPuzzleActive,
}: {
  onPuzzleActive?: (active: boolean) => void;
} = {}) {
  const { puzzles } = useApp();
  const [pool, setPool] = useState<Puzzle[]>([]);
  const [loadState, setLoadState] = useState<'loading' | 'ready' | 'error'>('loading');
  const [solving, setSolving] = useState(false);
  const [activePuzzleId, setActivePuzzleId] = useState<string | null>(null);
  const [puzzleKey, setPuzzleKey] = useState(0);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    onPuzzleActive?.(solving);
    return () => onPuzzleActive?.(false);
  }, [solving, onPuzzleActive]);

  useEffect(() => {
    let active = true;
    setLoadState('loading');
    void loadPuzzles().then((items) => {
      if (!active) return;
      setPool(items);
      setLoadState(items.length > 0 ? 'ready' : 'error');
    });
    return () => {
      active = false;
    };
  }, []);

  const validPool = useMemo(
    () => pool.filter((puzzle) => validatePuzzle(puzzle).valid),
    [pool],
  );

  const todayKey = `${new Date().getFullYear()}-${new Date().getMonth() + 1}-${new Date().getDate()}`;
  const daily = useMemo(() => {
    if (validPool.length === 0) return null;
    return validPool[hashString(`${todayKey}|daily`) % validPool.length] ?? null;
  }, [validPool, todayKey]);

  const lastEntry = useMemo(
    () => [...puzzles.history].reverse().find((entry) => validPool.some((p) => p.id === entry.id)) ?? null,
    [puzzles.history, validPool],
  );

  const continuePuzzle = useMemo(() => {
    if (lastEntry) return validPool.find((p) => p.id === lastEntry.id) ?? null;
    return daily;
  }, [lastEntry, validPool, daily]);

  const lastWrong = useMemo(() => {
    const entry = [...puzzles.history]
      .reverse()
      .find((item) => !item.solved && validPool.some((p) => p.id === item.id));
    return entry ? validPool.find((p) => p.id === entry.id) ?? null : null;
  }, [puzzles.history, validPool]);

  const practicePuzzle = useMemo(
    () => validPool.find((p) => !puzzles.solvedIds.includes(p.id)) ?? validPool[0] ?? null,
    [validPool, puzzles.solvedIds],
  );

  const endgamePuzzle = useMemo(
    () =>
      validPool.find((p) => p.category === 'endgame') ??
      validPool.find((p) => p.level === 'beginner') ??
      validPool[0] ??
      null,
    [validPool],
  );

  const groups = useMemo<PuzzleGroup[]>(() => {
    const build = (
      key: string,
      label: string,
      icon: string,
      matches: (puzzle: Puzzle) => boolean,
    ): PuzzleGroup => {
      const matchesPool = validPool.filter(matches);
      return {
        key,
        label,
        icon,
        count: matchesPool.length,
        puzzle: matchesPool[0] ?? null,
      };
    };

    return [
      build('beginner', 'Beginner', '🌱', (p) => p.level === 'beginner' || p.level === 'easy'),
      build('intermediate', 'Intermediate', '📘', (p) => p.level === 'intermediate'),
      build('advanced', 'Advanced', '🚀', (p) => p.level === 'advanced'),
      build('tactical', 'Tactical', '⚔️', (p) => TACTICAL_CATEGORIES.has(p.category)),
      build('checkmate', 'Checkmate', '♛', (p) => p.category.startsWith('mate-')),
      build('endgame', 'Endgame', '♟', (p) => p.category === 'endgame'),
    ];
  }, [validPool]);

  const startPuzzle = (puzzle: Puzzle | null) => {
    if (!puzzle) {
      setError('No puzzle is available for this mode yet.');
      return;
    }
    const check = validatePuzzle(puzzle);
    if (!check.valid) {
      setError(`This puzzle could not be loaded: ${check.reason}.`);
      return;
    }
    setError(null);
    setActivePuzzleId(puzzle.id);
    setPuzzleKey((key) => key + 1);
    setSolving(true);
  };

  const solvedToday = daily ? puzzles.history.some((entry) => entry.id === daily.id && sameDay(entry.date)) : false;
  const dailySolved = daily ? puzzles.solvedIds.includes(daily.id) : false;
  const accuracy = puzzles.attempted > 0 ? Math.round((puzzles.solved / puzzles.attempted) * 100) : 0;
  const recent = [...puzzles.history].reverse().slice(0, 8);

  if (solving && activePuzzleId) {
    return (
      <Puzzles
        key={puzzleKey}
        initialPuzzleId={activePuzzleId}
        onExit={() => {
          setSolving(false);
          setActivePuzzleId(null);
        }}
        androidExperience
      />
    );
  }

  return (
    <div className="page android-puzzle-home">
      <header className="page-head">
        <div>
          <h1>Puzzles</h1>
          <p className="muted">
            {puzzles.solved} solved · {puzzles.attempted} attempts · {accuracy}% accuracy · streak{' '}
            {puzzles.streak} (best {puzzles.bestStreak})
          </p>
        </div>
        <Badge tone="green">
          <Flame size={14} /> {puzzles.streak} streak
        </Badge>
      </header>

      {error && (
        <Card className="notice notice-warn">
          <strong>Puzzle unavailable</strong>
          <p className="muted">{error}</p>
        </Card>
      )}

      {loadState === 'loading' && (
        <div className="puzzle-home-loading" role="status">
                <div className="puzzle-spinner" aria-hidden="true" />
                <p>Loading the verified puzzle library…</p>
              </div>
      )}

      {loadState === 'error' && (
        <EmptyState icon="🧩" title="Puzzle library unavailable">
          The local puzzles.json file could not be loaded. Your progress is stored locally; try
          reopening the app or check the build.
        </EmptyState>
      )}

      {loadState === 'ready' && (
        <>
          <section className="puzzle-home-hero">
            <Card className="puzzle-home-daily">
              <span className="puzzle-home-kicker">
                <Sparkles size={15} /> Daily puzzle
              </span>
              {daily ? (
                <>
                  <h2>{daily.title}</h2>
                  <p>
                    {categoryLabel(daily.category)} · {levelLabel(daily.level)} · {daily.rating} ·{' '}
                    {daily.solution.length} half-move{daily.solution.length === 1 ? '' : 's'}
                  </p>
                  <div className="puzzle-home-daily-meta">
                    <Badge tone={solvedToday ? 'green' : dailySolved ? 'blue' : 'amber'}>
                      {solvedToday ? 'Completed today' : dailySolved ? 'Previously solved' : 'Daily challenge'}
                    </Badge>
                    <Button onClick={() => startPuzzle(daily)}>
                      {solvedToday ? 'Review daily' : 'Solve daily'} <ArrowRight size={16} />
                    </Button>
                  </div>
                </>
              ) : (
                <p className="muted">No daily puzzle is available.</p>
              )}
            </Card>

            <Card className="puzzle-home-continue">
              <span className="puzzle-home-kicker">
                <Target size={15} /> Continue
              </span>
              {continuePuzzle ? (
                <>
                  <h2>{continuePuzzle.title}</h2>
                  <p>
                    {categoryLabel(continuePuzzle.category)} · {levelLabel(continuePuzzle.level)} ·{' '}
                    {continuePuzzle.rating}
                  </p>
                  <Button variant="soft" onClick={() => startPuzzle(continuePuzzle)}>
                    Continue puzzle <ArrowRight size={16} />
                  </Button>
                </>
              ) : (
                <p className="muted">No puzzle to continue yet.</p>
              )}
            </Card>
          </section>

          <section className="puzzle-home-stats">
            <Card>
              <strong>{puzzles.solved}</strong>
              <span>Solved</span>
            </Card>
            <Card>
              <strong>{puzzles.attempted}</strong>
              <span>Attempts</span>
            </Card>
            <Card>
              <strong>{accuracy}%</strong>
              <span>Accuracy</span>
            </Card>
            <Card>
              <strong>{puzzles.streak}</strong>
              <span>Current streak</span>
            </Card>
            <Card>
              <strong>{puzzles.bestStreak}</strong>
              <span>Best streak</span>
            </Card>
          </section>

          <Card className="puzzle-home-modes">
            <div className="puzzle-home-section-head">
              <div>
                <h2>Practice modes</h2>
                <p className="muted">Use the verified library offline. Progress is saved locally.</p>
              </div>
              <Badge tone="blue">
                <Lightbulb size={14} /> Hints included
              </Badge>
            </div>
            <div className="puzzle-home-mode-grid">
              <button type="button" onClick={() => startPuzzle(daily)} disabled={!daily}>
                <span>🌅</span>
                <strong>Daily Challenge</strong>
                <small>{solvedToday ? 'Completed today' : 'One puzzle per local day'}</small>
              </button>
              <button type="button" onClick={() => startPuzzle(practicePuzzle)} disabled={!practicePuzzle}>
                <span>🎯</span>
                <strong>Practice</strong>
                <small>{practicePuzzle ? practicePuzzle.title : 'No puzzle available'}</small>
              </button>
              <button type="button" onClick={() => startPuzzle(daily ?? practicePuzzle)} disabled={!daily && !practicePuzzle}>
                <span>🔥</span>
                <strong>Puzzle Streak</strong>
                <small>Keep the streak going</small>
              </button>
              <button type="button" onClick={() => startPuzzle(lastWrong)} disabled={!lastWrong}>
                <span>🔁</span>
                <strong>Mistake Trainer</strong>
                <small>{lastWrong ? lastWrong.title : 'No missed puzzles yet'}</small>
              </button>
              <button type="button" onClick={() => startPuzzle(endgamePuzzle)} disabled={!endgamePuzzle}>
                <span>♟</span>
                <strong>Endgame Training</strong>
                <small>{endgamePuzzle ? endgamePuzzle.title : 'No endgame puzzle yet'}</small>
              </button>
            </div>
          </Card>

          <Card className="puzzle-home-categories">
            <div className="puzzle-home-section-head">
              <div>
                <h2>Categories</h2>
                <p className="muted">
                  Genuine library content, grouped safely by level, tactic and checkmate data.
                </p>
              </div>
              <Badge tone="neutral">{validPool.length} verified</Badge>
            </div>
            <div className="puzzle-home-category-grid">
              {groups.map((group) => (
                <button
                  key={group.key}
                  type="button"
                  className={group.puzzle ? '' : 'is-empty'}
                  onClick={() => startPuzzle(group.puzzle)}
                  disabled={!group.puzzle}
                >
                  <span className="puzzle-home-category-icon">{group.icon}</span>
                  <strong>{group.label}</strong>
                  <small>{group.count} puzzle{group.count === 1 ? '' : 's'}</small>
                </button>
              ))}
            </div>
          </Card>

          <Card className="puzzle-home-history">
            <div className="puzzle-home-section-head">
              <div>
                <h2>Recent activity</h2>
                <p className="muted">Your last puzzle attempts and solves.</p>
              </div>
              <Trophy size={18} />
            </div>
            {recent.length === 0 ? (
              <p className="muted small">No puzzle activity yet. Start with the daily puzzle or practice.</p>
            ) : (
              <div className="history-list">
                {recent.map((entry) => {
                  const puzzle = validPool.find((p) => p.id === entry.id);
                  return (
                    <div key={`${entry.id}-${entry.date}`} className="history-row">
                      <Badge tone={entry.solved ? 'green' : 'red'}>
                        {entry.solved ? 'Solved' : 'Attempted'}
                      </Badge>
                      <span>{puzzle?.title ?? entry.id}</span>
                      <span className="muted small">
                        {new Date(entry.date).toLocaleDateString()} ·{' '}
                        {categoryLabel(entry.category as Parameters<typeof categoryLabel>[0] ?? 'mate-1')}
                      </span>
                    </div>
                  );
                })}
              </div>
            )}
          </Card>
        </>
      )}
    </div>
  );
}