import { describe, expect, it } from 'vitest';
import { Chess } from 'chess.js';
import type { AnalyzedMove, MoveClass } from '../src/types';
import {
  CLASSIFICATION_META,
  accuracyBySide,
  bestMovePly,
  buildPlayout,
  buildMoveSpotlight,
  planBoardAnnotations,
  classificationSymbol,
  explainMove,
  keyMoments,
  materialDelta,
  nextMistakePly,
  formatEval,
} from '../src/core/review';
import { buildAnalyzedMoves, classifyMove, infoFromLines } from '../src/core/analysis';
import { buildBasePositions, positionInfosFromMoves } from '../src/core/review';

const mat = { w: 39, b: 39 };

function mk(
  ply: number,
  san: string,
  evalBefore: number,
  evalAfter: number,
  classification: MoveClass,
  bestSan = san,
): AnalyzedMove {
  return {
    ply,
    san,
    fenBefore: '',
    evalBefore,
    evalAfter,
    bestSan,
    pv: [bestSan],
    classification,
    engineData: true,
  };
}

describe('classification metadata', () => {
  it('has one consistent label/symbol per classification', () => {
    expect(classificationSymbol('brilliant')).toBe('!!');
    expect(classificationSymbol('great')).toBe('!');
    expect(classificationSymbol('best')).toBe('★');
    expect(classificationSymbol('excellent')).toBe('✓');
    expect(classificationSymbol('good')).toBe('');
    expect(classificationSymbol('inaccuracy')).toBe('?!');
    expect(classificationSymbol('mistake')).toBe('?');
    expect(classificationSymbol('miss')).toBe('');
    expect(classificationSymbol('blunder')).toBe('??');
    expect(CLASSIFICATION_META.miss.label).toBe('Miss');
    expect(CLASSIFICATION_META.blunder.label).toBe('Blunder');
  });
});

