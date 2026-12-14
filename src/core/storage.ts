import type { GameRecord, Profile, Review } from '../types';

export const PROFILE_KEY = 'chesspro.profile.v1';
export const HISTORY_KEY = 'chesspro.history.v1';
export const REVIEWS_KEY = 'chesspro.reviews.v1';
export const CURRENT_KEY = 'chesspro.current.v1';
export const PUZZLE_KEY = 'chesspro.puzzles.v1';
export const SCHEMA_VERSION = 1;

export function readJSON<T>(key: string, fallback: T): T {
  try {
    const raw = localStorage.getItem(key);
    if (!raw) return fallback;
    return JSON.parse(raw) as T;
  } catch {
    return fallback;
  }
}

export function writeJSON<T>(key: string, value: T): boolean {
  try {
    localStorage.setItem(key, JSON.stringify(value));
    return true;
  } catch (err) {
    console.warn('ChessPro storage write failed', key, err);
    return false;
  }
}

export function removeKey(key: string): void {
  try {
    localStorage.removeItem(key);
  } catch {
    /* ignore */
  }
}

export function emptyProfile(): Profile {
  return {
    rating: 1200,
    ratingHistory: [],
    gamesPlayed: 0,
    wins: 0,
    losses: 0,
    draws: 0,
    byLevel: {
      'very-easy': { games: 0, wins: 0, losses: 0, draws: 0 },
      easy: { games: 0, wins: 0, losses: 0, draws: 0 },
      casual: { games: 0, wins: 0, losses: 0, draws: 0 },
      medium: { games: 0, wins: 0, losses: 0, draws: 0 },
      advanced: { games: 0, wins: 0, losses: 0, draws: 0 },
      expert: { games: 0, wins: 0, losses: 0, draws: 0 },
      master: { games: 0, wins: 0, losses: 0, draws: 0 },
    },
    achievements: [],
    puzzleAttempted: 0,
    puzzleSolved: 0,
    puzzleStreak: 0,
    bestPuzzleStreak: 0,
    puzzleByCategory: {},
    reviewsSaved: 0,
    createdAt: Date.now(),
  };
}

export function loadProfile(): Profile {
  const p = readJSON<Profile | null>(PROFILE_KEY, null);
  if (!p || typeof p !== 'object') return emptyProfile();
  const base = emptyProfile();
  return {
    ...base,
    ...p,
    byLevel: { ...base.byLevel, ...(p.byLevel ?? {}) },
    ratingHistory: Array.isArray(p.ratingHistory) ? p.ratingHistory : [],
    puzzleByCategory: p.puzzleByCategory ?? {},
  };
}

export function saveProfile(profile: Profile): boolean {
  return writeJSON(PROFILE_KEY, profile);
}

export function loadHistory(): GameRecord[] {
  const list = readJSON<GameRecord[]>(HISTORY_KEY, []);
  return Array.isArray(list) ? list.filter((g) => g && g.id && g.pgn) : [];
}

export function saveHistory(history: GameRecord[]): boolean {
  return writeJSON(HISTORY_KEY, history.slice(0, 500));
}

export function loadReviews(): Review[] {
  const list = readJSON<Review[]>(REVIEWS_KEY, []);
  return Array.isArray(list) ? list : [];
}

export function saveReviews(reviews: Review[]): boolean {
  return writeJSON(REVIEWS_KEY, reviews.slice(0, 200));
}

export function loadCurrentGame(): GameRecord | null {
  const g = readJSON<GameRecord | null>(CURRENT_KEY, null);
  return g?.id ? g : null;
}

export function saveCurrentGame(game: GameRecord | null): boolean {
  if (!game) return removeKey(CURRENT_KEY), true;
  return writeJSON(CURRENT_KEY, game);
}

export function loadPuzzleProgress() {
  return readJSON<Record<string, unknown>>(PUZZLE_KEY, {});
}

export function savePuzzleProgress(value: Record<string, unknown>): boolean {
  return writeJSON(PUZZLE_KEY, value);
}

export function exportAllData(): string {
  return JSON.stringify(
    {
      app: 'chesspro',
      schemaVersion: SCHEMA_VERSION,
      exportedAt: new Date().toISOString(),
      profile: loadProfile(),
      history: loadHistory(),
      reviews: loadReviews(),
      current: loadCurrentGame(),
      puzzles: loadPuzzleProgress(),
      settings: JSON.parse(localStorage.getItem('chesspro.settings.v1') ?? '{}'),
    },
    null,
    2,
  );
}

export function importAllData(json: string): { ok: boolean; error?: string; counts?: Record<string, number> } {
  try {
    const parsed = JSON.parse(json) as Record<string, unknown>;
    if (!parsed || parsed.app !== 'chesspro') return { ok: false, error: 'This file is not a ChessPro data export.' };
    if (typeof parsed.schemaVersion !== 'number') return { ok: false, error: 'Missing schema version.' };
    const profile = parsed.profile as Profile | undefined;
    const history = parsed.history as GameRecord[] | undefined;
    const reviews = parsed.reviews as Review[] | undefined;
    if (!profile || !Array.isArray(history) || !Array.isArray(reviews)) {
      return { ok: false, error: 'The export is missing profile, history or reviews.' };
    }
    saveProfile({ ...emptyProfile(), ...profile });
    saveHistory(history);
    saveReviews(reviews);
    if (parsed.puzzles && typeof parsed.puzzles === 'object') {
      localStorage.setItem(PUZZLE_KEY, JSON.stringify(parsed.puzzles));
    }
    if (parsed.current && typeof parsed.current === 'object' && (parsed.current as { id?: string }).id) {
      localStorage.setItem(CURRENT_KEY, JSON.stringify(parsed.current));
    }
    if (parsed.settings && typeof parsed.settings === 'object') {
      localStorage.setItem('chesspro.settings.v1', JSON.stringify(parsed.settings));
    }
    return { ok: true, counts: { games: history.length, reviews: reviews.length } };
  } catch {
    return { ok: false, error: 'The file could not be read. It may be corrupted or not JSON.' };
  }
}

export function clearAllData(): void {
  [PROFILE_KEY, HISTORY_KEY, REVIEWS_KEY, CURRENT_KEY, PUZZLE_KEY].forEach(removeKey);
}

export function clearCache(): void {
  const keys = Object.keys(localStorage).filter(
    (key) => key.startsWith('chesspro.cache') || key.startsWith('cache.'),
  );
  keys.forEach((key) => localStorage.removeItem(key));
}

export function storageInfo(): {
  mode: string;
  profileGames: number;
  history: number;
  reviews: number;
  puzzlesSolved: number;
  current: boolean;
} {
  return {
    mode: 'localStorage (persistent per install/profile)',
    profileGames: loadProfile().gamesPlayed,
    history: loadHistory().length,
    reviews: loadReviews().length,
    puzzlesSolved: Number(loadPuzzleProgress().solved ?? 0),
    current: Boolean(loadCurrentGame()),
  };
}
