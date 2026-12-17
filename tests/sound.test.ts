import { beforeEach, describe, expect, it, vi } from 'vitest';
import type { Settings } from '../src/types';

class FakeAudio {
  static instances: FakeAudio[] = [];
  src = '';
  preload = '';
  paused = true;
  volume = 1;
  loop = false;
  currentTime = 0;
  readyState = 4;
  private listeners = new Map<string, Array<() => void>>();
  play = vi.fn(() => {
    this.paused = false;
    return Promise.resolve();
  });
  pause = vi.fn(() => {
    this.paused = true;
  });
  addEventListener = vi.fn((type: string, fn: () => void) => {
    const list = this.listeners.get(type) ?? [];
    list.push(fn);
    this.listeners.set(type, list);
  });
  constructor() {
    FakeAudio.instances.push(this);
  }
  emitError() {
    for (const fn of this.listeners.get('error') ?? []) fn();
  }
}

const settings = (over: Partial<Settings> = {}): Settings =>
  ({
    masterVolume: 80,
    sfxVolume: 70,
    musicVolume: 20,
    mute: false,
    ...over,
  }) as Settings;

function played() {
  return FakeAudio.instances.filter((a) => a.play.mock.calls.length > 0);
}

async function loadSound() {
  vi.resetModules();
  FakeAudio.instances = [];
  vi.stubGlobal('Audio', FakeAudio);
  return await import('../src/core/sound');
}

beforeEach(() => {
  vi.restoreAllMocks();
});

