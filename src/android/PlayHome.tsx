import { useMemo, useState } from 'react';
import {
  ArrowRight,
  Clock3,
  Play,
  RotateCcw,
  Shuffle,
  Star,
  Trophy,
  X,
} from 'lucide-react';
import { BOTS, botsForDifficulty, getBot } from '../core/bots';
import { DIFFICULTIES, DIFFICULTY_ORDER } from '../core/engine';
import type { Difficulty } from '../types';
import { useApp } from '../core/store';
import { Button, Card, Badge, EmptyState } from '../components/UI';
import PlayGame from '../screens/Play';
import chessProLogo from '../assets/chesspro-logo.png';

type StartOptions = {
  difficulty: Difficulty;
  botId: string;
  color: 'white' | 'black' | 'random';
  minutes: number;
};

const DEFAULT_MINUTES = 10;

export default function PlayHome({
  onGameActive,
}: {
  onGameActive?: (active: boolean) => void;
} = {}) {
  const { settings, profile, current, history, clearCurrent } = useApp();
  const [playing, setPlaying] = useState(false);
  const [playMode, setPlayMode] = useState<'new' | 'resume'>('new');
  const [playKey, setPlayKey] = useState(0);
  const [difficulty, setDifficulty] = useState<Difficulty>(settings.defaultDifficulty);
  const [botId, setBotId] = useState(() => botsForDifficulty(settings.defaultDifficulty)[0]?.id ?? BOTS[0].id);
  const [color, setColor] = useState<'white' | 'black' | 'random'>('white');
  const [minutes, setMinutes] = useState(DEFAULT_MINUTES);
  const [startOpen, setStartOpen] = useState(false);
  const [pending, setPending] = useState<{
    mode: 'new' | 'resume';
    options: StartOptions;
  } | null>(null);

  const activeBot = getBot(botId) ?? BOTS[0];
  const previous = useMemo(
    () => [...history].reverse().find((game) => game.mode === 'ai' && game.botId) ?? null,
    [history],
  );

  const selectDifficulty = (next: Difficulty) => {
    setDifficulty(next);
    setBotId(botsForDifficulty(next)[0]?.id ?? BOTS[0].id);
  };

  const selectBot = (bot: (typeof BOTS)[number]) => {
    setBotId(bot.id);
    setDifficulty(bot.difficulty);
  };

  const beginNew = (options: StartOptions) => {
    clearCurrent();
    setDifficulty(options.difficulty);
    setBotId(options.botId);
    setColor(options.color);
    setMinutes(options.minutes);
    setPlayMode('new');
    setPlayKey((key) => key + 1);
    setPlaying(true);
  };

  const openNew = (options: StartOptions) => {
    setPending({ mode: 'new', options });
    setStartOpen(true);
  };

  const openResume = () => {
    if (!current) return;
    const minutes = Math.max(
      1,
      Math.round((current.clockWhiteMs ?? settings.defaultClock * 1000) / 60000),
    );
    setPending({
      mode: 'resume',
      options: {
        difficulty: current.difficulty ?? settings.defaultDifficulty,
        botId: current.botId ?? botsForDifficulty(settings.defaultDifficulty)[0]?.id ?? BOTS[0].id,
        color:
          current.mode === 'ai' && current.playerColor !== 'both'
            ? (current.playerColor as 'white' | 'black')
            : 'random',
        minutes,
      },
    });
    setStartOpen(true);
  };

  const confirmStart = () => {
    if (!pending) return;
    if (pending.mode === 'new') {
      beginNew(pending.options);
    } else {
      setPlayMode('resume');
      setPlayKey((key) => key + 1);
      setPlaying(true);
    }
    setStartOpen(false);
    setPending(null);
  };

  const startSelected = () => openNew({ difficulty, botId, color, minutes });

  const cancelStart = () => {
    setStartOpen(false);
    setPending(null);
  };

  if (playing) {
    return (
      <PlayGame
        key={playKey}
        initialDifficulty={playMode === 'new' ? difficulty : undefined}
        initialBotId={playMode === 'new' ? botId : undefined}
        initialColor={playMode === 'new' ? color : undefined}
        initialMinutes={playMode === 'new' ? minutes : undefined}
        autoStart
        androidExperience
        logo={chessProLogo}
        onGameActive={onGameActive}
        onHome={() => setPlaying(false)}
      />
    );
  }

  return (
    <div className="page android-play-home">
      <header className="page-head">
        <div>
          <img className="play-home-logo" src={chessProLogo} alt="ChessPro" />
          <h1>Play</h1>
          <p className="muted">
            {profile.rating} rating · {profile.gamesPlayed} games ·{' '}
            {profile.gamesPlayed > 0 ? Math.round((profile.wins / profile.gamesPlayed) * 100) : 0}% win rate
          </p>
        </div>
        <Badge tone="green">
          <Star size={14} /> {profile.rating}
        </Badge>
      </header>

      <section className="play-home-hero">
        <Card className="play-home-hero-card">
          <span className="play-home-kicker">
            <Play size={15} /> Play vs Computer
          </span>
          <h2>Choose your opponent</h2>
          <p>
            Start with the selected bot, colour and clock. An unfinished game is kept and can be
            resumed.
          </p>
          <div className="play-home-hero-summary">
            <span>
              <strong>{activeBot.name}</strong> · {DIFFICULTIES[difficulty].label}
            </span>
            <span>{color === 'random' ? 'Random colour' : color}</span>
            <span>{minutes} minutes</span>
          </div>
          <Button variant="green" onClick={startSelected}>
            Start Game <ArrowRight size={16} />
          </Button>
        </Card>

        <Card className="play-home-profile-card">
          <div className="play-home-rating">
            <strong>{profile.rating}</strong>
            <span>Rating</span>
          </div>
          <div className="play-home-mini-stats">
            <span>{profile.gamesPlayed} games</span>
            <span>{profile.wins} wins</span>
            <span>{profile.losses} losses</span>
          </div>
          <div className="play-home-previous">
            <span className="play-home-label">
              <Trophy size={14} /> Previous opponent
            </span>
            {previous ? (
              <>
                <strong>{previous.botName ?? getBot(previous.botId ?? '')?.name ?? 'Computer'}</strong>
                <small>
                  {previous.botName ?? getBot(previous.botId ?? '')?.difficulty ?? 'AI'} ·{' '}
                  {previous.result === 'win' ? 'Win' : previous.result === 'loss' ? 'Loss' : 'Draw'} ·{' '}
                  {new Date(previous.date).toLocaleDateString()}
                </small>
              </>
            ) : (
              <p className="muted small">No AI game finished yet.</p>
            )}
          </div>
        </Card>
      </section>

      <div className="play-home-grid">
        <Card className="play-home-resume">
          <div className="play-home-card-head">
            <h2>{current ? 'Unfinished game' : 'No unfinished game'}</h2>
            {current && <Badge tone="amber">Resume available</Badge>}
          </div>
          {current ? (
            <>
              <div className="play-home-resume-main">
                <span className="play-home-bot-avatar">
                  {current.mode === 'ai' ? getBot(current.botId ?? '')?.avatar ?? '🤖' : '👥'}
                </span>
                <div>
                  <strong>
                    {current.mode === 'ai'
                      ? current.botName ?? getBot(current.botId ?? '')?.name ?? 'Computer'
                      : 'Local two-player'}
                  </strong>
                  <p className="muted small">
                    {current.mode === 'ai'
                      ? `${DIFFICULTIES[current.difficulty ?? settings.defaultDifficulty].label} · ${
                          current.playerColor === 'black' ? 'Black' : current.playerColor === 'white' ? 'White' : 'Split'
                        }`
                      : 'Same device, take turns'}
                  </p>
                </div>
              </div>
              <p className="muted small">
                {current.moves.length} moves ·{' '}
                {String(Math.floor((current.clockWhiteMs ?? 0) / 60000)).padStart(2, '0')}:
                {String(Math.floor(((current.clockWhiteMs ?? 0) % 60000) / 1000)).padStart(2, '0')} left
                for White
              </p>
              <div className="play-home-actions">
                <Button onClick={openResume}>
                  <Play size={16} /> Resume game
                </Button>
                <Button
                  variant="soft"
                  onClick={() => openNew({ difficulty, botId, color, minutes })}
                >
                  <RotateCcw size={16} /> New Game
                </Button>
              </div>
            </>
          ) : (
            <EmptyState icon="♟" title="Start a new game">
              Choose an opponent and colour below, or start the match above.
            </EmptyState>
          )}
        </Card>

        <Card className="play-home-opponent">
          <div className="play-home-card-head">
            <h2>Selected opponent</h2>
            <Badge tone="blue">{DIFFICULTIES[difficulty].label}</Badge>
          </div>
          <div className="play-home-selected-bot">
            <span className="play-home-bot-avatar large">{activeBot.avatar}</span>
            <div>
              <strong>{activeBot.name}</strong>
              <p className="muted small">
                {activeBot.eloMin}–{activeBot.eloMax} Elo · {activeBot.style}
              </p>
            </div>
          </div>
          <div className="play-home-selection">
            <span>Your colour</span>
            <strong>{color === 'random' ? 'Random' : color === 'white' ? 'White' : 'Black'}</strong>
            <span>Time</span>
            <strong>{minutes} minutes</strong>
          </div>
          <div className="play-home-previous">
            <span className="play-home-label">
              <Trophy size={14} /> Last AI game
            </span>
            {previous ? (
              <>
                <strong>{previous.botName ?? 'Computer'}</strong>
                <small>
                  {previous.result === 'win' ? 'Win' : previous.result === 'loss' ? 'Loss' : 'Draw'} ·{' '}
                  {previous.moves.length} moves
                </small>
              </>
            ) : (
              <p className="muted small">No finished AI game yet.</p>
            )}
          </div>
        </Card>
      </div>

      <Card className="play-home-setup">
        <div className="play-home-setup-head">
          <div>
            <h2>Play against computer</h2>
            <p className="muted">Choose a difficulty and opponent, then start.</p>
          </div>
          <Badge tone="green">
            <Clock3 size={14} /> {minutes} min
          </Badge>
        </div>

        <div className="play-home-difficulties" role="group" aria-label="Difficulty">
          {DIFFICULTY_ORDER.map((level) => {
            const config = DIFFICULTIES[level];
            const bot = botsForDifficulty(level)[0];
            return (
              <button
                key={level}
                type="button"
                className={`play-home-difficulty${difficulty === level ? ' is-selected' : ''}`}
                onClick={() => selectDifficulty(level)}
                aria-pressed={difficulty === level}
              >
                <strong>{config.label}</strong>
                <span>
                  Skill {config.skill} · depth {config.depth}
                </span>
                <small>{bot ? `${bot.eloMin}–${bot.eloMax} Elo` : '—'}</small>
              </button>
            );
          })}
        </div>

        <div className="play-home-bots" role="group" aria-label="Opponent">
          {BOTS.map((bot) => (
            <button
              key={bot.id}
              type="button"
              className={`play-home-bot${botId === bot.id ? ' is-selected' : ''}`}
              onClick={() => selectBot(bot)}
              aria-pressed={botId === bot.id}
            >
              <span className="play-home-bot-avatar">{bot.avatar}</span>
              <span className="play-home-bot-copy">
                <strong>{bot.name}</strong>
                <small>
                  {bot.eloMin}–{bot.eloMax} · {DIFFICULTIES[bot.difficulty].label}
                </small>
              </span>
              <ArrowRight size={15} className="play-home-bot-arrow" />
            </button>
          ))}
        </div>

        <div className="play-home-options">
          <div className="play-home-colors" role="group" aria-label="Your colour">
            {(['white', 'black', 'random'] as const).map((option) => (
              <button
                key={option}
                type="button"
                className={color === option ? 'is-selected' : ''}
                onClick={() => setColor(option)}
                aria-pressed={color === option}
              >
                {option === 'random' ? <Shuffle size={15} /> : null}
                {option === 'white' ? 'White' : option === 'black' ? 'Black' : 'Random'}
              </button>
            ))}
          </div>
          <label className="play-home-clock">
            <span>Clock</span>
            <select value={minutes} onChange={(event) => setMinutes(Number(event.target.value))}>
              {[5, 10, 15, 30].map((value) => (
                <option key={value} value={value}>
                  {value} min
                </option>
              ))}
            </select>
          </label>
          <div className="play-home-start">
            <div>
              <strong>{activeBot.name}</strong>
              <small>
                {DIFFICULTIES[difficulty].label} · {color === 'random' ? 'Random colour' : color}
              </small>
            </div>
            <Button variant="green" onClick={startSelected}>
              Start Game <ArrowRight size={16} />
            </Button>
          </div>
        </div>
      </Card>

      <p className="play-home-footnote muted small">
        <Star size={14} /> Rating and history update when a game finishes. Unfinished games are kept
        and can be resumed.
      </p>

      {startOpen && pending && (
        <div
          className="play-home-start-overlay"
          role="dialog"
          aria-modal="true"
          aria-labelledby="play-start-title"
        >
          <div className="play-start-card">
            <button
              type="button"
              className="play-start-close"
              onClick={cancelStart}
              aria-label="Close start dialog"
            >
              <X size={20} />
            </button>
            <img className="play-start-logo" src={chessProLogo} alt="ChessPro" />
            <p className="play-start-kicker">
              {pending.mode === 'resume' ? 'Resume match' : 'Match start'}
            </p>
            <h2 id="play-start-title">
              {pending.mode === 'resume' ? 'Resume your match' : 'Ready to play'}
            </h2>

            <div className="play-start-opponent">
              <span className="play-home-bot-avatar large">
                {pending.mode === 'resume'
                  ? current?.mode === 'ai'
                    ? getBot(current.botId ?? '')?.avatar ?? '🤖'
                    : '👥'
                  : activeBot.avatar}
              </span>
              <div>
                <strong>
                  {pending.mode === 'resume'
                    ? current?.mode === 'ai'
                      ? current.botName ?? getBot(current.botId ?? '')?.name ?? 'Computer'
                      : 'Local two-player'
                    : activeBot.name}
                </strong>
                <p className="muted small">
                  {pending.mode === 'resume'
                    ? current?.mode === 'ai'
                      ? `${DIFFICULTIES[current.difficulty ?? settings.defaultDifficulty].label} · ${
                          current.playerColor === 'black'
                            ? 'Black'
                            : current.playerColor === 'white'
                              ? 'White'
                              : 'Split'
                        }`
                      : 'Same device, take turns'
                    : `${DIFFICULTIES[difficulty].label} · ${activeBot.eloMin}–${activeBot.eloMax} Elo`}
                </p>
              </div>
            </div>

            <div className="play-start-grid">
              <div>
                <span>Opponent</span>
                <strong>
                  {pending.mode === 'resume'
                    ? current?.mode === 'ai'
                      ? current.botName ?? 'Computer'
                      : 'Second player'
                    : activeBot.name}
                </strong>
              </div>
              <div>
                <span>Difficulty</span>
                <strong>
                  {pending.mode === 'resume'
                    ? current?.difficulty
                      ? DIFFICULTIES[current.difficulty].label
                      : DIFFICULTIES[settings.defaultDifficulty].label
                    : DIFFICULTIES[difficulty].label}
                </strong>
              </div>
              <div>
                <span>Your colour</span>
                <strong>
                  {pending.mode === 'resume'
                    ? current?.mode === 'ai'
                      ? current.playerColor === 'both'
                        ? 'Both'
                        : current.playerColor === 'black'
                          ? 'Black'
                          : 'White'
                      : 'Both'
                    : color === 'random'
                      ? 'Random'
                      : color}
                </strong>
              </div>
              <div>
                <span>Time control</span>
                <strong>{pending.mode === 'resume' ? `${pending.options.minutes} minutes` : `${minutes} minutes`}</strong>
              </div>
              <div>
                <span>Mode</span>
                <strong>{pending.mode === 'resume' ? (current?.mode === 'ai' ? 'Player vs Computer' : 'Local two-player') : 'Player vs Computer'}</strong>
              </div>
              <div>
                <span>Moves</span>
                <strong>{pending.mode === 'resume' ? current?.moves.length ?? 0 : 0}</strong>
              </div>
            </div>

            {pending.mode === 'new' && current && (
              <p className="play-start-warning">
                Starting a new game discards the unfinished game ({current.moves.length} moves).
                Finished games are always saved.
              </p>
            )}

            <div className="play-start-actions">
              <Button variant="ghost" onClick={cancelStart}>
                Back
              </Button>
              <Button variant="green" onClick={confirmStart}>
                {pending.mode === 'resume'
                  ? 'Resume game'
                  : current
                    ? 'Discard &amp; start'
                    : 'Start game'}{' '}
                <ArrowRight size={16} />
              </Button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}