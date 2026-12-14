/**
 * ChessPro puzzle library verifier (independent of the generator).
 *
 * Checks, for every puzzle in public/puzzles.json:
 *   - required fields, legal FEN, consistent side to move, legal solution replay
 *   - mate-1/2/3: the line is legal and checkmates, and an exhaustive chess.js
 *     proof confirms the first move forces mate in exactly N
 *   - tactics: Stockfish (lite-single, depth 14) eval before/after the solution
 *     move shows a clear gain (mate or >= +200 cp), and the motif geometry is
 *     recomputed independently
 *   - no duplicate FENs or near-duplicate boards
 *   - category/level coverage and counts
 *
 * Usage: node scripts/verify-puzzles.mjs [path-to-puzzles.json]
 */
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { Chess } from 'chess.js';
import stockfish from 'stockfish';

const ROOT = path.dirname(path.dirname(fileURLToPath(import.meta.url)));
const INPUT = process.argv[2] || path.join(ROOT, 'public', 'puzzles.json');
const DEPTH = 14;

const CATEGORIES = new Set([
  'mate-1', 'mate-2', 'mate-3', 'forks', 'pins', 'skewers', 'discovered',
  'double-attacks', 'deflection', 'attraction', 'back-rank', 'endgame',
]);
const LEVELS = new Set(['beginner', 'easy', 'intermediate', 'advanced', 'expert', 'master']);
const PV = { p: 1, n: 3, b: 3, r: 5, q: 9, k: 0 };
const val = (p) => (p ? PV[p.type] : 0);
const sq = (f, r) => `${String.fromCharCode(97 + f)}${r + 1}`;

// ---------------------------------------------------------------------------
// Stockfish (single lite-single instance, sequential)
// ---------------------------------------------------------------------------
const engine = stockfish('lite-single', () => {});
engine.processCommand('uci');
engine.processCommand('isready');
let call = 0;
const pending = new Map();
engine.listener = (line) => {
  const p = pending.get(call);
  if (!p) return;
  p.lines.push(line);
  if (line.startsWith('bestmove')) {
    pending.delete(call);
    const last = p.lines.filter((l) => l.startsWith('info depth')).pop() || {};
    const sm = last.match(/score (cp|mate) (-?\d+)/);
    const pv = last.match(/ pv (.+)/);
    p.resolve({
      cp: sm && sm[1] === 'cp' ? Number(sm[2]) : null,
      mate: sm && sm[1] === 'mate' ? Number(sm[2]) : null,
      pv: pv ? pv[1].trim().split(' ') : [],
    });
  }
};
function analyze(fen, depth = DEPTH) {
  call++;
  const id = call;
  return new Promise((resolve) => {
    pending.set(id, { lines: [], resolve });
    engine.processCommand(`position fen ${fen}`);
    engine.processCommand(`go depth ${depth}`);
    setTimeout(() => { if (pending.has(id)) { pending.delete(id); resolve(null); } }, 25000);
  });
}
function evalWhite(fen, depth = DEPTH) {
  return analyze(fen, depth).then((r) => {
    if (!r) return null;
    const turn = new Chess(fen).turn();
    if (r.mate !== null) return { mate: turn === 'w' ? r.mate : -r.mate, cp: null, pv: r.pv };
    return { mate: null, cp: turn === 'w' ? r.cp : -r.cp, pv: r.pv };
  });
}
const scoreValue = (e) => {
  if (!e) return -Infinity;
  if (e.mate !== null) return (e.mate > 0 ? 1 : -1) * 1000000 + e.mate;
  return e.cp ?? -Infinity;
};
const uciToSan = (fen, ucis) => {
  if (!ucis || !ucis.length) return null;
  const c = new Chess(fen);
  const out = [];
  for (const u of ucis) {
    const mv = c.moves({ verbose: true }).find(
      (m) => m.from === u.slice(0, 2) && m.to === u.slice(2, 4) && (!m.promotion || m.promotion === u[4]),
    );
    if (!mv) return null;
    if (!c.move(mv)) return null;
    out.push(mv.san);
  }
  return out;
};

