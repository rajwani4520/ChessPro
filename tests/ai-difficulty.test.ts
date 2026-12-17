import { describe, expect, it } from 'vitest';
import { DIFFICULTIES, DIFFICULTY_ORDER } from '../src/core/engine';

describe('AI difficulty configuration', () => {
  it('gives every level a distinct, progressive search budget', () => {
    const configs = DIFFICULTY_ORDER.map((level) => DIFFICULTIES[level]);
    expect(configs).toHaveLength(7);
    for (let index = 1; index < configs.length; index += 1) {
      expect(configs[index].depth).toBeGreaterThan(configs[index - 1].depth);
      expect(configs[index].movetime).toBeGreaterThan(configs[index - 1].movetime);
      expect(configs[index].skill).toBeGreaterThan(configs[index - 1].skill);
    }
  });

  it('keeps the beginner levels shallow and the top level serious', () => {
    expect(DIFFICULTIES['very-easy'].depth).toBeLessThanOrEqual(2);
    expect(DIFFICULTIES['master'].depth).toBeGreaterThanOrEqual(20);
    expect(DIFFICULTIES['master'].movetime).toBeGreaterThanOrEqual(3000);
  });

  it('uses only deterministic engine settings, not a random-move fallback', () => {
    for (const level of DIFFICULTY_ORDER) {
      const config = DIFFICULTIES[level];
      expect(Number.isFinite(config.depth)).toBe(true);
      expect(Number.isFinite(config.movetime)).toBe(true);
      expect(Number.isFinite(config.skill)).toBe(true);
      expect(config.depth).toBeGreaterThan(0);
      expect(config.movetime).toBeGreaterThan(0);
      expect(config.skill).toBeGreaterThanOrEqual(0);
      expect(config.skill).toBeLessThanOrEqual(20);
    }
  });
});
