import type { Profile } from '../types';

export function expectedScore(playerRating: number, opponentRating: number): number {
  return 1 / (1 + Math.pow(10, (opponentRating - playerRating) / 400));
}

export function ratingChange(playerRating: number, opponentRating: number, score: 0 | 0.5 | 1, k = 32): number {
  return Math.round(k * (score - expectedScore(playerRating, opponentRating)));
}

export function newRating(
  profile: Profile,
  opts: { opponentRating: number; score: 0 | 0.5 | 1; difficulty?: keyof Profile['byLevel'] },
): { profile: Profile; change: number } {
  const change = ratingChange(profile.rating, opts.opponentRating, opts.score);
  const rating = Math.max(100, profile.rating + change);
  const history = [
    ...profile.ratingHistory,
    { date: Date.now(), rating, games: profile.gamesPlayed + 1 },
  ].slice(-200);
  const byLevel = opts.difficulty
    ? {
        ...profile.byLevel,
        [opts.difficulty]: {
          ...profile.byLevel[opts.difficulty],
          games: profile.byLevel[opts.difficulty].games + 1,
          wins: profile.byLevel[opts.difficulty].wins + (opts.score === 1 ? 1 : 0),
          losses: profile.byLevel[opts.difficulty].losses + (opts.score === 0 ? 1 : 0),
          draws: profile.byLevel[opts.difficulty].draws + (opts.score === 0.5 ? 1 : 0),
        },
      }
    : profile.byLevel;

  const next: Profile = {
    ...profile,
    rating,
    ratingHistory: history,
    gamesPlayed: profile.gamesPlayed + 1,
    wins: profile.wins + (opts.score === 1 ? 1 : 0),
    losses: profile.losses + (opts.score === 0 ? 1 : 0),
    draws: profile.draws + (opts.score === 0.5 ? 1 : 0),
    byLevel,
  };
  return { profile: next, change: rating - profile.rating };
}

export function winPercent(evalCp: number): number {
  const cp = Math.max(-1200, Math.min(1200, evalCp));
  return 50 + 50 * (2 / (1 + Math.exp(-0.00368208 * cp)) - 1);
}

export function accuracyFromLoss(avgLossCp: number): number {
  // Documented estimate: each 100 cp of average centipawn loss costs ~15 accuracy points.
  return Math.max(0, Math.min(100, 100 - avgLossCp * 0.15));
}
