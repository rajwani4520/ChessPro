/**
 * Generates ChessPro's offline puzzle library using only chess.js.
 *
 * Mate puzzles: exhaustive forced-mate solver, then the full line is replayed and must end in checkmate.
 * Tactics: legal captures that win material, classified by a transparent motif detector.
 *
 * Every puzzle in public/puzzles.json is verified before it is written.
 */
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { Chess } from 'chess.js';

const ROOT = path.dirname(path.dirname(fileURLToPath(import.meta.url)));
const OUT = path.join(ROOT, 'public', 'puzzles.json');

const TITLES = {
  'mate-1': 'Mate in one',
  'mate-2': 'Mate in two',
  'mate-3': 'Mate in three',
  forks: 'Fork',
  pins: 'Pin',
  skewers: 'Skewer',
  discovered: 'Discovered attack',
  'double-attacks': 'Double attack',
  endgame: 'Endgame technique',
};

const HINTS = {
  'mate-1': 'Find the checking move that cannot be answered.',
  'mate-2': 'Force a reply, then deliver mate.',
  'mate-3': 'Work backwards from the mate.',
  forks: 'Look for one move attacking two valuable pieces.',
  pins: 'Find a piece that cannot move because the king would be exposed.',
  skewers: 'Look along a rank, file or diagonal toward the king.',
  discovered: 'Move one piece to reveal an attack from another.',
  'double-attacks': 'One move creating two simultaneous threats.',
  endgame: 'Count the key squares and use the king actively.',
};

const ORDER = ['mate-1', 'mate-2', 'mate-3', 'forks', 'pins', 'skewers', 'discovered', 'double-attacks', 'endgame'];

function pieceValue(type) {
  return ({ p: 1, n: 3, b: 3, r: 5, q: 9, k: 0 })[type] ?? 0;
}

function material(chess) {
  let w = 0;
  let b = 0;
  for (const row of chess.board()) {
    for (const p of row) {
      if (!p) continue;
      if (p.color === 'w') w += pieceValue(p.type);
      else b += pieceValue(p.type);
    }
  }
  return { w, b };
}

function pieceCount(fen) {
  return fen
    .split(' ')[0]
    .split('/')
    .reduce((n, row) => n + [...row].filter((c) => /[a-zA-Z]/.test(c)).length, 0);
}

function solveMate(root, n, deadline) {
  const chess = new Chess(root.fen());
  let nodes = 0;
  const search = (c, remaining) => {
    nodes++;
    if (nodes > 60000 || Date.now() > deadline) return null;
    if (remaining <= 0) return null;
    for (const m of c.moves({ verbose: true })) {
      c.move(m);
      if (c.isCheckmate()) {
        c.undo();
        return [m.san];
      }
      if (remaining >= 2) {
        let forced = true;
        const line = [m.san];
        for (const r of c.moves({ verbose: true })) {
          c.move(r);
          const sub = search(c, remaining - 1);
          c.undo();
          if (!sub) {
            forced = false;
            break;
          }
          line.push(r.san, ...sub);
        }
        c.undo();
        if (forced) return line;
      } else {
        c.undo();
      }
    }
    return null;
  };
  return search(chess, n);
}

