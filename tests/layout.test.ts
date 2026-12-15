import { describe, expect, it } from 'vitest';
import { normalizeEval } from '../src/core/eval';
import { sanForUci, sanLine } from '../src/core/notation';

const START = 'rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQkq - 0 1';

describe('evaluation normalization', () => {
  it('shows a neutral placeholder when there is no engine line', () => {
    const eval_ = normalizeEval(null);
    expect(eval_.pending).toBe(true);
    expect(eval_.label).toBe('—');
    expect(eval_.whiteShare).toBe(0.5);
  });

  it('formats centipawns as pawns and maps them onto the bar', () => {
    const good = normalizeEval({ cp: 123, mate: null });
    expect(good.label).toBe('+1.2');
    expect(good.whiteShare).toBeCloseTo(0.623, 3);

    const bad = normalizeEval({ cp: -250, mate: null });
    expect(bad.label).toBe('-2.5');
    expect(bad.whiteShare).toBeCloseTo(0.25, 3);
  });

  it('saturates the bar for forced mates and keeps the mate sign', () => {
    const mate = normalizeEval({ cp: null, mate: 3 });
    expect(mate.label).toBe('M3');
    expect(mate.whiteShare).toBe(1);
    expect(mate.cp).toBe(1000);

    const mated = normalizeEval({ cp: null, mate: -2 });
    expect(mated.label).toBe('M2');
    expect(mated.whiteShare).toBe(0);
    expect(mated.cp).toBe(-1000);
  });

  it('clamps extreme centipawn scores instead of overflowing the bar', () => {
    const huge = normalizeEval({ cp: 5000, mate: null });
    expect(huge.whiteShare).toBe(1);
    expect(huge.cp).toBe(1000);
    expect(huge.label).toBe('+10.0');
  });
});

describe('engine UCI to SAN', () => {
  it('converts a single move', () => {
    expect(sanForUci(START, 'e2e4')).toBe('e4');
    expect(sanForUci(START, 'e2e5')).toBeNull();
    expect(sanForUci(START, 'not-a-move')).toBeNull();
  });

  it('converts a full principal variation', () => {
    expect(sanLine(START, ['e2e4', 'e7e5', 'g1f3'])).toEqual(['e4', 'e5', 'Nf3']);
  });

  it('stops at the first illegal move in a variation', () => {
    expect(sanLine(START, ['e2e4', 'e7e5', 'e2e4'])).toEqual(['e4', 'e5']);
  });

  it('handles promotion moves', () => {
    const fen = '8/P6k/8/8/8/8/6K1/8 w - - 0 1';
    expect(sanForUci(fen, 'a7a8q')).toBe('a8=Q');
  });
});