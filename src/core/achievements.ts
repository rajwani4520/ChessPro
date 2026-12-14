import type { Profile } from '../types';

export type Achievement = {
  id: string;
  title: string;
  description: string;
  icon: string;
  secret?: boolean;
};

export const ACHIEVEMENTS: Achievement[] = [
  { id: 'first-game', title: 'First Steps', description: 'Complete your first game.', icon: '🏁' },
  { id: 'centurion', title: 'Centurion', description: 'Play 10 games.', icon: '💯' },
  { id: 'legend', title: 'Chess Legend', description: 'Play 50 games.', icon: '👑' },
  { id: 'riser', title: 'Rising Star', description: 'Reach a local rating of 1400.', icon: '📈' },
  { id: 'club', title: 'Club Player', description: 'Reach a local rating of 1600.', icon: '🎯' },
  { id: 'master', title: 'Master Mind', description: 'Reach a local rating of 1800.', icon: '🏅' },
  { id: 'puzzle-trainee', title: 'Puzzle Trainee', description: 'Solve 10 puzzles.', icon: '🧩' },
  { id: 'puzzle-expert', title: 'Puzzle Expert', description: 'Solve 50 puzzles.', icon: '🧠' },
  { id: 'streak-5', title: 'On a Roll', description: 'Solve 5 puzzles in a row.', icon: '🔥' },
  { id: 'reviewer', title: 'Reviewer', description: 'Save your first game review.', icon: '🔍' },
  { id: 'archivist', title: 'Archivist', description: 'Save 10 game reviews.', icon: '📚' },
  { id: 'swift', title: 'Swift Hands', description: 'Finish a game in under 3 minutes.', icon: '⚡' },
];

export function unlockAchievements(profile: Profile): Profile {
  if (profile.achievements.includes('first-game') && profile.gamesPlayed >= 1) {
    // no-op guard for readability
  }
  const earned = new Set(profile.achievements);
  const add = (id: string) => earned.add(id);

  if (profile.gamesPlayed >= 1) add('first-game');
  if (profile.gamesPlayed >= 10) add('centurion');
  if (profile.gamesPlayed >= 50) add('legend');
  if (profile.rating >= 1400) add('riser');
  if (profile.rating >= 1600) add('club');
  if (profile.rating >= 1800) add('master');
  if (profile.puzzleSolved >= 10) add('puzzle-trainee');
  if (profile.puzzleSolved >= 50) add('puzzle-expert');
  if (profile.bestPuzzleStreak >= 5) add('streak-5');
  if (profile.reviewsSaved >= 1) add('reviewer');
  if (profile.reviewsSaved >= 10) add('archivist');

  // Swift hands is evaluated by the game layer when a game ends; see recordGameMeta.
  const all = [...earned].filter((id) => ACHIEVEMENTS.some((a) => a.id === id));
  if (all.length !== profile.achievements.length) {
    return { ...profile, achievements: all };
  }
  return profile;
}

export function unlockSwiftHands(profile: Profile, durationSec: number): Profile {
  if (durationSec < 180 && profile.gamesPlayed >= 1) {
    return unlockAchievements({ ...profile, achievements: [...new Set([...profile.achievements, 'swift'])] });
  }
  return profile;
}
