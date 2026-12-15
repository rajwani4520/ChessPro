/**
 * Selects 500 verified Lichess puzzles from the validated worker output and
 * adds the 4 curated mate-in-one puzzles. Writes .tmp/puzzles_500.json and a
 * distribution report. Every input record was validated with chess.js by the
 * parallel worker; this script only dedupes, balances, and formats for the app.
 */
import fs from 'node:fs';
import path from 'node:path';

const ROOT = process.cwd();
const VAL_DIR = path.join(ROOT, '.tmp/val350');
const OUT = path.join(ROOT, '.tmp/puzzles_500.json');
const CURATED = path.join(ROOT, 'public/puzzles.json');
const REPORT = path.join(ROOT, '.tmp/puzzle-500-report.json');

const LEVELS = ['beginner', 'easy', 'intermediate', 'advanced', 'expert', 'master'];
const THEMES = [
  'mateIn1', 'mateIn2', 'mateIn3', 'fork', 'pin', 'skewer', 'discoveredAttack',
  'doubleCheck', 'backRankMate', 'deflection', 'sacrifice', 'attraction',
  'clearance', 'interference', 'quietMove', 'trappedPiece', 'endgame', 'doubleAttack',
];
const THEME_LABELS = {
  mateIn1: 'Mate in 1', mateIn2: 'Mate in 2', mateIn3: 'Mate in 3',
  fork: 'Fork', pin: 'Pin', skewer: 'Skewer', discoveredAttack: 'Discovered attack',
  doubleCheck: 'Double check', backRankMate: 'Back-rank mate', deflection: 'Deflection',
  sacrifice: 'Sacrifice', attraction: 'Attraction', clearance: 'Clearance',
  interference: 'Interference', quietMove: 'Quiet move', trappedPiece: 'Trapped piece',
  endgame: 'Endgame', doubleAttack: 'Double attack',
};
const CATEGORY_FOR_THEME = {
  mateIn1: 'mate-1', mateIn2: 'mate-2', mateIn3: 'mate-3', fork: 'forks',
  pin: 'pins', skewer: 'skewers', discoveredAttack: 'discovered',
  doubleCheck: 'double-check', backRankMate: 'back-rank', deflection: 'deflection',
  sacrifice: 'sacrifice', attraction: 'attraction', clearance: 'clearance',
  interference: 'interference', quietMove: 'quiet-move', trappedPiece: 'trapped-piece',
  endgame: 'endgame', doubleAttack: 'double-attacks',
};
const CATEGORY_LABELS = {
  'mate-1': 'Mate in 1', 'mate-2': 'Mate in 2', 'mate-3': 'Mate in 3',
  forks: 'Forks', pins: 'Pins', skewers: 'Skewers', discovered: 'Discovered attacks',
  'double-check': 'Double check', 'back-rank': 'Back-rank mate', deflection: 'Deflection',
  sacrifice: 'Sacrifice', attraction: 'Attraction', clearance: 'Clearance',
  interference: 'Interference', 'quiet-move': 'Quiet move', 'trapped-piece': 'Trapped piece',
  endgame: 'Endgame', 'double-attacks': 'Double attacks',
};
const HINT_FOR_THEME = {
  mateIn1: 'Find the checking move that cannot be answered.',
  mateIn2: 'Force a reply, then deliver mate.',
  mateIn3: 'Work backwards from the mate.',
  fork: 'Look for one move attacking two valuable pieces.',
  pin: 'Find a piece that cannot move because the king would be exposed.',
  skewer: 'Look along a rank, file or diagonal toward the king.',
  discoveredAttack: 'Move one piece to reveal an attack from another.',
  doubleCheck: 'Look for a move that gives check with two pieces at once.',
  backRankMate: 'Find the move that cuts off the back rank.',
  deflection: 'Look for a move that deflects a defender.',
  sacrifice: 'Consider a piece sacrifice that wins the exchange or mate.',
  attraction: 'Look for a move that attracts a piece away from its defence.',
  clearance: 'Look for a move that clears a line for a slider.',
  interference: 'Look for a move that interferes with a defence.',
  quietMove: 'Look for a quiet move that creates a threat.',
  trappedPiece: 'Look for a move that traps the opponent’s piece.',
  endgame: 'Count the key squares and use the king actively.',
  doubleAttack: 'One move creating two simultaneous threats.',
};

function readValid() {
  const records = new Map();
  const files = fs.readdirSync(VAL_DIR).filter((f) => f.startsWith('part-') && f.endsWith('.jsonl')).sort();
  for (const file of files) {
    for (const line of fs.readFileSync(path.join(VAL_DIR, file), 'utf8').split('\n')) {
      if (!line.trim()) continue;
      let r;
      try { r = JSON.parse(line); } catch { continue; }
      if (!r || !r.fen || !Array.isArray(r.solution) || r.solution.length === 0) continue;
      const id = r.PuzzleId ?? r.id;
      if (!id) continue;
      const key = `${r.fen}|${r.solution.join(' ')}`;
      if (records.has(id)) continue;
      records.set(id, { ...r, id, key });
    }
  }
  return [...records.values()];
}

