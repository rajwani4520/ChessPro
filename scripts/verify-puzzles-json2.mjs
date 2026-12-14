// ChessPro puzzle verifier (chess.js only — no engine binaries).
// Usage: node scripts/verify-puzzles-json2.mjs [path-to-puzzles.json]
//
// Checks per puzzle:
//   - required fields, legal FEN (round-trip + piece sanity), consistent side to move
//   - solution replays legally; mate puzzles end in checkmate and are re-proved
//     forced at the stated distance by exhaustive chess.js search
//   - tactics: the solution is legal, the position is not already won by material,
//     and a depth-5 material minimax (with quiescence) shows the solver is up >= 2
//     pawns after best defense and the solution is the top move
//   - no duplicate FENs / near-duplicate boards; category/level coverage; ids unique
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { Chess } from 'chess.js';
import { bestMove, shortestMate, materialScore, attackersTo, CATS } from './puzzle-core.mjs';

const ROOT = path.dirname(path.dirname(fileURLToPath(import.meta.url)));
const INPUT = process.argv[2] || path.join(ROOT, 'public', 'puzzles.json');
const VERIFY_DEPTH = Number(process.env.VERIFY_DEPTH || 5);
const MIN_GAIN = 200;

const LEVELS = ['beginner', 'easy', 'intermediate', 'advanced', 'expert', 'master'];
const PV = { p: 1, n: 3, b: 3, r: 5, q: 9, k: 0 };
const errors = [];
const warnings = [];
const byCat = Object.fromEntries(CATS.map((c) => [c, 0]));
const byLevel = Object.fromEntries(LEVELS.map((l) => [l, 0]));
const fenKeys = new Set();
const boardKeys = new Set();
let total = 0;

function legalFen(fen) {
  if (typeof fen !== 'string') return false;
  let c;
  try { c = new Chess(fen); } catch { return false; }
  if (c.fen() !== fen) return false; // canonical round-trip
  const board = c.board();
  let wk = 0, bk = 0, pawns = 0;
  for (const row of board) for (const p of row) {
    if (!p) continue;
    if (p.type === 'k') { if (p.color === 'w') wk++; else bk++; }
    if (p.type === 'p' && (row.indexOf(p) === 0 || row.indexOf(p) === 7)) return false;
    if (p.type === 'p') pawns++;
  }
  return wk === 1 && bk === 1 && pawns > 0;
}

function replay(fen, line) {
  const c = new Chess(fen);
  try {
    for (const san of line) {
      if (!c.move(san)) return null;
    }
    return c;
  } catch {
    return null;
  }
}

const raw = JSON.parse(fs.readFileSync(INPUT, 'utf8'));
if (!Array.isArray(raw)) {
  console.log('FAIL: not an array');
  process.exit(1);
}
total = raw.length;

for (const p of raw) {
  const id = p.id || '(no id)';
  const need = ['id', 'fen', 'solution', 'category', 'level', 'title', 'hint', 'explanation'];
  for (const k of need) if (p[k] === undefined || p[k] === '') { errors.push(`${id}: missing ${k}`); continue; }
  if (!Array.isArray(p.solution) || p.solution.length === 0) { errors.push(`${id}: solution empty`); continue; }
  if (!CATS.includes(p.category)) errors.push(`${id}: bad category ${p.category}`);
  if (!LEVELS.includes(p.level)) errors.push(`${id}: bad level ${p.level}`);
  if (fenKeys.has(p.fen)) errors.push(`${id}: duplicate FEN ${p.fen}`);
  fenKeys.add(p.fen);
  const boardKey = `${p.fen.split(' ')[0]}|${p.fen.split(' ')[1]}`;
  if (boardKeys.has(boardKey)) warnings.push(`${id}: near-duplicate board ${boardKey}`);
  boardKeys.add(boardKey);

  const c0 = new Chess(p.fen);
  const solver = c0.turn();
  const solverPov = (s) => (solver === 'w' ? s : -s);

  // Legal position: the side that is NOT to move may not already be in check.
  {
    const opp = solver === 'w' ? 'b' : 'w';
    let oppKing = null;
    for (let r = 0; r < 8; r++) for (let f = 0; f < 8; f++) {
      const px = c0.board()[r][f];
      if (px && px.type === 'k' && px.color === opp) oppKing = `${String.fromCharCode(97 + f)}${8 - r}`;
    }
    if (oppKing && attackersTo(c0, oppKing, solver).length > 0) {
      errors.push(`${id}: illegal position — ${opp === 'w' ? 'White' : 'Black'} is already in check while ${solver === 'w' ? 'White' : 'Black'} to move`);
    }
  }

  const end = replay(p.fen, p.solution);
  if (!end) { errors.push(`${id}: illegal move in solution`); continue; }

  if (p.category.startsWith('mate-')) {
    const wantMoves = Number(p.category.split('-')[1]);
    if (!end.isCheckmate()) { errors.push(`${id}: mate puzzle does not end in checkmate`); continue; }
    // the stored line must be a forced mate at exactly this distance
    const proof = shortestMate(p.fen, 8000);
    if (!proof || proof.plies !== wantMoves * 2 - 1) errors.push(`${id}: not a forced mate in ${wantMoves} (proof=${proof ? (proof.plies + 1) / 2 + ' moves' : 'none'})`);
    else if (p.solution.join(' ') !== proof.line.join(' ')) warnings.push(`${id}: stored line differs from shortest proof line (still legal and mate)`);
  } else {
    if (solverPov(materialScore(c0)) >= MIN_GAIN) errors.push(`${id}: side to move already up >= 2 pawns`);
    const v = bestMove(p.fen, VERIFY_DEPTH, 8000);
    if (!v.move) { errors.push(`${id}: verification search timed out`); continue; }
    if (v.move !== p.solution[0]) errors.push(`${id}: solution ${p.solution[0]} is not the top move (${v.move})`);
    if (v.score < MIN_GAIN) errors.push(`${id}: only ${v.score} cp after best defense (need >= ${MIN_GAIN})`);
    // concrete gain on a greedy best-defense line
    let c = new Chess(p.fen);
    c.move(p.solution[0]);
    const line = [p.solution[0]];
    let guard = 0;
    while (guard++ < 10 && !c.isCheckmate() && !c.isStalemate() && !c.isDraw()) {
      const b = bestMove(c.fen(), Math.max(2, VERIFY_DEPTH - 1), 4000);
      if (!b.move) break;
      c.move(b.move);
      line.push(b.move);
    }
    const gain = solverPov(materialScore(c));
    if (gain < MIN_GAIN) warnings.push(`${id}: greedy PV gain only ${gain} cp (search score ${v.score})`);
  }
  byCat[p.category] = (byCat[p.category] || 0) + 1;
  byLevel[p.level] = (byLevel[p.level] || 0) + 1;
}

const missingCats = CATS.filter((c) => byCat[c] === 0);
const errorIds = new Set(errors.map((e) => e.split(':')[0]));
const report = {
  file: INPUT,
  total,
  verified: total - errorIds.size,
  byCategory: byCat,
  byLevel,
  missingCategories: missingCats,
  errors,
  warnings,
};
console.log(JSON.stringify(report, null, 2));
if (errors.length) {
  console.log(`\nFAILED: ${errors.length} error(s)`);
  process.exit(1);
}
console.log(`\nOK: ${total} puzzles verified (chess.js only, depth ${VERIFY_DEPTH})`);