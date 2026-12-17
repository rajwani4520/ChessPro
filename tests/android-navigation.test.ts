import { describe, expect, it } from 'vitest';
import {
  MOBILE_NAV,
  MORE_ITEMS,
  isAndroidPlatform,
  isMoreScreen,
} from '../src/android/navigation';

describe('Android mobile navigation', () => {
  it('has exactly five bottom destinations', () => {
    expect(MOBILE_NAV).toHaveLength(5);
    expect(MOBILE_NAV.map((tab) => tab.id)).toEqual([
      'home',
      'play',
      'puzzles',
      'review',
      'more',
    ]);
  });

  it('exposes every existing feature in More', () => {
    const screens = MORE_ITEMS.map((item) => item.screen);
    expect(screens).toEqual(
      expect.arrayContaining([
        'lessons',
        'openings',
        'history',
        'statistics',
        'achievements',
        'settings',
        'about',
      ]),
    );
    expect(MORE_ITEMS).toHaveLength(7);
  });

  it('treats only More destinations as More screens', () => {
    expect(isMoreScreen('lessons')).toBe(true);
    expect(isMoreScreen('openings')).toBe(true);
    expect(isMoreScreen('history')).toBe(true);
    expect(isMoreScreen('statistics')).toBe(true);
    expect(isMoreScreen('achievements')).toBe(true);
    expect(isMoreScreen('settings')).toBe(true);
    expect(isMoreScreen('about')).toBe(true);
    expect(isMoreScreen('dashboard')).toBe(false);
    expect(isMoreScreen('play')).toBe(false);
    expect(isMoreScreen('puzzles')).toBe(false);
    expect(isMoreScreen('review')).toBe(false);
  });

  it('detects Android only on a native Android platform', () => {
    expect(isAndroidPlatform(true, 'android')).toBe(true);
    expect(isAndroidPlatform(true, 'ios')).toBe(false);
    expect(isAndroidPlatform(false, 'android')).toBe(false);
    expect(isAndroidPlatform(false, 'web')).toBe(false);
  });
});