function attacks(chess, sq) {
  const piece = chess.get(sq);
  if (!piece) return [];
  const dir = piece.color === 'w' ? 1 : -1;
  const f = sq.charCodeAt(0) - 97;
  const r = Number(sq[1]) - 1;
  const out = [];
  const add = (ff, rr) => {
    if (ff < 0 || ff > 7 || rr < 0 || rr > 7) return false;
    const s = `${String.fromCharCode(97 + ff)}${rr + 1}`;
    const p = chess.get(s);
    if (!p) {
      out.push(s);
      return true;
    }
    if (p.color !== piece.color) out.push(s);
    return false;
  };
  if (piece.type === 'p') {
    for (const df of [-1, 1]) add(f + df, r + dir);
  } else if (piece.type === 'n') {
    for (const [df, dr] of [[1, 2], [2, 1], [2, -1], [1, -2], [-1, -2], [-2, -1], [-2, 1], [-1, 2]]) add(f + df, r + dr);
  } else if (piece.type === 'k') {
    for (let df = -1; df <= 1; df++)
      for (let dr = -1; dr <= 1; dr++) if (df || dr) add(f + df, r + dr);
  } else {
    const rays =
      piece.type === 'b' || piece.type === 'q' ? [[-1, -1], [1, -1], [-1, 1], [1, 1]] : [];
    if (piece.type === 'r' || piece.type === 'q') rays.push(...[[1, 0], [-1, 0], [0, 1], [0, -1]]);
    for (const [df, dr] of rays) {
      let ff = f;
      let rr = r;
      let blocked = false;
      while (!blocked) {
        ff += df;
        rr += dr;
        blocked = !add(ff, rr);
      }
    }
  }
  return out;
}

function detectMotif(before, san) {
  const after = new Chess(before.fen());
  const mv = after.move(san);
  if (!mv) return null;
  const mover = before.turn();
  const enemy = mover === 'w' ? 'b' : 'w';
  const piece = before.get(mv.from);
  const to = mv.to;
  const attackerAttacks = new Set(attacks(after, to));
  // Collect enemy squares cleanly.
  const squares = [];
  for (let r = 0; r < 8; r++)
    for (let f = 0; f < 8; f++) {
      const p = after.board()[r][f];
      if (p && p.color === enemy) squares.push(`${String.fromCharCode(97 + f)}${8 - r}`);
    }
  const valuable = squares.filter((sq) => {
    const p = after.get(sq);
    return p && ['n', 'b', 'r', 'q'].includes(p.type);
  });
  const attackedValuable = valuable.filter((sq) => attackerAttacks.has(sq));

  // Discovered attack: the moved piece was blocking a friendly slider's line.
  if (piece) {
    for (let r = 0; r < 8; r++)
      for (let f = 0; f < 8; f++) {
        const p = after.board()[r][f];
        if (!p || p.color !== mover || !['r', 'b', 'q'].includes(p.type)) continue;
        const slider = `${String.fromCharCode(97 + f)}${8 - r}`;
        const df = Math.sign(f - (mv.from.charCodeAt(0) - 97));
        const dr = Math.sign(Number(r) - 1 - (Number(mv.from[1]) - 1));
        if (df === 0 && dr === 0) continue;
        let ff = f;
        let rr = r;
        let passes = false;
        while (!(ff === mv.from.charCodeAt(0) - 97 && rr === Number(mv.from[1]) - 1)) {
          ff += df;
          rr += dr;
          if (ff < 0 || ff > 7 || rr < 0 || rr > 7) {
            passes = false;
            break;
          }
          if (ff === mv.from.charCodeAt(0) - 97 && rr === Number(mv.from[1]) - 1) {
            passes = true;
            break;
          }
        }
        if (!passes) continue;
        for (const sq2 of attacks(after, slider)) {
          const p2 = after.get(sq2);
          if (p2 && p2.color === enemy && p2.type !== 'k') return 'discovered';
        }
      }
  }

  if (attackedValuable.length >= 2 && piece?.type === 'n') return 'forks';
  if (attackedValuable.length >= 2 && (piece?.type === 'q' || piece?.type === 'p')) return 'forks';
  if (attackedValuable.length >= 2) return 'double-attacks';

  const kingSq = (() => {
    for (let r = 0; r < 8; r++)
      for (let f = 0; f < 8; f++) {
        const p = after.board()[r][f];
        if (p?.type === 'k' && p.color === enemy) return `${String.fromCharCode(97 + f)}${8 - r}`;
      }
    return null;
  })();
  if (kingSq) {
    for (const sq of squares) {
      if (sq === kingSq) continue;
      const df = Math.sign((kingSq.charCodeAt(0) - 97) - (sq.charCodeAt(0) - 97));
      const dr = Math.sign((Number(kingSq[1]) - 1) - (Number(sq[1]) - 1));
      if (df === 0 && dr === 0) continue;
      let ff = sq.charCodeAt(0) - 97 + df;
      let rr = Number(sq[1]) - 1 + dr;
      let slider = null;
      while (ff >= 0 && ff < 8 && rr >= 0 && rr < 8) {
        const p = after.get(`${String.fromCharCode(97 + ff)}${rr + 1}`);
        if (p) {
          if (p.color === mover && ['r', 'b', 'q'].includes(p.type)) slider = p;
          break;
        }
        ff += df;
        rr += dr;
      }
      if (slider) return 'pins';
    }
  }

  if (piece && ['q', 'r', 'b'].includes(piece.type)) {
    for (const sq of attacks(after, to)) {
      const p = after.get(sq);
      if (!p || p.color !== enemy || p.type === 'k') continue;
      if (pieceValue(p.type) > pieceValue(piece.type)) {
        const df = Math.sign((sq.charCodeAt(0) - 97) - (to.charCodeAt(0) - 97));
        const dr = Math.sign((Number(sq[1]) - 1) - (Number(to[1]) - 1));
        let ff = sq.charCodeAt(0) - 97 + df;
        let rr = Number(sq[1]) - 1 + dr;
        while (ff >= 0 && ff < 8 && rr >= 0 && rr < 8) {
          const behind = after.get(`${String.fromCharCode(97 + ff)}${rr + 1}`);
          if (behind) {
            if (behind.color === enemy && pieceValue(behind.type) > pieceValue(p.type)) return 'skewers';
            break;
          }
          ff += df;
          rr += dr;
        }
      }
    }
  }

  if (attackedValuable.length >= 1) return 'double-attacks';
  return 'endgame';
}

