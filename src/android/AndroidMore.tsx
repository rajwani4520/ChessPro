import {
  ArrowRight,
  BarChart3,
  Crown,
  Github,
  History as HistoryIcon,
  Info,
  Lightbulb,
  Settings as SettingsIcon,
  Sparkles,
  Trophy,
} from 'lucide-react';
import { Card } from '../components/UI';
import type { AppScreen } from '../types';
import { MORE_ITEMS } from './navigation';

function MoreIcon({ name }: { name: string }) {
  switch (name) {
    case 'lessons':
      return <Lightbulb size={22} aria-hidden="true" />;
    case 'openings':
      return <Sparkles size={22} aria-hidden="true" />;
    case 'history':
      return <HistoryIcon size={22} aria-hidden="true" />;
    case 'statistics':
      return <BarChart3 size={22} aria-hidden="true" />;
    case 'achievements':
      return <Trophy size={22} aria-hidden="true" />;
    case 'settings':
      return <SettingsIcon size={22} aria-hidden="true" />;
    case 'about':
      return <Info size={22} aria-hidden="true" />;
    default:
      return <Info size={22} aria-hidden="true" />;
  }
}

export default function AndroidMore({ onSelect }: { onSelect: (screen: AppScreen) => void }) {
  return (
    <div className="android-more-page">
      <header className="android-more-head">
        <div>
          <p className="android-eyebrow">ChessPro</p>
          <h1>More</h1>
          <p className="muted">Everything else, organized in one place.</p>
        </div>
        <div className="android-more-badge">
          <Crown size={18} /> 1.2.2
        </div>
      </header>

      <Card className="android-creator-card">
        <div className="android-creator-top">
          <span className="android-creator-mark">
            <Crown size={24} />
          </span>
          <div>
            <p className="android-eyebrow">Created by</p>
            <h2>RW GAMER</h2>
            <p className="muted small">ChessPro – Created by RW GAMER</p>
          </div>
        </div>
        <div className="android-creator-links">
          <a href="https://github.com/rajwani4520/ChessPro" target="_blank" rel="noreferrer">
            <Github size={18} /> GitHub — ChessPro Repository
          </a>
        </div>
      </Card>

      <div className="android-more-grid">
        {MORE_ITEMS.map((item) => (
          <Card
            key={item.screen}
            className="android-more-card"
            onClick={() => onSelect(item.screen)}
            ariaLabel={item.label}
          >
            <span className="android-more-icon">
              <MoreIcon name={item.icon} />
            </span>
            <strong>{item.label}</strong>
            <span className="muted small">{item.description}</span>
            <ArrowRight size={17} aria-hidden="true" />
          </Card>
        ))}
      </div>

      <p className="android-more-foot">
        ChessPro 1.2.2 · Offline-first · No account · No ads
      </p>
    </div>
  );
}