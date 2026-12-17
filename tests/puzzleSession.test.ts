import { describe, expect, it } from 'vitest';
import { existsSync, readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import type { Puzzle } from '../src/types';
import {
  expectedMove,
  nextPuzzleId,
  puzzleTurn,
  resolvePuzzleOrientation,
  replayLine,
  solverMoveCount,
  squaresForMove,
  turnLabel,
  turnPiece,
  validatePuzzle,
} from '../src/core/puzzleSession';

const START = 'rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQkq - 0 1';
const START_BLACK = 'rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR b KQkq - 0 1';

function puzzle(fen: string, solution: string[]): Puzzle {
  return {
    id: 'test-puzzle',
    fen,
    solution,
    category: 'mate-1',
    level: 'beginner',
    title: 'Test puzzle',
    hint: 'Test hint',
    explanation: 'Test explanation',
    rating: 1200,
    themes: ['test'],
  };
}

describe('puzzle validation', () => {
  it('accepts a FEN whose full solution is legal and alternating', () => {
    const result = validatePuzzle(puzzle(START, ['e4', 'e5', 'Nf3']));
    expect(result.valid).toBe(true);
    expect(result.reason).toBeNull();
  });

  it('rejects an unparseable FEN with a recoverable reason', () => {
    const result = validatePuzzle(puzzle('not a fen', ['e4']));
    expect(result.valid).toBe(false);
    expect(result.reason).toBe('invalid FEN');
  });

  it('rejects an empty FEN', () => {
    expect(validatePuzzle(puzzle('', ['e4'])).valid).toBe(false);
  });

  it('rejects an empty solution', () => {
    const result = validatePuzzle(puzzle(START, []));
    expect(result.valid).toBe(false);
    expect(result.reason).toBe('empty solution');
  });

  it('rejects an illegal SAN in the solution instead of throwing', () => {
    const result = validatePuzzle(puzzle(START, ['e4', 'e2e5']));
    expect(result.valid).toBe(false);
    expect(result.reason).toContain('illegal move');
  });

  it('rejects a solution that does not start with the side to move', () => {
    // Black to move, but the solution opens with a white pawn move.
    const result = validatePuzzle(puzzle(START_BLACK, ['e4']));
    expect(result.valid).toBe(false);
    expect(result.reason).toContain('illegal move');
  });
});

describe('puzzle turn and lines', () => {
  it('reads the side to move from the FEN', () => {
    expect(puzzleTurn(puzzle(START, ['e4']))).toBe('w');
    expect(puzzleTurn(puzzle(START_BLACK, ['e7e5']))).toBe('b');
    expect(puzzleTurn(null)).toBeNull();
  });

  it('replays lines and reports the next expected move', () => {
    const p = puzzle(START, ['e4', 'e5', 'Nf3']);
    expect(replayLine(p, [])?.turn()).toBe('w');
    expect(expectedMove(p, [])).toBe('e4');
    expect(expectedMove(p, ['e4'])).toBe('e5');
    expect(expectedMove(p, ['e4', 'e5'])).toBe('Nf3');
    expect(expectedMove(p, ['e4', 'e5', 'Nf3'])).toBeNull();
    expect(solverMoveCount(p)).toBe(2);
  });

  it('returns null for a line that leaves the solution early or is illegal', () => {
    const p = puzzle(START, ['e4', 'e5']);
    expect(expectedMove(p, ['e4', 'e5', 'e4'])).toBeNull();
    expect(replayLine(p, ['e4', 'e2e5'])).toBeNull();
  });

  it('maps the next SAN to squares for a hint arrow', () => {
    const p = puzzle(START, ['e4', 'e5', 'Nf3']);
    expect(squaresForMove(p, ['e4', 'e5'], 'Nf3')).toEqual({ from: 'g1', to: 'f3' });
    expect(squaresForMove(p, ['e4', 'e5'], 'e2e4')).toBeNull();
  });
});

describe('puzzle navigation', () => {
  const list = ['a', 'b', 'c', 'd'].map((id) => ({ ...puzzle(START, ['e4']), id }));

  it('advances forward, wraps, and goes backward', () => {
    expect(nextPuzzleId(list, 'a', 1)).toBe('b');
    expect(nextPuzzleId(list, 'c', 1)).toBe('d');
    expect(nextPuzzleId(list, 'd', 1)).toBe('a');
    expect(nextPuzzleId(list, 'b', -1)).toBe('a');
  });

  it('starts at the first puzzle when the current id is unknown', () => {
    expect(nextPuzzleId(list, 'missing', 1)).toBe('a');
    expect(nextPuzzleId(list, null, 1)).toBe('a');
  });

  it('never returns the current puzzle while more than one exists', () => {
    for (let delta = -3; delta <= 3; delta += 1) {
      if (delta === 0) continue;
      for (const id of list.map((p) => p.id)) {
        const next = nextPuzzleId(list, id, delta);
        expect(next).not.toBe(id);
        expect(list.map((p) => p.id)).toContain(next);
      }
    }
  });

  it('does not loop on a single puzzle or an empty list', () => {
    expect(nextPuzzleId([list[0]], 'a', 1)).toBeNull();
    expect(nextPuzzleId([], null, 1)).toBeNull();
  });

  it('survives rapid Next without consecutive duplicates', () => {
    const seen: string[] = [];
    let current: string | null = 'a';
    for (let i = 0; i < 20; i += 1) {
      current = nextPuzzleId(list, current, 1);
      seen.push(current!);
      expect(current).not.toBe(seen[seen.length - 2]);
    }
    expect(new Set(seen).size).toBe(list.length);
  });
});

describe('puzzle orientation', () => {
  it('defaults the board to the side to move', () => {
    expect(resolvePuzzleOrientation({ turn: 'w', mode: 'solver', boardOrientation: 'black' })).toBe('white');
    expect(resolvePuzzleOrientation({ turn: 'b', mode: 'solver', boardOrientation: 'white' })).toBe('black');
  });

  it('respects an explicit board preference when the mode asks for it', () => {
    expect(resolvePuzzleOrientation({ turn: 'w', mode: 'preference', boardOrientation: 'black' })).toBe('black');
    expect(resolvePuzzleOrientation({ turn: 'b', mode: 'preference', boardOrientation: 'white' })).toBe('white');
  });

  it('labels turns with the required glyphs', () => {
    expect(turnLabel('w')).toBe('WHITE TO MOVE');
    expect(turnLabel('b')).toBe('BLACK TO MOVE');
    expect(turnPiece('w')).toBe('♔');
    expect(turnPiece('b')).toBe('♚');
  });
});

describe('shipped puzzle library', () => {
  it('validates every bundled puzzle and its first move', () => {
    const url = fileURLToPath(new URL('../public/puzzles.json', import.meta.url));
    const library = JSON.parse(readFileSync(url, 'utf8')) as Puzzle[];
    expect(library.length).toBe(504);
    for (const p of library) {
      const result = validatePuzzle(p);
      expect(result.valid, `${p.id}: ${result.reason}`).toBe(true);
      expect(p.solution.length).toBeGreaterThan(0);
    }
  });
});

describe('retired puzzle archive', () => {
  it('does not ship the obsolete 25-puzzle pre-upgrade file', () => {
    const publicDir = fileURLToPath(new URL('../public/', import.meta.url));
    expect(existsSync(`${publicDir}puzzles.pre-upgrade.json`)).toBe(false);

    const library = JSON.parse(
      readFileSync(new URL('../public/puzzles.json', import.meta.url), 'utf8'),
    ) as Puzzle[];
    expect(library).toHaveLength(504);
  });

  it('does not leave the retired archive in a previously built dist', () => {
    const distArchive = new URL('../dist/puzzles.pre-upgrade.json', import.meta.url);
    if (!existsSync(distArchive)) return; // dist may not be built yet
    expect(existsSync(distArchive)).toBe(false);
  });
});