describe('classifyMove', () => {
  it('classifies blunders, mistakes, inaccuracies and good moves by centipawn loss', () => {
    expect(
      classifyMove({
        played: 'h4',
        best: 'Nf3',
        evalBefore: 20,
        evalAfter: -500,
        ply: 10,
        mover: 'w',
        matBefore: mat,
        matAfter: mat,
      }).classification,
    ).toBe('blunder');
    expect(
      classifyMove({
        played: 'h4',
        best: 'Nf3',
        evalBefore: 20,
        evalAfter: -150,
        ply: 20,
        mover: 'w',
        matBefore: mat,
        matAfter: mat,
      }).classification,
    ).toBe('mistake');
    expect(
      classifyMove({
        played: 'h4',
        best: 'Nf3',
        evalBefore: 20,
        evalAfter: -30,
        ply: 20,
        mover: 'w',
        matBefore: mat,
        matAfter: mat,
      }).classification,
    ).toBe('inaccuracy');
    expect(
      classifyMove({
        played: 'h4',
        best: 'Nf3',
        evalBefore: 20,
        evalAfter: 0,
        ply: 20,
        mover: 'w',
        matBefore: mat,
        matAfter: mat,
      }).classification,
    ).toBe('good');
  });

  it('classifies improvements as Excellent and best moves as Best', () => {
    expect(
      classifyMove({
        played: 'Nf3',
        best: 'd4',
        evalBefore: 0,
        evalAfter: 80,
        ply: 10,
        mover: 'w',
        matBefore: mat,
        matAfter: mat,
      }).classification,
    ).toBe('excellent');
    // A small non-top improvement is still just Good, not Excellent.
    expect(
      classifyMove({
        played: 'Nf3',
        best: 'd4',
        evalBefore: 0,
        evalAfter: 30,
        ply: 10,
        mover: 'w',
        matBefore: mat,
        matAfter: mat,
      }).classification,
    ).toBe('good');
    expect(
      classifyMove({
        played: 'Nf3',
        best: 'Nf3',
        evalBefore: 20,
        evalAfter: 35,
        ply: 20,
        mover: 'w',
        matBefore: mat,
        matAfter: mat,
      }).classification,
    ).toBe('best');
    expect(
      classifyMove({
        played: 'Nf3',
        best: 'Nf3',
        evalBefore: 0,
        evalAfter: 200,
        ply: 20,
        mover: 'w',
        matBefore: mat,
        matAfter: mat,
      }).classification,
    ).toBe('great');
  });

  it('marks a best-move material sacrifice as Brilliant only when the engine still likes it', () => {
    expect(
      classifyMove({
        played: 'Nxe5',
        best: 'Nxe5',
        evalBefore: 50,
        evalAfter: 120,
        ply: 12,
        mover: 'w',
        matBefore: mat,
        matAfter: { w: 36, b: 39 },
      }).classification,
    ).toBe('brilliant');
    // Same sacrifice but the engine no longer rates the position: not brilliant.
    expect(
      classifyMove({
        played: 'Nxe5',
        best: 'Nxe5',
        evalBefore: 500,
        evalAfter: 100,
        ply: 12,
        mover: 'w',
        matBefore: mat,
        matAfter: { w: 36, b: 39 },
      }).classification,
    ).toBe('best');
  });

  it('calls a Miss when a winning chance is dropped by 150+ cp', () => {
    expect(
      classifyMove({
        played: 'h4',
        best: 'Nf3',
        evalBefore: 300,
        evalAfter: 100,
        ply: 30,
        mover: 'w',
        matBefore: mat,
        matAfter: mat,
      }).classification,
    ).toBe('miss');
    // Same loss from an equal position is a Mistake, not a Miss.
    expect(
      classifyMove({
        played: 'h4',
        best: 'Nf3',
        evalBefore: 20,
        evalAfter: -130,
        ply: 30,
        mover: 'w',
        matBefore: mat,
        matAfter: mat,
      }).classification,
    ).toBe('mistake');
  });

  it('treats a delivered mate as Great', () => {
    expect(
      classifyMove({
        played: 'Qg7#',
        best: 'Qg7#',
        evalBefore: 0,
        evalAfter: 1000,
        ply: 40,
        mover: 'w',
        matBefore: mat,
        matAfter: mat,
        isMate: true,
      }).classification,
    ).toBe('great');
  });
});

