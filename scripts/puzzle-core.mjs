// chess.js-only puzzle core: material search, forced-mate solver, motif classification.
// No engine binaries. All verification is exhaustive chess.js search.
import { Chess } from 'chess.js';

export const PV = { p: 1, n: 3, b: 3, r: 5, q: 9, k: 0 };
export const MATE = 100000;
export const CATS = ['mate-1', 'mate-2', 'mate-3', 'forks', 'pins', 'skewers', 'discovered', 'double-attacks', 'deflection', 'attraction', 'back-rank', 'endgame'];

const DIRS = [[1, 0], [-1, 0], [0, 1], [0, -1], [1, 1], [1, -1], [-1, 1], [-1, -1]];
const KNIGHT = [[1, 2], [2, 1], [-1, 2], [-2, 1], [1, -2], [2, -1], [-1, -2], [-2, -1]];
const KINGD = [[1, 0], [-1, 0], [0, 1], [0, -1], [1, 1], [1, -1], [-1, 1], [-1, -1]];

const fSq = (sq) => sq.charCodeAt(0) - 97;
const rSq = (sq) => Number(sq[1]) - 1;
const nSq = (f, r) => `${String.fromCharCode(97 + f)}${r + 1}`;
const inB = (f, r) => f >= 0 && f < 8 && r >= 0 && r < 8;

// board[rankIndex][fileIndex], rankIndex 0 = rank 8
function cells(chess) {
  const b = chess.board();
  const m = new Map();
  for (let r = 0; r < 8; r++) for (let f = 0; f < 8; f++) {
    const p = b[r][f];
    if (p) m.set(nSq(f, 7 - r), p);
  }
  return m;
}

// squares attacked by the piece on `square` (of color `color`)
export function attackedSquares(chess, square, color) {
  const m = cells(chess);
  const me = m.get(square);
  if (!me || me.color !== color) return [];
  const f = fSq(square), r = rSq(square);
  const out = [];
  const add = (ff, rr) => { if (inB(ff, rr)) out.push(nSq(ff, rr)); };
  if (me.type === 'p') {
    const dir = color === 'w' ? 1 : -1;
    for (const df of [-1, 1]) add(f + df, r + dir);
  } else if (me.type === 'n') {
    for (const [df, dr] of KNIGHT) add(f + df, r + dr);
  } else if (me.type === 'k') {
    for (const [df, dr] of KINGD) add(f + df, r + dr);
  } else {
    const step = { r: 1, b: [[1, 1], [1, -1], [-1, 1], [-1, -1]], q: [[1, 0], [-1, 0], [0, 1], [0, -1], [1, 1], [1, -1], [-1, 1], [-1, -1]] }[me.type];
    const rays = me.type === 'r' ? [[1, 0], [-1, 0], [0, 1], [0, -1]] : step;
    for (const [df, dr] of rays) {
      let cf = f + df, cr = r + dr;
      while (inB(cf, cr)) {
        const s = nSq(cf, cr);
        const p = m.get(s);
        if (p) { if (p.color === color) break; out.push(s); break; }
        out.push(s);
        cf += df; cr += dr;
      }
    }
  }
  return out;
}

export function attackersTo(chess, square, color) {
  const m = cells(chess);
  const out = [];
  const f = fSq(square), r = rSq(square);
  // pawns
  const pdir = color === 'w' ? -1 : 1; // white pawn on r+1 attacks r
  for (const df of [-1, 1]) {
    const pf = f + df, pr = r + pdir;
    if (inB(pf, pr)) { const p = m.get(nSq(pf, pr)); if (p && p.color === color && p.type === 'p') out.push(nSq(pf, pr)); }
  }
  for (const [df, dr] of KNIGHT) { const pf = f + df, pr = r + dr; if (inB(pf, pr)) { const p = m.get(nSq(pf, pr)); if (p && p.color === color && p.type === 'n') out.push(nSq(pf, pr)); } }
  for (const [df, dr] of KINGD) { const pf = f + df, pr = r + dr; if (inB(pf, pr)) { const p = m.get(nSq(pf, pr)); if (p && p.color === color && p.type === 'k') out.push(nSq(pf, pr)); } }
  for (const [df, dr] of DIRS) {
    let cf = f + df, cr = r + dr;
    while (inB(cf, cr)) {
      const s = nSq(cf, cr), p = m.get(s);
      if (p) { if (p.color === color && (p.type === 'r' || p.type === 'q' || (df !== 0 && dr !== 0 ? p.type === 'b' || p.type === 'q' : p.type === 'r' || p.type === 'q'))) out.push(s); break; }
      cf += df; cr += dr;
    }
  }
  return out;
}

