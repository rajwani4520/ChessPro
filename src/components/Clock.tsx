export function formatTime(ms: number): string {
  const clamped = Math.max(0, ms);
  const totalSec = Math.floor(clamped / 1000);
  const m = Math.floor(totalSec / 60);
  const s = totalSec % 60;
  return `${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`;
}

export function formatTimeMs(ms: number): string {
  const clamped = Math.max(0, ms);
  const totalSec = Math.floor(clamped / 1000);
  const m = Math.floor(totalSec / 60);
  const s = totalSec % 60;
  const t = Math.floor((clamped % 1000) / 100);
  return `${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}.${t}`;
}

export function Clock({
  whiteMs,
  blackMs,
  active,
  running,
  compact = false,
}: {
  whiteMs: number;
  blackMs: number;
  active: 'w' | 'b';
  running: boolean;
  compact?: boolean;
}) {
  return (
    <div className={`clock-clock ${compact ? 'compact' : ''}`}>
      <div className={`clock-face ${active === 'w' ? 'active' : ''}`}>
        <span className="clock-label">White</span>
        <span className="clock-time">{formatTimeMs(whiteMs)}</span>
      </div>
      <div className={`clock-face ${active === 'b' ? 'active' : ''}`}>
        <span className="clock-label">Black</span>
        <span className="clock-time">{formatTimeMs(blackMs)}</span>
      </div>
      {!running && <span className="clock-paused">Paused</span>}
    </div>
  );
}