describe('buildAnalyzedMoves structure', () => {
  it('records from/to, material, alternatives and mate data for every move', () => {
    const infos = [
      { cp: 20, mate: null, pv: ['e4'], best: 'e4', alternatives: ['d4'], alternativeEvals: [10] },
      { cp: 30, mate: null, pv: ['e5'], best: 'e5' },
    ];
    const moves = buildAnalyzedMoves({
      moves: ['e4', 'e5'],
      infos,
      final: infos[1],
      alternatives: [['d4']],
      alternativeEvals: [[10]],
    });
    expect(moves).toHaveLength(2);
    expect(moves[0].from).toBe('e2');
    expect(moves[0].to).toBe('e4');
    expect(moves[0].captured).toBeUndefined();
    expect(moves[0].isCheck).toBe(false);
    expect(moves[0].materialDelta).toBe(0);
    expect(moves[0].alternatives).toEqual(['d4']);
    expect(moves[0].alternativeEvals).toEqual([10]);
    expect(moves[0].bestSan).toBe('e4');
    expect(moves[0].mateBefore).toBeNull();
    expect(moves[1].ply).toBe(2);
  });

  it('rejects illegal move sequences instead of inventing a classification', () => {
    expect(() =>
      buildAnalyzedMoves({
        moves: ['e4', 'e5', 'Zz'],
        infos: [
          { cp: 0, mate: null, pv: [], best: 'e4' },
          { cp: 0, mate: null, pv: [], best: 'e5' },
          { cp: 0, mate: null, pv: [], best: 'Zz' },
        ],
        final: null,
      }),
    ).toThrow(/Illegal move/);
  });

  it('closes a checkmated final position without engine data', () => {
    const moves = buildAnalyzedMoves({
      moves: ['f3', 'e5', 'g4', 'Qh4#'],
      infos: [
        { cp: 0, mate: null, pv: ['f3'], best: 'f3' },
        { cp: 0, mate: null, pv: ['e5'], best: 'e5' },
        { cp: 0, mate: null, pv: ['g4'], best: 'g4' },
        { cp: 0, mate: null, pv: ['Qh4#'], best: 'Qh4#' },
      ],
      final: null,
    });
    expect(moves).toHaveLength(4);
    expect(moves[3].classification).toBe('great');
    expect(moves[3].engineData).toBe(true);
    expect(moves[3].evalAfter).toBe(-1000);
  });

  it('combines multi-PV lines into one info with alternatives', () => {
    const info = infoFromLines(
      [
        { cp: 20, mate: null, pv: ['e4', 'e5'], depth: 12 },
        { cp: 5, mate: null, pv: ['d4', 'd5'], depth: 12 },
      ],
      'rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQkq - 0 1',
    );
    expect(info?.best).toBe('e4');
    expect(info?.alternatives).toEqual(['d4']);
    expect(info?.alternativeEvals).toEqual([5]);
  });

  it('treats a top-3 alternative as Best, not Good', () => {
    expect(
      classifyMove({
        played: 'd4',
        best: 'e4',
        evalBefore: 20,
        evalAfter: 25,
        ply: 10,
        mover: 'w',
        matBefore: mat,
        matAfter: mat,
        alternativeMoves: ['d4', 'c4'],
      }).classification,
    ).toBe('best');
    // Outside the top choices with a real cost is not Best.
    expect(
      classifyMove({
        played: 'h4',
        best: 'Nf3',
        evalBefore: 20,
        evalAfter: -80,
        ply: 10,
        mover: 'w',
        matBefore: mat,
        matAfter: mat,
        alternativeMoves: ['d4', 'c4'],
      }).classification,
    ).toBe('inaccuracy');
  });

  it('marks a played top alternative as Best when building analyzed moves', () => {
    const infos = [
      { cp: 20, mate: null, pv: ['e4', 'e5'], best: 'e4', alternatives: ['d4', 'c4'], alternativeEvals: [15, 10] },
      { cp: 30, mate: null, pv: ['e5'], best: 'e5' },
    ];
    const moves = buildAnalyzedMoves({ moves: ['d4', 'e5'], infos, final: infos[1] });
    expect(moves[0].classification).toBe('best');
    expect(moves[0].alternatives).toEqual(['c4']);
  });

  it('includes a sacrifice block for a brilliant move', () => {
    const move = mk(12, 'Nxe5', 50, 120, 'brilliant', 'Nxe5');
    move.materialDelta = -3;
    const text = explainMove(move);
    expect(text.isBrilliant).toBe(true);
    expect(text.sacrifice).toContain('gives up 3');
    expect(text.whyBetter).toContain('compensation is sound');
  });
});

describe('explanations', () => {
  it('explains played vs engine, why better, tactics and the best line', () => {
    const move = mk(11, 'h4', 20, -380, 'blunder', 'Nf3');
    move.pv = ['Nf3', 'Nc6', 'd4'];
    move.from = 'h2';
    move.to = 'h4';
    move.isCheck = false;
    move.materialDelta = 0;
    const text = explainMove(move);
    expect(text.played).toContain('White played h4');
    expect(text.recommendation).toContain('Nf3');
    expect(text.recommendation).toContain('Stockfish');
    expect(text.whyBetter).toContain('400 cp');
    expect(text.tacticalConsequence).toContain('400 cp');
    expect(text.bestLine).toContain('Nf3 Nc6 d4');
    expect(text.summary).toBe('Blunder — h4');
  });

  it('describes captures, checks and material changes from verified move data', () => {
    const move = mk(10, 'Nxe5', 100, 200, 'best', 'Nxe5');
    move.from = 'f3';
    move.to = 'e5';
    move.captured = 'p';
    move.isCheck = true;
    move.materialDelta = 2;
    const text = explainMove(move);
    expect(text.played).toContain('captures a pawn');
    expect(text.played).toContain('gives check');
    expect(text.played).toContain('f3→e5');
    expect(text.tacticalConsequence).toContain('+2');
    expect(text.sacrifice).toBeNull();
  });

  it('does not invent a classification when engine data is missing', () => {
    const move = mk(8, 'Qh5', 0, 0, 'good', 'Qh5');
    move.engineData = false;
    const text = explainMove(move);
    expect(text.hasEngineData).toBe(false);
    expect(text.whyBetter).toContain('No classification is claimed');
    expect(text.recommendation).toContain('No engine recommendation');
  });

  it('formats evaluations with mate awareness', () => {
    expect(formatEval(35)).toBe('+0.35');
    expect(formatEval(0)).toBe('0.00');
    expect(formatEval(10000, 3)).toBe('Mate');
  });
});

