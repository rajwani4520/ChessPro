import type { Settings } from '../types';

export const DEFAULT_SETTINGS: Settings = {
  theme: 'dark',
  boardColor: 'green',
  pieceStyle: 'classic',
  interfaceScale: 1,
  animations: true,
  reducedMotion: false,
  defaultDifficulty: 'medium',
  defaultClock: 600,
  moveConfirmation: false,
  showLegalIndicators: true,
  boardOrientation: 'white',
  puzzleOrientation: 'solver',
  analysisDepth: 16,
  engineThreads: 2,
  engineHashMb: 128,
  analysisLines: 3,
  masterVolume: 80,
  sfxVolume: 70,
  musicVolume: 20,
  musicEnabled: true,
  mute: false,
  streamerMode: false,
  performanceProfile: 'balanced',
  showCheckIndicator: true,
  confirmReset: true,
  onboardingCompleted: false,
  onboardingDifficulty: 'easy',
};

const KEY = 'chesspro.settings.v1';

export function loadSettings(): Settings {
  try {
    const raw = localStorage.getItem(KEY);
    if (!raw) return { ...DEFAULT_SETTINGS };
    const parsed = JSON.parse(raw) as Partial<Settings>;
    return { ...DEFAULT_SETTINGS, ...parsed };
  } catch {
    return { ...DEFAULT_SETTINGS };
  }
}

export function saveSettings(settings: Settings): boolean {
  try {
    localStorage.setItem(KEY, JSON.stringify(settings));
    return true;
  } catch {
    return false;
  }
}

export function effectiveTheme(mode: Settings['theme']): 'dark' | 'light' {
  if (mode !== 'system') return mode;
  return window.matchMedia?.('(prefers-color-scheme: light)').matches ? 'light' : 'dark';
}

export function applyTheme(mode: Settings['theme']): void {
  const theme = effectiveTheme(mode);
  document.documentElement.dataset.theme = theme;
  const meta = document.querySelector('meta[name="theme-color"]');
  if (meta) meta.setAttribute('content', theme === 'dark' ? '#0d1110' : '#f4f6f2');
}

export function clampVolume(value: number): number {
  return Math.min(100, Math.max(0, Math.round(value)));
}

export const PERFORMANCE_PRESETS: Record<Settings['performanceProfile'], { label: string; engineDepthCap: number; hashMb: number; threads: number }> = {
  battery: { label: 'Battery Saver', engineDepthCap: 14, hashMb: 32, threads: 1 },
  balanced: { label: 'Balanced', engineDepthCap: 20, hashMb: 128, threads: 2 },
  performance: { label: 'Performance', engineDepthCap: 26, hashMb: 256, threads: 4 },
};
