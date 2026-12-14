import type { Settings } from '../types';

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
  'puzzle-success': 'puzzle-success',
};

const pool: HTMLAudioElement[] = [];
let music: HTMLAudioElement | null = null;
let musicOn = false;

function make(url: string): HTMLAudioElement {
  const a = new Audio(url);
  preloadAudio(url);
  return a;
}

function preloadAudio(url: string) {
  // Warm the browser cache without blocking UI.
  const a = new Audio(url);
  void a.preload;
}

function next(): HTMLAudioElement {
  const free = pool.find((a) => a.paused);
  if (free) return free;
  if (pool.length < 6) {
    const a = make(`audio/${SFX.move ?? 'move'}.wav`);
    pool.push(a);
    return a;
  }
  return pool[0];
}

export function playSfx(name: keyof typeof SFX | string, settings: Settings): void {
  if (settings.mute || settings.sfxVolume <= 0) return;
  const file = SFX[name] ?? name;
  const url = `audio/${file}.wav`;
  const a = next();
  a.src = url;
  a.volume = ((settings.masterVolume / 100) * (settings.sfxVolume / 100)) || 0;
  void a.play().catch(() => {
    /* autoplay restrictions are handled by the first interaction */
  });
}

export function setMusic(settings: Settings, enabled: boolean): void {
  musicOn = enabled && !settings.mute && settings.musicVolume > 0 && settings.masterVolume > 0;
  if (!musicOn) {
    if (music) {
      music.pause();
      music.currentTime = 0;
    }
    return;
  }
  if (!music) {
    music = new Audio('audio/ambient.wav');
    music.loop = true;
    music.preload = 'auto';
  }
  music.volume = (settings.masterVolume / 100) * (settings.musicVolume / 100);
  void music.play().catch(() => {
    music = null;
  });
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