describe('accuracy, key moments and navigation', () => {
  it('computes accuracy for both sides and overall', () => {
    const moves = [
      mk(1, 'e4', 0, -100, 'inaccuracy'), // white loses 100
      mk(2, 'e5', 0, 0, 'best'), // black perfect
      mk(3, 'Nf3', 0, 0, 'best'), // white perfect
    ];
    const acc = accuracyBySide(moves);
    expect(acc.white).toBeCloseTo(92.5, 5);
    expect(acc.black).toBe(100);
    expect(acc.overall).toBeCloseTo(100 - (100 / 3) * 0.15, 5);
  });

  it('builds key moments sorted by ply and limited in count', () => {
    const moves = [
      mk(1, 'e4', 0, 0, 'best'),
      mk(2, 'e5', 0, 0, 'best'),
      mk(3, 'h4', 0, -400, 'blunder', 'Nf3'),
      mk(4, 'Nc6', 0, 0, 'best'),
      mk(5, 'Nxe5', 50, 150, 'brilliant', 'Nxe5'),
    ];
    const moments = keyMoments(moves, 10);
    expect(moments.map((moment) => moment.ply)).toEqual([3, 5]);
    expect(moments[0].kind).toBe('blunder');
    expect(moments[1].kind).toBe('brilliant');
    expect(keyMoments(moves, 1).length).toBe(1);
  });

  it('navigates to the next/previous mistake and the best move', () => {
    const moves = [
      mk(1, 'e4', 0, 0, 'best'),
      mk(2, 'e5', 0, 0, 'best'),
      mk(3, 'h4', 0, -400, 'blunder', 'Nf3'),
      mk(4, 'Nc6', 0, 0, 'best'),
      mk(5, 'Nf3', 0, 0, 'best'),
      mk(6, 'Bc4', 0, -170, 'mistake', 'd3'),
    ];
    expect(nextMistakePly(moves, 0, 1)).toBe(3);
    expect(nextMistakePly(moves, 4, 1)).toBe(6);
    expect(nextMistakePly(moves, 6, 1)).toBe(-1);
    expect(nextMistakePly(moves, 8, -1)).toBe(6);
    expect(nextMistakePly(moves, 2, -1)).toBe(-1);
    expect(bestMovePly(moves)).toBe(1);
  });

  it('prefers a brilliant over a plain best move for best-move navigation', () => {
    const moves = [mk(1, 'e4', 0, 0, 'best'), mk(2, 'e5', 0, 0, 'best'), mk(3, 'Nxe5', 50, 150, 'brilliant', 'Nxe5')];
    expect(bestMovePly(moves)).toBe(3);
  });
});

