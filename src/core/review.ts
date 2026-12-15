import { Chess } from 'chess.js';
import type { AnalyzedMove, MoveClass } from '../types';
import { accuracyFromLoss } from './elo';
import { describePiece, materialByColor } from './chess';
import type { EngineInfo } from './analysis';

export type ClassificationMeta = {
  label: string;
  symbol: string;
  tone: 'green' | 'blue' | 'amber' | 'red';
  blurb: string;
};

/**
 * Single source of truth for classification labels/symbols. The same metadata
 * is used by the move list, the summary, the explanations and the board
 * legend, so a symbol can never drift between screens.
 */
export const CLASSIFICATION_META: Record<MoveClass, ClassificationMeta> = {
  brilliant: { label: 'Brilliant', symbol: '!!', tone: 'green', blurb: 'A best move that sacrifices material for a lasting, engine-approved advantage.' },
  great: { label: 'Great', symbol: '!', tone: 'green', blurb: 'A strong move: a best move that wins material or the position, or a large improvement.' },
  best: { label: 'Best', symbol: '★', tone: 'green', blurb: 'Matches the engine’s top choice for the position.' },
  excellent: { label: 'Excellent', symbol: '✓', tone: 'green', blurb: 'Improves the position compared with the engine’s choice.' },
  good: { label: 'Good', symbol: '', tone: 'blue', blurb: 'A reasonable move with little or no evaluation cost.' },
  book: { label: 'Book', symbol: '', tone: 'blue', blurb: 'Legacy label for early moves that matched the engine’s top choice. Not produced by the current classifier.' },
  inaccuracy: { label: 'Inaccuracy', symbol: '?!', tone: 'amber', blurb: 'A noticeable evaluation loss (50–149 cp).' },
  mistake: { label: 'Mistake', symbol: '?', tone: 'amber', blurb: 'A significant evaluation loss (150–299 cp).' },
  miss: { label: 'Miss', symbol: '', tone: 'amber', blurb: 'A missed chance to convert a winning position (150+ cp lost from a 2.5+ advantage).' },
  blunder: { label: 'Blunder', symbol: '??', tone: 'red', blurb: 'A large evaluation loss (300+ cp).' },
  'missed-opportunity': { label: 'Miss', symbol: '', tone: 'amber', blurb: 'Legacy label for a missed chance to convert a winning position.' },
};

export function classificationMeta(moveClass: MoveClass): ClassificationMeta {
  return CLASSIFICATION_META[moveClass] ?? CLASSIFICATION_META.good;
}

export function classificationSymbol(moveClass: MoveClass): string {
  return classificationMeta(moveClass).symbol;
}

export function formatEval(cp: number, mate?: number | null): string {
  if (mate != null && mate !== 0) return mate > 0 ? 'Mate' : 'Mate against';
  const pawns = cp / 100;
  return `${pawns > 0 ? '+' : ''}${pawns.toFixed(2)}`;
}

export function moveImprovement(move: AnalyzedMove): number {
  return move.ply % 2 === 1 ? move.evalAfter - move.evalBefore : move.evalBefore - move.evalAfter;
}

export function moveLoss(move: AnalyzedMove): number {
  return -moveImprovement(move);
}

export function materialDelta(move: AnalyzedMove): number | undefined {
  if (typeof move.materialDelta === 'number') return move.materialDelta;
  if (move.materialBefore && move.materialAfter) {
    return move.ply % 2 === 1
      ? move.materialAfter.w - move.materialBefore.w
      : move.materialAfter.b - move.materialBefore.b;
  }
  return undefined;
}

export function accuracyBySide(moves: AnalyzedMove[]): { white: number; black: number; overall: number } {
  const average = (list: AnalyzedMove[]): number => {
    if (list.length === 0) return 100;
    const total = list.reduce((sum, move) => sum + Math.max(0, Math.min(1000, moveLoss(move))), 0);
    return accuracyFromLoss(total / list.length);
  };
  return {
    white: average(moves.filter((move) => move.ply % 2 === 1)),
    black: average(moves.filter((move) => move.ply % 2 === 0)),
    overall: average(moves),
  };
}

