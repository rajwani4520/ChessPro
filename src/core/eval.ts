export type EvalInput = { cp: number | null; mate: number | null };

export const EVAL_RANGE_IN_PAWNS = 10;

export type NormalizedEval = {
  cp: number;
  mate: number | null;
  pawns: number;
  whiteShare: number;
  label: string;
  pending: boolean;
};

export function clamp(value: number, min: number, max: number): number {
  return Math.min(max, Math.max(min, value));
}

export function formatEvalCp(cp: number): string {
  const pawns = cp / 100;
  if (pawns === 0) return '0.0';
  return `${pawns > 0 ? '+' : ''}${pawns.toFixed(1)}`;
}

/**
 * Normalize a raw engine score (White perspective, centipawns or mate) into a
 * bar share and a display label. Mate scores saturate the bar instead of
 * stretching it, so a forced mate looks as decisive as a large material edge.
 */
export function normalizeEval(input: EvalInput | null | undefined): NormalizedEval {
  if (!input || (input.cp === null && input.mate === null)) {
    return { cp: 0, mate: null, pawns: 0, whiteShare: 0.5, label: '—', pending: true };
  }

  if (input.mate !== null) {
    const pawns = input.mate > 0 ? EVAL_RANGE_IN_PAWNS : -EVAL_RANGE_IN_PAWNS;
    return {
      cp: input.mate > 0 ? 1000 : -1000,
      mate: input.mate,
      pawns,
      whiteShare: clamp(0.5 + pawns / (EVAL_RANGE_IN_PAWNS * 2), 0, 1),
      label: `M${Math.abs(input.mate)}`,
      pending: false,
    };
  }

  const cp = input.cp ?? 0;
  // Stockfish can report very large centipawn scores in won positions; cap the
  // display and the graph scale so one extreme value does not flatten the curve.
  const safeCp = clamp(cp, -1000, 1000);
  return {
    cp: safeCp,
    mate: null,
    pawns: safeCp / 100,
    whiteShare: clamp(0.5 + (safeCp / 100) / EVAL_RANGE_IN_PAWNS, 0, 1),
    label: formatEvalCp(safeCp),
    pending: false,
  };
}