describe('play-out', () => {
  it('plays a line and re-analyzes every position, stopping on illegal moves', async () => {
    const calls: string[] = [];
    const line = await buildPlayout({
      startFen: 'rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQkq - 0 1',
      line: ['e4', 'e5', 'Nf3'],
      startPly: 0,
      maxMoves: 12,
      analyze: async (fen) => {
        calls.push(fen);
        const chess = new Chess(fen);
        const best = chess.moves({ verbose: true })[0]?.san ?? '';
        return { cp: 10, mate: null, best };
      },
    });
    expect(line.map((move) => move.san)).toEqual(['e4', 'e5', 'Nf3']);
    expect(line).toHaveLength(3);
    expect(calls).toHaveLength(3);
    expect(line[0].from).toBe('e2');
    expect(line[0].to).toBe('e4');
    expect(line[0].fenBefore).toContain('RNBQKBNR');
    expect(line[0].fenAfter).not.toBe(line[0].fenBefore);
    expect(line[0].materialDelta).toBe(0);
    expect(line[1].ply).toBe(2);
    expect(line[2].isCheck).toBe(false);

    const stopped = await buildPlayout({
      startFen: 'rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQkq - 0 1',
      line: ['e4', 'Zz'],
      startPly: 0,
      analyze: async () => ({ cp: 0, mate: null, best: 'e4' }),
    });
    expect(stopped.map((move) => move.san)).toEqual(['e4']);
  });
});

describe('position/playout view helpers', () => {
  it('builds position infos and base positions for a saved review', () => {
    const infos = [
      { cp: 20, mate: null, pv: ['e4'], best: 'e4' },
      { cp: 30, mate: null, pv: ['e5'], best: 'e5' },
    ];
    const moves = buildAnalyzedMoves({
      moves: ['e4', 'e5'],
      infos,
      final: infos[1],
    });
    const positions = positionInfosFromMoves(moves);
    expect(positions).toHaveLength(3);
    expect(positions[0]?.best).toBe('e4');
    expect(positions[2]?.cp).toBe(30);
    const base = buildBasePositions(moves, positions);
    expect(base).toHaveLength(3);
    expect(base[0]?.fen).toBe('rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQkq - 0 1');
    expect(base[2]?.lastMove).toEqual({ from: 'e7', to: 'e5' });
    expect(base[2]?.playedMove?.san).toBe('e5');
    expect(materialDelta(moves[0])).toBe(0);
  });
});

describe('move spotlight hierarchy', () => {
  const positionsFor = (moves: AnalyzedMove[]) => buildBasePositions(moves, positionInfosFromMoves(moves));

  it('presents What you played / Best move / Why it is better with a loss figure', () => {
    const moves = [
      mk(1, 'e4', 0, 0, 'best', 'e4'),
      mk(2, 'e5', 0, 0, 'best', 'e5'),
      mk(3, 'h4', 0, -400, 'blunder', 'Nf3'),
    ];
    const position = positionsFor(moves)[3];
    const spot = buildMoveSpotlight(position.playedMove!);
    expect(spot.rows.map((row) => row.label)).toEqual(['What you played', 'Best move', 'Why it is better']);
    expect(spot.isBest).toBe(false);
    expect(spot.lossCp).toBe(400);
    expect(spot.rows[2].text).toContain('400 cp worse');
    expect(spot.details.recommendation).toContain('Nf3');
    expect(spot.details.tacticalConsequence).toContain('400 cp');
  });

  it('marks the engine best move as the top choice and keeps the gain positive', () => {
    const moves = [mk(1, 'e4', 20, 35, 'best', 'e4')];
    const spot = buildMoveSpotlight(positionsFor(moves)[1].playedMove!);
    expect(spot.isBest).toBe(true);
    expect(spot.lossCp).toBe(0);
    expect(spot.gainCp).toBe(15);
    expect(spot.rows[0].tone).toBe('green');
    expect(spot.rows[1].text).toContain('matches it');
    expect(spot.summary).toContain("engine's top choice");
  });

  it('keeps the sacrifice detail available in the expanded data', () => {
    const move = mk(12, 'Nxe5', -50, -120, 'brilliant', 'Nxe5');
    move.materialDelta = -3;
    const spot = buildMoveSpotlight(move);
    expect(spot.isBest).toBe(true);
    expect(spot.details.sacrifice).toContain('gives up 3');
    expect(spot.details.evaluation.gainCp).toBe(70);
  });

  it('does not claim a classification when engine data is missing', () => {
    const move = mk(8, 'Qh5', 0, 0, 'good', 'Qh5');
    move.engineData = false;
    const spot = buildMoveSpotlight(move);
    expect(spot.isBest).toBe(false);
    expect(spot.details.recommendation).toContain('No engine recommendation');
    expect(spot.rows[2].text).toContain('No classification is claimed');
  });
});

