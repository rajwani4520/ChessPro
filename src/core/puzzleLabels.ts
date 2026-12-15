import type { Puzzle, PuzzleCategory, PuzzleLevel } from '../types';

export const CATEGORY_LABELS: Record<PuzzleCategory, string> = {
  'mate-1': 'Mate in 1',
  'mate-2': 'Mate in 2',
  'mate-3': 'Mate in 3',
  forks: 'Forks',
  pins: 'Pins',
  skewers: 'Skewers',
  discovered: 'Discovered attacks',
  'double-attacks': 'Double attacks',
  deflection: 'Deflection',
  attraction: 'Attraction',
  'back-rank': 'Back-rank mate',
  'double-check': 'Double check',
  sacrifice: 'Sacrifice',
  clearance: 'Clearance',
  interference: 'Interference',
  'quiet-move': 'Quiet move',
  'trapped-piece': 'Trapped piece',
  endgame: 'Endgame',
};

export const LEVEL_LABELS: Record<PuzzleLevel, string> = {
  beginner: 'Beginner',
  easy: 'Easy',
  intermediate: 'Intermediate',
  advanced: 'Advanced',
  expert: 'Expert',
  master: 'Master',
};

export function categoryLabel(category: PuzzleCategory): string {
  return CATEGORY_LABELS[category] ?? category;
}

export function levelLabel(level: PuzzleLevel): string {
  return LEVEL_LABELS[level] ?? level;
}

export function puzzleTheme(puzzle: Puzzle): string {
  return puzzle.themes[0] ?? puzzle.category;
}