function primaryTheme(r) {
  const candidates = r.detectedThemes ?? r.themes ?? [];
  const list = candidates.filter((t) => THEMES.includes(t));
  return list[0] ?? 'endgame';
}

function level(r) {
  return LEVELS.includes(r.level) ? r.level : 'intermediate';
}

function categoryFor(r) {
  return CATEGORY_FOR_THEME[primaryTheme(r)] ?? 'endgame';
}

function titleFor(r) {
  return `${THEME_LABELS[primaryTheme(r)] ?? 'Puzzle'} — ${r.rating}`;
}

function makeAppRecord(r) {
  const theme = primaryTheme(r);
  const category = categoryFor(r);
  const rating = Number.isFinite(Number(r.rating)) ? Math.round(Number(r.rating)) : 1200;
  const themes = [...new Set([theme, ...(r.themes ?? []), ...(r.detectedThemes ?? [])])].filter((t) => THEMES.includes(t));
  return {
    id: r.id,
    fen: r.fen,
    solution: r.solution,
    category,
    level: level(r),
    title: r.title ?? titleFor(r),
    hint: r.hint ?? HINT_FOR_THEME[theme] ?? 'Find the winning move.',
    explanation: r.explanation ?? `${r.solution.join(' ')} wins the position.`,
    rating,
    themes,
    source: r.source ?? 'Lichess puzzle database (CC0)',
    license: r.license ?? 'CC0',
    firstMove: r.firstMove ?? null,
  };
}

function main() {
  const valid = readValid();
  const curated = JSON.parse(fs.readFileSync(CURATED, 'utf8'));
  const curatedRecords = curated.map((p) => ({
    ...p,
    id: p.id,
    rating: p.rating ?? 1200,
    themes: p.themes ?? ['mateIn1'],
    source: p.source ?? 'Curated ChessPro (CC0)',
    license: p.license ?? 'CC0',
    firstMove: null,
  }));

  // Pick a balanced 500 from the validated pool: 80 per level plus 20 spare,
  // and ensure every requested theme has at least a handful where available.
  const byLevel = Object.fromEntries(LEVELS.map((l) => [l, []]));
  for (const r of valid) byLevel[level(r)].push(r);
  for (const l of LEVELS) byLevel[l].sort((a, b) => Number(b.rating) - Number(a.rating));

  const picked = [];
  const seen = new Set();
  const add = (r) => {
    if (!r || seen.has(r.id)) return;
    seen.add(r.id);
    picked.push(makeAppRecord(r));
  };

  const targetPerLevel = 80;
  for (const l of LEVELS) {
    let n = 0;
    for (const r of byLevel[l]) {
      if (n >= targetPerLevel) break;
      add(r);
      n++;
    }
  }
  // Spare picks: favour under-represented requested themes.
  const themeCounts = Object.fromEntries(THEMES.map((t) => [t, 0]));
  for (const p of picked) for (const t of p.themes) if (THEMES.includes(t)) themeCounts[t] = (themeCounts[t] ?? 0) + 1;
  const pool = valid.filter((r) => !seen.has(r.id));
  for (const r of pool) {
    if (picked.length >= 500) break;
    const t = primaryTheme(r);
    const weight = THEMES.includes(t) ? Math.max(0, 35 - (themeCounts[t] ?? 0)) : 0;
    if (weight > 0 && Math.random() * 100 < weight * 3) add(r);
  }
  // If still short (should not happen with 21k valid), fill with any valid.
  for (const r of pool) {
    if (picked.length >= 500) break;
    add(r);
  }

  // Curated puzzles are preserved and appended; the final library is 504.
  for (const p of curatedRecords) {
    if (!seen.has(p.id)) {
      seen.add(p.id);
      picked.push(makeAppRecord(p));
    }
  }

  const byLevelOut = Object.fromEntries(LEVELS.map((l) => [l, 0]));
  const byCategory = {};
  const byTheme = {};
  for (const p of picked) {
    byLevelOut[p.level] = (byLevelOut[p.level] ?? 0) + 1;
    byCategory[p.category] = (byCategory[p.category] ?? 0) + 1;
    for (const t of p.themes) byTheme[t] = (byTheme[t] ?? 0) + 1;
  }
  const report = {
    generatedAt: new Date().toISOString(),
    validatedPool: valid.length,
    curated: curatedRecords.length,
    selected: picked.length,
    byLevel: byLevelOut,
    byCategory,
    byTheme,
    source: 'Lichess puzzle database (CC0) via the Lichess/chess-puzzles mirror; curated puzzles included',
    license: 'CC0',
    output: path.relative(ROOT, OUT),
  };
  fs.writeFileSync(OUT, JSON.stringify(picked, null, 2));
  fs.writeFileSync(REPORT, JSON.stringify(report, null, 2));
  console.log(JSON.stringify(report, null, 2));
}

main();
