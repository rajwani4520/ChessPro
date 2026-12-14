/** Seeds verified mate-in-one positions for the bundled puzzle library. */
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { Chess } from 'chess.js';

const ROOT = path.dirname(path.dirname(fileURLToPath(import.meta.url)));
const OUT = path.join(ROOT, 'public', 'puzzles.json');

function fenFor(kingSq, queenSq, bk) {
  const cells = Array.from({ length: 64 }, () => '');
  const put = (sq, p) => {
    const f = sq.charCodeAt(0) - 97;
    const r = Number(sq[1]) - 1;
    cells[r * 8 + f] = p;
  };
  put(bk, 'k');
  put(kingSq, 'K');
  put(queenSq, 'Q');
  let fen = '';
  for (let r = 7; r >= 0; r--) {
    let empty = 0;
    for (let f = 0; f < 8; f++) {
      const p = cells[r * 8 + f];
      if (p) {
        if (empty) fen += empty;
        empty = 0;
        fen += p;
      } else empty++;
    }
    if (empty) fen += empty;
    if (r) fen += '/';
  }
  return `${fen} w - - 0 1`;
}

function hasMateInOne(fen) {
  let chess;
  try {
    chess = new Chess(fen);
  } catch {
    return null;
  }
  // Reject positions where Black is already in check (White would be giving mate before moving).
  try {
    if (new Chess(fen.replace(' w ', ' b ')).isCheck()) return null;
  } catch {
    return null;
  }
  const moves = chess.moves({ verbose: true });
  for (const mv of moves) {
    chess.move(mv);
    const mate = chess.isCheckmate();
    chess.undo();
    if (mate) return mv.san;
  }
  return null;
}

const patterns = [
  { bk: 'h8', wk: 'f7', queens: ['g1', 'g2', 'g3', 'g4', 'g5', 'g6', 'g7'] },
  { bk: 'a8', wk: 'c7', queens: ['b1', 'b2', 'b3', 'b4', 'b5', 'b6', 'b7'] },
  { bk: 'h1', wk: 'f2', queens: ['g3', 'g4', 'g5', 'g6', 'g7'] },
  { bk: 'a1', wk: 'c2', queens: ['b3', 'b4', 'b5', 'b6', 'b7'] },
];

const existing = JSON.parse(fs.readFileSync(OUT, 'utf8'));
const seen = new Set(existing.map((p) => p.fen));
let added = 0;

for (const { bk, wk, queens } of patterns) {
  for (const queen of queens) {
    const fen = fenFor(wk, queen, bk);
    if (seen.has(fen)) continue;
    const mate = hasMateInOne(fen);
    if (!mate) continue;
    existing.push({
      id: `m1-corner-${added + 1}`,
      fen,
      solution: [mate],
      category: 'mate-1',
      level: 'beginner',
      title: 'Mate in one — corner net',
      hint: 'Look for the queen move that lands next to the king with the king covering it.',
      explanation: `The queen delivers mate in one with ${mate}; the white king covers the queen and the escape squares.`,
    });
    seen.add(fen);
    added++;
  }
}

fs.writeFileSync(OUT, JSON.stringify(existing, null, 2));
console.log(`added ${added} mate-in-one puzzles; total ${existing.length}`);
