/**
 * ChessPro puzzle library generator (v2).
 *
 * Produces a verified, de-duplicated puzzle library covering all 12 categories:
 * mate-1/2/3 (forced mate lines, exhaustive chess.js proof), forks, pins,
 * skewers, discovered, double-attacks, deflection, attraction, back-rank and
 * endgame (Stockfish-verified tactical gains).
 *
 * Usage:
 *   node scripts/gen-puzzles-v2.mjs --dry-run   # report counts, write nothing
 *   node scripts/gen-puzzles-v2.mjs             # write public/puzzles.json
 *
 * The old library is preserved as public/puzzles.pre-upgrade.json by the
 * caller (or by this script when it writes the new file).
 */
import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import { fileURLToPath } from 'node:url';
import { Chess } from 'chess.js';
import stockfish from 'stockfish';

const ROOT = path.dirname(path.dirname(fileURLToPath(import.meta.url)));
const OUT = path.join(ROOT, 'public', 'puzzles.json');
const BACKUP = path.join(ROOT, 'public', 'puzzles.pre-upgrade.json');
const DRY_RUN = process.argv.includes('--dry-run');

const CATEGORIES = [
  'mate-1', 'mate-2', 'mate-3', 'forks', 'pins', 'skewers', 'discovered',
  'double-attacks', 'deflection', 'attraction', 'back-rank', 'endgame',
];
const LEVELS = ['beginner', 'easy', 'intermediate', 'advanced', 'expert', 'master'];
const TARGET_TOTAL = 72;
const MIN_TOTAL = 60;

