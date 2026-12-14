import { Chess } from 'chess.js';

export const START_FEN = 'rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQkq - 0 1';

export type BoardPiece = {
  type: 'p' | 'n' | 'b' | 'r' | 'q' | 'k';
  color: 'w' | 'b';
};

export function createChess(fen?: string): Chess {
  return new Chess(fen ?? START_FEN);
}

export function pieceUnicode(type: string, color: 'w' | 'b'): string {
  const map: Record<string, Record<'w' | 'b', string>> = {
    k: { w: '♔', b: '♚' },
    q: { w: '♕', b: '♛' },
    r: { w: '♖', b: '♜' },
    b: { w: '♗', b: '♝' },
    n: { w: '♘', b: '♞' },
    p: { w: '♙', b: '♟' },
  };
  return map[type as keyof typeof map]?.[color] ?? '?';
}

export function pieceAt(chess: Chess, square: string): BoardPiece | null {
  const p = chess.get(square as never);
  if (!p) return null;
  return { type: p.type as BoardPiece['type'], color: p.color as 'w' | 'b' };
}

export function squareColor(square: string, lightFirst = true): 'light' | 'dark' {
  const file = square.charCodeAt(0) - 97;
  const rank = Number(square[1]) - 1;
  const even = (file + rank) % 2 === 0;
  return even === lightFirst ? 'light' : 'dark';
}

export function isPromotionMove(from: string, to: string, chess: Chess): boolean {
  const piece = chess.get(from as never);
  if (!piece || piece.type !== 'p') return false;
  const rank = to[1];
  return (piece.color === 'w' && rank === '8') || (piece.color === 'b' && rank === '1');
}

export function applyMove(chess: Chess, from: string, to: string, promotion?: 'q' | 'r' | 'b' | 'n'): boolean {
  try {
    const promo = isPromotionMove(from, to, chess) ? (promotion ?? 'q') : undefined;
    const m = promo ? chess.move({ from, to, promotion: promo }) : chess.move({ from, to });
    return m !== null;
  } catch {
    return false;
  }
}

export function legalMoves(chess: Chess, square?: string): string[] {
  const moves = chess.moves({ square: square as never, verbose: true });
  return moves.map((m) => m.from + m.to + (m.promotion ?? ''));
}

export function moveText(chess: Chess, from: string, to: string, promotion?: string): string | null {
  try {
    const m = promotion
      ? chess.move({ from, to, promotion: promotion as 'q' | 'r' | 'b' | 'n' })
      : chess.move({ from, to });
    if (!m) return null;
    // revert so caller keeps control of the game object
    chess.undo();
    return m.san;
  } catch {
    return null;
  }
}

export function materialValue(type: string): number {
  switch (type) {
    case 'p':
      return 1;
    case 'n':
      return 3;
    case 'b':
      return 3;
    case 'r':
      return 5;
    case 'q':
      return 9;
    default:
      return 0;
  }
}

export function materialByColor(chess: Chess): { w: number; b: number } {
  let w = 0;
  let b = 0;
  const board = chess.board();
  for (const row of board) {
    for (const p of row) {
      if (!p) continue;
      if (p.color === 'w') w += materialValue(p.type);
      else b += materialValue(p.type);
    }
  }
  return { w, b };
}

export function materialDelta(chessBefore: Chess, chessAfter: Chess): { w: number; b: number } {
  const a = materialByColor(chessBefore);
  const b = materialByColor(chessAfter);
  return { w: b.w - a.w, b: b.b - a.b };
}

export function fenHasKing(chess: Chess, color: 'w' | 'b'): boolean {
  const board = chess.board();
  return board.some((row) => row.some((p) => p?.type === 'k' && p.color === color));
}

export function parseFen(fen: string): Chess | null {
  try {
    if (!fen || fen.split(' ').length !== 4) return null;
    const c = new Chess(fen);
    if (!fenHasKing(c, 'w') || !fenHasKing(c, 'b')) return null;
    return c;
  } catch {
    return null;
  }
}

export function describePiece(type: string): string {
  return {
    p: 'pawn',
    n: 'knight',
    b: 'bishop',
    r: 'rook',
    q: 'queen',
    k: 'king',
  }[type] ?? type;
}
