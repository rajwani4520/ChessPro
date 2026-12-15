import { createChess } from './chess';
import type { Puzzle } from '../types';

export type ChessInstance = ReturnType<typeof createChess>;
export type Turn = 'w' | 'b';
export type BoardOrientation = 'white' | 'black';

export type ValidationResult = { valid: boolean; reason: string | null };

export type PuzzleOrientationMode = 'solver' | 'preference';

export type OrientationOptions = {
  turn: Turn | null;
  mode: PuzzleOrientationMode;
  boardOrientation: 'white' | 'black';
};

/**
 * Validate a puzzle exactly the way the player needs it: the FEN must parse,
 * the position must have a side to move, and every SAN in the solution must be
 * legal from that position in order. chess.js throws on illegal SAN, so the
 * whole check is guarded — an invalid puzzle must degrade to a recoverable
 * error screen instead of a white/black screen or a crash.
 */
export function validatePuzzle(puzzle: Puzzle): ValidationResult {
  if (!puzzle || typeof puzzle.fen !== 'string' || puzzle.fen.trim() === '') {
    return { valid: false, reason: 'missing FEN' };
  }
  let chess: ChessInstance;
  try {
    chess = createChess(puzzle.fen);
  } catch {
    return { valid: false, reason: 'invalid FEN' };
  }
  if (!chess.fen()) return { valid: false, reason: 'invalid FEN' };
  if (!puzzle.solution || puzzle.solution.length === 0) {
    return { valid: false, reason: 'empty solution' };
  }
  for (const san of puzzle.solution) {
    try {
      if (!chess.move(san)) return { valid: false, reason: `illegal move: ${san}` };
    } catch {
      return { valid: false, reason: `illegal move: ${san}` };
    }
  }
  return { valid: true, reason: null };
}

/** The side to move in the puzzle's starting FEN, or null when unparseable. */
export function puzzleTurn(puzzle: Puzzle | null | undefined): Turn | null {
  if (!puzzle) return null;
  try {
    return createChess(puzzle.fen).turn();
  } catch {
    return null;
  }
}

/** Replay a user/opponent line from the puzzle FEN; null if any move is illegal. */
export function replayLine(puzzle: Puzzle, line: readonly string[]): ChessInstance | null {
  try {
    const chess = createChess(puzzle.fen);
    for (const san of line) {
      if (!chess.move(san)) return null;
    }
    return chess;
  } catch {
    return null;
  }
}

/** Next required SAN for the player, or null when the solution is complete. */
export function expectedMove(puzzle: Puzzle, line: readonly string[]): string | null {
  if (!puzzle.solution.length) return null;
  if (line.length >= puzzle.solution.length) return null;
  return puzzle.solution[line.length] ?? null;
}

/** Number of moves the solver is expected to make (solution entries on even indices). */
export function solverMoveCount(puzzle: Puzzle): number {
  return puzzle.solution.filter((_, index) => index % 2 === 0).length;
}

/**
 * Squares for a SAN played from `line`, used to draw a hint arrow. Returns
 * null when the SAN is not legal from that position (caller should fall back
 * to text only rather than drawing a bogus arrow).
 */
export function squaresForMove(
  puzzle: Puzzle,
  line: readonly string[],
  san: string,
): { from: string; to: string } | null {
  const chess = replayLine(puzzle, line);
  if (!chess) return null;
  try {
    const move = chess.move(san);
    return move ? { from: move.from, to: move.to } : null;
  } catch {
    return null;
  }
}

/**
 * Advance through a filtered list without ever re-selecting the current puzzle
 * when more than one candidate exists. Returns null when there is nothing to
 * advance to (empty list or a single item), which lets callers disable the
 * arrow keys/Next instead of looping back onto the same puzzle.
 */
export function nextPuzzleId(
  puzzles: readonly Puzzle[],
  currentId: string | null,
  delta: number,
): string | null {
  if (puzzles.length <= 1) return null;
  const index = currentId ? puzzles.findIndex((p) => p.id === currentId) : -1;
  if (index === -1) {
    // Unknown/current puzzle: start at the end in the direction of travel.
    const fallback = delta >= 0 ? 0 : puzzles.length - 1;
    const next = puzzles[fallback];
    return next && next.id !== currentId ? next.id : null;
  }
  const next = puzzles[(index + delta + puzzles.length) % puzzles.length];
  return next && next.id !== currentId ? next.id : null;
}

/**
 * Puzzle boards default to the side that has to move at the bottom. A user who
 * explicitly asked for their own board preference can opt out with the
 * "preference" mode; a per-puzzle flip override always wins.
 */
export function resolvePuzzleOrientation(options: OrientationOptions): BoardOrientation {
  const { turn, mode, boardOrientation } = options;
  if (mode === 'preference') return boardOrientation;
  return turn === 'b' ? 'black' : 'white';
}

export function turnLabel(turn: Turn | null): string {
  return turn === 'b' ? 'BLACK TO MOVE' : 'WHITE TO MOVE';
}

export function turnPiece(turn: Turn | null): string {
  return turn === 'b' ? '♚' : '♔';
}

const ORIENTATION_KEY = 'chesspro.puzzleOrientation.v1';

/** Per-puzzle flip override, independent of the global board preference. */
export function loadOrientationOverride(): 'white' | 'black' | null {
  try {
    const value = window.localStorage.getItem(ORIENTATION_KEY);
    return value === 'white' || value === 'black' ? value : null;
  } catch {
    return null;
  }
}

export function saveOrientationOverride(value: 'white' | 'black' | null): void {
  try {
    if (value) window.localStorage.setItem(ORIENTATION_KEY, value);
    else window.localStorage.removeItem(ORIENTATION_KEY);
  } catch {
    // Private mode / disabled storage: the flip still works for the session.
  }
}