export function attackedPiecesBy(chess, square, color) {
  const att = attackedSquares(chess, square, color);
  const m = cells(chess);
  const out = [];
  for (const s of att) { const p = m.get(s); if (p && p.color !== color) out.push(p); }
  return out;
}

export function enemyPieces(chess, color) {
  const m = cells(chess);
  const out = [];
  for (const [s, p] of m) if (p.color === color) out.push({ square: s, type: p.type, value: PV[p.type] });
  return out;
}

export function pieceAt(chess, square) {
  return cells(chess).get(square) || null;
}

export function materialScore(chess) { // white POV, pawn units
  let s = 0;
  const b = chess.board();
  for (const row of b) for (const p of row) if (p) s += (p.color === 'w' ? 1 : -1) * PV[p.type];
  return s;
}

// ---- material search (eval = material only, quiescence on captures) ----
function qsearch(chess, alpha, beta, ply) {
  const stand = (chess.turn === 'w' ? 1 : -1) * materialScore(chess);
  if (stand >= beta) return stand;
  if (ply > 12) return stand;
  let best = stand;
  for (const m of chess.moves()) {
    if (!m.includes('x') && !m.includes('=')) continue;
    chess.move(m);
    if (chess.isCheckmate()) { chess.undo(); return MATE - ply; }
    if (chess.isDraw()) { chess.undo(); continue; }
    const s = -qsearch(chess, -beta, -alpha, ply + 1);
    chess.undo();
    if (s > best) best = s;
    if (best > alpha) alpha = best;
    if (alpha >= beta) break;
  }
  return best;
}

function negamax(chess, depth, alpha, beta, ply, deadline) {
  if (Date.now() > deadline) throw new Error('search-timeout');
  if (chess.isCheckmate()) return -MATE + ply;
  if (chess.isDraw()) return 0;
  if (depth === 0) return qsearch(chess, alpha, beta, ply);
  const moves = chess.moves();
  let best = -Infinity;
  for (const m of moves) {
    chess.move(m);
    let s;
    if (chess.isCheckmate()) s = MATE - ply;
    else if (chess.isDraw()) s = 0;
    else s = -negamax(chess, depth - 1, -beta, -alpha, ply + 1, deadline);
    chess.undo();
    if (s > best) best = s;
    if (best > alpha) alpha = best;
    if (alpha >= beta) break;
  }
  return best;
}

// best move + score (side-to-move POV, material). Returns {move, score}.
export function bestMove(fen, depth = 7, budgetMs = 4000) {
  const chess = new Chess(fen);
  const deadline = Date.now() + budgetMs;
  const moves = chess.moves();
  if (!moves.length) return { move: null, score: 0 };
  let best = moves[0], bestScore = -Infinity, alpha = -Infinity;
  try {
    for (const m of moves) {
      chess.move(m);
      let s;
      if (chess.isCheckmate()) s = MATE - 1;
      else if (chess.isDraw()) s = 0;
      else s = -negamax(chess, depth - 1, -Infinity, -alpha, 1, deadline);
      chess.undo();
      if (s > bestScore) { bestScore = s; best = m; alpha = Math.max(alpha, s); }
    }
  } catch {
    return { move: null, score: -Infinity };
  }
  return { move: best, score: bestScore };
}