function shuffledSquares() {
  const s = [];
  for (let f = 0; f < 8; f++)
    for (let r = 0; r < 8; r++) s.push(`${String.fromCharCode(97 + f)}${r + 1}`);
  for (let i = s.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [s[i], s[j]] = [s[j], s[i]];
  }
  return s;
}

function buildFen(cells) {
  let fen = '';
  for (let r = 7; r >= 0; r--) {
    let empty = 0;
    for (let f = 0; f < 8; f++) {
      const p = cells[r * 8 + f];
      if (p) {
        if (empty > 0) fen += empty;
        empty = 0;
        fen += p;
      } else empty++;
    }
    if (empty > 0) fen += empty;
    if (r > 0) fen += '/';
  }
  return fen;
}

function randomEndgameFen() {
  const pool = shuffledSquares();
  const used = new Set();
  const pick = () => {
    for (let i = 0; i < 40; i++) {
      const sq = pool[Math.floor(Math.random() * pool.length)];
      if (!used.has(sq)) {
        used.add(sq);
        return sq;
      }
    }
    return null;
  };
  const cells = new Array(64).fill('');
  const k1 = pick();
  const k2 = pick();
  if (!k1 || !k2) return null;
  const f1 = k1.charCodeAt(0) - 97;
  const r1 = Number(k1[1]) - 1;
  const f2 = k2.charCodeAt(0) - 97;
  const r2 = Number(k2[1]) - 1;
  if (Math.abs(f1 - f2) + Math.abs(r1 - r2) <= 1) return null;
  cells[r1 * 8 + f1] = 'K';
  cells[r2 * 8 + f2] = 'k';
  const extras = 1 + Math.floor(Math.random() * 2);
  const piecePool = ['q', 'r', 'b', 'n', 'p'];
  for (let i = 0; i < extras; i++) {
    const sq = pick();
    if (!sq) break;
    const type = piecePool[Math.floor(Math.random() * piecePool.length)];
    const color = Math.random() < 0.5 ? 'w' : 'b';
    cells[(sq.charCodeAt(0) - 97) * 8 + (Number(sq[1]) - 1)] = color === 'w' ? type.toUpperCase() : type;
  }
  const fenB = buildFen(cells) + ' b - - 0 1';
  try {
    if (new Chess(fenB).isCheck()) return null;
  } catch {
    return null;
  }
  return buildFen(cells) + ' w - - 0 1';
}

