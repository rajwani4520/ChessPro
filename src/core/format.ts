import { Chess } from 'chess.js';
import { createChess, parseFen } from './chess';

export type PgnGame = {
  moves: string[];
  result: 'win' | 'loss' | 'draw' | 'unknown';
  fen: string;
  headers: Record<string, string>;
};

export function buildPgn(moves: string[], result: 'win' | 'loss' | 'draw' | 'unknown' | 'ongoing' = 'unknown', headers: Record<string, string> = {}): string {
  const replay = createChess();
  const tokens: string[] = [];
  for (const san of moves) {
    const before = replay.turn();
    const mv = replay.move(san);
    if (!mv) throw new Error(`Illegal move in PGN build: ${san}`);
    if (before === 'w') tokens.push(`${replay.moveNumber()}. ${san}`);
    else tokens.push(san);
  }
  const resultToken = result === 'unknown' || result === 'ongoing' ? '*' : result === 'win' ? '1-0' : result === 'loss' ? '0-1' : '1/2-1/2';
  const headerLines = Object.entries(headers)
    .map(([k, v]) => `[${k} "${String(v).replace(/"/g, '\\"')}"]`)
    .join('\n');
  return `${headerLines}\n[Result "${resultToken}"]\n\n${tokens.join(' ')} ${resultToken}\n`;
}

export function parsePgn(pgn: string): PgnGame | null {
  try {
    const text = pgn.trim();
    if (!text) return null;
    const headers: Record<string, string> = {};
    const headerRe = /^\[([^ \]]+)\s+"([^"]*)"]$/gm;
    let m: RegExpExecArray | null;
    while ((m = headerRe.exec(text)) !== null) headers[m[1]] = m[2];
    const body = text.replace(headerRe, '').trim();
    const tokens = body.split(/\s+/).filter(Boolean);
    const chess = createChess();
    const moves: string[] = [];
    for (const raw of tokens) {
      const tok = raw.replace(/[?!]+$/, '');
      if (/^\d+(\.\.?)?$/.test(tok)) continue;
      if (['1-0', '0-1', '1/2-1/2', '*'].includes(tok)) {
        if (tok !== '*') headers.Result = tok;
        continue;
      }
      const mv = chess.move(tok);
      if (!mv) return null;
      moves.push(tok);
    }
    const resultHeader = headers.Result ?? '*';
    const result =
      resultHeader === '1-0'
        ? ('win' as const)
        : resultHeader === '0-1'
          ? ('loss' as const)
          : resultHeader === '1/2-1/2'
            ? ('draw' as const)
            : ('unknown' as const);
    if (moves.length === 0) return null;
    return { moves, result, fen: chess.fen(), headers };
  } catch {
    return null;
  }
}

export function isValidFen(fen: string): boolean {
  return parseFen(fen) !== null;
}

export function resultFromChess(chess: Chess): 'win' | 'loss' | 'draw' | 'unknown' {
  if (chess.isCheckmate()) return chess.turn() === 'w' ? 'loss' : 'win';
  if (chess.isDraw()) return 'draw';
  return 'unknown';
}

export function winnerOf(chess: Chess): 'white' | 'black' | 'draw' {
  if (chess.isCheckmate()) return chess.turn() === 'w' ? 'black' : 'white';
  return 'draw';
}

export function describeResult(result: string): string {
  if (result === 'win') return 'White wins';
  if (result === 'loss') return 'Black wins';
  if (result === 'draw') return 'Draw';
  return 'Ongoing';
}