// Exhaustive forced mate within `plies` plies (odd). Returns SAN array or null.
export function mateLine(fen, plies, nodeLimit = 400000, budgetMs = 5000) {
  const chess = new Chess(fen);
  const nodes = { n: 0 };
  const deadline = Date.now() + budgetMs;
  const rec = (c, pl) => {
    nodes.n++;
    if (nodes.n > nodeLimit || Date.now() > deadline) return null;
    if (pl <= 0) return null;
    const moves = c.moves();
    for (const m of moves) {
      c.move(m);
      if (c.isCheckmate()) { c.undo(); return [m]; }
      if (pl >= 3) {
        let ok = true;
        const line = [m];
        for (const r of c.moves()) {
          c.move(r);
          const sub = rec(c, pl - 2);
          c.undo();
          if (!sub) { ok = false; break; }
          line.push(r, ...sub);
        }
        c.undo();
        if (ok) return line;
      } else c.undo();
    }
    return null;
  };
  try { return rec(chess, plies); } catch { return null; }
}

// exact shortest forced mate: 1, 3, or 5 plies (null if none)
export function shortestMate(fen, budgetMs = 6000) {
  const l1 = mateLine(fen, 1, 200000, Math.min(budgetMs, 1500));
  if (l1) return { plies: 1, line: l1 };
  const l3 = mateLine(fen, 3, 300000, budgetMs);
  if (l3) return { plies: 3, line: l3 };
  const l5 = mateLine(fen, 5, 600000, budgetMs);
  if (l5) return { plies: 5, line: l5 };
  return null;
}

// ---- geometry helpers for classification ----
export function applySan(fen, san) {
  const c = new Chess(fen);
  const m = c.move(san);
  return m ? c : null;
}

export function isLegalCapture(chess, from, to) {
  try {
    const c2 = new Chess(chess.fen());
    const m = c2.move({ from, to, promotion: 'q' });
    return !!m;
  } catch { return false; }
}

// all black pieces attacking a square (defenders) on the current board
export function defendersOf(chess, square, color = 'b') {
  return attackersTo(chess, square, color);
}

