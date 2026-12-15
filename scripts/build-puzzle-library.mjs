/**
 * Builds ChessPro's offline puzzle library from a validated Lichess JSON export
 * plus the curated mate-in-one puzzles. Uses chess.js for final validation.
 *
 * Usage: node scripts/build-puzzle-library.mjs [puzzles.json]
 * Input default: .tmp/puzzles_10k.json
 * Writes: public/puzzles/index.json and public/puzzles/chunks/000.json ...
 * Writes: .tmp/puzzle-build-report.json
 *
 * The input records must use the app-facing format:
 *   { id, fen, solution: string[], category, level, title, hint, explanation,
 *     rating, themes: string[], source, license, firstMove? }
 * A record whose first solution move is by the opponent is converted: the first
 * move is applied to the FEN and removed, so the final fen is the position to
 * present and the final solution starts with the solver's move.
 */
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { Chess } from 'chess.js';

const ROOT = path.dirname(path.dirname(fileURLToPath(import.meta.url)));
const INPUT = path.resolve(process.argv[2] ?? path.join(ROOT, '.tmp/puzzles_10k.json'));
const CURATED = path.join(ROOT, 'public/puzzles.json');
const OUT_DIR = path.join(ROOT, 'public/puzzles');
const CHUNK_SIZE = 250;
const REPORT = path.join(ROOT, '.tmp/puzzle-build-report.json');

const LEVELS = ['beginner', 'easy', 'intermediate', 'advanced', 'expert', 'master'];
const THEME_LABELS = {
  mateIn1: 'Mate in 1',
  mateIn2: 'Mate in 2',
  mateIn3: 'Mate in 3',
  fork: 'Fork',
  pin: 'Pin',
  skewer: 'Skewer',
  discoveredAttack: 'Discovered attack',
  doubleCheck: 'Double check',
  backRankMate: 'Back-rank mate',
  deflection: 'Deflection',
  sacrifice: 'Sacrifice',
  attraction: 'Attraction',
  clearance: 'Clearance',
  interference: 'Interference',
  quietMove: 'Quiet move',
  trappedPiece: 'Trapped piece',
  endgame: 'Endgame',
  doubleAttack: 'Double attack',
};
const CATEGORY_FOR_THEME = {
  mateIn1: 'mate-1',
  mateIn2: 'mate-2',
  mateIn3: 'mate-3',
  fork: 'forks',
  pin: 'pins',
  skewer: 'skewers',
  discoveredAttack: 'discovered',
  doubleCheck: 'double-check',
  backRankMate: 'back-rank',
  deflection: 'deflection',
  sacrifice: 'sacrifice',
  attraction: 'attraction',
  clearance: 'clearance',
  interference: 'interference',
  quietMove: 'quiet-move',
  trappedPiece: 'trapped-piece',
  endgame: 'endgame',
  doubleAttack: 'double-attacks',
};
const CATEGORY_ORDER = [
  'mate-1', 'mate-2', 'mate-3', 'forks', 'pins', 'skewers', 'discovered',
  'double-check', 'back-rank', 'deflection', 'sacrifice', 'attraction',
  'clearance', 'interference', 'quiet-move', 'trapped-piece', 'endgame',
  'double-attacks',
];
const CATEGORY_LABELS = {
  'mate-1': 'Mate in 1', 'mate-2': 'Mate in 2', 'mate-3': 'Mate in 3',
  forks: 'Forks', pins: 'Pins', skewers: 'Skewers', discovered: 'Discovered attacks',
  'double-check': 'Double check', 'back-rank': 'Back-rank mate', deflection: 'Deflection',
  sacrifice: 'Sacrifice', attraction: 'Attraction', clearance: 'Clearance',
  interference: 'Interference', 'quiet-move': 'Quiet move', 'trapped-piece': 'Trapped piece',
  endgame: 'Endgame', 'double-attacks': 'Double attacks',
};
const TITLE_FOR_CATEGORY = {
  'mate-1': 'Mate in one', 'mate-2': 'Mate in two', 'mate-3': 'Mate in three',
  forks: 'Fork', pins: 'Pin', skewers: 'Skewer', discovered: 'Discovered attack',
  'double-check': 'Double check', 'back-rank': 'Back-rank mate', deflection: 'Deflection',
  sacrifice: 'Sacrifice', attraction: 'Attraction', clearance: 'Clearance',
  interference: 'Interference', 'quiet-move': 'Quiet move', 'trapped-piece': 'Trapped piece',
  endgame: 'Endgame technique', 'double-attacks': 'Double attack',
};
const HINT_FOR_CATEGORY = {
  'mate-1': 'Find the checking move that cannot be answered.',
  'mate-2': 'Force a reply, then deliver mate.',
  'mate-3': 'Work backwards from the mate.',
  forks: 'Look for one move attacking two valuable pieces.',
  pins: 'Find a piece that cannot move because the king would be exposed.',
  skewers: 'Look along a rank, file or diagonal toward the king.',
  discovered: 'Move one piece to reveal an attack from another.',
  'double-check': 'Look for a move that gives check with two pieces at once.',
  'back-rank': 'Find the move that cuts off the back rank.',
  deflection: 'Look for a move that deflects a defender.',
  sacrifice: 'Consider a piece sacrifice that wins the exchange or mate.',
  attraction: 'Look for a move that attracts a piece away from its defence.',
  clearance: 'Look for a move that clears a line for a slider.',
  interference: 'Look for a move that interferes with a defence.',
  'quiet-move': 'Look for a quiet move that creates a threat.',
  'trapped-piece': 'Look for a move that traps the opponent’s piece.',
  endgame: 'Count the key squares and use the king actively.',
  'double-attacks': 'One move creating two simultaneous threats.',
};

