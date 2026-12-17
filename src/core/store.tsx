import type { ReactNode } from 'react';
import { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import type {
  AppScreen,
  GameRecord,
  Profile,
  PuzzleProgress,
  Review,
  Settings,
} from '../types';
import {
  emptyProfile,
  exportAllData,
  importAllData,
  loadCurrentGame,
  loadHistory,
  loadProfile,
  loadReviews,
  saveCurrentGame,
  saveHistory,
  saveProfile,
  saveReviews,
} from './storage';
import { applyTheme, DEFAULT_SETTINGS, loadSettings, saveSettings } from './settings';
import { newRating } from './elo';
import { mergeGameHistory } from './history';
import { unlockAchievements, unlockSwiftHands } from './achievements';

const EMPTY_PUZZLES: PuzzleProgress = {
  attempted: 0,
  solved: 0,
  streak: 0,
  bestStreak: 0,
  byCategory: {},
  solvedIds: [],
  favorites: [],
  history: [],
};

type Store = {
  settings: Settings;
  profile: Profile;
  history: GameRecord[];
  reviews: Review[];
  current: GameRecord | null;
  reviewGame: GameRecord | null;
  screen: AppScreen;
  puzzles: PuzzleProgress;
  navigate: (screen: AppScreen) => void;
  updateSettings: (patch: Partial<Settings>) => void;
  resetSettings: () => void;
  removeGame: (id: string) => void;
  clearHistory: () => void;
  startGame: (game: GameRecord) => void;
  persistCurrent: (game: GameRecord) => void;
  finishGame: (game: GameRecord, opts: { opponentRating: number; score: 0 | 0.5 | 1; difficulty?: keyof Profile['byLevel']; rate?: boolean }) => void;
  clearCurrent: () => void;
  openReviewFor: (game: GameRecord) => void;
  clearReviewGame: () => void;
  addReview: (review: Review) => void;
  replaceReview: (review: Review) => void;
  deleteReview: (id: string) => void;
  recordPuzzle: (id: string, category: string, solved: boolean) => void;
  toggleFavorite: (id: string) => void;
  resetAllData: () => void;
  importData: (json: string) => { ok: boolean; error?: string; counts?: Record<string, number> };
  exportData: () => string;
};

const Ctx = createContext<Store | null>(null);

export function AppProvider({ children }: { children: ReactNode }) {
  const [settings, setSettingsState] = useState<Settings>(() => loadSettings());
  const [profile, setProfile] = useState<Profile>(() => loadProfile());
  const [history, setHistory] = useState<GameRecord[]>(() => loadHistory());
  const [reviews, setReviews] = useState<Review[]>(() => loadReviews());
  const [current, setCurrent] = useState<GameRecord | null>(() => loadCurrentGame());
  const [reviewGame, setReviewGame] = useState<GameRecord | null>(null);
  const [screen, setScreen] = useState<AppScreen>('dashboard');
  const [puzzles, setPuzzles] = useState<PuzzleProgress>(() => {
    const raw = localStorage.getItem('chesspro.puzzles.v1');
    if (!raw) return EMPTY_PUZZLES;
    try {
      const parsed = JSON.parse(raw) as Partial<PuzzleProgress>;
      return {
        ...EMPTY_PUZZLES,
        ...parsed,
        byCategory: parsed.byCategory ?? {},
        favorites: parsed.favorites ?? [],
        history: parsed.history ?? [],
      };
    } catch {
      return EMPTY_PUZZLES;
    }
  });

  useEffect(() => {
    saveSettings(settings);
    applyTheme(settings.theme);
  }, [settings]);

  useEffect(() => {
    saveProfile(profile);
  }, [profile]);

  useEffect(() => {
    saveHistory(history);
  }, [history]);

  useEffect(() => {
    saveReviews(reviews);
  }, [reviews]);

  useEffect(() => {
    saveCurrentGame(current);
  }, [current]);

  useEffect(() => {
    localStorage.setItem('chesspro.puzzles.v1', JSON.stringify(puzzles));
  }, [puzzles]);

  const navigate = useCallback((next: AppScreen) => setScreen(next), []);

  const updateSettings = useCallback((patch: Partial<Settings>) => {
    setSettingsState((prev) => ({ ...prev, ...patch }));
  }, []);

  const resetSettings = useCallback(() => {
    setSettingsState(DEFAULT_SETTINGS);
  }, []);

  const removeGame = useCallback((id: string) => {
    setHistory((prev) => prev.filter((g) => g.id !== id));
  }, []);

  const clearHistory = useCallback(() => setHistory([]), []);

  const startGame = useCallback((game: GameRecord) => {
    setCurrent(game);
    setScreen('play');
  }, []);

  const persistCurrent = useCallback((game: GameRecord) => {
    setCurrent(game);
  }, []);

  const finishGame = useCallback(
    (game: GameRecord, opts: { opponentRating: number; score: 0 | 0.5 | 1; difficulty?: keyof Profile['byLevel']; rate?: boolean }) => {
      let nextProfile = profile;
      if (opts.rate !== false) {
        const { profile: rated } = newRating(profile, opts);
        nextProfile = unlockSwiftHands(unlockAchievements(rated), game.durationSec);
      }
      setProfile(nextProfile);
      setHistory((prev) => mergeGameHistory(prev, game));
      setCurrent(null);
    },
    [profile],
  );

  const clearCurrent = useCallback(() => setCurrent(null), []);

  const openReviewFor = useCallback((game: GameRecord) => {
    setReviewGame(game);
    setScreen('review');
  }, []);

  const clearReviewGame = useCallback(() => setReviewGame(null), []);

  const addReview = useCallback((review: Review) => {
    setReviews((prev) => [review, ...prev].slice(0, 200));
    setProfile((prev) => unlockAchievements({ ...prev, reviewsSaved: prev.reviewsSaved + 1 }));
  }, []);

  const deleteReview = useCallback((id: string) => {
    setReviews((prev) => prev.filter((r) => r.id !== id));
  }, []);

  const replaceReview = useCallback((review: Review) => {
    setReviews((prev) => prev.map((r) => (r.id === review.id ? review : r)));
  }, []);

  const recordPuzzle = useCallback(
    (id: string, category: string, solved: boolean) => {
      const already = puzzles.solvedIds.includes(id);
      if (solved && already) return;
      if (!solved && already) return;
      const streak = solved ? puzzles.streak + 1 : 0;
      const byCategory = {
        ...puzzles.byCategory,
        [category]: {
          attempted: (puzzles.byCategory[category]?.attempted ?? 0) + 1,
          solved: (puzzles.byCategory[category]?.solved ?? 0) + (solved && !already ? 1 : 0),
        },
      };
      setPuzzles((prev) => ({
        attempted: prev.attempted + 1,
        solved: prev.solved + (solved && !already ? 1 : 0),
        streak,
        bestStreak: Math.max(prev.bestStreak, streak),
        byCategory,
        solvedIds: solved && !already ? [...prev.solvedIds, id] : prev.solvedIds,
        favorites: prev.favorites,
        history:
          solved && !already
            ? [...prev.history, { id, date: Date.now(), category, solved: true }].slice(-300)
            : prev.history,
      }));
      setProfile((prev) =>
        unlockAchievements({
          ...prev,
          puzzleAttempted: prev.puzzleAttempted + 1,
          puzzleSolved: prev.puzzleSolved + (solved && !already ? 1 : 0),
          puzzleStreak: streak,
          bestPuzzleStreak: Math.max(prev.bestPuzzleStreak, streak),
          puzzleByCategory: byCategory,
        }),
      );
    },
    [puzzles],
  );

  const toggleFavorite = useCallback((id: string) => {
    setPuzzles((prev) => ({
      ...prev,
      favorites: prev.favorites.includes(id)
        ? prev.favorites.filter((favoriteId) => favoriteId !== id)
        : [...prev.favorites, id],
    }));
  }, []);

  const resetAllData = useCallback(() => {
    setProfile(emptyProfile());
    setHistory([]);
    setReviews([]);
    setCurrent(null);
    setPuzzles(EMPTY_PUZZLES);
    localStorage.removeItem('chesspro.puzzles.v1');
  }, []);

  const importData = useCallback((json: string) => {
    const result = importAllData(json);
    if (result.ok) {
      setProfile(loadProfile());
      setHistory(loadHistory());
      setReviews(loadReviews());
      setCurrent(loadCurrentGame());
      setSettingsState(loadSettings());
    }
    return result;
  }, []);

  const exportData = useCallback(() => exportAllData(), []);

  const value = useMemo<Store>(
    () => ({
      settings,
      profile,
      history,
      reviews,
      current,
      reviewGame,
      screen,
      puzzles,
      navigate,
      updateSettings,
      resetSettings,
      removeGame,
      clearHistory,
      startGame,
      persistCurrent,
      finishGame,
      clearCurrent,
      openReviewFor,
      clearReviewGame,
      addReview,
      replaceReview,
      deleteReview,
      recordPuzzle,
      toggleFavorite,
      resetAllData,
      importData,
      exportData,
    }),
    [
      settings,
      profile,
      history,
      reviews,
      current,
      reviewGame,
      screen,
      puzzles,
      navigate,
      updateSettings,
      resetSettings,
      removeGame,
      clearHistory,
      startGame,
      persistCurrent,
      finishGame,
      clearCurrent,
      openReviewFor,
      clearReviewGame,
      addReview,
      replaceReview,
      deleteReview,
      recordPuzzle,
      toggleFavorite,
      resetAllData,
      importData,
      exportData,
    ],
  );

  return <Ctx.Provider value={value}>{children}</Ctx.Provider>;
}

export function useApp(): Store {
  const ctx = useContext(Ctx);
  if (!ctx) throw new Error('useApp must be used inside AppProvider');
  return ctx;
}
