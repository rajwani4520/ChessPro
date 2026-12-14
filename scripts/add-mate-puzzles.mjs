/** Adds verified mate-in-one puzzles to the library (chess.js only, fully checked). */
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { Chess } from 'chess.js';

const ROOT = path.dirname(path.dirname(fileURLToPath(import.meta.url)));
const OUT = path.join(ROOT, 'public', 'puzzles.json');

const squares = [];
for (let f = 0; f < 8; f++)
  for (let r = 0; r < 8; r++) squares.push(`${String.fromCharCode(97 + f)}${r + 1}`);

function buildFen(cells) {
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
  return fen + ' w - - 0 1';
}

const idx = (sq) => `${sq.charCodeAt(0) - 97}${Number(sq[1]) - 1}`;

function randomMate1() {
  for (let attempt = 0; attempt < 500; attempt++) {
    const cells = new Array(64).fill('');
    const bk = squares[Math.floor(Math.random() * 64)];
    const bf = bk.charCodeAt(0) - 97;
    const br = Number(bk[1]) - 1;
    // Bias the king to the back rank for realistic mate-net positions.
    const kingSq = Math.random() < 0.7 ? `${String.fromCharCode(97 + Math.floor(Math.random() * 8))}8` : bk;
    const kf = kingSq.charCodeAt(0) - 97;
    const kr = Number(kingSq[1]) - 1;
    cells[kr * 8 + kf] = 'k';
    const used = new Set([kingSq]);
    const place = (type, color) => {
      for (let i = 0; i < 80; i++) {
        const sq = squares[Math.floor(Math.random() * 64)];
        if (used.has(sq)) continue;
        used.add(sq);
        const f = sq.charCodeAt(0) - 97;
        const r = Number(sq[1]) - 1;
        if (Math.abs(f - kf) + Math.abs(r - kr) <= 1) continue;
        cells[r * 8 + f] = color === 'w' ? type.toUpperCase() : type;
        return true;
      }
      return false;
    };
    if (!place('q', 'w')) continue;
    if (!place(['r', 'b', 'n', 'p'][Math.floor(Math.random() * 4)], 'w')) continue;
    const fen = buildFen(cells);
    let chess;
    try {
      chess = new Chess(fen);
    } catch {
      continue;
    }
    // Illegal if black is already in check while white is to move.
    try {
      if (new Chess(fen.replace(' w ', ' b ')).isCheck()) continue;
    } catch {
      continue;
    }
    const mate = chess.moves({ verbose: true }).find((m) => {
      chess.move(m);
      const isMate = chess.isCheckmate();
      chess.undo();
      return isMate;
    });
    if (mate) return { fen, solution: [mate.san] };
  }
  return null;
}

const existing = JSON.parse(fs.readFileSync(OUT, 'utf8'));
const seen = new Set(existing.map((p) => p.fen));
let added = 0;
let guard = 0;
while (added < 15 && guard < 2000) {
  guard++;
  const gen = randomMate1();
  if (!gen || seen.has(gen.fen)) continue;
  seen.add(gen.fen);
  existing.push({
    id: `m1-extra-${added + 1}`,
    fen: gen.fen,
    solution: gen.solution,
    category: 'mate-1',
    level: 'beginner',
    title: 'Mate in one',
    hint: 'Find the checking move that cannot be answered.',
    explanation: `Forced mate in one: ${gen.solution.join(' ')}.`,
  });
  added++;
}

existing.sort((a, b) => a.category.localeCompare(b.category));
fs.writeFileSync(OUT, JSON.stringify(existing, null, 2));
console.log(`total puzzles: ${existing.length} (+${added} mate-in-one)`);
