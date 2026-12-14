// Generates verified offline puzzles with chess.js only (no engine).
// Writes public/puzzles.json only when >= 60 puzzles pass every check;
// otherwise writes public/puzzles.partial.json and leaves puzzles.json untouched.
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { Chess } from 'chess.js';
import {
  CATS, bestMove, shortestMate, classifyMove, materialScore, attackedSquares, PV, MATE,
} from './puzzle-core.mjs';

const ROOT = path.dirname(path.dirname(fileURLToPath(import.meta.url)));
const PUBLIC = path.join(ROOT, 'public');
const TARGETS = {
  'mate-1': 8, 'mate-2': 7, 'mate-3': 6, forks: 8, pins: 6, skewers: 6,
  discovered: 6, 'double-attacks': 7, deflection: 6, attraction: 5, 'back-rank': 6, endgame: 7,
};
const TOTAL_TARGET = 72;
const MIN_TOTAL = 60;
const START = Date.now();
const GEN_BUDGET_MS = 100000;
const DEPTH_SCAN = 2;
const DEPTH_VERIFY = 3;

const rng = (() => {
  let s = 0x9e3779b9;
  return () => {
    s ^= s << 13; s >>>= 0; s ^= s >> 17; s ^= s << 5; s >>>= 0;
    return s / 0xffffffff;
  };
})();
const randInt = (n) => Math.floor(rng() * n);
const pick = (arr) => arr[randInt(arr.length)];

const levelWeights = {
  'mate-1': ['beginner', 'beginner', 'easy'],
  'mate-2': ['easy', 'easy', 'intermediate'],
  'mate-3': ['intermediate', 'intermediate', 'advanced'],
  forks: ['easy', 'intermediate', 'intermediate'],
  pins: ['intermediate', 'advanced', 'advanced'],
  skewers: ['advanced', 'advanced', 'expert'],
  discovered: ['advanced', 'expert', 'expert'],
  'double-attacks': ['intermediate', 'advanced', 'advanced'],
  deflection: ['advanced', 'expert', 'expert'],
  attraction: ['expert', 'expert', 'master'],
  'back-rank': ['advanced', 'intermediate', 'advanced'],
  endgame: ['advanced', 'expert', 'master', 'master'],
};
const flexible = new Set(['forks', 'pins', 'double-attacks', 'endgame', 'mate-1', 'mate-2']);
const LEVELS = ['beginner', 'easy', 'intermediate', 'advanced', 'expert', 'master'];

const keyOf = (fen) => {
  const [placement, turn] = fen.split(' ');
  return `${placement}|${turn}`;
};

// ---------------- position pool: random playouts + sparse endgames ----------------
function randomMove(chess) {
  const moves = chess.moves();
  if (!moves.length) return null;
  const weighted = [];
  for (const m of moves) {
    let w = 1;
    if (m.includes('x')) w = 4;
    if (m.includes('+') || m.includes('#')) w = 2;
    if (rng() < 0.08) w = 20; // occasional tactical-ish move
    for (let i = 0; i < w; i++) weighted.push(m);
  }
  return pick(weighted);
}

function buildPool() {
  const pool = [];
  const seen = new Set();
  const add = (fen) => {
    if (seen.has(fen)) return;
    const c = new Chess(fen);
    const pieces = c.board().flat().filter(Boolean).length;
    if (pieces < 6 || pieces > 32) return;
    if (c.turn === 'b' && false) return;
    seen.add(fen);
    pool.push(fen);
  };
  // random games, sampling positions
    const games = 26;
    for (let g = 0; g < games; g++) {
      const c = new Chess();
      const plies = 60 + randInt(80);
      for (let i = 0; i < plies; i++) {
        if (i % 4 === 0) add(c.fen());
        const m = randomMove(c);
        if (!m) break;
        c.move(m);
        if (c.isCheckmate() || c.isStalemate() || c.isDraw()) break;
      }
    }
    // longer games for sparse endgames
    for (let g = 0; g < 14; g++) {
      const c = new Chess();
      const plies = 100 + randInt(80);
      for (let i = 0; i < plies; i++) {
        if (i % 6 === 0) add(c.fen());
        const m = randomMove(c);
        if (!m) break;
        c.move(m);
        if (c.isCheckmate() || c.isStalemate() || c.isDraw()) break;
      }
    }
    return pool;
}

