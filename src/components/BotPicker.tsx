import { useEffect, useState } from 'react';
import { Bot, Target, Trophy } from 'lucide-react';
import type { BotProfile } from '../types';
import { BOTS, botElo } from '../core/bots';
import { DIFFICULTIES } from '../core/engine';
import { Button, Badge, Card } from './UI';
import { Modal } from './Modal';

type Props = {
  open: boolean;
  onClose: () => void;
  onSelect: (bot: BotProfile) => void;
  selectedId?: string;
};

export default function BotPicker({ open, onClose, onSelect, selectedId }: Props) {
  const [profileId, setProfileId] = useState<string | null>(null);
  const profile = profileId ? BOTS.find((bot) => bot.id === profileId) ?? null : null;

  useEffect(() => {
    if (open) setProfileId(null);
  }, [open]);

  return (
    <Modal
      open={open}
      onClose={onClose}
      title="Choose an opponent"
      description="Original ChessPro characters with different strengths, styles and personalities."
      size="lg"
    >
      {profile ? (
        <div className="bot-profile-page">
          <div className="bot-profile-hero" style={{ '--bot-accent': profile.accent } as React.CSSProperties}>
            <div className="bot-avatar large">{profile.avatar}</div>
            <div>
              <Badge tone="green">
                <Trophy size={14} /> {profile.eloMin}–{profile.eloMax} Elo
              </Badge>
              <h2>{profile.name}</h2>
              <p className="muted">
                {DIFFICULTIES[profile.difficulty].label} · {profile.style}
              </p>
            </div>
          </div>

          <div className="bot-profile-grid">
            <Card>
              <h3>Personality</h3>
              <p>{profile.personality}.</p>
              <p className="muted small">{profile.bio}</p>
            </Card>
            <Card>
              <h3>Introduction</h3>
              <p>“{profile.intro}”</p>
              <div className="kv">
                <span>Playing style</span>
                <strong>{profile.style}</strong>
              </div>
              <div className="kv">
                <span>Difficulty</span>
                <strong>{DIFFICULTIES[profile.difficulty].label}</strong>
              </div>
            </Card>
          </div>

          <div className="bot-traits">
            {profile.characteristics.map((trait) => (
              <Badge key={trait} tone="neutral">
                {trait}
              </Badge>
            ))}
          </div>

          <div className="side-actions">
            <Button variant="green" onClick={() => onSelect(profile)}>
              <Bot size={17} /> Play with {profile.name}
            </Button>
            <Button variant="ghost" onClick={() => setProfileId(null)}>
              Back to opponents
            </Button>
          </div>
        </div>
      ) : (
        <div className="bot-grid">
          {BOTS.map((bot) => {
            const selected = bot.id === selectedId;
            return (
              <button
                key={bot.id}
                className={`bot-card ${selected ? 'selected' : ''}`}
                onClick={() => setProfileId(bot.id)}
                style={{ '--bot-accent': bot.accent } as React.CSSProperties}
              >
                <span className="bot-avatar">{bot.avatar}</span>
                <span className="bot-card-main">
                  <strong>{bot.name}</strong>
                  <span className="muted small">
                    {bot.eloMin}–{bot.eloMax} · {DIFFICULTIES[bot.difficulty].label}
                  </span>
                  <span className="muted small">{bot.style}</span>
                </span>
                {selected && (
                  <Badge tone="green">
                    <Target size={13} /> Selected
                  </Badge>
                )}
              </button>
            );
          })}
        </div>
      )}
    </Modal>
  );
}