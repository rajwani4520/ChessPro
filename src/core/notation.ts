import { createChess } from './chess';

const UCI_MOVE = /^[a-h][1-8][a-h][1-8][qrbn]?$/;

function playUci(fen: string, uci: string) {
  const chess = createChess(fen);
  const move = chess.move({
    from: uci.slice(0, 2),
    to: uci.slice(2, 4),
    ...(uci.length > 4 ? { promotion: uci[4] as 'q' | 'r' | 'b' | 'n' } : {}),
  });
  return move;
}

/** Convert a single UCI move (from the engine) to SAN, or null if illegal. */
export function sanForUci(fen: string, uci: string): string | null {
  if (!UCI_MOVE.test(uci)) return null;
  try {
    return playUci(fen, uci)?.san ?? null;
  } catch {
    return null;
  }
}

/** Convert an engine PV (UCI) to SAN, stopping at the first illegal move. */
export function sanLine(fen: string, uciLine: readonly string[]): string[] {
  if (uciLine.length === 0) return [];
  try {
    const chess = createChess(fen);
    const out: string[] = [];
    for (const uci of uciLine) {
      if (!UCI_MOVE.test(uci)) break;
      try {
        const move = chess.move({
          from: uci.slice(0, 2),
          to: uci.slice(2, 4),
          ...(uci.length > 4 ? { promotion: uci[4] as 'q' | 'r' | 'b' | 'n' } : {}),
        });
        if (!move) break;
        out.push(move.san);
      } catch {
        break;
      }
    }
    return out;
  } catch {
    return [];
  }
}