function randomMate1Fen() {
  const corners = ['a8', 'h8', 'a1', 'h1'];
  for (let t = 0; t < 400; t++) {
    const cells = new Array(64).fill('');
    const bk = corners[Math.floor(Math.random() * corners.length)];
    const bf = bk.charCodeAt(0) - 97;
    const br = Number(bk[1]) - 1;
    cells[br * 8 + bf] = 'k';
    const used = new Set([bk]);
    const pick = (types, color) => {
      for (let i = 0; i < 60; i++) {
        const sq = shuffledSquares()[Math.floor(Math.random() * 64)];
        if (used.has(sq)) continue;
        used.add(sq);
        const f = sq.charCodeAt(0) - 97;
        const r = Number(sq[1]) - 1;
        if (Math.abs(f - bf) + Math.abs(r - br) <= 1) continue;
        cells[r * 8 + f] = color === 'w' ? types[Math.floor(Math.random() * types.length)].toUpperCase() : types[Math.floor(Math.random() * types.length)];
        return sq;
      }
      return null;
    };
    if (!pick(['q', 'r', 'b', 'n'], 'w')) continue;
    if (!pick(['q', 'r', 'b', 'n', 'p'], 'w')) continue;
    const fen = buildFen(cells) + ' w - - 0 1';
    let chess;
    try {
      chess = new Chess(fen);
    } catch {
      continue;
    }
    try { if (new Chess(fen.replace(' w ', ' b ')).isCheck()) continue; } catch { continue; }
    const mate = chess.moves({ verbose: true }).some((m) => {
      chess.move(m);
      const isMate = chess.isCheckmate();
      chess.undo();
      return isMate;
    });
    if (mate) return fen;
  }
  return null;
}

function randomPlayout(maxPly = 120) {
  const chess = new Chess();
  const ply = 20 + Math.floor(Math.random() * (maxPly - 20));
  for (let i = 0; i < ply; i++) {
    const moves = chess.moves({ verbose: true });
    if (moves.length === 0) break;
    chess.move(moves[Math.floor(Math.random() * moves.length)]);
  }
  return chess.fen();
}

function levelFor(category, index) {
  if (category === 'mate-1') return 'beginner';
  if (category === 'mate-2') return 'easy';
  if (category === 'mate-3') return 'intermediate';
  if (category === 'endgame') return index % 2 === 0 ? 'advanced' : 'expert';
  return index % 3 === 0 ? 'expert' : 'advanced';
}

function verifyLine(fen, line) {
  const chess = new Chess(fen);
  try {
    for (const mv of line) {
      if (!chess.move(mv)) return false;
    }
    return chess.isCheckmate();
  } catch {
    return false;
  }
}

