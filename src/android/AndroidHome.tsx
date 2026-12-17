import { useEffect, useMemo, useState } from 'react';
import {
  ArrowRight,
  Crown,
  Lightbulb,
  Play,
  Star,
  Target,
  Trophy,
} from 'lucide-react';
import { useApp } from '../core/store';
import { loadPuzzles } from '../core/puzzlesData';
import { ACHIEVEMENTS } from '../core/achievements';
import type { Puzzle } from '../types';
import { Board } from '../components/Board';
import { Button, Card, Badge } from '../components/UI';

const DAY = 86_400_000;

function formatDate(value: number): string {
  return new Date(value).toLocaleDateString(undefined, {
    month: 'short',
    day: 'numeric',
    year: 'numeric',
  });
}

export default function AndroidHome() {
  const { profile, history, current, navigate, openReviewFor } = useApp();
  const [pool, setPool] = useState<Puzzle[]>([]);

  useEffect(() => {
    let active = true;
    void loadPuzzles()
      .then((items) => {
        if (active) setPool(items);
      })
      .catch(() => {
        if (active) setPool([]);
      });
    return () => {
      active = false;
    };
  }, []);

  const daily = useMemo(
    () => (pool.length > 0 ? pool[Math.floor(Date.now() / DAY) % pool.length] : null),
    [pool],
  );

  const winRate =
    profile.gamesPlayed > 0
      ? ((profile.wins + profile.draws * 0.5) / profile.gamesPlayed) * 100
      : 0;

  const recent = history.slice(0, 5);
  const unlocked = profile.achievements
    .map((id) => ACHIEVEMENTS.find((achievement) => achievement.id === id))
    .filter((achievement): achievement is (typeof ACHIEVEMENTS)[number] => Boolean(achievement))
    .slice(0, 4);

  return (
    <div className="android-home">
      <section className="android-hero">
        <div className="android-hero-copy">
          <Badge tone="green">Offline-first · No account</Badge>
          <h1>{profile.gamesPlayed > 0 ? 'Welcome back' : 'Welcome to ChessPro'}</h1>
          <p>
            Play, train and review with a bundled engine, puzzles and lessons that work offline.
          </p>
          <div className="android-hero-actions">
            <Button variant="green" size="lg" onClick={() => navigate('play')}>
              <Play size={18} /> Quick Play
            </Button>
            <Button variant="soft" size="lg" onClick={() => navigate('puzzles')}>
              <Target size={18} /> Puzzles
            </Button>
          </div>
        </div>

        <div className="android-rating-card">
          <div className="android-rating-top">
            <span className="android-label">Local rating</span>
            <Crown size={19} aria-hidden="true" />
          </div>
          <strong>{profile.rating}</strong>
          <div className="android-rating-meta">
            <span>
              <Star size={14} aria-hidden="true" /> {Math.round(winRate)}% score
            </span>
            <span>{profile.gamesPlayed} games</span>
          </div>
          <div className="android-rating-bar">
            <span style={{ width: `${Math.max(0, Math.min(100, winRate))}%` }} />
          </div>
          <p className="android-rating-note">
            {profile.puzzleSolved} puzzles solved · {profile.ratingHistory.length} rating entries
          </p>
        </div>
      </section>

      <section className="android-stat-grid" aria-label="Your statistics">
        <div className="android-stat">
          <span>Games</span>
          <strong>{profile.gamesPlayed}</strong>
          <small>
            {profile.wins}W · {profile.losses}L · {profile.draws}D
          </small>
        </div>
        <div className="android-stat">
          <span>Win rate</span>
          <strong>{Math.round(winRate)}%</strong>
          <small>including draws as half</small>
        </div>
        <div className="android-stat">
          <span>Puzzles</span>
          <strong>{profile.puzzleSolved}</strong>
          <small>best streak {profile.bestPuzzleStreak}</small>
        </div>
        <div className="android-stat">
          <span>Achievements</span>
          <strong>{profile.achievements.length}</strong>
          <small>badges unlocked</small>
        </div>
      </section>

      {current && (
        <Card className="android-resume-card">
          <div className="android-resume-icon">
            <Crown size={22} />
          </div>
          <div className="android-resume-copy">
            <strong>Unfinished game</strong>
            <p className="muted small">
              {current.moves.length} moves · {current.mode === 'ai' ? current.difficulty ?? 'Medium' : 'Local'} ·{' '}
              {new Date(current.date).toLocaleTimeString()}
            </p>
          </div>
          <Button variant="green" size="sm" onClick={() => navigate('play')}>
            Resume <ArrowRight size={16} />
          </Button>
        </Card>
      )}

      <Card className="android-daily-card">
        <div className="android-card-head">
          <div>
            <h2>Puzzle of the day</h2>
            <p className="muted small">A fresh puzzle from the bundled library.</p>
          </div>
          <Badge tone="blue">Daily</Badge>
        </div>
        {daily ? (
          <>
            <div className="android-daily-board">
              <Board fen={daily.fen} disabled showLegal={false} orientation="white" />
            </div>
            <div className="android-daily-copy">
              <h3>{daily.title}</h3>
              <p className="muted small">
                {daily.category} · {daily.level} · {daily.rating} rating
              </p>
              <Button variant="soft" onClick={() => navigate('puzzles')}>
                Solve <ArrowRight size={16} />
              </Button>
            </div>
          </>
        ) : (
          <div className="android-empty">
            <Target size={26} aria-hidden="true" />
            <strong>No puzzle loaded</strong>
            <p className="muted small">The puzzle library could not be loaded. Check the app assets.</p>
          </div>
        )}
      </Card>

      <section className="android-section">
        <div className="android-section-head">
          <div>
            <h2>Recent games</h2>
            <p className="muted small">Your local history and saved reviews.</p>
          </div>
          <Button variant="ghost" size="sm" onClick={() => navigate('history')}>
            View all
          </Button>
        </div>
        {recent.length === 0 ? (
          <div className="android-empty">
            <Play size={26} aria-hidden="true" />
            <strong>No games yet</strong>
            <p className="muted small">Finish a game and it will appear here with your rating change.</p>
          </div>
        ) : (
          <div className="android-recent-list">
            {recent.map((game) => (
              <button
                key={game.id}
                type="button"
                className="android-recent-item"
                onClick={() => openReviewFor(game)}
              >
                <Badge tone={game.result === 'win' ? 'green' : game.result === 'loss' ? 'red' : 'amber'}>
                  {game.result}
                </Badge>
                <span className="android-recent-main">
                  <strong>
                    {game.mode === 'ai' ? `Computer · ${game.difficulty ?? '—'}` : 'Local game'}
                  </strong>
                  <small>
                    {game.moves.length} moves · {formatDate(game.date)}
                  </small>
                </span>
                <ArrowRight size={17} aria-hidden="true" />
              </button>
            ))}
          </div>
        )}
      </section>

      <section className="android-section">
        <div className="android-section-head">
          <div>
            <h2>Achievements</h2>
            <p className="muted small">Badges earned as you play and solve puzzles.</p>
          </div>
          <Button variant="ghost" size="sm" onClick={() => navigate('achievements')}>
            All
          </Button>
        </div>
        {unlocked.length === 0 ? (
          <div className="android-empty">
            <Trophy size={26} aria-hidden="true" />
            <strong>No achievements yet</strong>
            <p className="muted small">Play a game or solve a puzzle to earn your first badge.</p>
          </div>
        ) : (
          <div className="android-achievement-chips">
            {unlocked.map((achievement) => (
              <div key={achievement.id} className="android-achievement-chip" title={achievement.description}>
                <span>{achievement.icon}</span>
                <strong>{achievement.title}</strong>
              </div>
            ))}
          </div>
        )}
      </section>

      <section className="android-section">
        <div className="android-section-head">
          <div>
            <h2>Quick start</h2>
            <p className="muted small">Jump back into training.</p>
          </div>
        </div>
        <div className="android-quick-grid">
          <button type="button" onClick={() => navigate('lessons')}>
            <span className="android-quick-icon">
              <Lightbulb size={19} />
            </span>
            <span>
              <strong>Lessons</strong>
              <small>Chess principles, offline</small>
            </span>
            <ArrowRight size={17} />
          </button>
          <button type="button" onClick={() => navigate('puzzles')}>
            <span className="android-quick-icon">
              <Target size={19} />
            </span>
            <span>
              <strong>Puzzles</strong>
              <small>Daily practice and library</small>
            </span>
            <ArrowRight size={17} />
          </button>
        </div>
      </section>
    </div>
  );
}