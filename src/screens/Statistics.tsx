import { useMemo } from 'react';
import { BarChart3, Clock, TrendingUp, Trophy } from 'lucide-react';
import { useApp } from '../core/store';
import { DIFFICULTIES } from '../core/engine';
import { Badge, Card, EmptyState } from '../components/UI';

export default function Statistics() {
  const { profile } = useApp();

  const ratingSeries = useMemo(() => profile.ratingHistory.map((p) => p.rating), [profile.ratingHistory]);
  const winRate = profile.gamesPlayed ? ((profile.wins + profile.draws * 0.5) / profile.gamesPlayed) * 100 : 0;
  const levels = Object.keys(DIFFICULTIES) as (keyof typeof profile.byLevel)[];

  const chart = useMemo(() => {
    if (ratingSeries.length < 2) return null;
    const w = 600;
    const h = 180;
    const min = Math.min(...ratingSeries, profile.rating) - 40;
    const max = Math.max(...ratingSeries, profile.rating) + 40;
    const span = Math.max(1, max - min);
    const pts = ratingSeries.map((r, i) => {
      const x = (i / (ratingSeries.length - 1)) * w;
      const y = h - ((r - min) / span) * (h - 20) - 10;
      return `${x},${y}`;
    });
    return { pts, w, h, min, max };
  }, [ratingSeries, profile.rating]);

  const form = useMemo(() => {
    // The profile stores totals, not the ordered list; history is not available here,
    // so this shows the rating trend and per-difficulty counts instead.
    return profile.ratingHistory.slice(-10);
  }, [profile.ratingHistory]);

  return (
    <div className="page">
      <header className="page-head">
        <div>
          <h1>Statistics</h1>
          <p className="muted">Local rating and performance. The ChessPro rating is an estimate, not an official FIDE rating.</p>
        </div>
        <Badge tone="blue">
          <BarChart3 size={14} /> Local stats
        </Badge>
      </header>

      <div className="stats-grid">
        <Card className="stat-hero">
          <span className="stat-label">Local rating</span>
          <strong>{profile.rating}</strong>
          <p className="muted small">
            {profile.wins}W · {profile.losses}L · {profile.draws}D · {profile.gamesPlayed} games
          </p>
          <div className="stat-bar">
            <span style={{ width: `${Math.max(0, Math.min(100, winRate))}%` }} />
          </div>
          <p className="muted small">{Math.round(winRate)}% score rate</p>
        </Card>

        <Card className="stat-hero">
          <span className="stat-label">Puzzle progress</span>
          <strong>{profile.puzzleSolved}</strong>
          <p className="muted small">{profile.puzzleAttempted} attempts · best streak {profile.bestPuzzleStreak}</p>
          <div className="stat-bar">
            <span style={{ width: `${Math.max(0, Math.min(100, (profile.puzzleSolved / Math.max(1, profile.puzzleAttempted)) * 100))}%` }} />
          </div>
        </Card>

        <Card className="stat-hero">
          <span className="stat-label">Reviews saved</span>
          <strong>{profile.reviewsSaved}</strong>
          <p className="muted small">{profile.achievements.length} achievements unlocked</p>
          <div className="stat-bar">
            <span style={{ width: `${Math.max(0, Math.min(100, profile.reviewsSaved * 10))}%` }} />
          </div>
        </Card>
      </div>

      <div className="stats-grid two">
        <Card className="stat-card">
          <h3>Rating history</h3>
          {chart ? (
            <svg viewBox={`0 0 ${chart.w} ${chart.h}`} className="rating-chart" role="img" aria-label="Rating history">
              <polyline points={chart.pts.join(' ')} className="chart-line" />
              <line x1="0" x2={chart.w} y1={chart.h - 10} y2={chart.h - 10} className="chart-axis" />
            </svg>
          ) : (
            <EmptyState icon={<TrendingUp size={28} aria-hidden="true" />} title="Not enough data yet">
              Finish a game to start your rating history.
            </EmptyState>
          )}
        </Card>

        <Card className="stat-card">
          <h3>Games by difficulty</h3>
          <div className="bar-list">
            {levels.map((level) => {
              const s = profile.byLevel[level];
              const max = Math.max(1, ...levels.map((l) => profile.byLevel[l].games));
              return (
                <div key={level} className="bar-row">
                  <span>{DIFFICULTIES[level].label}</span>
                  <div className="bar-track">
                    <span style={{ width: `${(s.games / max) * 100}%` }} />
                  </div>
                  <strong>{s.games}</strong>
                  <span className="muted small">
                    {s.wins}W/{s.losses}L/{s.draws}D
                  </span>
                </div>
              );
            })}
          </div>
        </Card>
      </div>

      <Card className="stat-card">
        <h3>Recent rating history</h3>
        {form.length === 0 ? (
          <EmptyState icon={<Clock size={28} aria-hidden="true" />} title="No rating entries yet">
            Your rating changes will appear here after rated games.
          </EmptyState>
        ) : (
          <div className="history-table">
            {form.map((p) => (
              <div key={`${p.date}-${p.rating}`} className="history-table-row">
                <span>{new Date(p.date).toLocaleDateString()}</span>
                <strong>{p.rating}</strong>
                <span className="muted small">{p.games} games</span>
              </div>
            ))}
          </div>
        )}
      </Card>
    </div>
  );
}
