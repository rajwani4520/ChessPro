import { formatTimeMs } from './Clock';

export type PlayerChipProps = {
  name: string;
  avatar: string;
  color: 'white' | 'black';
  timeMs: number;
  state: 'active' | 'waiting' | 'paused' | 'over';
  lowTime?: boolean;
};

export function PlayerChip({ name, avatar, color, timeMs, state, lowTime = false }: PlayerChipProps) {
  const timeLabel = formatTimeMs(timeMs);
  return (
    <div
      className={`player-chip ${color} ${state === 'active' ? 'active' : ''} ${lowTime ? 'low' : ''} ${state === 'over' ? 'finished' : ''}`}
      aria-label={`${name}, ${color === 'white' ? 'white' : 'black'}, ${timeLabel}`}
    >
      <span className="player-avatar" aria-hidden="true">
        {avatar}
      </span>
      <span className="player-meta">
        <span className="player-name">{name}</span>
        <span className="player-sub">
          {color === 'white' ? 'White' : 'Black'}
          {state === 'active' ? ' · to move' : ''}
          {state === 'paused' ? ' · paused' : ''}
          {state === 'over' ? ' · game over' : ''}
        </span>
      </span>
      <span className={`player-clock ${state === 'active' ? 'active' : ''}`}>{timeLabel}</span>
    </div>
  );
}