describe('board annotation plan', () => {
  const positionWithAlternative = () => {
    const infos = [
      { cp: 0, mate: null, pv: ['e4'], best: 'e4' },
      { cp: 0, mate: null, pv: ['e5'], best: 'e5' },
      { cp: 0, mate: null, pv: ['Nf3'], best: 'Nf3', alternatives: ['d4'], alternativeEvals: [-20] },
    ];
    const moves = buildAnalyzedMoves({
      moves: ['e4', 'e5', 'h4'],
      infos,
      final: { cp: -400, mate: null, pv: ['Nf3'], best: 'Nf3' },
      alternatives: [[], [], ['d4']],
    });
    return buildBasePositions(moves, positionInfosFromMoves(moves))[3];
  };

  it('shows played, best and alternative as three distinct arrows with origin markers', () => {
    const plan = planBoardAnnotations(positionWithAlternative(), {
      showPlayed: true,
      showBest: true,
      showAlternative: true,
      showTactical: true,
    });
    expect(plan.arrows).toHaveLength(3);
    expect(plan.arrows.map((arrow) => arrow.tone)).toEqual(['mistake', 'best', 'alternative']);
    expect(plan.arrows[0]).toMatchObject({ from: 'h2', to: 'h4', width: 2.2 });
    expect(plan.arrows[1]).toMatchObject({ from: 'g1', to: 'f3' });
    expect(plan.arrows[2]).toMatchObject({ from: 'd2', to: 'd4', dash: '5 4' });
    expect(plan.markers).toHaveLength(3);
    expect(plan.markers).toEqual(
      expect.arrayContaining([
        { square: 'h2', tone: 'mistake' },
        { square: 'g1', tone: 'best' },
        { square: 'd2', tone: 'alternative' },
      ]),
    );
    expect(plan.arrows.length).toBeLessThanOrEqual(3);
    expect(plan.markers.length).toBeLessThanOrEqual(3);
  });

  it('draws one arrow when the played move is the engine best', () => {
    const moves = buildAnalyzedMoves({
      moves: ['e4', 'e5'],
      infos: [
        { cp: 0, mate: null, pv: ['e4'], best: 'e4' },
        { cp: 0, mate: null, pv: ['e5'], best: 'e5' },
      ],
      final: { cp: 0, mate: null, pv: ['e5'], best: 'e5' },
    });
    const plan = planBoardAnnotations(buildBasePositions(moves, positionInfosFromMoves(moves))[1], {
      showPlayed: true,
      showBest: true,
      showAlternative: true,
      showTactical: true,
    });
    expect(plan.arrows).toHaveLength(1);
    expect(plan.arrows[0]).toMatchObject({ from: 'e2', to: 'e4', tone: 'best', width: 2.6 });
    expect(plan.markers).toEqual([{ square: 'e2', tone: 'best' }]);
  });

  it('honours the arrow toggles and never duplicates a move', () => {
    const position = positionWithAlternative();
    const options = { showPlayed: true, showBest: true, showAlternative: true, showTactical: true };
    expect(planBoardAnnotations(position, { ...options, showBest: false }).arrows.map((a) => a.tone)).toEqual([
      'mistake',
      'alternative',
    ]);
    expect(planBoardAnnotations(position, { ...options, showPlayed: false }).arrows.map((a) => a.tone)).toEqual([
      'best',
      'alternative',
    ]);
    expect(
      planBoardAnnotations(position, { ...options, showPlayed: false, showBest: false, showAlternative: false }).arrows,
    ).toEqual([]);
  });
});