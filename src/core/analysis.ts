import { Chess } from 'chess.js';
import type { Move } from 'chess.js';
import { materialByColor } from './chess';
import type { EngineLine } from './engine';
import type { AnalyzedMove, MoveClass } from '../types';

export type EngineInfo = {
  cp: number;
  mate: number | null;
  pv: string[];
  best: string;
  alternatives?: string[];
  alternativeEvals?: number[];
  depth?: number;
};

export const capCp = (v: number): number => Math.max(-1000, Math.min(1000, v));

export function infoFromLine(fen: string, line: { cp: number | null; mate: number | null; pv: string[]; depth?: number }): EngineInfo | null {
  if (!line) return null;
  const chess = new Chess(fen);
  const cp = line.mate !== null ? (line.mate > 0 ? 10000 : -10000) : line.cp ?? 0;
  const white = chess.turn() === 'w' ? cp : -cp;
  const toSanSeq = (): string[] => {
    const c = new Chess(fen);
    const out: string[] = [];
    for (const uci of line.pv) {
      try {
        const mv = c.move({
          from: uci.slice(0, 2),
          to: uci.slice(2, 4),
          ...(uci.length > 4 ? { promotion: uci[4] as 'q' | 'r' | 'b' | 'n' } : {}),
        });
        out.push(mv ? mv.san : uci);
      } catch {
        out.push(uci);
      }
    }
    return out;
  };
  const pv = toSanSeq();
  return {
    cp: capCp(white),
    mate: line.mate,
    pv,
    best: pv[0] ?? '',
    depth: line.depth,
  };
}

/**
 * Build an EngineInfo from a multi-PV analysis. The first line is the engine's
 * top choice; the rest are real alternative lines from the same position.
 */
export function infoFromLines(lines: readonly (EngineLine | null)[] | null | undefined, fen: string): EngineInfo | null {
  if (!lines || lines.length === 0) return null;
  const firstLine = lines[0];
  if (!firstLine) return null;
  const first = infoFromLine(fen, firstLine);
  if (!first) return null;
  const alternatives: string[] = [];
  const alternativeEvals: number[] = [];
  for (const line of lines.slice(1)) {
    if (!line) continue;
    const info = infoFromLine(fen, line);
    if (!info || !info.best || info.best === first.best) continue;
    alternatives.push(info.best);
    alternativeEvals.push(info.cp);
  }
  return {
    ...first,
    alternatives: alternatives.slice(0, 3),
    alternativeEvals: alternativeEvals.slice(0, 3),
  };
}

export type ClassifyInput = {
  played: string;
  best: string;
  evalBefore: number;
  evalAfter: number;
  ply: number;
  mover: 'w' | 'b';
  matBefore: { w: number; b: number };
  matAfter: { w: number; b: number };
  mateBefore?: number | null;
  mateAfter?: number | null;
  isMate?: boolean;
  alternativeMoves?: string[];
};

const cpText = (v: number): string => `${v > 0 ? '+' : ''}${v} cp`;

/**
 * Classify a played move from actual engine data only:
 *  - the engine's top move and the evaluations before/after the move,
 *  - the material delta of the move,
 *  - forced-mate information from the position before/after.
 *
 * Thresholds: 300+ cp loss = blunder, 150+ = mistake (or Miss when the mover
 * was winning before the move), 50+ = inaccuracy, any improvement = Excellent,
 * everything else = Good. A best move that gives up material while the engine
 * still rates the position at least as well is Brilliant.
 */