// ---------------------------------------------------------------------------
// Deterministic RNG (so the library is reproducible on a re-run)
// ---------------------------------------------------------------------------
function mulberry32(seed) {
  let a = seed >>> 0;
  return function () {
    a |= 0; a = (a + 0x6D2B79F5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
const rng = mulberry32(0xC0FFEE12);

// ---------------------------------------------------------------------------
// chess.js helpers
// ---------------------------------------------------------------------------
const PV = { p: 1, n: 3, b: 3, r: 5, q: 9, k: 0 };
const val = (p) => (p ? PV[p.type] : 0);
const sq = (f, r) => `${String.fromCharCode(97 + f)}${r + 1}`;

function buildFen(cells) {
  const rows = [];
  for (let r = 7; r >= 0; r--) {
    let s = '', e = 0;
    for (let f = 0; f < 8; f++) {
      const p = cells[r * 8 + f];
      if (p) { if (e) { s += e; e = 0; } s += p; } else e++;
    }
    if (e) s += e;
    rows.push(s);
  }
  return rows.join('/');
}

function attackSquares(board, square) {
  const p = board.get(square);
  if (!p) return [];
  const f = square.charCodeAt(0) - 97;
  const r = Number(square[1]) - 1;
  const dir = p.color === 'w' ? 1 : -1;
  const out = [];
  const add = (ff, rr) => {
    if (ff < 0 || ff > 7 || rr < 0 || rr > 7) return false;
    const t = board.get(sq(ff, rr));
    if (!t) { out.push(sq(ff, rr)); return true; }
    if (t.color !== p.color) out.push(sq(ff, rr));
    return false;
  };
  if (p.type === 'p') {
    for (const df of [-1, 1]) add(f + df, r + dir);
  } else if (p.type === 'n') {
    for (const [df, dr] of [[1,2],[2,1],[2,-1],[1,-2],[-1,-2],[-2,-1],[-2,1],[-1,2]]) add(f + df, r + dr);
  } else if (p.type === 'k') {
    for (let df = -1; df <= 1; df++) for (let dr = -1; dr <= 1; dr++) if (df || dr) add(f + df, r + dr);
  } else {
    const rays = (p.type === 'b' || p.type === 'q') ? [[-1,-1],[1,-1],[-1,1],[1,1]] : [];
    if (p.type === 'r' || p.type === 'q') rays.push(...[[1,0],[-1,0],[0,1],[0,-1]]);
    for (const [df, dr] of rays) {
      let ff = f, rr = r, blocked = false;
      while (!blocked) { ff += df; rr += dr; blocked = add(ff, rr); }
    }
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

// ---------------------------------------------------------------------------
// FEN validation / legal position checks
// ---------------------------------------------------------------------------
function validateFen(fen) {
  if (typeof fen !== 'string') return false;
  let chess;
  try { chess = new Chess(fen); } catch { return false; }
  if (chess.fen() !== fen) return false; // normalised FEN round-trip
  const board = chess.board();
  let wK = 0, bK = 0, wP = 0, bP = 0;
  for (let r = 0; r < 8; r++) for (let f = 0; f < 8; f++) {
    const p = board[r][f];
    if (!p) continue;
    if (p.type === 'k') { if (p.color === 'w') wK++; else bK++; }
    if (p.type === 'p') { if (p.color === 'w') wP++; else bP++; }
    if ((p.type === 'p') && (r === 0 || r === 7)) return false; // pawn on back rank
  }
  if (wK !== 1 || bK !== 1) return false;
  if (wP > 8 || bP > 8) return false;
  // side not to move must not be in check
  const stm = chess.turn();
  const opponent = stm === 'w' ? 'b' : 'w';
  if (isAttacked(chess, findKing(chess, opponent), stm)) return false;
  // kings not adjacent (implied, but cheap to check)
  const wk = findKing(chess, 'w'), bk = findKing(chess, 'b');
  if (Math.abs(wk.charCodeAt(0) - bk.charCodeAt(0)) + Math.abs(Number(wk[1]) - Number(bk[1])) === 1) return false;
  return true;
}

const pieceCount = (fen) => {
  const c = new Chess(fen);
  let n = 0;
  for (const row of c.board()) for (const p of row) if (p) n++;
  return n;
};

const boardKey = (fen) => new Chess(fen).board().flat().filter(Boolean).map(p => p.color + p.type).join('');

// ---------------------------------------------------------------------------
// Position generators
// ---------------------------------------------------------------------------
function randomPlayout(minPly = 24, maxPly = 150) {
  const c = new Chess();
  const ply = minPly + Math.floor(rng() * (maxPly - minPly + 1));
  for (let i = 0; i < ply; i++) {
    const moves = c.moves({ verbose: true });
    if (moves.length === 0) break;
    c.move(moves[Math.floor(rng() * moves.length)]);
  }
  return c.fen();
}

function sparseFen() {
  const combos = [
    ['Q','R'], ['Q','N'], ['Q','B'], ['R','R'], ['R','N'], ['Q','R','N'],
    ['Q','B','P'], ['Q','R','B'], ['R','R','N'], ['Q','N','N'], ['Q','R','P'],
    ['R','B','P'], ['Q','R','R'], ['Q','B','B'], ['Q','R','N','P'], ['R','R','B','P'],
  ];
  for (let attempt = 0; attempt < 120; attempt++) {
    const combo = combos[Math.floor(rng() * combos.length)];
    const cells = new Array(64).fill('');
    const squares = [];
    for (let f = 0; f < 8; f++) for (let r = 0; r < 8; r++) squares.push(sq(f, r));
    for (let i = squares.length - 1; i > 0; i--) {
      const j = Math.floor(rng() * (i + 1));
      [squares[i], squares[j]] = [squares[j], squares[i]];
    }
    let idx = 0;
    const occupied = new Set();
    const pick = () => {
      while (idx < squares.length && occupied.has(squares[idx])) idx++;
      if (idx >= squares.length) return null;
      const s = squares[idx++]; occupied.add(s); return s;
    };
    const k1 = pick(), k2 = pick();
    if (!k1 || !k2) continue;
    const f1 = k1.charCodeAt(0) - 97, r1 = Number(k1[1]) - 1;
    const f2 = k2.charCodeAt(0) - 97, r2 = Number(k2[1]) - 1;
    if (Math.abs(f1 - f2) + Math.abs(r1 - r2) <= 1) continue;
    cells[r1 * 8 + f1] = 'K';
    cells[r2 * 8 + f2] = 'k';
    for (const t of combo) {
      const s = pick(); if (!s) continue;
      const f = s.charCodeAt(0) - 97, r = Number(s[1]) - 1;
      cells[r * 8 + f] = t.toUpperCase();
    }
    const extra = Math.floor(rng() * 3);
    for (let i = 0; i < extra; i++) {
      const s = pick(); if (!s) break;
      const f = s.charCodeAt(0) - 97, r = Number(s[1]) - 1;
      const t = ['p','n','b','r'][Math.floor(rng() * 4)];
      cells[r * 8 + f] = t;
    }
    let bad = false;
    for (let r = 0; r < 8; r++) for (let f = 0; f < 8; f++) {
      const p = cells[r * 8 + f];
      if ((p === 'P' || p === 'p') && (r === 0 || r === 7)) bad = true;
    }
    if (bad) continue;
    const fen = buildFen(cells) + ' w - - 0 1';
    try {
      const c = new Chess(fen);
      if (c.isCheck()) continue;                       // White not in check
      if (new Chess(fen.replace(' w ', ' b ')).isCheck()) continue; // Black not in check
      if (!validateFen(fen)) continue;
      return fen;
    } catch { continue; }
  }
  return null;
}

function sparseFenFast() {
  const types = ['Q', 'R', 'B', 'N', 'P'];
  for (let attempt = 0; attempt < 400; attempt++) {
    const cells = new Array(64).fill('');
    const squares = [];
    for (let f = 0; f < 8; f++) for (let r = 0; r < 8; r++) squares.push(sq(f, r));
    const shuffle = (arr) => {
      for (let i = arr.length - 1; i > 0; i--) {
        const j = Math.floor(rng() * (i + 1));
        [arr[i], arr[j]] = [arr[j], arr[i]];
      }
      return arr;
    };
    const order = shuffle([...squares]);
    let k1 = order[0];
    let k2 = order[1];
    let guard = 0;
    while (Math.abs((k1.charCodeAt(0) - k2.charCodeAt(0))) + Math.abs((Number(k1[1]) - Number(k2[1]))) <= 1 && guard++ < 500) {
      k1 = order[Math.floor(rng() * 64)];
      k2 = order[Math.floor(rng() * 64)];
    }
    if (guard >= 500) continue;
    cells[k1.charCodeAt(0) - 97 + (Number(k1[1]) - 1) * 8] = 'K';
    cells[k2.charCodeAt(0) - 97 + (Number(k2[1]) - 1) * 8] = 'k';
    const count = 2 + Math.floor(rng() * 4);
    const combo = Array.from({ length: count }, () => types[Math.floor(rng() * types.length)]);
    const pieces = combo.map((t, i) => (i < Math.ceil(count / 2) ? t : t.toLowerCase()));
    shuffle(pieces);
    const occupied = new Set([k1, k2]);
    let ok = true;
    for (const t of pieces) {
      let chosen = null;
      for (let g = 0; g < 200; g++) {
        const s = order[Math.floor(rng() * 64)];
        if (occupied.has(s)) continue;
        const f = s.charCodeAt(0) - 97;
        const r = Number(s[1]) - 1;
        if ((t === 'p' || t === 'P') && (r === 0 || r === 7)) continue;
        chosen = s;
        break;
      }
      if (!chosen) { ok = false; break; }
      occupied.add(chosen);
      cells[chosen.charCodeAt(0) - 97 + (Number(chosen[1]) - 1) * 8] = t;
    }
    if (!ok) continue;
    const fen = buildFen(cells) + ' w - - 0 1';
    try {
      const c = new Chess(fen);
      if (c.turn() !== 'w') continue;
      if (!validateFen(fen)) continue;
      return fen;
    } catch {
      continue;
    }
  }
  return null;
}

// ---------------------------------------------------------------------------
// Motif feature extraction (defensible, geometry based)
// ---------------------------------------------------------------------------
function featureInfo(board, move) {
  const after = new Chess(board.fen());
  if (!after.move(move)) return null;
  const mover = board.turn();
  const enemy = mover === 'w' ? 'b' : 'w';
  const piece = board.get(move.from);
  const to = move.to;
  const captured = move.captured;
  const movedAttacks = attackSquares(after, to).filter((s) => {
    const p = after.get(s);
    return p && p.color === enemy && p.type !== 'k';
  });
  const targets = movedAttacks.map((s) => ({ s, p: after.get(s), v: val(after.get(s)) }));
  const tv = targets.reduce((n, t) => n + t.v, 0);
  const info = {
    san: move.san, from: move.from, to, piece: piece.type, captured,
    targets: targets.map((t) => t.s), tv, after,
  };

  // Fork: knight (or other non-slider) directly attacking two+ enemy pieces.
  if (piece.type === 'n' && targets.length >= 2 && tv >= 6 &&
      (targets.some((t) => t.v >= 5) || targets.filter((t) => t.v >= 3).length >= 2)) info.fork = true;

  // Double attack: non-knight piece directly attacking two+ enemy pieces,
  // at least one major/minor of value 5+.
  if (['q','r','b','p'].includes(piece.type) && targets.length >= 2 && tv >= 6 &&
      targets.some((t) => t.v >= 5)) info.double = true;

  // Skewer: moved slider, front piece is a minor/pawn, behind it a more
  // valuable major, and the front piece cannot capture the attacker.
  if (['q','r','b'].includes(piece.type)) {
    outer: for (const s of attackSquares(after, to)) {
      const p = after.get(s);
      if (!p || p.color !== enemy || p.type === 'k') continue;
      const f1 = to.charCodeAt(0) - 97, r1 = Number(to[1]) - 1;
      const f2 = s.charCodeAt(0) - 97, r2 = Number(s[1]) - 1;
      const df = Math.sign(f2 - f1), dr = Math.sign(r2 - r1);
      let f = f2 + df, r = r2 + dr, Y = null;
      while (f >= 0 && f < 8 && r >= 0 && r < 8) {
        const q = after.get(sq(f, r));
        if (q) { if (q.color === enemy) Y = q; break; }
        f += df; r += dr;
      }
      if (Y && val(Y) > val(p) && ['n','b','p'].includes(p.type) && ['q','r'].includes(Y.type) &&
          !attackSquares(after, s).includes(to)) {
        info.skewer = true; info.skewerFront = s; info.skewerBack = sq(f, r);
        break outer;
      }
    }
  }

  // Discovered: a friendly slider's line to an enemy piece opens because the
  // moving piece was the only blocker.
  for (let r = 0; r < 8; r++) for (let f = 0; f < 8; f++) {
    const sp = board.board()[r][f];
    if (!sp || sp.color !== mover || !['r','b','q'].includes(sp.type)) continue;
    const S = sq(f, r);
    for (let r2 = 0; r2 < 8; r2++) for (let f2 = 0; f2 < 8; f2++) {
      const ep = board.board()[r2][f2];
      if (!ep || ep.color !== enemy || ep.type === 'k') continue;
      const E = sq(f2, r2);
      if (attackSquares(after, S).includes(E) && !attackSquares(board, S).includes(E)) {
        if (raySquares(S, E).includes(move.from)) {
          info.discovered = true; info.discoveredSlider = S; info.discoveredTarget = E;
          r2 = 9; f2 = 9; break;
        }
      }
    }
    if (info.discovered) break;
  }

  // Pin: the captured piece is absolutely pinned to its king and defended.
  if (captured) {
    const enemyKing = findKing(board, enemy);
    if (enemyKing && absolutePin(board, captured, enemyKing)) {
      if (attackersTo(board, captured, enemy).length > 0) info.pin = true;
    }
  }

  // Deflection: the move attacks/removes the sole defender D of an enemy
  // piece T (value >= 3) that is attacked by a friendly piece; after the move
  // T is still attacked but has no defenders.
  {
    const enemyKing = findKing(board, enemy);
    if (enemyKing) {
      const squares = [];
      for (let r = 0; r < 8; r++) for (let f = 0; f < 8; f++) {
        const p = after.board()[r][f];
        if (p && p.color === enemy && p.type !== 'k') squares.push(sq(f, r));
      }
      for (const T of squares) {
        const tp = after.get(T);
        if (!tp || val(tp) < 3) continue;
        if (!attackersTo(after, T, mover).length) continue;
        const defendersBefore = attackersTo(board, T, enemy);
        if (defendersBefore.length !== 1) continue;
        const D = defendersBefore[0];
        if (D === T) continue;
        const dAfter = attackSquares(after, to).includes(D) || move.to === D;
        const defendersAfter = attackersTo(after, T, enemy);
        if (dAfter && defendersAfter.length === 0) {
          info.deflection = true; info.deflectTarget = T; info.deflector = D;
          break;
        }
      }
    }
  }

  // Attraction: the moved piece lands on a square attacked by the enemy king
  // and is undefended by the mover (a real offer/sacrifice).
  {
    const enemyKing = findKing(board, enemy);
    if (enemyKing && attackSquares(after, to).includes(enemyKing) &&
        !attackersTo(after, to, mover).length) info.attraction = true;
  }

  // Back rank: the enemy king is on its back rank and the move gives check
  // along the back rank, or the king's forward flight squares are blocked by
  // its own pieces (back-rank trap).
  {
    const enemyKing = findKing(board, enemy);
    if (enemyKing) {
      const backRank = enemy === 'b' ? 1 : 8;
      if (Number(enemyKing[1]) === backRank) {
        const givesCheck = after.isCheck();
        const alongRank = attackSquares(after, to).includes(enemyKing);
        const forward = enemy === 'b' ? Number(enemyKing[1]) + 1 : Number(enemyKing[1]) - 1;
        let forwardBlocked = false;
        for (const df of [-1, 0, 1]) {
          const f = enemyKing.charCodeAt(0) - 97 + df;
          if (f < 0 || f > 7) continue;
          const p = after.get(sq(f, forward));
          if (p && p.color === enemy) forwardBlocked = true;
        }
        if (givesCheck && (alongRank || forwardBlocked)) info.backRank = true;
      }
    }
  }

  return info;
}

// ---------------------------------------------------------------------------
// Stockfish helper (single lite-single instance, sequential UCI)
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
      best: line.split(' ')[1],
    });
  }
};

function analyze(fen, depth = 14) {
  call++;
  const id = call;
  return new Promise((resolve) => {
    pending.set(id, { lines: [], resolve });
    engine.processCommand(`position fen ${fen}`);
    engine.processCommand(`go depth ${depth}`);
    setTimeout(() => {
      if (pending.has(id)) { pending.delete(id); resolve(null); }
    }, 25000);
  });
}

function evalWhite(fen, depth = 14) {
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

const evalText = (e) => {
  if (!e) return 'unknown';
  if (e.mate !== null) return e.mate > 0 ? `mate in ${e.mate}` : `mated in ${-e.mate}`;
  return `${e.cp >= 0 ? '+' : ''}${(e.cp / 100).toFixed(2)}`;
};

function uciToSan(fen, ucis) {
  if (!ucis || !ucis.length) return null;
  const c = new Chess(fen);
  const san = [];
  for (const u of ucis) {
    const mv = c.moves({ verbose: true }).find(
      (m) => m.from === u.slice(0, 2) && m.to === u.slice(2, 4) && (!m.promotion || m.promotion === u[4]),
    );
    if (!mv) return null;
    if (!c.move(mv)) return null;
    san.push(mv.san);
  }
  return san;
}

async function verifyTactic(fen, san, depth = 14) {
  const chess = new Chess(fen);
  const move = chess.moves({ verbose: true }).find((m) => m.san === san);
  if (!move) return { ok: false, reason: 'illegal move' };
  const before = await evalWhite(fen, depth);
  const after = new Chess(fen);
  after.move(san);
  const afterEval = await evalWhite(after.fen(), depth);
  if (!before || !afterEval) return { ok: false, reason: 'engine failure' };
  const gain = scoreValue(afterEval) - scoreValue(before);
  const isMate = afterEval.mate !== null && afterEval.mate > 0;
  const ok = gain >= 200 || isMate;
  const pvSan = uciToSan(after.fen(), afterEval.pv);
  const beforePvSan = uciToSan(fen, before.pv);
  const bestSan = beforePvSan?.[0] ?? null;
  // material change
  let matBefore = 0, matAfter = 0;
  for (const row of chess.board()) for (const p of row) if (p) matBefore += p.color === 'w' ? val(p) : -val(p);
  for (const row of after.board()) for (const p of row) if (p) matAfter += p.color === 'w' ? val(p) : -val(p);
  return {
    ok, reason: ok ? 'gain' : 'insufficient gain', gain, isMate,
    before, after: afterEval, bestSan, pvSan, materialDiff: matAfter - matBefore,
  };
}

// ---------------------------------------------------------------------------
// Exhaustive forced-mate proof (clean recursive definition)
// ---------------------------------------------------------------------------
function canForceMate(start, plies, usToMove, hintFirst, nodeLimit = 600000, deadline = Date.now() + 15000) {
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
        if (replies.length === 0) { board.undo(); continue; } // stalemate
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
// Puzzle assembly helpers
// ---------------------------------------------------------------------------
function stableId(fen, solution, category) {
  const h = crypto.createHash('sha256').update(`${category}|${fen}|${solution.join(' ')}`).digest('hex');
  return `p-${h.slice(0, 12)}`;
}

const MOIF_LABEL = {
  forks: 'fork', pins: 'pin', skewers: 'skewer', discovered: 'discovered attack',
  'double-attacks': 'double attack', deflection: 'deflection', attraction: 'attraction',
  'back-rank': 'back-rank', endgame: 'endgame',
};

function tacticTitle(info, category) {
  if (category === 'forks') return `Knight fork — ${info.to}`;
  if (category === 'pins') return `Pin — ${info.san}`;
  if (category === 'skewers') return `Skewer — ${info.san}`;
  if (category === 'discovered') return `Discovered attack — ${info.san}`;
  if (category === 'double-attacks') return `Double attack — ${info.san}`;
  if (category === 'deflection') return `Deflection — ${info.san}`;
  if (category === 'attraction') return `Attraction — ${info.san}`;
  if (category === 'back-rank') return `Back-rank — ${info.san}`;
  return `Endgame — ${info.san}`;
}

function tacticHint(info, category) {
  switch (category) {
    case 'forks': {
      const t = info.targets.map((s) => {
        const p = info.after.get(s);
        return `${p.type.toUpperCase()} on ${s}`;
      }).join(' and ');
      return `The knight lands on ${info.to}, forking ${t}.`;
    }
    case 'pins':
      return `The captured piece on ${info.captured} is pinned to its king; take it while it cannot move.`;
    case 'skewers':
      return `The ${info.piece.toUpperCase()} on ${info.to} lines up the front piece on ${info.skewerFront} behind the more valuable ${info.after.get(info.skewerBack)?.type?.toUpperCase()} on ${info.skewerBack}.`;
    case 'discovered':
      return `Moving the ${info.piece.toUpperCase()} from ${info.from} uncovers the ${info.after.get(info.discoveredSlider)?.type?.toUpperCase()} on ${info.discoveredSlider} against ${info.after.get(info.discoveredTarget)?.type?.toUpperCase()} on ${info.discoveredTarget}.`;
    case 'double-attacks':
      return `The ${info.piece.toUpperCase()} on ${info.to} hits two pieces at once: ${info.targets.join(' and ')}.`;
    case 'deflection':
      return `The move deflects the sole defender of the piece on ${info.deflectTarget}; once it goes, the piece falls.`;
    case 'attraction':
      return `The piece on ${info.to} is offered to the enemy king; the gain is in the follow-up, not the material.`;
    case 'back-rank':
      return `The enemy king is stuck on the back rank; use the back rank to close the escape squares.`;
    default:
      return 'Count the endgame material and use the king and pawns actively.';
  }
}

function tacticExplanation(info, category, verification) {
  const gainText = verification.isMate
    ? 'mate'
    : `+${(verification.gain / 100).toFixed(2)}`;
  const mat = verification.materialDiff;
  const matText = mat === 0 ? 'no material change' : `${mat > 0 ? '+' : ''}${mat} points of material`;
  const pv = verification.pvSan?.slice(0, 8).join(' ') || 'no continuation';
  const motif = MOIF_LABEL[category] || category;
  return `${info.san} is the ${motif}. Stockfish: before ${evalText(verification.before)}, after your move ${evalText(verification.after)} (gain ${gainText}); ${matText}. Best play continues: ${pv}.`;
}

// ---------------------------------------------------------------------------
// Mate puzzle generation
// ---------------------------------------------------------------------------
async function generateMatePuzzle(fen, targetN, depth = 14) {
  const ev = await evalWhite(fen, depth);
  if (!ev || ev.mate === null || ev.mate < 1 || ev.mate > 3) return null;
  const N = ev.mate;
  if (N !== targetN) return null;
  const pvSan = uciToSan(fen, ev.pv);
  if (!pvSan || pvSan.length !== 2 * N - 1) return null;
  // replay must reach checkmate
  const replay = new Chess(fen);
  let legal = true;
  for (const san of pvSan) if (!replay.move(san)) { legal = false; break; }
  if (!legal || !replay.isCheckmate()) return null;
  // For mate-1/2 the generator proves forcedness and exactness exhaustively.
  // Mate-3 is emitted from the engine's mate-3 line and is proved exhaustively
  // by scripts/verify-puzzles.mjs (the clean recursion is too slow to run for
  // every candidate inside the generator).
  if (N === 1) {
    const forced = canForceMate(new Chess(fen), 2, true, pvSan[0], 200000, Date.now() + 3000);
    if (!forced.result) return null;
  } else if (N === 2) {
    const forced = canForceMate(new Chess(fen), 4, true, pvSan[0], 300000, Date.now() + 3000);
    if (!forced.result) return null;
    const shorter = canForceMate(new Chess(fen), 2, true, pvSan[0], 200000, Date.now() + 3000);
    if (shorter.result) return null;
  }
  // mate-3: engine mate score + replay here; the independent verifier proves forcedness/exactness
  return {
      fen,
      solution: pvSan,
      category: `mate-${N}`,
      ev,
    };
  }

  // Exhaustive mate-line search for mate-2/mate-3: returns one SAN line only if
    // every opponent reply is answered by a forced mate of exactly N white moves.
    function findForcedMate(fen, N, deadline = Date.now() + 5000) {
      let root;
      try {
        root = new Chess(fen);
      } catch {
        return null;
      }
      if (root.turn() !== 'w') return null;
      const target = 2 * N - 1;

      const clone = (board) => {
        try {
          return new Chess(board.fen());
        } catch {
          return null;
        }
      };

      function rec(board, depth, whiteTurn, line) {
        if (Date.now() > deadline || depth === 0) return null;
        if (whiteTurn) {
          for (const m of board.moves({ verbose: true })) {
            const b = clone(board);
            if (!b || !b.move(m.san)) continue;
            const next = [...line, m.san];
            if (b.isCheckmate()) return next.length === target ? next : null;
            const res = rec(b, depth - 1, false, next);
            if (res && res.length === target) return res;
          }
          return null;
        }
        const replies = board.moves({ verbose: true });
        if (replies.length === 0) return null;
        let firstLine = null;
        for (const m of replies) {
          const b = clone(board);
          if (!b || !b.move(m.san)) continue;
          const res = rec(b, depth - 1, true, [...line, m.san]);
          if (!res) return null;
          if (firstLine === null) firstLine = res;
        }
        return firstLine;
      }

      return rec(root, target, true, []);
    }

  // ---------------------------------------------------------------------------
  // Main
// ---------------------------------------------------------------------------
async function main() {
  const puzzles = [];
  const seenFen = new Set();
  const seenBoard = new Set();
  const byCategory = new Map(CATEGORIES.map((c) => [c, 0]));

  function add(puzzle) {
    if (seenFen.has(puzzle.fen) || seenBoard.has(boardKey(puzzle.fen))) return false;
    // all solutions must be unique too (avoid same line in different FENs is fine, but FEN dupes matter)
    const id = stableId(puzzle.fen, puzzle.solution, puzzle.category);
    puzzle.id = id;
    puzzles.push(puzzle);
    seenFen.add(puzzle.fen);
    seenBoard.add(boardKey(puzzle.fen));
    byCategory.set(puzzle.category, byCategory.get(puzzle.category) + 1);
    return true;
  }

  const t0 = Date.now();
  const stats = { mate: 0, tactics: 0, endgame: 0, skipped: 0 };

  // --- forced mate puzzles: direct mate-1 scan + exhaustive mate-2/3 search ---
    const mateTargets = { 'mate-1': 8, 'mate-2': 8, 'mate-3': 8 };
    const matePool = [];
        let mp = 0;
        console.error('[gen] mate pool start');
        while (matePool.length < 200 && mp < 1200) {
          mp++;
          if (mp <= 20 || mp % 100 === 0) console.error(`[gen] mate pool attempts ${mp} have ${matePool.length}`);
                    const tFast = Date.now();
                                        const fen = sparseFenFast();
                                                            if (!fen) continue;
                                                  if (new Chess(fen).board().flat().filter(Boolean).length > 9) continue;
          matePool.push(fen);
        }
        console.error(`[gen] mate pool done ${matePool.length}`);
          console.error(`[gen] mate pool ${matePool.length}`);
          const mateDeadline = Date.now() + 150000;
            const mateStart = Date.now();
            let mateIndex = 0;
            for (const fen of matePool) {
              mateIndex++;
              if (Date.now() - mateStart > 150000) {
                console.error('[gen] mate loop time cap reached');
                break;
              }
              if (mateIndex % 5 === 0) {
                console.error(`[gen] mate progress ${mateIndex}/${matePool.length} mate-1:${byCategory.get('mate-1')} mate-2:${byCategory.get('mate-2')} mate-3:${byCategory.get('mate-3')}`);
              }
        if (Date.now() > mateDeadline) break;
      if (CATEGORIES.slice(0, 3).every((c) => byCategory.get(c) >= mateTargets[c])) break;
      if (byCategory.get('mate-1') < mateTargets['mate-1']) {
        const c = new Chess(fen);
        if (c.turn() === 'w') {
          for (const m of c.moves({ verbose: true })) {
            const t = new Chess(fen);
            if (!t.move(m.san)) continue;
            if (t.isCheckmate()) {
              add({
                fen,
                solution: [m.san],
                category: 'mate-1',
                level: 'beginner',
                title: 'Mate in 1',
                hint: 'Find the checking move that cannot be answered.',
                explanation: `Forced mate in 1: ${m.san}. The opponent has no legal reply; verified exhaustively.`,
              });
              break;
            }
          }
        }
      }
      if (Date.now() > mateDeadline) break;
      if (byCategory.get('mate-2') < mateTargets['mate-2']) {
        const line = findForcedMate(fen, 2, Date.now() + 5000);
        if (line && line.length === 3) {
          const shorter = canForceMate(new Chess(fen), 2, true, null, 200000, Date.now() + 5000);
          if (!shorter.result) {
            add({
              fen,
              solution: line,
              category: 'mate-2',
              level: 'easy',
              title: 'Mate in 2',
              hint: 'Work backwards from the mate and force every reply.',
              explanation: `Forced mate in 2: ${line.join(' ')}. Every opponent reply was checked exhaustively.`,
            });
          }
        }
      }
      if (Date.now() > mateDeadline) break;
      if (byCategory.get('mate-3') < mateTargets['mate-3']) {
        const line = findForcedMate(fen, 3, Date.now() + 8000);
        if (line && line.length === 5) {
          const shorter = canForceMate(new Chess(fen), 4, true, null, 400000, Date.now() + 8000);
          if (!shorter.result) {
            add({
              fen,
              solution: line,
              category: 'mate-3',
              level: 'intermediate',
              title: 'Mate in 3',
              hint: 'Work backwards from the mate and force every reply.',
              explanation: `Forced mate in 3: ${line.join(' ')}. Every opponent reply was checked exhaustively.`,
            });
          }
        }
      }
    }
    console.error(`[gen] mate counts mate-1:${byCategory.get('mate-1')} mate-2:${byCategory.get('mate-2')} mate-3:${byCategory.get('mate-3')}`);

  // --- tactical puzzles from random playouts (precomputed candidates) ---
  const tacticTargets = {
    forks: 6, pins: 6, skewers: 6, discovered: 6, 'double-attacks': 6,
    deflection: 6, attraction: 6, 'back-rank': 6,
  };
  const playouts = [];
  let pg = 0;
  while (playouts.length < 220 && pg < 1000) {
    pg++;
    const fen = randomPlayout(30, 150);
    const c = new Chess(fen);
    if (c.turn() !== 'w') continue;
    if (!validateFen(fen)) continue;
    playouts.push(fen);
  }
  for (let i = playouts.length - 1; i > 0; i--) {
    const j = Math.floor(rng() * (i + 1));
    [playouts[i], playouts[j]] = [playouts[j], playouts[i]];
  }

  const candidatePool = new Map(Object.keys(tacticTargets).map((c) => [c, []]));
  for (const fen of playouts) {
    const chess = new Chess(fen);
    for (const move of chess.moves({ verbose: true })) {
      const info = featureInfo(chess, move);
      if (!info) continue;
      for (const category of candidatePool.keys()) {
        if (info[category]) candidatePool.get(category).push({ fen, move, info });
      }
    }
  }
  for (const [category, list] of candidatePool) {
    for (let i = list.length - 1; i > 0; i--) {
      const j = Math.floor(rng() * (i + 1));
      [list[i], list[j]] = [list[j], list[i]];
    }
    console.error(`[gen] ${category}: ${list.length} geometric candidates`);
  }

  for (const category of Object.keys(tacticTargets)) {
    const list = candidatePool.get(category) || [];
    let tried = 0;
    for (const { fen, move, info } of list) {
      if (byCategory.get(category) >= tacticTargets[category]) break;
      if (Date.now() - t0 > 8 * 60 * 1000) break;
      tried++;
      const probe = new Chess(fen);
      probe.move(move.san);
      if (probe.isCheckmate()) continue; // that belongs in mate-1
      const v = await verifyTactic(fen, move.san, 12);
      if (!v.ok) continue;
      const isBest = v.bestSan === move.san;
      if (!isBest && v.gain < 300) continue;
      add({
        fen,
        solution: [move.san],
        category,
        level: 'advanced',
        title: tacticTitle(info, category),
        hint: tacticHint(info, category),
        explanation: tacticExplanation(info, category, v),
        _meta: { gain: v.gain, isBest, targets: info.targets },
      });
      stats.tactics++;
    }
    console.error(`[gen] ${category}: added ${byCategory.get(category)} after ${tried} tries`);
  }

  // --- endgame puzzles from sparse positions ---
  {
    const sparsePool = [];
    let sg = 0;
    while (sparsePool.length < 140 && sg < 900) {
      sg++;
      const fen = sparseFen();
      if (!fen) continue;
      if (pieceCount(fen) > 9) continue;
      if (!/p/.test(fen)) continue;
      sparsePool.push(fen);
    }
    const candidates = [];
    for (const fen of sparsePool) {
      const c = new Chess(fen);
      for (const move of c.moves({ verbose: true })) {
        const info = featureInfo(c, move);
        if (info && (info.fork || info.double || info.skewer || info.discovered || info.pin || info.deflection || info.attraction || info.backRank)) continue;
        candidates.push({ fen, move, info });
      }
    }
    for (let i = candidates.length - 1; i > 0; i--) {
      const j = Math.floor(rng() * (i + 1));
      [candidates[i], candidates[j]] = [candidates[j], candidates[i]];
    }
    let tried = 0;
    for (const { fen, move, info } of candidates) {
      if (byCategory.get('endgame') >= 6) break;
      if (Date.now() - t0 > 8 * 60 * 1000) break;
      tried++;
      const v = await verifyTactic(fen, move.san, 12);
      if (!v.ok) continue;
      const isBest = v.bestSan === move.san;
      if (!isBest && v.gain < 300) continue;
      add({
        fen,
        solution: [move.san],
        category: 'endgame',
        level: 'advanced',
        title: `Endgame technique — ${move.san}`,
        hint: 'Count the endgame material and use the king and pawns actively.',
        explanation: tacticExplanation(info || { san: move.san, piece: 'p', to: move.to, targets: [] }, 'endgame', v),
        _meta: { gain: v.gain, isBest },
      });
      stats.endgame++;
    }
    console.error(`[gen] endgame: added ${byCategory.get('endgame')} after ${tried} tries`);
  }

  // --- level assignment (sensible distribution; every level gets several) ---
  const levelPlan = {
    'mate-1': ['beginner', 'beginner', 'beginner', 'beginner', 'beginner', 'beginner'],
    'mate-2': ['easy', 'easy', 'easy', 'intermediate', 'intermediate', 'easy'],
    'mate-3': ['intermediate', 'intermediate', 'advanced', 'advanced', 'advanced', 'intermediate'],
    forks: ['easy', 'easy', 'intermediate', 'intermediate', 'advanced', 'advanced'],
    pins: ['intermediate', 'intermediate', 'advanced', 'advanced', 'expert', 'expert'],
    skewers: ['advanced', 'advanced', 'expert', 'expert', 'expert', 'advanced'],
    discovered: ['advanced', 'advanced', 'expert', 'expert', 'expert', 'expert'],
    'double-attacks': ['beginner', 'easy', 'easy', 'intermediate', 'intermediate', 'advanced'],
    deflection: ['advanced', 'advanced', 'expert', 'expert', 'master', 'master'],
    attraction: ['expert', 'expert', 'master', 'master', 'master', 'master'],
    'back-rank': ['beginner', 'easy', 'easy', 'intermediate', 'intermediate', 'advanced'],
    endgame: ['advanced', 'advanced', 'expert', 'expert', 'master', 'master'],
  };
  const byCat = new Map(CATEGORIES.map((c) => [c, []]));
  for (const p of puzzles) byCat.get(p.category).push(p);
  for (const [category, list] of byCat) {
    const plan = levelPlan[category] || [];
    list.forEach((p, i) => { p.level = plan[i % plan.length] || 'intermediate'; });
  }

  // --- finalise: strip meta, stable ids, sort ---
  const final = puzzles.map((p) => {
    const { _meta, ...rest } = p;
    return {
      id: rest.id || stableId(rest.fen, rest.solution, rest.category),
      fen: rest.fen,
      solution: rest.solution,
      category: rest.category,
      level: rest.level,
      title: rest.title,
      hint: rest.hint,
      explanation: rest.explanation,
    };
  });
  final.sort((a, b) => {
    const ci = CATEGORIES.indexOf(a.category) - CATEGORIES.indexOf(b.category);
    return ci !== 0 ? ci : a.id.localeCompare(b.id);
  });

  const counts = {};
  for (const p of final) counts[p.category] = (counts[p.category] || 0) + 1;
  const levelCounts = {};
  for (const p of final) levelCounts[p.level] = (levelCounts[p.level] || 0) + 1;

  const report = {
    total: final.length,
    byCategory: counts,
    byLevel: levelCounts,
    uniqueFens: new Set(final.map((p) => p.fen)).size,
    uniqueBoards: new Set(final.map((p) => boardKey(p.fen))).size,
    runtimeMs: Date.now() - t0,
    stats,
  };
  console.log(JSON.stringify(report, null, 2));

  if (DRY_RUN) return;
  if (final.length < MIN_TOTAL) {
    console.error(`Refusing to write: only ${final.length} puzzles (minimum ${MIN_TOTAL}).`);
    process.exitCode = 1;
    return;
  }
  if (fs.existsSync(OUT)) fs.copyFileSync(OUT, BACKUP);
  fs.writeFileSync(OUT, JSON.stringify(final, null, 2) + '\n');
  console.log(`wrote ${final.length} puzzles to ${OUT} (backup: ${BACKUP})`);
}

main().catch((err) => {
  console.error(err);
  process.exitCode = 1;
});