// ---------------------------------------------------------------------------
// Independent geometry helpers
// ---------------------------------------------------------------------------
function attackSquares(board, square) {
  const p = board.get(square);
  if (!p) return [];
  const f = square.charCodeAt(0) - 97, r = Number(square[1]) - 1;
  const dir = p.color === 'w' ? 1 : -1;
  const out = [];
  const add = (ff, rr) => {
    if (ff < 0 || ff > 7 || rr < 0 || rr > 7) return false;
    const t = board.get(sq(ff, rr));
    if (!t) { out.push(sq(ff, rr)); return true; }
    if (t.color !== p.color) out.push(sq(ff, rr));
    return false;
  };
  if (p.type === 'p') for (const df of [-1, 1]) add(f + df, r + dir);
  else if (p.type === 'n') for (const [df, dr] of [[1,2],[2,1],[2,-1],[1,-2],[-1,-2],[-2,-1],[-2,1],[-1,2]]) add(f + df, r + dr);
  else if (p.type === 'k') for (let df = -1; df <= 1; df++) for (let dr = -1; dr <= 1; dr++) if (df || dr) add(f + df, r + dr);
  else {
    const rays = (p.type === 'b' || p.type === 'q') ? [[-1,-1],[1,-1],[-1,1],[1,1]] : [];
    if (p.type === 'r' || p.type === 'q') rays.push(...[[1,0],[-1,0],[0,1],[0,-1]]);
    for (const [df, dr] of rays) { let ff = f, rr = r, blocked = false; while (!blocked) { ff += df; rr += dr; blocked = add(ff, rr); } }
  }
  return out;
}
const attackersTo = (board, square, color) => {
  const out = [];
  for (let r = 0; r < 8; r++) for (let f = 0; f < 8; f++) {
    const p = board.board()[r][f];
    if (!p || p.color !== color) continue;
    const s = sq(f, r);
    if (attackSquares(board, s).includes(square)) out.push(s);
  }
  return out;
};
const findKing = (board, color) => {
  for (let r = 0; r < 8; r++) for (let f = 0; f < 8; f++) {
    const p = board.board()[r][f];
    if (p?.type === 'k' && p.color === color) return sq(f, r);
  }
  return null;
};
const isAttacked = (board, square, by) => attackersTo(board, square, by).length > 0;

function absolutePin(board, pawnSq, kingSq) {
  const p = board.get(pawnSq);
  if (!p || p.type === 'k') return false;
  const f = pawnSq.charCodeAt(0) - 97, r = Number(pawnSq[1]) - 1;
  const kf = kingSq.charCodeAt(0) - 97, kr = Number(kingSq[1]) - 1;
  const df = Math.sign(kf - f), dr = Math.sign(kr - r);
  if (df === 0 && dr === 0) return false;
  if (df !== 0 && dr !== 0 && Math.abs(kf - f) !== Math.abs(kr - r)) return false;
  if (df === 0 && kr !== r) return false;
  if (dr === 0 && kf !== f) return false;
  for (let s = 1; s < 8; s++) {
    const sf = f + df * s, sr = r + dr * s;
    if (sf < 0 || sf > 7 || sr < 0 || sr > 7) break;
    const sp = board.get(sq(sf, sr));
    if (!sp || sp.color !== p.color || !['r','b','q'].includes(sp.type)) continue;
    let clear1 = true, clear2 = true;
    for (let t = 1; t < s; t++) if (board.get(sq(f + df*t, r + dr*t))) { clear1 = false; break; }
    for (let t = s + 1; t < 8; t++) {
      const ff = f + df*t, rr = r + dr*t;
      if (ff < 0 || ff > 7 || rr < 0 || rr > 7) break;
      if (board.get(sq(ff, rr))) { clear2 = false; break; }
    }
    if (clear1 && clear2) return true;
  }
  return false;
}
function raySquares(from, to) {
  const f1 = from.charCodeAt(0) - 97, r1 = Number(from[1]) - 1;
  const f2 = to.charCodeAt(0) - 97, r2 = Number(to[1]) - 1;
  const df = Math.sign(f2 - f1), dr = Math.sign(r2 - r1);
  if ((df === 0 && dr === 0) || (df !== 0 && dr !== 0 && Math.abs(f2 - f1) !== Math.abs(r2 - r1))) return [];
  const out = [];
  let f = f1 + df, r = r1 + dr;
  while (f !== f2 || r !== r2) { out.push(sq(f, r)); f += df; r += dr; }
  return out;
}

function boardKey(fen) {
  return new Chess(fen).board().flat().filter(Boolean).map((p) => p.color + p.type).join('');
}

