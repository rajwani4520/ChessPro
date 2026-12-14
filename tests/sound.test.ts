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
  it('maps each event to its own WAV', async () => {
    const sound = await loadSound();
    sound.playSfx('capture', settings());
    const [audio] = played();
    expect(audio.src).toBe('audio/capture.wav');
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

  it('does not reuse an element that is still playing', async () => {
    const sound = await loadSound();
    sound.playSfx('move', settings());
    const first = played()[0];
    expect(first.paused).toBe(false);

    sound.playSfx('move', settings());
    const second = played()[1];
    expect(second).not.toBe(first);
    expect(second.paused).toBe(false);

    // Once the first finishes it can be reused.
    first.pause();
    sound.playSfx('move', settings());
    expect(first.play).toHaveBeenCalledTimes(2);
    expect(played()).toHaveLength(2);
  });

  it('caps concurrent clones per sound instead of overlapping endlessly', async () => {
    const sound = await loadSound();
    for (let i = 0; i < 8; i += 1) sound.playSfx('move', settings());
    const moveClones = FakeAudio.instances.filter((a) => a.src === 'audio/move.wav' && a.play.mock.calls.length > 0);
    expect(moveClones).toHaveLength(3);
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

  it('supports every mapped sound (settings preview grid)', async () => {
    const sound = await loadSound();
    const names = [
      'move', 'capture', 'check', 'checkmate', 'castling', 'promotion', 'start', 'end',
      'victory', 'draw', 'ui', 'click', 'navigation', 'puzzle-success', 'puzzle-failure',
      'puzzle-complete', 'notification', 'achievement',
    ];
    for (const name of names) sound.playSfx(name, settings());
    const playedFiles = new Set(played().map((a) => a.src));
    for (const name of names) expect(playedFiles.has(`audio/${name}.wav`)).toBe(true);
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
});