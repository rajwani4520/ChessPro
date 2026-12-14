// Build legal mate-in-1 positions: opponent must not already be in check,
// and the stored solution must be an exhaustive mate-in-1.
import fs from 'node:fs';
import { Chess } from 'chess.js';
import { shortestMate, attackersTo } from './puzzle-core.mjs';

const corners = [
  { king: 'a8', supports: ['b6', 'c7'], queenFrom: 'b1', mate: 'Qb8#' },
  { king: 'a8', supports: ['b6', 'c7'], queenFrom: 'c1', mate: 'Qc8#' },
  { king: 'h8', supports: ['f6', 'g6'], queenFrom: 'g1', mate: 'Qg7#' },
  { king: 'h8', supports: ['f6', 'g6'], queenFrom: 'b1', mate: 'Qb7#' },
  { king: 'a1', supports: ['b3', 'c2'], queenFrom: 'b8', mate: 'Qb1#' },
  { king: 'a1', supports: ['b3', 'c2'], queenFrom: 'h8', mate: 'Qh1#' },
  { king: 'h1', supports: ['g3', 'f2'], queenFrom: 'b8', mate: 'Qb1#' },
  { king: 'h1', supports: ['g3', 'f2'], queenFrom: 'a8', mate: 'Qa1#' },
];

function opponentInCheck(fen) {
  const c = new Chess(fen);
  const turn = c.turn();
  const opp = turn === 'w' ? 'b' : 'w';
  const board = c.board();
  let kingSq = null;
  for (let r = 0; r < 8; r++) for (let f = 0; f < 8; f++) {
    const p = board[r][f];
    if (p && p.type === 'k' && p.color === opp) kingSq = `${String.fromCharCode(97 + f)}${8 - r}`;
  }
  return kingSq ? attackersTo(c, kingSq, turn).length > 0 : false;
}

const out = [];
const seen = new Set();
for (const cfg of corners) {
  for (const support of cfg.supports) {
    for (const q of cfg.queenFrom.split(',')) {
      // build explicitly per corner to keep ranks correct
      let f = '';
      if (cfg.king === 'a8') f = 'k7/8/8/8/8/8/8/8';
      else if (cfg.king === 'h8') f = '7k/8/8/8/8/8/8/8';
      else if (cfg.king === 'a1') f = '8/8/8/8/8/8/8/k7';
      else f = '8/8/8/8/8/8/8/7k';
      // place support king
      const sf = support[0], sr = Number(support[1]);
      const rows = f.split('/');
      rows[8 - sr] = rows[8 - sr].split('').map((ch, i) => (i === sf.charCodeAt(0) - 97 ? 'K' : ch)).join('');
      // place queen (replace first empty square on the target file/rank handled below)
      const qf = q[0], qr = Number(q[1]);
      const qrows = rows.slice();
      qrows[8 - qr] = qrows[8 - qr].split('').map((ch, i) => (i === qf.charCodeAt(0) - 97 ? 'Q' : ch)).join('');
      // expand digits for placement (simple: rebuild board)
      const grid = Array.from({ length: 8 }, () => Array(8).fill('.'));
      for (let r = 0; r < 8; r++) {
        let idx = 0;
        for (const ch of rows[r]) {
          if (ch >= '1' && ch <= '8') idx += Number(ch);
          else { grid[r][idx] = ch; idx++; }
        }
      }
      grid[8 - qr][qf.charCodeAt(0) - 97] = 'Q';
      grid[8 - sr][sf.charCodeAt(0) - 97] = 'K';
      grid[8 - Number(cfg.king[1])][cfg.king[0].charCodeAt(0) - 97] = 'k';
      const placement = grid.map((row) => {
        let s = '', run = 0;
        for (const ch of row) {
          if (ch === '.') run++;
          else { if (run) { s += run; run = 0; } s += ch; }
        }
        if (run) s += run;
        return s;
      }).join('/');
      const fen = `${placement} w - - 0 1`;
      if (seen.has(fen)) continue;
      if (opponentInCheck(fen)) continue;
      const proof = shortestMate(fen, 2500);
      if (!proof || proof.plies !== 1) continue;
      if (proof.line[0] !== cfg.mate.replace('#', '')) continue;
      // the move must be mate and unique enough
      const c = new Chess(fen);
      if (!c.move(cfg.mate.replace('#', '')) || !c.isCheckmate()) continue;
      seen.add(fen);
      out.push({
        id: `m1-legal-${out.length + 1}`,
        fen,
        solution: [cfg.mate],
        category: 'mate-1',
        level: 'beginner',
        title: 'Mate in one',
        hint: 'Find the checking move that cannot be answered.',
        explanation: `${cfg.mate} is forced mate in one: the queen delivers check and the white king covers the escape squares.`,
      });
    }
  }
}
console.log(JSON.stringify(out, null, 2));
fs.writeFileSync('/tmp/valid-mate1.json', JSON.stringify(out, null, 2));