function themeForCategory(category) {
  return Object.entries(CATEGORY_FOR_THEME).find(([, c]) => c === category)?.[0] ?? 'endgame';
}

function levelForRating(rating) {
  if (rating < 1000) return 'beginner';
  if (rating < 1400) return 'easy';
  if (rating < 1800) return 'intermediate';
  if (rating < 2200) return 'advanced';
  if (rating < 2600) return 'expert';
  return 'master';
}

function themeKeyForCategory(category) {
  return themeForCategory(category);
}

function normalizeThemes(themes, category) {
  const list = Array.isArray(themes) ? themes.filter((t) => typeof t === 'string') : [];
  const out = [...new Set(list)];
  if (!out.includes(themeForCategory(category))) out.unshift(themeForCategory(category));
  return out;
}

function validateAndNormalize(raw, { curated = false } = {}) {
  if (!raw || typeof raw !== 'object') throw new Error('not an object');
  if (typeof raw.fen !== 'string' || !raw.fen) throw new Error('missing fen');
  if (!Array.isArray(raw.solution) || raw.solution.length === 0) throw new Error('missing solution');
  if (typeof raw.id !== 'string' || !raw.id) throw new Error('missing id');

  const chess = new Chess(raw.fen);
  let fen = raw.fen;
  let line = raw.solution.slice();
  let firstMove = raw.firstMove ?? null;

  // If the first move is by the opponent (i.e. not the side to move), the FEN is
  // the position before that move. Apply it and drop it, so the final record is
  // the position to present with the solver to move and the solution from the
  // solver's first move. This is the Lichess "opponent's preceding move" case.
  const probe = new Chess(fen);
  const first = probe.move(line[0]);
  if (!first) throw new Error(`illegal first move: ${line[0]}`);
  if (first.color !== probe.turn()) {
    // The FEN side is the opponent of the first mover. Apply the opponent's
    // preceding move, then present the resulting position with the solver.
    // `first` is the opponent's move; the solver is the other color.
    const afterOpponent = new Chess(fen);
    if (!afterOpponent.move(line[0])) throw new Error('could not apply preceding move');
    fen = afterOpponent.fen();
    line = line.slice(1);
    firstMove = line[0] ?? firstMove;
  }

  const replay = new Chess(fen);
  for (const san of line) {
    if (!replay.move(san)) throw new Error(`illegal move in solution: ${san}`);
  }
  if (!replay.turn() || !replay.turn()) throw new Error('missing turn');
  // Kings must be present; chess.js would have thrown on invalid FEN otherwise.
  if (replay.isCheckmate() && replay.turn() === 'w') {
    // A checkmate final position is fine for a puzzle; the solver's line ends
    // there. Nothing to reject.
  }

  const rating = Number.isFinite(Number(raw.rating)) ? Math.round(Number(raw.rating)) : 1200;
  const category = CATEGORY_ORDER.includes(raw.category) ? raw.category : 'endgame';
  const level = LEVELS.includes(raw.level) ? raw.level : levelForRating(rating);
  const themes = normalizeThemes(raw.themes, category);
  const source = raw.source ?? 'Lichess puzzle database (CC0)';
  const license = raw.license ?? 'CC0';
  const title = raw.title ?? TITLE_FOR_CATEGORY[category] ?? 'Puzzle';
  const hint = raw.hint ?? HINT_FOR_CATEGORY[category] ?? 'Find the winning move.';
  const explanation = raw.explanation ?? `${line.join(' ')} wins the position.`;

  return {
    id: raw.id,
    fen,
    solution: line,
    category,
    level,
    title,
    hint,
    explanation,
    rating,
    themes,
    source,
    license,
    firstMove,
  };
}

