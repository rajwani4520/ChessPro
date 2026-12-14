import type { Settings } from '../types';

/**
 * Sound event → WAV file mapping.
 *
 * Every file lives in public/audio and is served by the dev server / Electron
 * / Capacitor bundle, so the whole sound system works offline.
 */
const SFX: Record<string, string> = {
  move: 'move',
  capture: 'capture',
  check: 'check',
  checkmate: 'checkmate',
  castling: 'castling',
  promotion: 'promotion',
  start: 'start',
  end: 'end',
  victory: 'victory',
  draw: 'draw',
  ui: 'ui',
  click: 'click',
  navigation: 'navigation',
  'puzzle-success': 'puzzle-success',
  'puzzle-failure': 'puzzle-failure',
  'puzzle-complete': 'puzzle-complete',
  notification: 'notification',
  achievement: 'achievement',
};

/**
 * Graceful fallback when a WAV is missing/unreadable (e.g. an old build that
 * shipped without a new asset). Never falls back to a celebratory sound for a
 * failure event.
 */
const FALLBACK: Record<string, string> = {
  click: 'ui',
  navigation: 'ui',
  'puzzle-failure': 'ui',
  'puzzle-complete': 'puzzle-success',
  notification: 'ui',
  achievement: 'victory',
};

const MAX_PER_SOUND = 3;
const MAX_TOTAL_ELEMENTS = 24;
const UI_DEDUPE_MS = 70;

/** file name -> playable elements. A new element is created only when one is free. */
const pools = new Map<string, HTMLAudioElement[]>();
const warmups = new Map<string, HTMLAudioElement>();
const missingFiles = new Set<string>();
const lastPlayed = new Map<string, number>();
let music: HTMLAudioElement | null = null;
let musicOn = false;
let preloaded = false;

function urlFor(name: string): string | null {
  const file = SFX[name] ?? name;
  const url = `audio/${file}.wav`;
  if (missingFiles.has(url)) {
    const fallback = FALLBACK[file];
    if (fallback && fallback !== file) {
      const fbUrl = `audio/${SFX[fallback] ?? fallback}.wav`;
      if (!missingFiles.has(fbUrl)) return fbUrl;
    }
    return null;
  }
  return url;
}

function preloadAudio(url: string): HTMLAudioElement {
  const a = new Audio();
  a.preload = 'auto';
  a.src = url;
  a.addEventListener(
    'error',
    () => {
      missingFiles.add(url);
    },
    { once: true },
  );
  warmups.set(url, a);
  return a;
}

/** Warm every known asset once. Failures are cached and never retried per event. */
export function preloadSounds(): void {
  if (preloaded) return;
  preloaded = true;
  for (const file of Object.values(SFX)) {
    const url = `audio/${file}.wav`;
    if (missingFiles.has(url)) continue;
    try {
      preloadAudio(url);
    } catch {
      missingFiles.add(url);
    }
  }
}

function totalElements(): number {
  let n = 0;
  for (const list of pools.values()) n += list.length;
  return n;
}

function acquire(url: string): HTMLAudioElement | null {
  // Prefer a warmed element (already loading from the initial preload pass).
  const warm = warmups.get(url);
  if (warm && warm.paused) {
    warmups.delete(url);
    const list = pools.get(url) ?? [];
    list.push(warm);
    pools.set(url, list);
    return warm;
  }

  const list = pools.get(url) ?? [];
  // Reuse only a finished element; never steal one that is still playing.
  const free = list.find((a) => a.paused);
  if (free) return free;

  if (list.length >= MAX_PER_SOUND) return null;
  if (totalElements() >= MAX_TOTAL_ELEMENTS) return null;
  const a = new Audio();
  a.preload = 'auto';
  a.src = url;
  a.addEventListener(
    'error',
    () => {
      missingFiles.add(url);
    },
    { once: true },
  );
  list.push(a);
  pools.set(url, list);
  return a;
}

export function playSfx(name: string, settings: Settings): void {
  if (settings.mute || settings.masterVolume <= 0 || settings.sfxVolume <= 0) return;
  if (!preloaded) preloadSounds();

  const now = Date.now();
  if ((name === 'ui' || name === 'click') && now - (lastPlayed.get(name) ?? 0) < UI_DEDUPE_MS) {
    return; // rapid clicks should not machine-gun the same tick
  }
  lastPlayed.set(name, now);

  const url = urlFor(name);
  if (!url) return; // missing asset and no usable fallback: stay silent

  const audio = acquire(url);
  if (!audio) return; // all slots for this sound busy: drop instead of overlapping

  audio.volume = (settings.masterVolume / 100) * (settings.sfxVolume / 100);
  void audio.play().catch(() => {
    /* Autoplay policy: the first user gesture unlocks audio; retries work later. */
  });
}

export function setMusic(settings: Settings, enabled: boolean): void {
  const shouldPlay =
    enabled && !settings.mute && settings.masterVolume > 0 && settings.musicVolume > 0;
  musicOn = shouldPlay;

  if (!music) {
    if (!shouldPlay) return;
    music = new Audio();
    music.src = 'audio/ambient.wav';
    music.loop = true;
    music.preload = 'auto';
    music.addEventListener(
      'error',
      () => {
        missingFiles.add('audio/ambient.wav');
        music = null;
        musicOn = false;
      },
      { once: true },
    );
  }

  music.volume = (settings.masterVolume / 100) * (settings.musicVolume / 100);

  if (shouldPlay) {
    if (music.paused) {
      void music.play().catch(() => {
        /* wait for a user gesture; the next settings change or toggle retries */
      });
    }
  } else {
    music.pause();
    music.currentTime = 0;
  }
}

export function syncMusic(settings: Settings): void {
  setMusic(settings, musicOn);
}

export function stopMusic(): void {
  if (music) {
    music.pause();
    music.currentTime = 0;
  }
  musicOn = false;
}

export function isMusicPlaying(): boolean {
  return musicOn && Boolean(music && !music.paused);
}