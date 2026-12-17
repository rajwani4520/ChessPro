import type { GameRecord } from '../types';

export function mergeGameHistory(history: GameRecord[], game: GameRecord): GameRecord[] {
  return [game, ...history.filter((entry) => entry.id !== game.id)].slice(0, 500);
}