// classify a legal first move by motif geometry; returns category or null
export function classifyMove(fenBefore, san) {
  const before = new Chess(fenBefore);
  const mv = before.move(san);
  if (!mv) return null;
  const after = new Chess(fenBefore);
  after.move(san);
  const moving = mv.piece;
  const from = mv.from, to = mv.to;
  const captured = mv.captured || null;
  const givingCheck = after.isCheck();
  const mate = after.isCheckmate();

  // white (solver) perspective: solver is the side to move in fenBefore
  const solver = before.turn();
  const opp = solver === 'w' ? 'b' : 'w';
  const moverColor = solver;

  // pieces attacked by the moving piece after the move
  const byMover = attackedPiecesBy(after, to, moverColor);
  const moverAttacksKing = byMover.some((p) => p.type === 'k');

  // all enemy pieces attacked by any solver piece after the move
  const allAttacked = [];
  for (const p of enemyPieces(after, opp)) {
    if (attackedSquares(after, p.square, moverColor).length > 0) allAttacked.push(p.square);
  }

  // recapture defenders of the captured square
  const recapturers = defendersOf(after, to, opp);
  let pinnedRecapturer = false;
  for (const d of recapturers) {
    // is it absolutely pinned (recapture illegal because king exposed)?
    const c2 = new Chess(after.fen());
    let legal = false;
    try { legal = !!c2.move({ from: d, to }); } catch { legal = false; }
    if (!legal) { pinnedRecapturer = true; break; }
  }

  // discovered attack: the moving piece was blocking a solver slider that now hits a piece/king
  let discovered = false;
  {
    const bm = cells(before);
    const am = cells(after);
    const movedPiece = bm.get(from);
    if (movedPiece && (movedPiece.type === 'b' || movedPiece.type === 'r' || movedPiece.type === 'q')) {
      // sliders behind the moving piece along each ray
      for (const [df, dr] of DIRS) {
        // find first solver slider behind `from` along -df,-dr
        let bf = fSq(from) - df, br = rSq(from) - dr, slider = null;
        while (inB(bf, br)) {
          const p = bm.get(nSq(bf, br));
          if (p) { if (p.color === moverColor && (p.type === 'b' || p.type === 'r' || p.type === 'q')) slider = p; break; }
          bf -= df; br -= dr;
        }
        if (!slider) continue;
        // does the slider attack an enemy piece/king after the move along +df,+dr?
        let cf = fSq(to) + df, cr = rSq(to) + dr, hit = null;
        while (inB(cf, cr)) {
          const p = am.get(nSq(cf, cr));
          if (p) { if (p.color !== moverColor) hit = p; break; }
          cf += df; cr += dr;
        }
        if (hit) { discovered = true; break; }
      }
    }
  }

  // skewer: a solver slider attacks enemy piece A with a more valuable enemy piece B behind it on the same ray
  let skewer = false;
  if (givingCheck || captured) {
    const am = cells(after);
    outer: for (const [sq, p] of am) {
      if (p.color !== moverColor || (p.type !== 'b' && p.type !== 'r' && p.type !== 'q')) continue;
      for (const [df, dr] of DIRS) {
        let cf = fSq(sq) + df, cr = rSq(sq) + dr;
        while (inB(cf, cr)) {
          const s = nSq(cf, cr), q = am.get(s);
          if (q) {
            if (q.color === opp) {
              let bf = cf + df, br = cr + dr;
              while (inB(bf, br)) {
                const s2 = nSq(bf, br), q2 = am.get(s2);
                if (q2) { if (q2.color === opp && PV[q2.type] > PV[q.type]) skewer = true; break; }
                break;
              }
            }
            break;
          }
          cf += df; cr += dr;
        }
        if (skewer) break outer;
      }
    }
  }

  // back-rank mate threat after the move: solver has a mate-in-1 on the back rank
  let backRankMate = false;
  try {
    for (const m of after.moves()) {
      const t = new Chess(after.fen());
      t.move(m);
      if (t.isCheckmate() && m.endsWith('#')) {
        // final move lands on rank 8 or 1 with the king on the back rank
        const to = m.slice(1, 3);
        if (to === 'a8' || to === 'b8' || to === 'c8' || to === 'd8' || to === 'e8' || to === 'f8' || to === 'g8' || to === 'h8' ||
            to === 'a1' || to === 'b1' || to === 'c1' || to === 'd1' || to === 'e1' || to === 'f1' || to === 'g1' || to === 'h1') backRankMate = true;
      }
    }
  } catch { /* ignore */ }

  // ---- priority rules ----
  if (mate) return 'mate-1';
  if (givingCheck) {
    if (moving.type === 'n' && byMover.some((p) => p.type !== 'k')) return 'forks';
    if (moving.type === 'n' && byMover.length >= 2) return 'forks';
    if (skewer) return 'skewers';
    if (discovered) return 'discovered';
    if (backRankMate) return 'back-rank';
    if (byMover.some((p) => p.type !== 'k') && byMover.length >= 2) return 'double-attacks';
    if (moverAttacksKing && byMover.length >= 2) return 'forks';
    return null;
  }
  // non-check
  if (discovered) return 'discovered';
  if (skewer) return 'skewers';
  if (backRankMate) return 'back-rank';
  if (moving.type === 'n' && byMover.length >= 2) return 'forks';
  if (byMover.length >= 2) return 'double-attacks';
  if (captured) {
    // capture: pin exploit (only pinned recapturers) / fork / double attack / deflection / attraction (lure)
    if (recapturers.length > 0 && pinnedRecapturer) return 'pins';
    if (moving.type === 'n' && byMover.length >= 2) return 'forks';
    if (byMover.length >= 2) return 'double-attacks';
    // deflection: the captured piece was a defender of another enemy piece that is now hanging
    const capturedDefenders = defendersOf(before, to, opp);
    let deflection = false;
    if (capturedDefenders.length > 0) {
      for (const target of enemyPieces(after, opp)) {
        if (target.square === to) continue;
        const dBefore = defendersOf(before, target.square, opp).length;
        const dAfter = defendersOf(after, target.square, opp).length;
        if (dAfter < dBefore && attackedSquares(after, target.square, moverColor).length > 0) { deflection = true; break; }
      }
    }
    if (deflection) return 'deflection';
    // attraction/decoy: the winning piece is itself attacked and the opponent can recapture, yet the line still wins
    if (defendersOf(after, to, opp).length > 0 && byMover.length >= 1) return 'attraction';
    return null;
  }
  return null;
}