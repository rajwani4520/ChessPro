import { useId, type ReactNode } from 'react';
import {
  BookOpen,
  Brain,
  Clock,
  Crown,
  Flag,
  LucideIcon,
  Medal,
  Puzzle as PuzzleIcon,
  Search,
  Target,
  TrendingUp,
  Trophy,
  Zap,
} from 'lucide-react';

const EMPTY_ICONS: Record<string, LucideIcon> = {
  '🏁': Flag,
  '🧩': PuzzleIcon,
  '🔍': Search,
  '📚': BookOpen,
  '📈': TrendingUp,
  '🕘': Clock,
  '🏆': Trophy,
};

const ACHIEVEMENT_ICONS: Record<string, LucideIcon> = {
  '🏁': Flag,
  '💯': Target,
  '👑': Crown,
  '📈': TrendingUp,
  '🎯': Target,
  '🏅': Medal,
  '🧩': PuzzleIcon,
  '🧠': Brain,
  '🔥': Zap,
  '🔍': Search,
  '📚': BookOpen,
  '⚡': Zap,
};

export function Button({
  children,
  onClick,
  variant = 'primary',
  size = 'md',
  disabled,
  className = '',
  type = 'button',
  ariaLabel,
}: {
  children: ReactNode;
  onClick?: () => void;
  variant?: 'primary' | 'ghost' | 'danger' | 'soft' | 'green';
  size?: 'sm' | 'md' | 'lg';
  disabled?: boolean;
  className?: string;
  type?: 'button' | 'submit';
  ariaLabel?: string;
}) {
  return (
    <button
      type={type}
      className={`btn btn-${variant} btn-${size} ${className}`}
      onClick={onClick}
      disabled={disabled}
      aria-label={ariaLabel}
    >
      {children}
    </button>
  );
}

export function IconButton({
  label,
  children,
  onClick,
  disabled,
  className = '',
  title,
  type = 'button',
}: {
  label: string;
  children: ReactNode;
  onClick?: () => void;
  disabled?: boolean;
  className?: string;
  title?: string;
  type?: 'button' | 'submit';
}) {
  return (
    <button
      type={type}
      className={`icon-btn ${className}`}
      onClick={onClick}
      disabled={disabled}
      aria-label={label}
      title={title ?? label}
    >
      {children}
    </button>
  );
}

export function Card({
  children,
  className = '',
  onClick,
  ariaLabel,
}: {
  children: ReactNode;
  className?: string;
  onClick?: () => void;
  ariaLabel?: string;
}) {
  const clickable = Boolean(onClick);
  return (
    <div
      className={`card ${className}`}
      onClick={onClick}
      role={clickable ? 'button' : undefined}
      tabIndex={clickable ? 0 : undefined}
      aria-label={clickable ? ariaLabel : undefined}
      onKeyDown={
        clickable
          ? (event) => {
              if (event.key === 'Enter' || event.key === ' ') {
                event.preventDefault();
                onClick?.();
              }
            }
          : undefined
      }
    >
      {children}
    </div>
  );
}

export function Badge({ children, tone = 'neutral' }: { children: ReactNode; tone?: 'neutral' | 'green' | 'amber' | 'red' | 'blue' }) {
  return <span className={`badge badge-${tone}`}>{children}</span>;
}

export function EmptyState({ icon, title, children }: { icon: ReactNode; title: string; children?: ReactNode }) {
  const Icon = typeof icon === 'string' ? EMPTY_ICONS[icon] ?? Trophy : null;
  return (
    <div className="empty-state">
      <div className="empty-icon">{Icon ? <Icon size={26} aria-hidden="true" /> : icon}</div>
      <h3>{title}</h3>
      {children && <p>{children}</p>}
    </div>
  );
}

export function AchievementIcon({ icon, className = '' }: { icon: string; className?: string }) {
  const Icon = ACHIEVEMENT_ICONS[icon] ?? Trophy;
  return <Icon size={20} className={className} aria-hidden="true" />;
}

export function Toggle({
  label,
  description,
  checked,
  onChange,
  disabled,
}: {
  label: string;
  description?: string;
  checked: boolean;
  onChange: (v: boolean) => void;
  disabled?: boolean;
}) {
  const descriptionId = useId();
  return (
    <div className="setting-row">
      <div className="setting-text">
        <strong>{label}</strong>
        {description && (
          <span id={descriptionId}>
            {description}
          </span>
        )}
      </div>
      <button
        type="button"
        role="switch"
        aria-checked={checked}
        aria-label={label}
        aria-describedby={description ? descriptionId : undefined}
        className={`switch ${checked ? 'on' : ''}`}
        onClick={() => onChange(!checked)}
        disabled={disabled}
      >
        <span />
      </button>
    </div>
  );
}

export function Slider({
  label,
  value,
  onChange,
  min = 0,
  max = 100,
  step = 1,
  format,
}: {
  label: string;
  value: number;
  onChange: (v: number) => void;
  min?: number;
  max?: number;
  step?: number;
  format?: (v: number) => string;
}) {
  return (
    <div className="setting-row slider-row">
      <div className="setting-text">
        <strong>{label}</strong>
      </div>
      <div className="slider-wrap">
        <input
          type="range"
          min={min}
          max={max}
          step={step}
          value={value}
          onChange={(e) => onChange(Number(e.target.value))}
          aria-label={label}
          aria-valuetext={format ? format(value) : undefined}
        />
        <span className="slider-value">{format ? format(value) : value}</span>
      </div>
    </div>
  );
}

export function Select({
  label,
  value,
  onChange,
  options,
}: {
  label: string;
  value: string;
  onChange: (v: string) => void;
  options: { value: string; label: string }[];
}) {
  const labelId = useId();
  return (
    <div className="setting-row">
      <div className="setting-text">
        <strong id={labelId}>{label}</strong>
      </div>
      <select
        className="select"
        value={value}
        onChange={(e) => onChange(e.target.value)}
        aria-labelledby={labelId}
      >
        {options.map((o) => (
          <option key={o.value} value={o.value}>
            {o.label}
          </option>
        ))}
      </select>
    </div>
  );
}

export function ProgressRing({ value, size = 64, label }: { value: number; size?: number; label?: string }) {
  const r = 26;
  const c = 2 * Math.PI * r;
  const pct = Math.max(0, Math.min(100, value));
  return (
    <div
      className="progress-ring"
      style={{ width: size, height: size }}
      role="progressbar"
      aria-valuenow={Math.round(pct)}
      aria-valuemin={0}
      aria-valuemax={100}
      aria-label={label ?? `Progress ${Math.round(pct)}%`}
    >
      <svg viewBox="0 0 64 64" width={size} height={size} aria-hidden="true">
        <circle cx="32" cy="32" r={r} className="ring-bg" />
        <circle
          cx="32"
          cy="32"
          r={r}
          className="ring-fg"
          strokeDasharray={`${(pct / 100) * c} ${c}`}
          transform="rotate(-90 32 32)"
        />
      </svg>
      <div className="ring-label">{label ?? `${Math.round(pct)}%`}</div>
    </div>
  );
}

export function Divider() {
  return <div className="divider" role="separator" />;
}