// ---------------- verification ----------------
function verifyTactic(fen, san) {
  const before = new Chess(fen);
  if (!before.move(san)) return null;
  const solver = before.turn();
  const moverPov = (s) => (solver === 'w' ? s : -s);
  const rootDiff = moverPov(materialScore(before));
  if (rootDiff >= 200) return null; // already winning; not a puzzle
  // exact best move must be the solution and the score must be a clear gain
  const bm = bestMove(fen, DEPTH_VERIFY, 700);
  if (!bm.move) return null;
  if (bm.move !== san) return null;
  if (bm.score < 200) return null;
  // concrete material gain along a best-defense line (greedy PV, depth 4 steps)
  let c = new Chess(fen);
  const line = [san];
  c.move(san);
  let guard = 0;
  while (guard++ < 12) {
    if (c.isCheckmate() || c.isStalemate() || c.isDraw()) break;
    const bm2 = bestMove(c.fen(), 2, 300);
    if (!bm2.move) break;
    c.move(bm2.move);
    line.push(bm2.move);
  }
  const gain = moverPov(materialScore(c));
  const gainAtStart = moverPov(materialScore(new Chess(fen)));
  return { line, gain, gainAtStart, score: bm.score };
}

function verifyMate(fen, plies, line) {
  const c = new Chess(fen);
  for (const san of line) {
    if (!c.move(san)) return null;
  }
  if (!c.isCheckmate()) return null;
  // exhaustive re-proof: exactly this distance
  const again = shortestMate(fen, 4000);
  if (!again || again.plies !== plies) return null;
  return line;
}

function levelFor(cat) {
  const w = levelWeights[cat] || ['intermediate'];
  return pick(w);
}

function makePuzzle(fen, san, category, plies = null, line = null) {
  const before = new Chess(fen);
  const solver = before.turn();
  const solverName = solver === 'w' ? 'White' : 'Black';
  const isMate = category.startsWith('mate-');
  let explanation;
  if (isMate) {
    explanation = `Forced mate in ${plies / 2}: ${line.join(' ')}. Every reply is covered by the exhaustive mate proof, and the line ends in checkmate.`;
  } else {
    const v = verifyTactic(fen, san);
    const gain = v ? v.gain : 0;
    const gainText = gain > 0
      ? `After the best defense the solver is up about ${gain / 100} pawn${Math.abs(gain) === 100 ? '' : 's'} (verified by depth-${DEPTH_VERIFY} search).`
      : 'The position wins material after the best defense (verified by search).';
    explanation = `${solverName} plays ${san}. ${gainText} The motif is ${category.replace('-', ' ')}.`;
  }
  const hint = {
    'mate-1': 'Find the checking move that cannot be answered.',
    'mate-2': 'Force a reply, then deliver mate.',
    'mate-3': 'Work backwards from the mate.',
    forks: 'Look for one move attacking two valuable pieces.',
    pins: 'Find a piece that cannot move because the king would be exposed.',
    skewers: 'Look along a rank, file or diagonal toward the king.',
    discovered: 'Move one piece to reveal an attack from another.',
    'double-attacks': 'One move creating two simultaneous threats.',
    deflection: 'Remove the defender and the target falls.',
    attraction: 'Offer a piece to lure the defender away.',
    'back-rank': 'Look for the weak back rank and the mate behind it.',
    endgame: 'Count the key squares and use the king actively.',
  }[category];
  const titles = {
    'mate-1': 'Mate in one', 'mate-2': 'Mate in two', 'mate-3': 'Mate in three',
    forks: 'Fork', pins: 'Pin', skewers: 'Skewer', discovered: 'Discovered attack',
    'double-attacks': 'Double attack', deflection: 'Deflection', attraction: 'Attraction',
    'back-rank': 'Back-rank tactic', endgame: 'Endgame technique',
  };
  return {
    id: `${category}-${String(Math.floor(rng() * 1e9)).toString(36)}`,
    fen,
    solution: isMate ? line : [san],
    category,
    level: levelFor(category),
    title: titles[category],
    hint,
    explanation,
  };
}

