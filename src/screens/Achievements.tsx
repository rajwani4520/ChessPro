import { Trophy } from 'lucide-react';
import { ACHIEVEMENTS } from '../core/achievements';
import { useApp } from '../core/store';
import { AchievementIcon, Card, Badge } from '../components/UI';

export default function Achievements() {
  const { profile } = useApp();
  const unlocked = new Set(profile.achievements);

  return (
    <div className="page">
      <header className="page-head">
        <div>
          <h1>Achievements</h1>
          <p className="muted">
            {profile.achievements.length} of {ACHIEVEMENTS.length} unlocked. Badges are earned locally as you play and solve puzzles.
          </p>
        </div>
        <Badge tone="green">
          <Trophy size={14} /> {profile.achievements.length}
        </Badge>
      </header>

      <div className="achievement-grid pages">
        {ACHIEVEMENTS.map((a) => {
          const isUnlocked = unlocked.has(a.id);
          return (
            <Card key={a.id} className={`achievement-card ${isUnlocked ? 'unlocked' : 'locked'}`}>
              <div className="achievement-icon">
                <AchievementIcon icon={a.icon} />
              </div>
              <h3>{a.title}</h3>
              <p className="muted small">{a.description}</p>
              {isUnlocked ? <Badge tone="green">Unlocked</Badge> : <Badge tone="neutral">Locked</Badge>}
            </Card>
          );
        })}
      </div>
    </div>
  );
}
