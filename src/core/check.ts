import { Chess } from 'chess.js';

/**
 * Return the square of the king that is currently in check, or null.
 *
 * This is the single source of truth for the red check indicator. Deriving it
 * from the FEN (instead of trusting a parent-supplied value) means the ring
 * disappears the instant the checking piece is blocked, captured or the king
 * moves, even if a parent state update lags behind the board FEN.
 *
 * Returns null for invalid or incomplete FENs so a malformed position can never
 * paint a phantom check.
 */
export function getCheckSquare(fen: string): string | null {
  if (!fen) return null;
  try {
    const chess = new Chess(fen);
    if (!chess.isCheck()) return null;

    const turn = chess.turn();
    const board = chess.board();
    for (let row = 0; row < 8; row += 1) {
      for (let col = 0; col < 8; col += 1) {
        const piece = board[row][col];
        if (piece?.type === 'k' && piece.color === turn) {
          // board() rows run from rank 8 down to rank 1.
          return `${'abcdefgh'[col]}${8 - row}`;
        }
      }
    }
    return null;
  } catch {
    return null;
  }
}