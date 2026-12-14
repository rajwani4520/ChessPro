import { useState } from 'react';
import { Crown, Database, Lock, Sparkles } from 'lucide-react';
import type { Difficulty } from '../types';
import { useApp } from '../core/store';
import { Button, Card, Badge } from './UI';

const OPTIONS: { id: 'beginner' | 'intermediate' | 'advanced'; label: string; description: string; difficulty: Difficulty }[] = [
  { id: 'beginner', label: 'Beginner', description: 'Very Easy opponent and relaxed games', difficulty: 'very-easy' },
  { id: 'intermediate', label: 'Intermediate', description: 'Medium opponent and standard clocks', difficulty: 'medium' },
  { id: 'advanced', label: 'Advanced', description: 'Expert-level opponent and deeper analysis', difficulty: 'master' },
];

export default function Onboarding() {
  const { settings, updateSettings } = useApp();
  const [selected, setSelected] = useState<'beginner' | 'intermediate' | 'advanced'>('beginner');

  function finish() {
    const choice = OPTIONS.find((option) => option.id === selected) ?? OPTIONS[0];
    updateSettings({
      onboardingCompleted: true,
      onboardingDifficulty: choice.difficulty,
      defaultDifficulty: choice.difficulty,
    });
  }

  return (
    <div className="onboarding-overlay" role="dialog" aria-modal="true" aria-label="Welcome to ChessPro">
      <Card className="onboarding-card">
        <div className="onboarding-art" aria-hidden="true">
          <Crown size={54} />
        </div>
        <Badge tone="green">
          <Sparkles size={14} /> Offline-first · No account
        </Badge>
        <h1>Welcome to ChessPro</h1>
        <p className="muted">Your chess journey starts here. Play. Learn. Improve.</p>
        <p className="muted small">
          ChessPro bundles a local engine, puzzles, lessons, openings and game review. Everything works with the
          internet disconnected, and no account or sign-in is required.
        </p>

        <div className="onboarding-difficulties">
          {OPTIONS.map((option) => (
            <button
              key={option.id}
              type="button"
              className={selected === option.id ? 'selected' : ''}
              onClick={() => setSelected(option.id)}
            >
              <strong>{option.label}</strong>
              <span className="muted small">{option.description}</span>
            </button>
          ))}
        </div>

        <div className="storage-note" style={{ justifyContent: 'flex-start', textAlign: 'left' }}>
          <Database size={18} />
          <span className="small">
            Your progress, ratings, games and settings are stored privately on this device.
          </span>
        </div>
        <div className="storage-note" style={{ justifyContent: 'flex-start', textAlign: 'left', marginTop: '0.5rem' }}>
          <Lock size={18} />
          <span className="small">No account, no ads, no telemetry and no cloud service.</span>
        </div>

        <div className="side-actions" style={{ justifyContent: 'center', marginTop: '1rem' }}>
          <Button variant="green" size="lg" onClick={finish}>
            <Crown size={18} /> Continue to ChessPro
          </Button>
        </div>
        <p className="onboarding-credit">ChessPro – Created by RW GAMER</p>
      </Card>
    </div>
  );
}