describe('sound pool', () => {
  it('maps every requested event (and legacy alias) to its own WAV', async () => {
    const sound = await loadSound();
    const cases: [string, string][] = [
      ['move', 'audio/move.wav'],
      ['capture', 'audio/capture.wav'],
      ['check', 'audio/check.wav'],
      ['checkmate', 'audio/checkmate.wav'],
      ['castling', 'audio/castling.wav'],
      ['promotion', 'audio/promotion.wav'],
      ['start', 'audio/start.wav'],
      ['end', 'audio/end.wav'],
      ['victory', 'audio/victory.wav'],
      ['draw', 'audio/draw.wav'],
      ['ui', 'audio/ui.wav'],
      ['click', 'audio/click.wav'],
      ['navigation', 'audio/navigation.wav'],
      ['notification', 'audio/notification.wav'],
      ['achievement', 'audio/achievement.wav'],
      ['puzzle-success', 'audio/puzzle-success.wav'],
      ['puzzle-incorrect', 'audio/puzzle-incorrect.wav'],
      ['puzzle-complete', 'audio/puzzle-complete.wav'],
      // legacy aliases
      ['puzzle-failure', 'audio/puzzle-incorrect.wav'],
      ['game-start', 'audio/start.wav'],
      ['game-end', 'audio/end.wav'],
    ];
    for (const [name, url] of cases) expect(sound.assetFor(name)).toBe(url);
  });

  it('applies master x sfx volume', async () => {
    const sound = await loadSound();
    sound.playSfx('check', settings({ masterVolume: 50, sfxVolume: 40 }));
    expect(played()[0].volume).toBeCloseTo(0.2);
  });

  it('stays silent when muted or a bus is at zero', async () => {
    const sound = await loadSound();
    sound.playSfx('move', settings({ mute: true }));
    sound.playSfx('move', settings({ sfxVolume: 0 }));
    sound.playSfx('move', settings({ masterVolume: 0 }));
    expect(played()).toHaveLength(0);
  });

  it('uses one voice per event and drops rather than overlapping', async () => {
    const sound = await loadSound();
    sound.playSfx('move', settings());
    const first = played()[0];
    expect(first.paused).toBe(false);

    // While the first move voice is playing, a second move is dropped.
    sound.playSfx('move', settings());
    expect(played()).toHaveLength(1);
    expect(first.play).toHaveBeenCalledTimes(1);

    // Once it finishes (or is stopped), the same single element is reused.
    first.pause();
    sound.playSfx('move', settings());
    expect(played()).toHaveLength(1); // still exactly one voice, not a stack
    expect(first.play).toHaveBeenCalledTimes(2);
  });

  it('caps the global voice budget instead of piling up sounds', async () => {
    const sound = await loadSound();
    const names = [
      'move', 'capture', 'check', 'checkmate', 'castling', 'promotion',
      'start', 'end', 'victory', 'draw', 'achievement', 'puzzle-success',
    ];
    for (const name of names) sound.playSfx(name, settings());
    expect(played()).toHaveLength(10); // MAX_TOTAL_ELEMENTS
  });

  it('deduplicates rapid UI clicks/navigation and puzzle failures', async () => {
    const sound = await loadSound();
    sound.playSfx('ui', settings());
    sound.playSfx('ui', settings());
    sound.playSfx('click', settings());
    sound.playSfx('click', settings());
    sound.playSfx('puzzle-incorrect', settings());
    sound.playSfx('puzzle-failure', settings()); // legacy alias shares the same voice/dedupe
    expect(played()).toHaveLength(3);
  });

  it('falls back when an asset is missing, and stays silent if the fallback is missing too', async () => {
    const sound = await loadSound();
    sound.playSfx('move', settings()); // triggers preload
    const navigation = FakeAudio.instances.find((a) => a.src === 'audio/navigation.wav');
    navigation?.emitError();

    sound.playSfx('navigation', settings());
    expect(played().at(-1)?.src).toBe('audio/ui.wav');

    // Now the fallback itself is unavailable -> no error, no playback.
    const ui = FakeAudio.instances.find((a) => a.src === 'audio/ui.wav');
    ui?.emitError();
    const before = played().length;
    sound.playSfx('navigation', settings());
    expect(played()).toHaveLength(before);
  });

  it('never falls back to a celebratory sound for puzzle incorrect', async () => {
    const sound = await loadSound();
    sound.playSfx('move', settings()); // triggers preload
    const incorrect = FakeAudio.instances.find((a) => a.src === 'audio/puzzle-incorrect.wav');
    incorrect?.emitError();

    const before = played().length;
    sound.playSfx('puzzle-incorrect', settings());
    expect(played()).toHaveLength(before);
    expect(played().some((a) => a.src === 'audio/puzzle-success.wav')).toBe(false);
  });

  it('plays and stops music with its own volume', async () => {
    const sound = await loadSound();
    sound.setMusic(settings({ masterVolume: 50, musicVolume: 25 }), true);
    const ambient = played().find((a) => a.src === 'audio/ambient.wav');
    expect(ambient).toBeDefined();
    expect(ambient!.volume).toBeCloseTo(0.125);

    sound.setMusic(settings({ mute: true }), true);
    expect(ambient!.paused).toBe(true);
    expect(ambient!.currentTime).toBe(0);
  });

  it('stopMusic pauses and resets the ambient track and clears the playing flag', async () => {
    const sound = await loadSound();
    sound.setMusic(settings(), true);
    const ambient = played().find((a) => a.src === 'audio/ambient.wav');
    expect(ambient).toBeDefined();
    expect(ambient!.paused).toBe(false);
    expect(sound.isMusicPlaying()).toBe(true);

    sound.stopMusic();
    expect(ambient!.paused).toBe(true);
    expect(ambient!.currentTime).toBe(0);
    expect(sound.isMusicPlaying()).toBe(false);
  });

  it('keeps sound effects available in Streamer mode while muting music', async () => {
    const sound = await loadSound();
    sound.setMusic(settings({ streamerMode: true }), true);
    expect(played().some((a) => a.src === 'audio/ambient.wav')).toBe(false);

    sound.playSfx('move', settings({ streamerMode: true }));
    expect(played().some((a) => a.src === 'audio/move.wav')).toBe(true);
  });
});