function main() {
  const curatedRaw = JSON.parse(fs.readFileSync(CURATED, 'utf8'));
  const inputRaw = JSON.parse(fs.readFileSync(INPUT, 'utf8'));
  const curated = Array.isArray(curatedRaw) ? curatedRaw : [];
  const input = Array.isArray(inputRaw) ? inputRaw : [];

  const records = [];
  const errors = [];
  const seenIds = new Set();
  const seenLines = new Set();

  function add(raw, sourceKind) {
    try {
      const p = validateAndNormalize(raw, { curated: sourceKind === 'curated' });
      if (seenIds.has(p.id)) throw new Error(`duplicate id ${p.id}`);
      const key = `${p.fen}|${p.solution.join(' ')}`;
      if (seenLines.has(key)) throw new Error('duplicate fen/solution');
      seenIds.add(p.id);
      seenLines.add(key);
      records.push(p);
      return true;
    } catch (error) {
      errors.push({ id: raw?.id ?? null, source: sourceKind, error: error.message });
      return false;
    }
  }

  // Curated puzzles come first and are preserved, including their ids/progress.
  for (const p of curated) add(p, 'curated');
  for (const p of input) add(p, 'lichess');

  const byLevel = {};
  const byCategory = {};
  for (const p of records) {
    byLevel[p.level] = (byLevel[p.level] ?? 0) + 1;
    byCategory[p.category] = (byCategory[p.category] ?? 0) + 1;
  }

  // Stable ordering: level then category then id, so chunks/index are reproducible.
  records.sort((a, b) => {
    const li = LEVELS.indexOf(a.level) - LEVELS.indexOf(b.level);
    if (li !== 0) return li;
    const ci = CATEGORY_ORDER.indexOf(a.category) - CATEGORY_ORDER.indexOf(b.category);
    if (ci !== 0) return ci;
    return a.id.localeCompare(b.id);
  });

  fs.mkdirSync(OUT_DIR, { recursive: true });
  fs.mkdirSync(path.join(OUT_DIR, 'chunks'), { recursive: true });
  // Remove stale chunks/index so an old library cannot leak into the build.
  for (const dir of [OUT_DIR, path.join(OUT_DIR, 'chunks')]) {
    for (const file of fs.readdirSync(dir)) {
      if (file.endsWith('.json')) fs.rmSync(path.join(dir, file), { force: true });
    }
  }

  const indexPuzzles = [];
  const chunkFiles = [];
  for (let i = 0; i < records.length; i += CHUNK_SIZE) {
    const chunk = records.slice(i, i + CHUNK_SIZE);
    const fileName = String(i / CHUNK_SIZE).padStart(3, '0') + '.json';
    fs.writeFileSync(path.join(OUT_DIR, 'chunks', fileName), JSON.stringify(chunk, null, 0));
    chunkFiles.push(fileName);
    chunk.forEach((p, slot) => {
      indexPuzzles.push({
        id: p.id,
        rating: p.rating,
        level: p.level,
        category: p.category,
        themes: p.themes,
        title: p.title,
        chunk: i / CHUNK_SIZE,
        slot,
        firstMove: p.firstMove,
      });
    });
  }
  fs.mkdirSync(path.join(OUT_DIR, 'chunks'), { recursive: true });
  // The loop above wrote into chunks before the directory existed on a fresh
  // checkout; recreate if needed and rewrite the index.
  fs.writeFileSync(
    path.join(OUT_DIR, 'index.json'),
    JSON.stringify(
      {
        version: 1,
        source: 'Lichess puzzle database (CC0)',
        license: 'CC0',
        generatedAt: new Date().toISOString(),
        count: records.length,
        levels: LEVELS,
        categories: CATEGORY_ORDER,
        themeLabels: THEME_LABELS,
        puzzles: indexPuzzles,
        chunks: chunkFiles,
      },
      null,
      0,
    ),
  );

  const report = {
    generatedAt: new Date().toISOString(),
    input: path.relative(ROOT, INPUT),
    curated: curated.length,
    imported: input.length,
    total: records.length,
    validated: records.length,
    invalid: errors.length,
    duplicates: errors.filter((e) => /duplicate/.test(e.error)).length,
    errors,
    byLevel,
    byCategory,
    chunkSize: CHUNK_SIZE,
    chunks: chunkFiles.length,
    dataBytes: fs.readdirSync(path.join(OUT_DIR, 'chunks')).reduce((n, f) => n + fs.statSync(path.join(OUT_DIR, 'chunks', f)).size, 0)
      + fs.statSync(path.join(OUT_DIR, 'index.json')).size,
  };
  fs.writeFileSync(REPORT, JSON.stringify(report, null, 2));
  console.log(JSON.stringify(report, null, 2));
}

main();
