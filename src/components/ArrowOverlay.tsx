export type ChessArrow = {
  from: string;
  to: string;
  color?: 'played' | 'best' | 'alternative' | 'mistake' | 'tactical';
  /** Optional review-specific styling; omitted values keep the original look. */
  width?: number;
  dash?: string;
  opacity?: number;
};

const COLORS: Record<NonNullable<ChessArrow['color']>, string> = {
  played: '#9aa4ab',
  best: '#4ade80',
  alternative: '#60a5fa',
  mistake: '#ef4444',
  tactical: '#fbbf24',
};

function point(square: string, orientation: 'white' | 'black'): { x: number; y: number } {
  const file = square.charCodeAt(0) - 97;
  const rank = Number(square[1]) - 1;
  const x = orientation === 'white' ? file : 7 - file;
  const y = orientation === 'white' ? 7 - rank : rank;
  return { x: (x + 0.5) / 8 * 100, y: (y + 0.5) / 8 * 100 };
}

export function ArrowOverlay({
  arrows,
  orientation = 'white',
}: {
  arrows: ChessArrow[];
  orientation?: 'white' | 'black';
}) {
  return (
    <svg className="board-arrows" viewBox="0 0 100 100" preserveAspectRatio="none" aria-hidden="true">
      {arrows.map((arrow, index) => {
        if (arrow.from === arrow.to) return null;
        const start = point(arrow.from, orientation);
        const end = point(arrow.to, orientation);
        const dx = end.x - start.x;
        const dy = end.y - start.y;
        const length = Math.hypot(dx, dy);
        if (length < 0.5) return null;
        const ux = dx / length;
        const uy = dy / length;
        const head = 5.5;
        const half = 2.7;
        const baseX = end.x - ux * head;
        const baseY = end.y - uy * head;
        const left = { x: baseX - uy * half, y: baseY + ux * half };
        const right = { x: baseX + uy * half, y: baseY - ux * half };
        const color = COLORS[arrow.color ?? 'played'];
        const opacity = arrow.opacity ?? 0.92;
        return (
          <g key={`${arrow.from}-${arrow.to}-${index}`}>
            <line
              x1={start.x}
              y1={start.y}
              x2={baseX}
              y2={baseY}
              stroke={color}
              strokeWidth={arrow.width ?? 1.7}
              strokeDasharray={arrow.dash}
              strokeLinecap="round"
              opacity={opacity}
            />
            <polygon
              points={`${end.x},${end.y} ${left.x},${left.y} ${right.x},${right.y}`}
              fill={color}
              opacity={arrow.opacity ?? 0.95}
            />
          </g>
        );
      })}
    </svg>
  );
}