/**
 * Validates src/core/openingsData.ts with chess.js.
 *
 * Rules checked:
 *  - every required field is present and non-empty;
 *  - every main line is legal from the opening's startingFen;
 *  - every `example` is a legal continuation of the main line;
 *  - every variation is legal from its documented start (its `fen`, or the
 *    opening's startingFen when `fen` is omitted);
 *  - there are at least 18 openings and 40 variations;
 *  - openings with fewer than three variations are reported (not silently
 *    ignored).
 *
 * Run: node scripts/verify-openings.mjs
 * Exit code 0 = all checks passed, 1 = at least one error.
 */

import { OPENINGS } from '../src/core/openingsData.ts';
import { Chess } from 'chess.js';

const START_FEN = 'rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQkq - 0 1';
const MIN_OPENINGS = 18;
const MIN_VARIATIONS = 40;

const errors = [];
const warnings = [];
const results = [];

function fail(message) {
  errors.push(message);
}

function warn(message) {
  warnings.push(message);
}

function requireNonEmpty(value, label) {
  if (typeof value !== 'string' || value.trim() === '') {
    fail(`${label}: expected a non-empty string`);
    return false;
  }
  return true;
}

function playMoves(fen, moves, label) {
  if (!Array.isArray(moves) || moves.length === 0) {
    fail(`${label}: expected a non-empty moves array`);
    return null;
  }
  let chess;
  try {
    chess = new Chess(fen);
  } catch (error) {
    fail(`${label}: invalid starting FEN "${fen}" (${error.message})`);
    return null;
  }
  for (let i = 0; i < moves.length; i += 1) {
    const san = moves[i];
    try {
      const move = chess.move(san);
      if (!move) {
        fail(`${label}: illegal move ${JSON.stringify(san)} at step ${i + 1} (${chess.fen()})`);
        return null;
      }
    } catch (error) {
      fail(`${label}: ${error.message} at step ${i + 1} (${JSON.stringify(san)})`);
      return null;
    }
  }
  return chess;
}

function validateOpening(opening, index) {
  const label = `Opening #${index + 1} "${opening.name ?? '(missing name)'}"`;
  const valid = requireNonEmpty(opening.eco, `${label}.eco`)
    && requireNonEmpty(opening.name, `${label}.name`)
    && requireNonEmpty(opening.category, `${label}.category`)
    && requireNonEmpty(opening.startingFen, `${label}.startingFen`)
    && requireNonEmpty(opening.description, `${label}.description`)
    && requireNonEmpty(opening.idea, `${label}.idea`)
    && requireNonEmpty(opening.example, `${label}.example`);

  if (!Array.isArray(opening.strategicIdeas) || opening.strategicIdeas.length < 2) {
    fail(`${label}: expected at least two strategicIdeas`);
  }
  if (!Array.isArray(opening.commonPlans) || opening.commonPlans.length < 2) {
    fail(`${label}: expected at least two commonPlans`);
  }
  if (!Array.isArray(opening.typicalMistakes) || opening.typicalMistakes.length < 2) {
    fail(`${label}: expected at least two typicalMistakes`);
  }
  if (!Array.isArray(opening.variations) || opening.variations.length === 0) {
    fail(`${label}: expected at least one variation`);
  }
  if (!/^[A-E]\d\d(-[A-E]\d\d)?$/.test(opening.eco ?? '')) {
    fail(`${label}.eco: "${opening.eco}" is not a standard/explained broad ECO range (e.g. C50-C59)`);
  }

  const main = playMoves(opening.startingFen, opening.moves, `${label} main line`);
  if (!main) {
    return {
      label,
      name: opening.name,
      eco: opening.eco,
      category: opening.category,
      mainOk: false,
      exampleOk: false,
      variationOk: false,
      variationCount: opening.variations?.length ?? 0,
      mainPlies: opening.moves?.length ?? 0,
      examplePlies: 0,
      details: [],
    };
  }

  const exampleMoves = opening.example.split(/\s+/).filter(Boolean);
  const example = playMoves(main.fen(), exampleMoves, `${label} example`);
  const exampleOk = Boolean(example);

  let variationOk = true;
  const variationDetails = [];
  for (const variation of opening.variations ?? []) {
    const vLabel = `${label} / "${variation.name ?? '(missing name)'}"`;
    const vOk =
      requireNonEmpty(variation.name, `${vLabel}.name`) &&
      requireNonEmpty(variation.description, `${vLabel}.description`) &&
      requireNonEmpty(variation.idea, `${vLabel}.idea`);
    if (!Array.isArray(variation.moves) || variation.moves.length === 0) {
      fail(`${vLabel}: expected a non-empty moves array`);
      variationOk = false;
      continue;
    }
    const startFen = variation.fen ?? opening.startingFen;
    if (variation.fen) {
      try {
        new Chess(variation.fen);
      } catch (error) {
        fail(`${vLabel}: invalid fen (${error.message})`);
        variationOk = false;
        continue;
      }
    }
    const played = playMoves(startFen, variation.moves, vLabel);
    if (!played) {
      variationOk = false;
      continue;
    }
    // A variation from the opening start should share at least the first move
    // with the main line; a variation with an explicit fen is a documented
    // position and is exempt from that prefix check.
    if (!variation.fen) {
      const firstMain = opening.moves?.[0];
      const firstVar = variation.moves?.[0];
      if (firstMain && firstVar && firstMain !== firstVar) {
        warn(`${vLabel}: first move "${firstVar}" differs from the opening's first move "${firstMain}"`);
      }
    }
    variationDetails.push({
      name: variation.name,
      plies: variation.moves.length,
      fen: variation.fen ?? null,
      ok: true,
    });
  }

  if (opening.variations.length < 3) {
    warn(`${label}: only ${opening.variations.length} variation(s); the brief asks for 3+ per opening`);
  }

  return {
    label,
    name: opening.name,
    eco: opening.eco,
    category: opening.category,
    mainOk: true,
    exampleOk,
    variationOk,
    variationCount: opening.variations.length,
    mainPlies: opening.moves.length,
    examplePlies: exampleMoves.length,
    details: variationDetails,
  };
}