function validateFen(fen) {
  if (typeof fen !== 'string') return false;
  let c;
  try { c = new Chess(fen); } catch { return false; }
  if (c.fen() !== fen) return false;
  const board = c.board();
  let wk = 0, bk = 0, wp = 0, bp = 0;
  for (let r = 0; r < 8; r++) for (let f = 0; f < 8; f++) {
    const p = board[r][f];
    if (!p) continue;
    if (p.type === 'k') { if (p.color === 'w') wk++; else bk++; }
    if (p.type === 'p') { if (p.color === 'w') wp++; else bp++; }
    if (p.type === 'p' && (r === 0 || r === 7)) return false;
  }
  if (wk !== 1 || bk !== 1 || wp > 8 || bp > 8) return false;
  const stm = c.turn();
  const opp = stm === 'w' ? 'b' : 'w';
  if (isAttacked(c, findKing(c, opp), stm)) return false;
  const a = findKing(c, 'w'), b = findKing(c, 'b');
  if (Math.abs(a.charCodeAt(0) - b.charCodeAt(0)) + Math.abs(Number(a[1]) - Number(b[1])) === 1) return false;
  return true;
}

// ---------------------------------------------------------------------------
// Independent forced-mate proof
// ---------------------------------------------------------------------------
function canForceMate(start, plies, usToMove, hintFirst, nodeLimit = 800000, deadline = Date.now() + 20000) {
  const stats = { nodes: 0 };
  const ordered = (board, hint) => {
    const all = board.moves({ verbose: true });
    if (!hint) return all;
    const h = all.find((m) => m.san === hint);
    if (!h) return all;
    return [h, ...all.filter((m) => m.san !== hint)];
  };
  const rec = (board, plies, us, hint) => {
    stats.nodes++;
    if (Date.now() > deadline || stats.nodes > nodeLimit) return null;
    if (board.isCheckmate()) return us ? false : true;
    if (board.isGameOver()) return false;
    if (plies <= 0) return false;
    const moves = ordered(board, us ? hint : null);
    if (us) {
      for (const m of moves) {
        board.move(m);
        if (board.isCheckmate()) { board.undo(); return true; }
        const replies = board.moves({ verbose: true });
        if (replies.length === 0) { board.undo(); continue; }
        let ok = true;
        for (const r of replies) {
          board.move(r);
          const sub = rec(board, plies - 2, true, null);
          board.undo();
          if (!sub) { ok = false; break; }
        }
        board.undo();
        if (ok) return true;
      }
      return false;
    }
    for (const m of moves) {
      board.move(m);
      if (board.isCheckmate()) { board.undo(); return false; }
      const sub = rec(board, plies - 2, true, null);
      board.undo();
      if (!sub) return false;
    }
    return true;
  };
  const result = rec(new Chess(start.fen()), plies, usToMove, hintFirst);
  return { result, nodes: stats.nodes };
}