export function classifyMove(input: ClassifyInput): { classification: MoveClass; note: string } {
  const {
    played,
    best,
    evalBefore,
    evalAfter,
    ply,
    mover,
    matBefore,
    matAfter,
    mateBefore = null,
    mateAfter = null,
    isMate,
  } = input;
  const improvement = mover === 'w' ? evalAfter - evalBefore : evalBefore - evalAfter;
  const loss = -improvement;
  const materialDelta = mover === 'w' ? matAfter.w - matBefore.w : matAfter.b - matBefore.b;
  const isBest = played === best;
  const isTop =
    isBest || ((input.alternativeMoves ?? []).includes(played) && loss < 50);
  const mate = isMate ?? /#+$/.test(played);
  const mateText = (v: number | null | undefined): string =>
    v === null || v === undefined ? 'a forced mate' : v > 0 ? `forced mate in ${v}` : `mate against us in ${Math.abs(v)}`;

  if (mate) return { classification: 'great', note: `Checkmate. The position is decided immediately (${cpText(evalAfter)} for the mover).` };
  if (mateBefore != null && mateBefore > 0 && !isTop) {
    return { classification: 'blunder', note: `Gives up ${mateText(mateBefore)} that the engine had; the position drops to ${cpText(evalAfter)}.` };
  }
  if (isTop) {
    if (materialDelta <= -1 && loss <= 100) {
      return {
        classification: 'brilliant',
        note: `Brilliant sacrifice: gives up ${Math.abs(materialDelta)} pawn-units of material, but the engine still rates the position ${cpText(evalAfter)} for the mover.`,
      };
    }
    if (improvement >= 150) return { classification: 'great', note: `Strong move that gains a large advantage (+${Math.round(improvement)} cp for the mover).` };
    return {
      classification: 'best',
      note: isBest
        ? `Matches the engine’s top choice; the position is ${cpText(evalAfter)} after the move.`
        : `Is one of the engine’s top choices; the position is ${cpText(evalAfter)} after the move.`,
    };
  }
  if (loss >= 300) return { classification: 'blunder', note: `Large evaluation loss (${Math.round(loss)} cp: ${cpText(evalBefore)} → ${cpText(evalAfter)}).` };
  if (loss >= 150) {
    if (evalBefore >= 250) {
      return { classification: 'miss', note: `Miss: the mover was better by ${cpText(evalBefore)} before the move, but ${Math.round(loss)} cp are lost now.` };
    }
    return { classification: 'mistake', note: `Significant evaluation loss (${Math.round(loss)} cp: ${cpText(evalBefore)} → ${cpText(evalAfter)}).` };
  }
  if (loss >= 50) return { classification: 'inaccuracy', note: `Noticeable evaluation loss (${Math.round(loss)} cp: ${cpText(evalBefore)} → ${cpText(evalAfter)}).` };
  if (improvement >= 50) return { classification: 'excellent', note: `Improves the position: ${cpText(evalBefore)} → ${cpText(evalAfter)} for the mover.` };
  return { classification: 'good', note: `A reasonable move; the evaluation cost is small (${Math.round(Math.max(0, loss))} cp).` };
}

export function buildAnalyzedMoves(params: {
  moves: string[];
  infos: (EngineInfo | null)[];
  final: EngineInfo | null;
  alternatives?: (string[])[];
  alternativeEvals?: (number[])[];
}): AnalyzedMove[] {
  const { moves, infos, final, alternatives, alternativeEvals } = params;
  const chess = new Chess();
  const out: AnalyzedMove[] = [];
  moves.forEach((san, i) => {
    const fenBefore = chess.fen();
    const mover = chess.turn();
    const matBefore = materialByColor(chess);
    let played: Move | null;
    try {
      played = chess.move(san);
    } catch {
      throw new Error(`Illegal move "${san}" at ply ${i + 1} in the game record.`);
    }
    if (!played) throw new Error(`Illegal move "${san}" at ply ${i + 1} in the game record.`);
    const matAfter = materialByColor(chess);
    const before = infos[i] ?? null;
    const after = i + 1 < infos.length ? infos[i + 1] ?? null : final;
    // A checkmated position has no legal move, so Stockfish returns bestmove
    // (none) and no final line. The delivered mate is still verifiable from
    // the move itself, so close the final position with a forced-mate score.
    const resolvedAfter: EngineInfo | null =
      after ??
      (chess.isCheckmate()
        ? {
            cp: mover === 'w' ? 1000 : -1000,
            mate: -1,
            pv: [],
            best: san,
            alternatives: [],
            alternativeEvals: [],
          }
        : null);
    const engineData = before !== null && resolvedAfter !== null;
    const bestSan = before?.best || san;
    const evalBefore = before?.cp ?? 0;
    const evalAfter = resolvedAfter?.cp ?? evalBefore;
    const classified = engineData
      ? classifyMove({
          played: san,
          best: bestSan,
          evalBefore,
          evalAfter,
          ply: i + 1,
          mover,
          matBefore,
          matAfter,
          mateBefore: before?.mate ?? null,
          mateAfter: resolvedAfter?.mate ?? null,
          isMate: chess.isCheckmate(),
          alternativeMoves: before?.alternatives ?? [],
        })
      : { classification: 'good' as const, note: 'Engine data was unavailable for this move, so no classification is claimed.' };
    const alts = (alternatives?.[i] ?? before?.alternatives ?? []).filter(
      (m) => m && m !== bestSan && m !== san,
    );
    const altsEval = (alternativeEvals?.[i] ?? before?.alternativeEvals ?? []).slice(0, alts.length);
    out.push({
      ply: i + 1,
      san,
      fenBefore,
      evalBefore,
      evalAfter,
      bestSan,
      pv: before?.pv ?? [],
      classification: classified.classification,
      note: classified.note,
      from: played.from,
      to: played.to,
      captured: played.captured,
      promotion: played.promotion,
      isCheck: chess.isCheck(),
      isCheckmate: chess.isCheckmate(),
      mateBefore: before?.mate ?? null,
      mateAfter: after?.mate ?? null,
      materialBefore: matBefore,
      materialAfter: matAfter,
      materialDelta: mover === 'w' ? matAfter.w - matBefore.w : matAfter.b - matBefore.b,
      alternatives: alts.slice(0, 3),
      alternativeEvals: altsEval,
      engineData,
    });
  });
  return out;
}