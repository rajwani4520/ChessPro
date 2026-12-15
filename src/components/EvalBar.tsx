import { normalizeEval, type EvalInput } from '../core/eval';

export function EvalBar({
  value,
  busy = false,
  orientation = 'vertical',
}: {
  value: EvalInput | null;
  busy?: boolean;
  orientation?: 'vertical' | 'horizontal';
}) {
  const eval_ = normalizeEval(value);
  const horizontal = orientation === 'horizontal';
  const white = `${(eval_.whiteShare * 100).toFixed(3)}%`;
  const black = `${((1 - eval_.whiteShare) * 100).toFixed(3)}%`;
  const label = busy && !value ? 'Analyzing…' : eval_.label;
  const ariaLabel =
    eval_.mate !== null
      ? `${eval_.mate > 0 ? 'White mates in' : 'Black mates in'} ${Math.abs(eval_.mate)}`
      : `Evaluation ${eval_.label}`;

  return (
    <div
      className={`eval-bar eval-bar-${orientation}`}
      role="img"
      aria-label={`${ariaLabel}${busy ? ', updating' : ''}`}
    >
      <div className={`eval-bar-track eval-bar-track-${orientation}`}>
        <div
          className={`eval-bar-fill eval-bar-white ${horizontal ? 'horizontal' : 'vertical'}`}
          style={horizontal ? { width: white } : { height: white }}
        />
        <div
          className={`eval-bar-fill eval-bar-black ${horizontal ? 'horizontal' : 'vertical'}`}
          style={horizontal ? { width: black } : { height: black }}
        />
        <div className="eval-bar-zero" />
        {!horizontal && <span className="eval-bar-label">{label}</span>}
      </div>
      {horizontal && <span className="eval-bar-caption">{label}</span>}
    </div>
  );
}