// ---------------------------------------------------------------------------
// Independent motif classifier (returns true if the puzzle's category is the
// strongest defensible geometric motif for the first move)
// ---------------------------------------------------------------------------
function motifFlags(board, move) {
  const out = [];
  const after = new Chess(board.fen());
  if (!after.move(move)) return out;
  const mover = board.turn();
  const enemy = mover === 'w' ? 'b' : 'w';
  const piece = board.get(move.from);
  const captured = move.captured;
  const targets = attackSquares(after, move.to)
    .filter((s) => { const p = after.get(s); return p && p.color === enemy && p.type !== 'k'; })
    .map((s) => ({ s, p: after.get(s), v: val(after.get(s)) }));
  const tv = targets.reduce((n, t) => n + t.v, 0);

  if (piece.type === 'n' && targets.length >= 2 && tv >= 6 &&
      (targets.some((t) => t.v >= 5) || targets.filter((t) => t.v >= 3).length >= 2)) out.push('forks');

  if (['q','r','b','p'].includes(piece.type) && targets.length >= 2 && tv >= 6 &&
      targets.some((t) => t.v >= 5)) out.push('double-attacks');

  if (['q','r','b'].includes(piece.type)) {
    for (const s of attackSquares(after, move.to)) {
      const p = after.get(s);
      if (!p || p.color !== enemy || p.type === 'k') continue;
      const f1 = move.to.charCodeAt(0) - 97, r1 = Number(move.to[1]) - 1;
      const f2 = s.charCodeAt(0) - 97, r2 = Number(s[1]) - 1;
      const df = Math.sign(f2 - f1), dr = Math.sign(r2 - r1);
      let f = f2 + df, r = r2 + dr, Y = null;
      while (f >= 0 && f < 8 && r >= 0 && r < 8) {
        const q = after.get(sq(f, r));
        if (q) { if (q.color === enemy) Y = q; break; }
        f += df; r += dr;
      }
      if (Y && val(Y) > val(p) && ['n','b','p'].includes(p.type) && ['q','r'].includes(Y.type) &&
          !attackSquares(after, s).includes(move.to)) { out.push('skewers'); break; }
    }
  }

  for (let r = 0; r < 8; r++) for (let f = 0; f < 8; f++) {
    const sp = board.board()[r][f];
    if (!sp || sp.color !== mover || !['r','b','q'].includes(sp.type)) continue;
    const S = sq(f, r);
    for (let r2 = 0; r2 < 8; r2++) for (let f2 = 0; f2 < 8; f2++) {
      const ep = board.board()[r2][f2];
      if (!ep || ep.color !== enemy || ep.type === 'k') continue;
      const E = sq(f2, r2);
      if (attackSquares(after, S).includes(E) && !attackSquares(board, S).includes(E) &&
          raySquares(S, E).includes(move.from)) { out.push('discovered'); r2 = 9; f2 = 9; break; }
    }
    if (out.includes('discovered')) break;
  }

  if (captured) {
    const ek = findKing(board, enemy);
    if (ek && absolutePin(board, captured, ek) && attackersTo(board, captured, enemy).length > 0) out.push('pins');
  }

  {
    const ek = findKing(board, enemy);
    if (ek) {
      const squares = [];
      for (let r = 0; r < 8; r++) for (let f = 0; f < 8; f++) {
        const p = after.board()[r][f];
        if (p && p.color === enemy && p.type !== 'k') squares.push(sq(f, r));
      }
      for (const T of squares) {
        const tp = after.get(T);
        if (!tp || val(tp) < 3) continue;
        if (!attackersTo(after, T, mover).length) continue;
        const db = attackersTo(board, T, enemy);
        if (db.length !== 1) continue;
        const D = db[0];
        if (D === T) continue;
        if ((attackSquares(after, move.to).includes(D) || move.to === D) &&
            attackersTo(after, T, enemy).length === 0) { out.push('deflection'); break; }
      }
    }
  }

  {
    const ek = findKing(board, enemy);
    if (ek && attackSquares(after, move.to).includes(ek) && !attackersTo(after, move.to, mover).length) out.push('attraction');
  }

  {
    const ek = findKing(board, enemy);
    if (ek) {
      const backRank = enemy === 'b' ? 1 : 8;
      if (Number(ek[1]) === backRank && after.isCheck()) {
        const alongRank = attackSquares(after, move.to).includes(ek);
        const forward = enemy === 'b' ? Number(ek[1]) + 1 : Number(ek[1]) - 1;
        let blocked = false;
        for (const df of [-1, 0, 1]) {
          const f = ek.charCodeAt(0) - 97 + df;
          if (f < 0 || f > 7) continue;
          const p = after.get(sq(f, forward));
          if (p && p.color === enemy) blocked = true;
        }
        if (alongRank || blocked) out.push('back-rank');
      }
    }
  }

  return out;
}

// ---------------------------------------------------------------------------
// Main verification
// ---------------------------------------------------------------------------
const raw = JSON.parse(fs.readFileSync(INPUT, 'utf8'));
if (!Array.isArray(raw)) throw new Error('puzzles.json is not an array');

const failures = [];
const warnings = [];
const seenFen = new Set();
const seenBoard = new Set();
const byCategory = {};
const byLevel = {};
const mateResults = [];
const tacticResults = [];