function main() {
  const t0 = Date.now();
  const pool = buildPool();
  console.log(`pool=${pool.length} in ${Date.now() - t0}ms`);

  const found = new Map(); // cat -> puzzle[]
  const seenFens = new Set();
  const tried = new Set();

  const accept = (fen, san, category, plies, line) => {
    const key = keyOf(fen);
    if (seenFens.has(key)) return;
    const p = makePuzzle(fen, san, category, plies, line);
    seenFens.add(key);
    if (!found.has(category)) found.set(category, []);
    found.get(category).push(p);
  };

  // ---- mates and tactics over the pool ----
  let scanned = 0;
  for (const fen of pool) {
    if (Date.now() - START > GEN_BUDGET_MS) break;
    scanned++;
    const c = new Chess(fen);
    const solver = c.turn();
    const solverPovDiff = (solver === 'w' ? 1 : -1) * materialScore(c);
    const isSparse = c.board().flat().filter(Boolean).length <= 7;

    // mate puzzles: a forced mate inside the search horizon (score is a mate score)
    if (Date.now() - START > GEN_BUDGET_MS - 20000) break;
    const bm = bestMove(fen, DEPTH_SCAN, 250);
    if (!bm.move) continue;
    if (bm.score >= MATE - 40) {
      const sm = shortestMate(fen, 2500);
      if (sm && sm.plies <= 5) {
        const cat = sm.plies === 1 ? 'mate-1' : sm.plies === 3 ? 'mate-2' : 'mate-3';
        if ((found.get(cat) || []).length < TARGETS[cat] && verifyMate(fen, sm.plies, sm.line)) {
          accept(fen, sm.line[0], cat, sm.plies, sm.line);
        }
      }
      continue;
    }
    const cat = classifyMove(fen, bm.move);
    if (!cat || cat === 'mate-1') continue;
    if ((found.get(cat) || []).length >= TARGETS[cat]) continue;
    const v = verifyTactic(fen, bm.move);
    if (!v) continue;
    if (v.score < 200) continue;
    if (v.gainAtStart >= 200) continue;
    accept(fen, bm.move, cat);
  }
  console.log(`scanned=${scanned} elapsed=${Date.now() - START}ms`);
  console.log('raw counts', Object.fromEntries([...found.entries()].map(([k, v]) => [k, v.length])));

  // ---- targeted top-ups for sparse categories (back-rank/attraction/deflection/skewers/discovered) ----
  const topUpCats = ['back-rank', 'attraction', 'deflection', 'skewers', 'discovered', 'pins'];
  let ti = 0;
  while (ti < 4000 && Date.now() - START < GEN_BUDGET_MS - 15000) {
    ti++;
    const fen = pool[randInt(pool.length)];
    const c = new Chess(fen);
    const bm = bestMove(fen, DEPTH_SCAN, 200);
    if (!bm.move) continue;
    const cat = classifyMove(fen, bm.move);
    if (!cat || cat === 'mate-1') continue;
    if ((found.get(cat) || []).length >= Math.max(TARGETS[cat], 8)) continue;
    const v = verifyTactic(fen, bm.move);
    if (!v || v.score < 200 || v.gainAtStart >= 200) continue;
    accept(fen, bm.move, cat);
  }
  console.log('after topup', Object.fromEntries([...found.entries()].map(([k, v]) => [k, v.length])));

  // ---- endgame top-ups: sparse positions with a concrete win/promotion ----
  let ei = 0;
  while (ei < 3000 && Date.now() - START < GEN_BUDGET_MS - 10000) {
    ei++;
    const fen = pool[randInt(pool.length)];
    const c = new Chess(fen);
    if (c.board().flat().filter(Boolean).length > 8) continue;
    const bm = bestMove(fen, 2, 250);
    if (!bm.move) continue;
    if ((found.get('endgame') || []).length >= Math.max(TARGETS.endgame, 10)) continue;
    const cat = classifyMove(fen, bm.move);
    if (cat !== null && !['pins', 'forks', 'discovered'].includes(cat)) continue;
    const v = verifyTactic(fen, bm.move);
    if (!v || v.score < 200) continue;
    // sparse endgame: a promotion or a decisive material swing with few pieces
    const promotes = bm.move.includes('=');
    if (!promotes && v.gain < 300) continue;
    accept(fen, bm.move, 'endgame');
  }

  // ---- assemble: fill any remaining category slots from what exists, then top up ----
  const out = [];
  for (const cat of CATS) {
    const list = found.get(cat) || [];
    // dedupe by fen and by solution line
    const seenLocal = new Set();
    for (const p of list) {
      const k = keyOf(p.fen) + '|' + p.solution.join(' ');
      if (seenLocal.has(k)) continue;
      seenLocal.add(k);
      out.push(p);
      if (out.filter((x) => x.category === cat).length >= TARGETS[cat]) break;
    }
  }
  console.log('assembled', out.length, Object.fromEntries(CATS.map((c) => [c, out.filter((x) => x.category === c).length])));

  // level balancing: ensure every level is populated and no level is empty
  const counts = () => LEVELS.reduce((a, l) => (a[l] = out.filter((p) => p.level === l).length, a), {});
  let guard = 0;
  while (guard++ < 200) {
    const cc = counts();
    const low = LEVELS.filter((l) => cc[l] < 3);
    if (!low.length) break;
    const level = low[0];
    // move a puzzle from a flexible category that currently has surplus in another level
    const cand = out.find((p) => flexible.has(p.category) && p.level !== level && out.filter((x) => x.category === p.category && x.level === p.level).length > 2);
    if (!cand) break;
    cand.level = level;
  }

  // final validation
  const errors = [];
  const fenSet = new Set();
  const boardSet = new Set();
    for (const p of out) {
      if (!CATS.includes(p.category)) errors.push(`bad category ${p.category}`);
      if (!LEVELS.includes(p.level)) errors.push(`bad level ${p.level}`);
      let c;
      try { c = new Chess(p.fen); } catch { errors.push(`illegal fen ${p.fen}`); continue; }
      const k = keyOf(p.fen);
      if (fenSet.has(k)) errors.push(`duplicate fen ${p.fen}`);
      fenSet.add(k);
      const boardKey = p.fen.split(' ')[0] + '|' + p.fen.split(' ')[1];
      if (boardSet.has(boardKey)) errors.push(`duplicate board ${boardKey}`);
      boardSet.add(boardKey);
      if (p.category.startsWith('mate-')) {
        const plies = Number(p.category.split('-')[1]) * 2;
        const v = verifyMate(p.fen, plies, p.solution);
        if (!v) errors.push(`mate verify fail ${p.id}`);
      } else {
        const v = verifyTactic(p.fen, p.solution[0]);
        if (!v) errors.push(`tactic verify fail ${p.id}`);
        else if (v.score < 200 || v.gainAtStart >= 200) errors.push(`tactic weak ${p.id} score=${v.score}`);
      }
      if (p.solution.length === 0) errors.push(`empty solution ${p.id}`);
    }
  const uniqueBoards = new Set(out.map((p) => p.fen.split(' ')[0] + '|' + p.fen.split(' ')[1])).size;

  const report = {
    total: out.length,
    byCategory: Object.fromEntries(CATS.map((c) => [c, out.filter((p) => p.category === c).length])),
    byLevel: Object.fromEntries(LEVELS.map((l) => [l, out.filter((p) => p.level === l).length])),
    uniqueFens: fenSet.size,
    uniqueBoards,
    errors,
    elapsedMs: Date.now() - START,
    scanned,
  };
  console.log(JSON.stringify(report, null, 2));

  const write = (file, data) => fs.writeFileSync(path.join(PUBLIC, file), JSON.stringify(data, null, 2) + '\n');

  if (out.length >= MIN_TOTAL && errors.length === 0) {
    write('puzzles.json', out);
    console.log('WROTE public/puzzles.json');
  } else {
    write('puzzles.partial.json', out);
    console.log('WROTE public/puzzles.partial.json (puzzles.json left unchanged)');
  }
  fs.writeFileSync(path.join(ROOT, 'scripts', 'last-gen-report.json'), JSON.stringify({ report, targets: TARGETS }, null, 2));
}

main();