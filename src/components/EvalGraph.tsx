export type EvalPoint = { cp: number; mate: number | null; ply?: number };

export function EvalGraph({ data, height = 140 }: { data: EvalPoint[]; height?: number }) {
  const w = 600;
  const h = height;
  const pad = 8;
  const vals = data.map((d) => (d.mate !== null ? (d.mate > 0 ? 900 : -900) : d.cp));
  const max = Math.max(300, ...vals, 0);
  const min = Math.min(-300, ...vals, 0);
  const span = Math.max(1, max - min);
  const x = (i: number) => (data.length <= 1 ? w / 2 : pad + (i / (data.length - 1)) * (w - pad * 2));
  const y = (v: number) => h - pad - ((v - min) / span) * (h - pad * 2);
  const points = data.map((d, i) => `${x(i)},${y(d.mate !== null ? (d.mate > 0 ? 900 : -900) : d.cp)}`).join(' ');
  const zero = y(0);
  return (
    <div className="eval-graph">
      <svg viewBox={`0 0 ${w} ${h}`} preserveAspectRatio="none" role="img" aria-label="Evaluation graph">
        <line x1={pad} x2={w - pad} y1={zero} y2={zero} className="eval-zero" />
        <polyline points={points} className="eval-line" />
        {data.length > 0 && (
          <circle cx={x(data.length - 1)} cy={y(vals[data.length - 1])} r="3.5" className="eval-dot" />
        )}
      </svg>
      <div className="eval-axis">
        <span>{Math.round(max)}</span>
        <span>0</span>
        <span>{Math.round(min)}</span>
      </div>
    </div>
  );
}
