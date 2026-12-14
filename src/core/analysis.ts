import { Chess } from 'chess.js';
import type { AnalyzedMove, MoveClass } from '../types';

export type EngineInfo = {
  cp: number;
  mate: number | null;
  pv: string[];
  best: string;
};

export const capCp = (v: number): number => Math.max(-1000, Math.min(1000, v));

export function infoFromLine(fen: string, line: { cp: number | null; mate: number | null; pv: string[] }): EngineInfo | null {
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
};

export function classifyMove(input: ClassifyInput): { classification: MoveClass; note: string } {
  const { played, best, evalBefore, evalAfter, ply, mover, matBefore, matAfter } = input;
  const drop = mover === 'w' ? evalBefore - evalAfter : evalAfter - evalBefore;
  const beforeMat = mover === 'w' ? matBefore.w - matBefore.b : matBefore.b - matBefore.w;
  const afterMat = mover === 'w' ? matAfter.w - matAfter.b : matAfter.b - matAfter.w;
  const gained = afterMat - beforeMat;
  const isBest = played === best;
  const isMate = played.includes('#');

  if (isMate) return { classification: 'great', note: 'Mate. The position is decided immediately.' };
  if (isBest && ply <= 12 && drop < 60) return { classification: 'book', note: 'Opening move that matches the engine’s top choice.' };
  if (isBest && gained < -1 && drop > 150) return { classification: 'brilliant', note: 'A best-move sacrifice that the engine evaluates very favourably.' };
  if (isBest && drop > 120) return { classification: 'great', note: 'A strong move that gains a large advantage.' };
  if (isBest) return { classification: 'best', note: 'Matches the engine’s top choice.' };

  if (drop >= 300) return { classification: 'blunder', note: `Large evaluation loss (${Math.round(drop)} cp).` };
  if (drop >= 150) return { classification: 'mistake', note: `Significant evaluation loss (${Math.round(drop)} cp).` };
  if (drop >= 50) return { classification: 'inaccuracy', note: `Noticeable evaluation loss (${Math.round(drop)} cp).` };
  if (drop >= 45) return { classification: 'good', note: `Small evaluation loss (${Math.round(drop)} cp).` };
  if (drop < -40) return { classification: 'excellent', note: 'Improves the position compared with the engine’s choice.' };
  return { classification: 'good', note: 'A reasonable move; the engine prefers something else but the cost is small.' };
}

export function buildAnalyzedMoves(params: {
  moves: string[];
  infos: (EngineInfo | null)[];
  final: EngineInfo | null;
}): AnalyzedMove[] {
  const { moves, infos, final } = params;
  const chess = new Chess();
  const out: AnalyzedMove[] = [];
  moves.forEach((san, i) => {
    const fenBefore = chess.fen();
    const mover = chess.turn();
    const matBefore = { w: 0, b: 0 };
    for (const row of chess.board()) {
      for (const p of row) {
        if (!p) continue;
        if (p.color === 'w') matBefore.w += ({ p: 1, n: 3, b: 3, r: 5, q: 9, k: 0 }[p.type] ?? 0);
        else matBefore.b += ({ p: 1, n: 3, b: 3, r: 5, q: 9, k: 0 }[p.type] ?? 0);
      }
    }
    const mv = chess.move(san);
    if (!mv) return;
    const matAfter = { w: 0, b: 0 };
    for (const row of chess.board()) {
      for (const p of row) {
        if (!p) continue;
        if (p.color === 'w') matAfter.w += ({ p: 1, n: 3, b: 3, r: 5, q: 9, k: 0 }[p.type] ?? 0);
        else matAfter.b += ({ p: 1, n: 3, b: 3, r: 5, q: 9, k: 0 }[p.type] ?? 0);
      }
    }
    const before = infos[i] ?? { cp: 0, mate: null, pv: [], best: san };
    const after = (i + 1 < infos.length ? infos[i + 1] : final ?? before) ?? before;
    const { classification, note } = classifyMove({
      played: san,
      best: before.best || san,
      evalBefore: before.cp,
      evalAfter: after.cp,
      ply: i + 1,
      mover,
      matBefore,
      matAfter,
    });
    out.push({
      ply: i + 1,
      san,
      fenBefore,
      evalBefore: before.cp,
      evalAfter: after.cp,
      bestSan: before.best || san,
      pv: before.pv,
      classification,
      note,
    });
  });
  return out;
}