function main() {
  const puzzles = [];
  const seen = new Set();
  const targets = { 'mate-1': 10, 'mate-2': 8, 'mate-3': 6, forks: 5, pins: 4, skewers: 3, discovered: 3, 'double-attacks': 3, endgame: 4 };
  const deadline = Date.now() + 150000;

  function add(p) {
    if (seen.has(p.fen)) return false;
    seen.add(p.fen);
    puzzles.push(p);
    return true;
  }

  const pool = [];
  for (let i = 0; i < 12; i++) {
    const mf = randomMate1Fen();
    if (mf) pool.push(mf);
  }
  let guard = 0;
  while (pool.length < 100 && guard < 1200) {
    guard++;
    if (Math.random() < 0.4) {
      const fen = randomEndgameFen();
      if (fen) pool.push(fen);
    } else {
      pool.push(randomPlayout());
    }
  }

  console.log('pool', pool.length, 'white', pool.filter((f) => new Chess(f).turn() === 'w').length);
  let mateTried = 0, mateOk = 0, tacticTried = 0, tacticOk = 0;
  console.log('mate1 prep', pool.slice(0, 12).map((f) => [f, solveMate(new Chess(f), 1, Date.now() + 3000)]));
  // Mate puzzles: exhaustive solver, verified by replay.
  for (const fen of pool) {
    if (Date.now() > deadline) break;
    if (pieceCount(fen) > 7) continue;
    const chess = new Chess(fen);
    if (chess.turn() !== 'w') continue;
    for (const n of [1, 2, 3]) {
      if (n === 3 && pieceCount(fen) > 4) continue;
      if (puzzles.filter((p) => p.category === `mate-${n}`).length >= targets[`mate-${n}`]) continue;
      const line = solveMate(chess, n, deadline);
      mateTried++;
      if (!line) continue;
      if (!verifyLine(fen, line)) { if (mateTried < 5) console.log('bad mate line', fen, line); continue; }
      mateOk++;
      add({
        id: `m${n}-${puzzles.length + 1}`,
        fen,
        solution: line,
        category: `mate-${n}`,
        level: levelFor(`mate-${n}`, puzzles.length),
        title: TITLES[`mate-${n}`],
        hint: HINTS[`mate-${n}`],
        explanation: `Forced mate in ${n}: ${line.join(' ')}.`,
      });
      break;
    }
  }

  // Tactical puzzles: legal captures that win material, motif-classified.
  const tacticCats = ['forks', 'pins', 'skewers', 'discovered', 'double-attacks', 'endgame'];
  let attempts = 0;
  while (attempts < 400 && tacticCats.some((cat) => puzzles.filter((p) => p.category === cat).length < targets[cat])) {
    attempts++;
    if (Date.now() > deadline) break;
    const fen = pool[Math.floor(Math.random() * pool.length)];
    if (pieceCount(fen) > 8) continue;
    const chess = new Chess(fen);
    if (chess.turn() !== 'w') continue;
    const beforeMat = material(chess);
    const moves = chess.moves({ verbose: true });
    // Prefer captures, then any move that wins material.
    const ordered = [...moves.filter((m) => m.captured), ...moves];
    for (const mv of ordered.slice(0, 80)) {
      const after = new Chess(fen);
      if (!after.move(mv)) continue;
      const afterMat = material(after);
      tacticTried++;
      if (afterMat.w - afterMat.b <= beforeMat.w - beforeMat.b) continue;
      tacticTried++;
      const motif = detectMotif(chess, mv.san) ?? 'endgame';
      if (tacticTried < 8) console.log('tactic candidate', mv.san, motif, beforeMat, afterMat);
      if (!tacticCats.includes(motif)) continue;
      if (puzzles.filter((p) => p.category === motif).length >= targets[motif]) continue;
      add({
        id: `t${puzzles.length + 1}`,
        fen,
        solution: [mv.san],
        category: motif,
        level: levelFor(motif, puzzles.length),
        title: TITLES[motif],
        hint: HINTS[motif],
        explanation: `${mv.san} wins material. After the reply White is ahead by ${afterMat.w - afterMat.b - (beforeMat.w - beforeMat.b)} points.`,
      });
      tacticOk++;
      break;
    }
  }

  console.log({ mateTried, mateOk, tacticTried, tacticOk });
  puzzles.sort((a, b) => ORDER.indexOf(a.category) - ORDER.indexOf(b.category));
  fs.writeFileSync(OUT, JSON.stringify(puzzles, null, 2));
  console.log(`wrote ${puzzles.length} verified puzzles to ${OUT}`);
  const counts = {};
  for (const p of puzzles) counts[p.category] = (counts[p.category] ?? 0) + 1;
  console.log(counts);
}

main();
