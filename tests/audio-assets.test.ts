import { createHash } from 'node:crypto';
import { readFileSync, readdirSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { describe, expect, it } from 'vitest';

const AUDIO_DIR = join(fileURLToPath(new URL('..', import.meta.url)), 'public/audio');

type WavInfo = {
  channels: number;
  sampleRate: number;
  bitDepth: number;
  durationSec: number;
  peak: number;
};

function readWav(file: string): WavInfo {
  const buf = readFileSync(file);
  expect(buf.subarray(0, 4).toString('ascii')).toBe('RIFF');
  expect(buf.subarray(8, 12).toString('ascii')).toBe('WAVE');

  let offset = 12;
  let channels = 0;
  let sampleRate = 0;
  let bitDepth = 0;
  let dataOffset = 0;
  let dataSize = 0;

  while (offset + 8 <= buf.length) {
    const id = buf.toString('ascii', offset, offset + 4);
    const size = buf.readUInt32LE(offset + 4);
    if (id === 'fmt ') {
      channels = buf.readUInt16LE(offset + 8 + 2);
      sampleRate = buf.readUInt32LE(offset + 8 + 4);
      bitDepth = buf.readUInt16LE(offset + 8 + 14);
    } else if (id === 'data') {
      dataOffset = offset + 8;
      dataSize = size;
    }
    offset += 8 + size + (size % 2);
  }

  expect(dataSize).toBeGreaterThan(0);
  const samples = buf.subarray(dataOffset, dataOffset + dataSize);
  let peak = 0;
  for (let i = 0; i < samples.length; i += 2) {
    peak = Math.max(peak, Math.abs(samples.readInt16LE(i)));
  }
  return {
    channels,
    sampleRate,
    bitDepth,
    durationSec: dataSize / (sampleRate * channels * (bitDepth / 8)),
    peak: peak / 32768,
  };
}

const sha256 = (buf: Buffer) => createHash('sha256').update(buf).digest('hex');

const EXPECTED_EVENTS = [
  'move',
  'capture',
  'check',
  'checkmate',
  'castling',
  'promotion',
  'start',
  'end',
  'victory',
  'draw',
  'ui',
  'click',
  'navigation',
  'notification',
  'achievement',
  'puzzle-success',
  'puzzle-incorrect',
  'puzzle-complete',
  'ambient',
];

// Sanity bounds catch truncated/empty/regressed assets without being brittle.
const BOUNDS: Record<string, [number, number]> = {
  move: [0.04, 0.08],
  capture: [0.10, 0.20],
  check: [0.30, 0.50],
  checkmate: [0.90, 1.20],
  castling: [0.50, 0.70],
  promotion: [0.65, 0.80],
  start: [0.70, 0.90],
  end: [0.90, 1.10],
  victory: [1.20, 1.45],
  draw: [1.20, 1.45],
  ui: [0.015, 0.040],
  click: [0.030, 0.060],
  navigation: [0.25, 0.35],
  notification: [0.45, 0.60],
  achievement: [1.00, 1.20],
  'puzzle-success': [0.55, 0.65],
  'puzzle-incorrect': [0.45, 0.60],
  'puzzle-complete': [0.75, 0.90],
  ambient: [23.0, 25.0],
};

describe('bundled audio assets', () => {
  it('contains exactly the expected original WAVs and no legacy failure file', () => {
    const files = readdirSync(AUDIO_DIR)
      .filter((f) => f.endsWith('.wav'))
      .map((f) => f.replace(/\.wav$/, ''));
    expect(new Set(files)).toEqual(new Set(EXPECTED_EVENTS));
    expect(files).not.toContain('puzzle-failure');
  });

  it('parses every WAV as mono 16-bit 22050 Hz with non-zero audio', () => {
    for (const event of EXPECTED_EVENTS) {
      const info = readWav(join(AUDIO_DIR, `${event}.wav`));
      expect(info.channels, event).toBe(1);
      expect(info.sampleRate, event).toBe(22050);
      expect(info.bitDepth, event).toBe(16);
      expect(info.durationSec, event).toBeGreaterThan(0);
      expect(info.peak, event).toBeGreaterThan(0.01);
      const [min, max] = BOUNDS[event];
      expect(info.durationSec, `${event} duration`).toBeGreaterThanOrEqual(min);
      expect(info.durationSec, `${event} duration`).toBeLessThanOrEqual(max);
    }
  });

  it('keeps MANIFEST.json in sync with the WAVs and records original-work licensing', () => {
    const manifest = JSON.parse(readFileSync(join(AUDIO_DIR, 'MANIFEST.json'), 'utf8'));
    expect(manifest.project).toBe('ChessPro');
    expect(manifest.thirdParty).toBe(false);
    expect(manifest.license).toBe('GPL-3.0-or-later');
    expect(manifest.licenseUrl).toContain('gnu.org/licenses/gpl-3.0');
    expect(manifest.assets).toHaveLength(EXPECTED_EVENTS.length);

    const manifestEvents = new Set<string>();
    for (const asset of manifest.assets) {
      manifestEvents.add(asset.event);
      const file = join(AUDIO_DIR, asset.file.replace(/^audio\//, ''));
      const raw = readFileSync(file);
      const info = readWav(file);

      expect(asset.sha256).toBe(sha256(raw));
      expect(asset.durationSec).toBeCloseTo(info.durationSec, 4);
      expect(asset.sampleRate).toBe(info.sampleRate);
      expect(asset.channels).toBe(info.channels);
      expect(asset.bitDepth).toBe(info.bitDepth);
      expect(asset.license).toBe('GPL-3.0-or-later');
      expect(asset.source).toContain('original synthesis');
      expect(asset.source).toContain('not a third-party recording');
    }
    expect(new Set(EXPECTED_EVENTS)).toEqual(manifestEvents);
    expect(manifestEvents.has('puzzle-failure')).toBe(false);
  });
});