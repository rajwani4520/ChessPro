import type { AppScreen } from '../types';

export type MobileTabId = 'home' | 'play' | 'puzzles' | 'review' | 'more';

export type MobileTab = {
  id: MobileTabId;
  label: string;
  screen?: AppScreen;
};

export const MOBILE_NAV: MobileTab[] = [
  { id: 'home', label: 'Home', screen: 'dashboard' },
  { id: 'play', label: 'Play', screen: 'play' },
  { id: 'puzzles', label: 'Puzzles', screen: 'puzzles' },
  { id: 'review', label: 'Review', screen: 'review' },
  { id: 'more', label: 'More' },
];

export type MoreItem = {
  screen: AppScreen;
  label: string;
  description: string;
  icon: string;
};

export const MORE_ITEMS: MoreItem[] = [
  { screen: 'lessons', label: 'Lessons', description: 'Chess principles and interactive lessons', icon: 'lessons' },
  { screen: 'openings', label: 'Openings', description: 'Explore starting lines and moves', icon: 'openings' },
  { screen: 'history', label: 'History', description: 'Review your saved games', icon: 'history' },
  { screen: 'statistics', label: 'Statistics', description: 'Rating, results and progress', icon: 'statistics' },
  { screen: 'achievements', label: 'Achievements', description: 'Badges earned locally', icon: 'achievements' },
  { screen: 'settings', label: 'Settings', description: 'Appearance, sound and gameplay', icon: 'settings' },
  { screen: 'about', label: 'About & Credits', description: 'Creator, links and licences', icon: 'about' },
];

export const MORE_SCREENS: AppScreen[] = MORE_ITEMS.map((item) => item.screen);

export function isMoreScreen(screen: AppScreen): boolean {
  return MORE_SCREENS.includes(screen);
}

export function isAndroidPlatform(native: boolean, platform: string): boolean {
  if (native && platform === 'android') return true;
  // Local development preview only: ?android-shell=1 renders the Android shell
  // inside the desktop build so its responsive layout can be inspected.
  if (
    import.meta.env.DEV &&
    typeof window !== 'undefined' &&
    new URLSearchParams(window.location.search).has('android-shell')
  ) {
    return true;
  }
  return false;
}