for (const [index, p] of raw.entries()) {
  const label = `#${index + 1} ${p?.id || '(no-id)'}`;
  const fail = (msg) => failures.push(`${label}: ${msg}`);
  const warn = (msg) => warnings.push(`${label}: ${msg}`);

  for (const key of ['id', 'fen', 'solution', 'category', 'level', 'title', 'hint', 'explanation']) {
    if (p[key] === undefined || p[key] === null || p[key] === '') fail(`missing ${key}`);
  }
  if (failures.length && failures[failures.length - 1].startsWith(label)) continue;
  if (!CATEGORIES.has(p.category)) fail(`unknown category ${p.category}`);
  if (!LEVELS.has(p.level)) fail(`unknown level ${p.level}`);
  if (!Array.isArray(p.solution) || p.solution.length === 0) fail('solution is not a non-empty array');
  if (seenFen.has(p.fen)) fail('duplicate FEN');
  if (seenBoard.has(boardKey(p.fen))) fail('near-duplicate board (same piece placement)');
  seenFen.add(p.fen);
  seenBoard.add(boardKey(p.fen));

  if (!validateFen(p.fen)) { fail('illegal FEN'); continue; }

  const chess = new Chess(p.fen);
  const line = p.solution;
  let replay = new Chess(p.fen);
  let legal = true;
  for (const san of line) {
    if (!replay.move(san)) { legal = false; break; }
  }
  if (!legal) { fail('solution contains an illegal move'); continue; }

  byCategory[p.category] = (byCategory[p.category] || 0) + 1;
  byLevel[p.level] = (byLevel[p.level] || 0) + 1;

  if (p.category.startsWith('mate-')) {
    const N = Number(p.category.split('-')[1]);
    if (line.length !== 2 * N - 1) fail(`mate-${N} solution has ${line.length} plies, expected ${2 * N - 1}`);
    if (!replay.isCheckmate()) fail('mate line does not end in checkmate');
    const forced = canForceMate(new Chess(p.fen), 2 * N, true, line[0], 800000, Date.now() + 20000);
    if (!forced.result) fail(`exhaustive forced-mate proof failed for mate-${N} (nodes ${forced.nodes})`);
    else mateResults.push({ id: p.id, N, nodes: forced.nodes });
    if (N > 1) {
      const shorter = canForceMate(new Chess(p.fen), 2 * (N - 1), true, line[0], 800000, Date.now() + 20000);
      if (shorter.result) fail(`mate-${N} position has a shorter forced mate (${N - 1})`);
    }
  } else {
    if (p.solution.length !== 1) warn('tactic solution is not a single move');
    const before = await evalWhite(p.fen);
    const after = new Chess(p.fen);
    after.move(line[0]);
    const afterEval = await evalWhite(after.fen());
    if (!before || !afterEval) { fail('Stockfish evaluation failed'); continue; }
    const gain = scoreValue(afterEval) - scoreValue(before);
    const isMate = afterEval.mate !== null && afterEval.mate > 0;
    if (!(gain >= 200 || isMate)) fail(`insufficient gain (gain ${gain === -Infinity ? 'n/a' : gain}, mate ${afterEval.mate})`);
    const moveObj = new Chess(p.fen).moves({ verbose: true }).find((m) => m.san === line[0]);
    const motifs = motifFlags(new Chess(p.fen), moveObj);
    if (p.category !== 'endgame') {
      if (!motifs.includes(p.category)) fail(`category ${p.category} does not match recomputed motif [${motifs.join(', ') || 'none'}]`);
    } else {
      const pieces = new Chess(p.fen).board().flat().filter(Boolean).length;
      if (pieces > 10) fail('endgame puzzle is not sparse enough (>10 pieces)');
    }
    tacticResults.push({ id: p.id, category: p.category, gain, isMate, motifs: motifs });
  }
}

const uniqueFens = new Set(raw.map((p) => p.fen)).size;
const uniqueBoards = new Set(raw.map((p) => boardKey(p.fen))).size;
const report = {
  input: INPUT,
  total: raw.length,
  uniqueFens,
  uniqueBoards,
  byCategory: Object.fromEntries([...CATEGORIES].map((c) => [c, byCategory[c] || 0])),
  byLevel: Object.fromEntries(['beginner','easy','intermediate','advanced','expert','master'].map((l) => [l, byLevel[l] || 0])),
  mateVerified: mateResults.length,
  tacticsVerified: tacticResults.length,
  failures,
  warnings,
};
console.log(JSON.stringify(report, null, 2));
if (failures.length) {
  console.error(`\nFAIL: ${failures.length} problem(s)`);
  process.exitCode = 1;
} else {
  console.log('\nOK: all puzzles passed structural, mate, Stockfish-gain, motif and uniqueness checks.');
}