export function isTacticalMove(move: AnalyzedMove): boolean {
  return Boolean(move.captured || move.promotion || move.isCheck || move.isCheckmate) || /[#+]$/.test(move.san);
}

/**
 * Tactical facts stated in plain language, derived only from the verified move
 * object (capture, check, mate, promotion) and the measured material change.
 * Shared by the short spotlight and the expanded explanation so the two can
 * never drift apart.
 */
export function moveTacticalFlags(move: AnalyzedMove): string[] {
  const flags: string[] = [];
  if (move.captured) flags.push(`captures a ${describePiece(move.captured)}`);
  if (move.isCheckmate || /#+$/.test(move.san)) flags.push('delivers checkmate');
  else if (move.isCheck || /\+$/.test(move.san)) flags.push('gives check');
  if (move.promotion) flags.push(`promotes to ${move.promotion.toUpperCase()}`);
  const delta = materialDelta(move);
  if (delta !== undefined) flags.push(`net material ${delta > 0 ? '+' : ''}${delta} in pawn units`);
  return flags;
}

export type MoveExplanation = {
  played: string;
  recommendation: string;
  whyBetter: string;
  tacticalConsequence: string;
  bestLine: string;
  summary: string;
  sacrifice: string | null;
  isBrilliant: boolean;
  hasEngineData: boolean;
};

/**
 * Build every explanation sentence from the analysed move's own data. Nothing
 * here guesses a tactic, a motif or a verdict: captures/checks/promotions come
 * from the legal move object, material from the position before/after, and
 * evaluations/best lines from the engine analysis.
 */
export function explainMove(move: AnalyzedMove, engineLabel = 'Stockfish'): MoveExplanation {
  const hasEngineData = move.engineData !== false;
  const mover = move.ply % 2 === 1 ? 'w' : 'b';
  const moverName = mover === 'w' ? 'White' : 'Black';
  const meta = classificationMeta(move.classification);
  const delta = materialDelta(move);
  const improvement = moveImprovement(move);
  const loss = Math.max(0, -improvement);

  const flags = moveTacticalFlags(move);
  const tactical = flags.length > 0 ? `${flags.join('; ')}.` : 'No capture, check, promotion or mate in this move.';

  const played = `${moverName} played ${move.san}${move.from && move.to ? ` (${move.from}→${move.to})` : ''}. ${tactical}`;

  let recommendation: string;
  if (!hasEngineData) {
    recommendation = 'No engine recommendation is available for this position.';
  } else {
    recommendation = `${engineLabel}’s top choice from this position is ${move.bestSan} (position eval ${formatEval(move.evalBefore, move.mateBefore)}).`;
    if (move.alternatives && move.alternatives.length > 0) {
      recommendation += ` Alternatives: ${move.alternatives.slice(0, 3).join(' / ')}.`;
    }
    if (move.bestSan === move.san) recommendation += ' Your move matches the engine’s top choice.';
  }

  let whyBetter: string;
  if (!hasEngineData) {
    whyBetter = 'No classification is claimed because engine data was unavailable for this position.';
  } else if (move.classification === 'brilliant') {
    whyBetter = `The engine rates ${move.san} best. It gives up material, but the position stays ${formatEval(move.evalAfter, move.mateAfter)}, so the compensation is sound.`;
  } else if (move.classification === 'best') {
    whyBetter = `It matches the engine’s top choice; after the move the position is ${formatEval(move.evalAfter, move.mateAfter)}.`;
  } else if (loss > 0) {
    whyBetter = `${move.san} costs about ${Math.round(loss)} cp: the position moves from ${formatEval(move.evalBefore, move.mateBefore)} to ${formatEval(move.evalAfter, move.mateAfter)}, while ${move.bestSan} was preferred.`;
  } else {
    whyBetter = `${move.san} improves the position to ${formatEval(move.evalAfter, move.mateAfter)} (from ${formatEval(move.evalBefore, move.mateBefore)}).`;
  }

  let tacticalConsequence = tactical;
  if (!hasEngineData) {
    tacticalConsequence += ' No evaluation-based consequence can be computed.';
  } else if (loss >= 150) {
    tacticalConsequence += ` The concession costs about ${Math.round(loss)} cp.`;
  } else if (loss > 0) {
    tacticalConsequence += ` The evaluation cost is about ${Math.round(loss)} cp.`;
  } else if (move.classification === 'brilliant') {
    tacticalConsequence += ` The engine still rates the position ${formatEval(move.evalAfter, move.mateAfter)} after the concession.`;
  } else {
    tacticalConsequence += ' The evaluation does not deteriorate materially.';
  }

  const bestLine =
    move.pv && move.pv.length > 0
      ? `Engine line from this position: ${move.pv.slice(0, 6).join(' ')}`
      : 'No engine line was available for this position.';

  const sacrifice =
    move.classification === 'brilliant' && delta !== undefined && delta < 0
      ? `Sacrifice: gives up ${Math.abs(delta)} pawn-units of material; the engine still rates the position ${formatEval(move.evalAfter, move.mateAfter)}.`
      : null;

  return {
    played,
    recommendation,
    whyBetter,
    tacticalConsequence,
    bestLine,
    summary: `${meta.label} — ${move.san}`,
    sacrifice,
    isBrilliant: move.classification === 'brilliant',
    hasEngineData,
  };
}

export type SpotlightTone = 'green' | 'blue' | 'amber' | 'red' | 'neutral';

export type SpotlightRow = {
  label: 'What you played' | 'Best move' | 'Why it is better';
  text: string;
  tone: SpotlightTone;
};

export type MoveSpotlightEvaluation = {
  before: string;
  after: string;
  best: string;
  lossCp: number;
  gainCp: number;
};

export type MoveSpotlight = {
  rows: SpotlightRow[];
  summary: string;
  isBest: boolean;
  lossCp: number;
  gainCp: number;
  details: {
    played: string;
    recommendation: string;
    whyBetter: string;
    tacticalConsequence: string;
    bestLine: string;
    sacrifice: string | null;
    alternatives: string[];
    materialDelta?: number;
    evaluation: MoveSpotlightEvaluation;
  };
};

/**
 * The default view of a move: a three-line hierarchy (what you played, the
 * engine's best move, why the difference matters) plus one summary line. All
 * the longer material stays behind the expand control, so the panel reads as a
 * verdict first and a report second.
 */
export function buildMoveSpotlight(move: AnalyzedMove): MoveSpotlight {
  const explanation = explainMove(move);
  const improvement = moveImprovement(move);
  const lossCp = Math.max(0, -improvement);
  const gainCp = Math.max(0, improvement);
  const isBest = move.engineData !== false && move.bestSan === move.san;
  const flags = moveTacticalFlags(move);
  const tactical = flags.length > 0;
  const mistake = isMistakeClass(move.classification);
  const meta = classificationMeta(move.classification);
  const mover = move.ply % 2 === 1 ? 'White' : 'Black';
  const before = formatEval(move.evalBefore, move.mateBefore);
  const after = formatEval(move.evalAfter, move.mateAfter);
  const tacticalText = flags.length > 0 ? `${flags.join('; ')}.` : 'No capture, check, promotion or mate.';

  const playedText = `${mover} played ${move.san}${move.from && move.to ? ` (${move.from}→${move.to})` : ''}. ${tacticalText} The position moves from ${before} to ${after}.`;
  const bestText = isBest
    ? `${move.bestSan} is the engine's top choice from ${before}; your move matches it, leaving ${after}.`
    : `${move.bestSan} is the engine's top choice from ${before}, while ${move.san} leaves ${after}.`;

  let whyText: string;
  if (!move.engineData) {
    whyText = 'No classification is claimed because engine data was unavailable for this position.';
  } else if (isBest) {
    whyText = `${move.san} is the engine's top choice; the position stays at ${after} after the move.`;
  } else if (lossCp > 0) {
    whyText = `${move.bestSan} was preferred: ${move.san} lets the position move from ${before} to ${after}, about ${Math.round(lossCp)} cp worse than the top choice.`;
  } else if (gainCp > 0) {
    whyText = `${move.san} improves the position from ${before} to ${after} (about ${Math.round(gainCp)} cp for the mover).`;
  } else {
    whyText = `${move.san} keeps the evaluation stable at ${after}; the engine's top choice was ${move.bestSan}.`;
  }

  const rows: SpotlightRow[] = [
    { label: 'What you played', text: playedText, tone: isBest ? 'green' : mistake ? 'red' : tactical ? 'amber' : 'blue' },
    { label: 'Best move', text: bestText, tone: isBest ? 'green' : 'blue' },
    { label: 'Why it is better', text: whyText, tone: isBest ? 'green' : mistake ? 'red' : 'amber' },
  ];

  const summary = isBest
    ? `${move.san} — ${meta.label}; the engine's top choice.`
    : lossCp > 0
      ? `${move.san} — ${meta.label}, about ${Math.round(lossCp)} cp worse than ${move.bestSan}.`
      : gainCp > 0
        ? `${move.san} — ${meta.label}, improving the position by about ${Math.round(gainCp)} cp.`
        : `${move.san} — ${meta.label}, evaluation unchanged.`;

  return {
    rows,
    summary,
    isBest,
    lossCp,
    gainCp,
    details: {
      played: explanation.played,
      recommendation: explanation.recommendation,
      whyBetter: explanation.whyBetter,
      tacticalConsequence: explanation.tacticalConsequence,
      bestLine: explanation.bestLine,
      sacrifice: explanation.sacrifice,
      alternatives: move.alternatives ?? [],
      materialDelta: materialDelta(move),
      evaluation: { before, after, best: before, lossCp, gainCp },
    },
  };
}

export type ReviewArrowTone = 'played' | 'best' | 'alternative' | 'mistake' | 'tactical';

export type ReviewArrow = {
  from: string;
  to: string;
  tone: ReviewArrowTone;
  width: number;
  dash?: string;
  opacity: number;
};

export type ReviewMarker = {
  square: string;
  tone: 'best' | 'alternative' | 'mistake' | 'tactical' | 'played';
};

const ARROW_STYLES: Record<ReviewArrowTone, { width: number; dash?: string; opacity: number }> = {
  best: { width: 2.6, opacity: 1 },
  alternative: { width: 1.8, dash: '5 4', opacity: 0.9 },
  played: { width: 1.5, opacity: 0.8 },
  mistake: { width: 2.2, opacity: 1 },
  tactical: { width: 2.0, dash: '4 3', opacity: 0.95 },
};

const MARKER_PRIORITY: Record<ReviewMarker['tone'], number> = {
  best: 5,
  mistake: 4,
  tactical: 3,
  alternative: 2,
  played: 1,
};

function moveGeometry(fen: string, san: string): { from: string; to: string } | null {
  try {
    const move = new Chess(fen).move(san);
    return move ? { from: move.from, to: move.to } : null;
  } catch {
    return null;
  }
}

/**
 * Build the board's arrows and origin markers for one position. At most three
 * arrows (played / best / alternative) and one badge per square keep the board
 * readable: best is thick green, alternative is thinner dashed blue, played is
 * thin gray, a blunder/mistake is red, and a tactical non-best move is amber
 * dashed. Markers sit on the square where the choice was made, not on both
 * ends of every arrow.
 */
export function planBoardAnnotations(
  position: ViewPosition,
  options: { showPlayed: boolean; showBest: boolean; showAlternative: boolean; showTactical: boolean },
): { arrows: ReviewArrow[]; markers: ReviewMarker[] } {
  const played = position.playedMove;
  const best = position.beforeInfo?.best ?? '';
  const alternative = position.beforeInfo?.alternatives?.[0] ?? '';
  const playedMove = played && played.from && played.to ? { from: played.from, to: played.to } : null;
  const bestMove = best ? moveGeometry(position.beforeFen, best) : null;
  const alternativeMove =
    alternative && alternative !== best ? moveGeometry(position.beforeFen, alternative) : null;
  const sameAsBest = Boolean(played && best && played.san === best);
  const playedIsMistake = played ? isMistakeClass(played.classification) : false;
  const playedIsTactical = played ? isTacticalMove(played) : false;

  const arrows: ReviewArrow[] = [];
  const markers = new Map<string, ReviewMarker['tone']>();
  const setMarker = (square: string | undefined, tone: ReviewMarker['tone']) => {
    if (!square) return;
    const existing = markers.get(square);
    if (existing && MARKER_PRIORITY[existing] >= MARKER_PRIORITY[tone]) return;
    markers.set(square, tone);
  };

  const showPlayedArrow = options.showPlayed && !(sameAsBest && !options.showBest);
  if (played && playedMove && showPlayedArrow) {
    const tone: ReviewArrowTone =
      sameAsBest && options.showBest ? 'best' : playedIsMistake ? 'mistake' : options.showTactical && playedIsTactical ? 'tactical' : 'played';
    arrows.push({ ...playedMove, tone, ...ARROW_STYLES[tone] });
  }

  if (bestMove && best && (!played || played.san !== best) && options.showBest) {
    arrows.push({ ...bestMove, tone: 'best', ...ARROW_STYLES.best });
  }

  if (
    alternativeMove &&
    alternative &&
    alternative !== best &&
    (!played || played.san !== alternative) &&
    options.showAlternative
  ) {
    arrows.push({ ...alternativeMove, tone: 'alternative', ...ARROW_STYLES.alternative });
  }

  if (bestMove && best && (!played || played.san !== best) && options.showBest) setMarker(bestMove.from, 'best');
  if (played && playedMove && options.showPlayed) {
    const tone: ReviewMarker['tone'] =
      sameAsBest && options.showBest ? 'best' : playedIsMistake ? 'mistake' : options.showTactical && playedIsTactical ? 'tactical' : 'played';
    setMarker(playedMove.from, tone);
  }
  if (
    alternativeMove &&
    alternative &&
    alternative !== best &&
    (!played || played.san !== alternative) &&
    options.showAlternative
  ) {
    setMarker(alternativeMove.from, 'alternative');
  }

  return { arrows, markers: [...markers].map(([square, tone]) => ({ square, tone })) };
}

export type KeyMomentKind = 'blunder' | 'mistake' | 'inaccuracy' | 'miss' | 'brilliant' | 'great' | 'mate' | 'swing';

export type KeyMoment = {
  ply: number;
  kind: KeyMomentKind;
  title: string;
  detail: string;
  classification?: MoveClass;
};

const MISTAKE_CLASSES: MoveClass[] = ['inaccuracy', 'mistake', 'miss', 'blunder'];
export const BEST_CLASSES: MoveClass[] = ['brilliant', 'great', 'excellent', 'best'];

export const CLASSIFICATION_ORDER: MoveClass[] = [
  'brilliant',
  'great',
  'best',
  'excellent',
  'good',
  'inaccuracy',
  'mistake',
  'miss',
  'blunder',
];
const MISTAKE_KINDS: Partial<Record<MoveClass, KeyMomentKind>> = {
  inaccuracy: 'inaccuracy',
  mistake: 'mistake',
  miss: 'miss',
  blunder: 'blunder',
  'missed-opportunity': 'miss',
};

export function isMistakeClass(moveClass: MoveClass): boolean {
  return MISTAKE_CLASSES.includes(moveClass);
}

export function keyMoments(moves: AnalyzedMove[], limit = 8): KeyMoment[] {
  const out: KeyMoment[] = [];
  const seen = new Set<number>();
  const push = (move: AnalyzedMove, kind: KeyMomentKind, title: string, detail: string) => {
    if (seen.has(move.ply)) return;
    seen.add(move.ply);
    out.push({ ply: move.ply, kind, title, detail, classification: move.classification });
  };

  for (const move of moves) {
    if (isMistakeClass(move.classification)) {
      const label = classificationMeta(move.classification).label;
      push(
        move,
        MISTAKE_KINDS[move.classification] ?? 'mistake',
        `${label} — ${move.san}`,
        `${move.note ?? ''}`.trim(),
      );
    } else if (move.classification === 'brilliant' || move.classification === 'great') {
      push(move, move.classification, `${classificationMeta(move.classification).label} — ${move.san}`, move.note ?? '');
    } else if (move.isCheckmate) {
      push(move, 'mate', `Mate — ${move.san}`, `Checkmate delivered with ${move.san}.`);
    }
  }

  const biggest = moves.reduce<AnalyzedMove | null>((acc, move) => {
    if (!acc) return move;
    return moveLoss(move) > moveLoss(acc) ? move : acc;
  }, null);
  if (biggest && !seen.has(biggest.ply) && moveLoss(biggest) > 0) {
    push(
      biggest,
      'swing',
      `Biggest swing — ${biggest.san}`,
      `The evaluation changes by ${Math.round(moveLoss(biggest))} cp (from ${formatEval(biggest.evalBefore, biggest.mateBefore)} to ${formatEval(biggest.evalAfter, biggest.mateAfter)}).`,
    );
  }

  return out.sort((a, b) => a.ply - b.ply).slice(0, Math.max(1, limit));
}

export function nextMistakePly(moves: AnalyzedMove[], ply: number, direction: 1 | -1 = 1): number {
  if (direction > 0) {
    const next = moves.find((move) => move.ply > ply && isMistakeClass(move.classification));
    return next?.ply ?? -1;
  }
  for (let i = moves.length - 1; i >= 0; i--) {
    const move = moves[i];
    if (move.ply < ply && isMistakeClass(move.classification)) return move.ply;
  }
  return -1;
}

const BEST_RANK: Record<MoveClass, number> = {
  brilliant: 4,
  great: 3,
  excellent: 2,
  best: 1,
  book: 0,
  good: 0,
  miss: -1,
  'missed-opportunity': -1,
  inaccuracy: -2,
  mistake: -3,
  blunder: -4,
};

/** Jump to the most valuable genuinely-best move in the game. */
export function bestMovePly(moves: AnalyzedMove[]): number {
  const candidates = moves.filter((move) => BEST_CLASSES.includes(move.classification));
  if (candidates.length === 0) return -1;
  let best = candidates[0];
  for (const move of candidates.slice(1)) {
    const rankDiff = BEST_RANK[move.classification] - BEST_RANK[best.classification];
    if (rankDiff !== 0) {
      if (rankDiff > 0) best = move;
      continue;
    }
    const improvementDiff = moveImprovement(move) - moveImprovement(best);
    if (Math.abs(improvementDiff) > 1) {
      if (improvementDiff > 0) best = move;
      continue;
    }
    if (move.ply < best.ply) best = move;
  }
  return best.ply;
}

export type EngineEval = { cp: number; mate: number | null; best: string };

export type PlayoutMove = {
  ply: number;
  san: string;
  from: string;
  to: string;
  fenBefore: string;
  fenAfter: string;
  evalAfter: number;
  bestSan: string;
  mateAfter: number | null;
  isCheck: boolean;
  isCheckmate: boolean;
  materialDelta: number;
};

/**
 * Play out a variation move by move, re-analyzing each position with the
 * supplied engine function so every evaluation in the line is real. Moves that
 * are illegal from the starting position stop the line.
 */
export async function buildPlayout(opts: {
  startFen: string;
  line: string[];
  startPly: number;
  analyze: (fen: string) => Promise<EngineEval>;
  maxMoves?: number;
}): Promise<PlayoutMove[]> {
  const chess = new Chess(opts.startFen);
  const out: PlayoutMove[] = [];
  const limit = Math.max(1, opts.maxMoves ?? 12);
  for (const san of opts.line.slice(0, limit)) {
    const fenBefore = chess.fen();
    const mover = chess.turn();
    const beforeMat = materialByColor(chess);
    let mv: { from: string; to: string } | null;
    try {
      mv = chess.move(san);
    } catch {
      break;
    }
    if (!mv) break;
    const afterMat = materialByColor(chess);
    const evalAfter = await opts.analyze(chess.fen());
    out.push({
      ply: opts.startPly + out.length + 1,
      san,
      from: mv.from,
      to: mv.to,
      fenBefore,
      fenAfter: chess.fen(),
      evalAfter: evalAfter.cp,
      bestSan: evalAfter.best,
      mateAfter: evalAfter.mate ?? null,
      isCheck: chess.isCheck(),
      isCheckmate: chess.isCheckmate(),
      materialDelta: mover === 'w' ? afterMat.w - beforeMat.w : afterMat.b - beforeMat.b,
    });
  }
  return out;
}

/** The engine line recorded for a position (analysis index == ply). */
export function engineLineAt(moves: AnalyzedMove[], ply: number): string[] {
  return moves[ply]?.pv ?? [];
}

export type ViewPosition = {
  key: string;
  fen: string;
  lastMove: { from: string; to: string } | null;
  ply: number;
  san?: string;
  classification?: MoveClass;
  isVariation: boolean;
  playedMove?: AnalyzedMove;
  beforeFen: string;
  beforeInfo?: EngineInfo;
  afterInfo?: EngineInfo;
};

export function positionInfosFromMoves(moves: AnalyzedMove[]): (EngineInfo | null)[] {
  if (moves.length === 0) return [];
  const infos: (EngineInfo | null)[] = moves.map((move) => ({
    cp: move.evalBefore,
    mate: move.mateBefore ?? null,
    pv: move.pv ?? [],
    best: move.bestSan,
    alternatives: move.alternatives ?? [],
    alternativeEvals: move.alternativeEvals ?? [],
  }));
  const last = moves[moves.length - 1];
  infos.push({
    cp: last.evalAfter,
    mate: last.mateAfter ?? null,
    pv: [],
    best: '',
    alternatives: [],
    alternativeEvals: [],
  });
  return infos;
}

/** Replay a analysed game into the positions used by the board and panels. */
export function buildBasePositions(
  analysis: AnalyzedMove[],
  positionInfos: (EngineInfo | null)[],
): ViewPosition[] {
  const chess = new Chess();
  const positions: ViewPosition[] = [
    {
      key: 'base-0',
      fen: chess.fen(),
      lastMove: null,
      ply: 0,
      isVariation: false,
      beforeFen: chess.fen(),
      beforeInfo: positionInfos[0] ?? undefined,
      afterInfo: positionInfos[0] ?? undefined,
    },
  ];
  for (const move of analysis) {
    const played = chess.move(move.san);
    if (!played) break;
    positions.push({
      key: `base-${move.ply}`,
      fen: chess.fen(),
      lastMove: { from: played.from, to: played.to },
      ply: move.ply,
      san: move.san,
      classification: move.classification,
      isVariation: false,
      playedMove: move,
      beforeFen: move.fenBefore,
      beforeInfo: positionInfos[move.ply - 1] ?? undefined,
      afterInfo: positionInfos[move.ply] ?? undefined,
    });
  }
  return positions;
}