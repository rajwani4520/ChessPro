import { Chess } from 'chess.js';
import { describe, expect, it } from 'vitest';
import { getCheckSquare } from '../src/core/check';
import { coordLabels } from '../src/core/coords';

function fenAfter(moves: string[]): string {
  const chess = new Chess();
  for (const move of moves) {
    if (!chess.move(move)) throw new Error(`illegal move in fixture: ${move}`);
  }
  return chess.fen();
}

describe('getCheckSquare', () => {
  it('returns null when nobody is in check', () => {
    expect(getCheckSquare('rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQkq - 0 1')).toBeNull();
    expect(getCheckSquare('4k3/8/8/8/8/8/8/4K3 w - - 0 1')).toBeNull();
  });

  it('returns the black king square when White gives check', () => {
    const fen = fenAfter(['e4', 'd5', 'Bb5+']);
    expect(getCheckSquare(fen)).toBe('e8');
  });

  it('returns null immediately once the check is blocked', () => {
    const checked = fenAfter(['e4', 'd5', 'Bb5+']);
    const blocked = fenAfter(['e4', 'd5', 'Bb5+', 'Nd7']);
    expect(getCheckSquare(checked)).toBe('e8');
    expect(getCheckSquare(blocked)).toBeNull();
  });

  it('returns the white king square when Black gives check', () => {
    expect(getCheckSquare('4k3/8/8/8/8/8/4r3/4K3 w - - 0 1')).toBe('e1');
  });

  it('returns the black king square for a black check', () => {
    expect(getCheckSquare('4k3/8/8/8/8/8/4R3/4K3 b - - 0 1')).toBe('e8');
  });

  it('still reports the king in checkmate', () => {
    expect(getCheckSquare('7k/6Q1/8/K7/8/8/8/8 b - - 0 1')).toBe('h8');
  });

  it('returns null for invalid FENs instead of throwing', () => {
    expect(getCheckSquare('not a fen')).toBeNull();
    expect(getCheckSquare('')).toBeNull();
    expect(getCheckSquare('4k3/8/8/8/8/8/8/4K3')).toBeNull();
  });
});

describe('coordLabels', () => {
  it('puts ranks on the left edge and files on the bottom edge (White)', () => {
    expect(coordLabels('a1', 'white')).toEqual({ file: 'a', rank: '1' });
    expect(coordLabels('a8', 'white')).toEqual({ file: null, rank: '8' });
    expect(coordLabels('h1', 'white')).toEqual({ file: 'h', rank: null });
    expect(coordLabels('h8', 'white')).toEqual({ file: null, rank: null });
  });

  it('rotates with the board (Black)', () => {
    expect(coordLabels('h1', 'black')).toEqual({ file: null, rank: '1' });
    expect(coordLabels('a8', 'black')).toEqual({ file: 'a', rank: null });
    expect(coordLabels('h8', 'black')).toEqual({ file: 'h', rank: '8' });
    expect(coordLabels('a1', 'black')).toEqual({ file: null, rank: null });
  });
});