import { useEffect, useMemo, useState } from 'react';
import { ArrowRight, BarChart3, Crown, Flame, Lightbulb, Play, Puzzle as PuzzleIcon, Settings as SettingsIcon, Sparkles, Target, Trophy } from 'lucide-react';
import type { GameRecord, Puzzle } from '../types';
import { useApp } from '../core/store';
import { ACHIEVEMENTS } from '../core/achievements';
import { loadPuzzles } from '../core/puzzlesData';
import { Board } from '../components/Board';
import { AchievementIcon, Badge, Button, Card } from '../components/UI';

const DAY = 86_400_000;

function formatDate(ts: number): string {
  return new Date(ts).toLocaleDateString(undefined, { month: 'short', day: 'numeric', year: 'numeric' });
}

function resultTone(result: GameRecord['result']): 'green' | 'red' | 'amber' {
  if (result === 'win') return 'green';
  if (result === 'loss') return 'red';
  return 'amber';
}

export default function Dashboard() {
  const { profile, history, current, puzzles, navigate, openReviewFor } = useApp();
  const [pool, setPool] = useState<Puzzle[]>([]);

  useEffect(() => {
    void loadPuzzles().then(setPool);
  }, []);

  const daily = useMemo(() => {
    if (pool.length === 0) return null;
    const day = Math.floor(Date.now() / DAY);
    return pool[day % pool.length];
  }, [pool]);

  const winRate =
    profile.gamesPlayed > 0
      ? Math.round(((profile.wins + profile.draws * 0.5) / profile.gamesPlayed) * 100)
      : 0;
  const recent = history.slice(0, 6);

  return (
    <div className="page dashboard">
      <section className="hero">
        <div className="hero-copy">
          <Badge tone="green">Offline-first · No account</Badge>
          <h1>Welcome{profile.gamesPlayed > 0 ? ' back' : ' to ChessPro'}</h1>
          <p className="hero-text">
            Play, train and review — with a bundled Stockfish engine, puzzles and lessons that work with the
            internet disconnected.
          </p>
          <div className="hero-actions">
            <Button variant="green" size="lg" onClick={() => navigate('play')}>
              <Play size={18} /> Play
            </Button>
            <Button variant="soft" size="lg" onClick={() => navigate('puzzles')}>
              <Target size={18} /> Puzzles
            </Button>
          </div>
          <div className="hero-stats">
            <div>
              <strong>{profile.rating}</strong>
              <span>Local rating</span>
            </div>
            <div>
              <strong>{winRate}%</strong>
              <span>Win rate</span>
            </div>
            <div>
              <strong>{profile.puzzleSolved}</strong>
              <span>Puzzles solved</span>
            </div>
            <div>
              <strong>{profile.gamesPlayed}</strong>
              <span>Games played</span>
            </div>
          </div>
        </div>
        <div className="hero-panel">
          <div className="hero-panel-top">
            <Trophy size={20} />
            <span>This week</span>
          </div>
          <div className="hero-ring">
            <div className="hero-ring-value">{winRate}%</div>
            <div className="muted small">score rate</div>
          </div>
          <div className="hero-mini">
            <div>
              <Flame size={16} />
              <span>{profile.bestPuzzleStreak} puzzle streak</span>
            </div>
            <div>
              <Trophy size={16} />
              <span>{profile.achievements.length} achievements</span>
            </div>
          </div>
        </div>
      </section>

      {current && (
        <Card className="resume-card">
          <div className="resume-icon">
            <Crown size={24} />
          </div>
          <div className="resume-text">
            <strong>Unfinished game</strong>
            <p className="muted">
              {current.moves.length} moves · {current.mode === 'ai' ? (current.difficulty ?? 'Medium') : 'Local'} ·{' '}
              {new Date(current.date).toLocaleTimeString()}
            </p>
          </div>
          <div className="row">
            <Button variant="soft" size="sm" onClick={() => navigate('history')}>
              History
            </Button>
            <Button variant="green" size="sm" onClick={() => navigate('play')}>
              Resume <ArrowRight size={16} />
            </Button>
          </div>
        </Card>
      )}

      <div className="dash-grid">
        <Card className="dash-card daily-card">
          <div className="dash-head">
            <h2>Puzzle of the day</h2>
            <Badge tone="blue">Daily</Badge>
          </div>
          {daily ? (
            <>
              <div className="daily-board">
                <Board fen={daily.fen} disabled showLegal={false} orientation="white" />
              </div>
              <div className="daily-info">
                <h3>{daily.title}</h3>
                <p className="muted small">
                  {daily.category} · {daily.level}
                </p>
                <Button variant="soft" size="sm" onClick={() => navigate('puzzles')}>
                  Solve <ArrowRight size={16} />
                </Button>
              </div>
            </>
          ) : (
            <div className="empty-state">
              <div className="empty-icon">
                <PuzzleIcon />
              </div>
              <h3>No puzzles loaded</h3>
              <p className="muted small">The puzzle library could not be loaded. Check the build assets.</p>
            </div>
          )}
        </Card>

        <Card className="dash-card">
          <div className="dash-head">
            <h2>Recent games</h2>
            <Button variant="ghost" size="sm" onClick={() => navigate('history')}>
              View all
            </Button>
          </div>
          {recent.length === 0 ? (
            <div className="empty-state small">
              <div className="empty-icon">
                <Play />
              </div>
              <h3>No games yet</h3>
              <p className="muted small">Finish a game and it will appear here with your rating change.</p>
            </div>
          ) : (
            <div className="recent-list">
              {recent.map((g) => (
                <button key={g.id} className="recent-item" onClick={() => openReviewFor(g)}>
                  <Badge tone={resultTone(g.result)}>{g.result}</Badge>
                  <div className="recent-main">
                    <strong>{g.mode === 'ai' ? `Computer · ${g.difficulty ?? '—'}` : 'Local game'}</strong>
                    <span className="muted small">
                      {g.moves.length} moves · {formatDate(g.date)}
                    </span>
                  </div>
                  <ArrowRight size={17} />
                </button>
              ))}
            </div>
          )}
        </Card>

        <Card className="dash-card">
          <div className="dash-head">
            <h2>Achievements</h2>
            <Button variant="ghost" size="sm" onClick={() => navigate('achievements')}>
              All
            </Button>
          </div>
          {profile.achievements.length === 0 ? (
            <div className="empty-state small">
              <div className="empty-icon">
                <Trophy />
              </div>
              <h3>No achievements yet</h3>
              <p className="muted small">Play a game or solve a puzzle to earn your first badge.</p>
            </div>
          ) : (
            <div className="achievement-grid">
              {profile.achievements.slice(0, 8).map((id) => {
                const a = ACHIEVEMENTS.find((x) => x.id === id);
                return (
                  <div key={id} className="achievement-chip" title={a?.description}>
                    <AchievementIcon icon={a?.icon ?? '🏆'} />
                    <strong>{a?.title ?? id}</strong>
                  </div>
                );
              })}
            </div>
          )}
        </Card>

        <Card className="dash-card quick-card">
          <div className="dash-head">
            <h2>Quick start</h2>
          </div>
          <div className="quick-list">
            <button onClick={() => navigate('lessons')}>
              <span className="quick-ico">
                <Lightbulb size={18} aria-hidden="true" />
              </span>
              <span>
                <strong>Lessons</strong>
                <small>Chess principles, offline</small>
              </span>
              <ArrowRight size={17} />
            </button>
            <button onClick={() => navigate('openings')}>
              <span className="quick-ico">
                <Sparkles size={18} aria-hidden="true" />
              </span>
              <span>
                <strong>Openings</strong>
                <small>Explore starting lines</small>
              </span>
              <ArrowRight size={17} />
            </button>
            <button onClick={() => navigate('statistics')}>
              <span className="quick-ico">
                <BarChart3 size={18} aria-hidden="true" />
              </span>
              <span>
                <strong>Statistics</strong>
                <small>Rating and performance trends</small>
              </span>
              <ArrowRight size={17} />
            </button>
            <button onClick={() => navigate('settings')}>
              <span className="quick-ico">
                <SettingsIcon size={18} aria-hidden="true" />
              </span>
              <span>
                <strong>Settings</strong>
                <small>Audio, engine, appearance</small>
              </span>
              <ArrowRight size={17} />
            </button>
          </div>
        </Card>
      </div>
    </div>
  );
}