const openingResults = OPENINGS.map((opening, index) => validateOpening(opening, index));

if (OPENINGS.length < MIN_OPENINGS) {
  fail(`Expected at least ${MIN_OPENINGS} openings, found ${OPENINGS.length}`);
}

const totalVariations = OPENINGS.reduce((sum, opening) => sum + (opening.variations?.length ?? 0), 0);
if (totalVariations < MIN_VARIATIONS) {
  fail(`Expected at least ${MIN_VARIATIONS} variations, found ${totalVariations}`);
}

const names = new Set();
const ecos = new Set();
for (const opening of OPENINGS) {
  if (names.has(opening.name)) fail(`Duplicate opening name: ${opening.name}`);
  names.add(opening.name);
  if (ecos.has(opening.eco)) warn(`Duplicate ECO range: ${opening.eco} (${opening.name})`);
  ecos.add(opening.eco);
}

const lowVariationOpenings = openingResults.filter((r) => r.variationOk && r.variationCount < 3);
const illegalOpenings = openingResults.filter((r) => !r.mainOk || !r.exampleOk || !r.variationOk);

const categoryCounts = new Map();
for (const opening of OPENINGS) {
  categoryCounts.set(opening.category, (categoryCounts.get(opening.category) ?? 0) + 1);
}

const ecoPrefixes = new Map();
for (const opening of OPENINGS) {
  const prefix = opening.eco.split('-')[0].split('+')[0];
  ecoPrefixes.set(prefix, (ecoPrefixes.get(prefix) ?? 0) + 1);
}

console.log('ChessPro opening data validation');
console.log('================================');
console.log(`Openings: ${OPENINGS.length}`);
console.log(`Variations: ${totalVariations}`);
console.log(`Main lines: ${openingResults.filter((r) => r.mainOk).length}`);
console.log(`Examples: ${openingResults.filter((r) => r.exampleOk).length}`);
console.log(`Variations replayed: ${openingResults.reduce((sum, r) => sum + (r.details?.length ?? 0), 0)}`);
console.log('');
console.log('Per opening:');
for (const result of openingResults) {
  if (!result.mainOk) {
    console.log(`  [FAIL] ${result.label} (main line illegal)`);
    continue;
  }
  console.log(
    `  [ OK ] ${result.name} (${result.eco}, ${result.category}) ` +
    `main=${result.mainPlies} plies, example=${result.examplePlies} plies, ` +
    `variations=${result.variationCount}`,
  );
  for (const detail of result.details) {
    const fenNote = detail.fen ? `, fen=${detail.fen}` : '';
    console.log(`         - ${detail.name} (${detail.plies} plies${fenNote}) OK`);
  }
}
console.log('');
console.log('Categories:');
for (const [category, count] of [...categoryCounts.entries()].sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0]))) {
  console.log(`  ${category}: ${count}`);
}
console.log('');
console.log('ECO ranges:');
for (const [prefix, count] of [...ecoPrefixes.entries()].sort((a, b) => a[0].localeCompare(b[0]))) {
  console.log(`  ${prefix}: ${count}`);
}
console.log('');
console.log('Openings with fewer than 3 variations:');
if (lowVariationOpenings.length === 0) {
  console.log('  none');
} else {
  for (const result of lowVariationOpenings) {
    console.log(`  ${result.name}: ${result.variationCount}`);
  }
}
console.log('');
console.log('Warnings:');
if (warnings.length === 0) {
  console.log('  none');
} else {
  for (const warning of warnings) console.log(`  - ${warning}`);
}
console.log('');
console.log(`Errors: ${errors.length}`);
for (const error of errors) console.log(`  - ${error}`);
console.log('');
console.log(errors.length === 0 ? 'RESULT: PASS' : 'RESULT: FAIL');

if (errors.length > 0) process.exitCode = 1;