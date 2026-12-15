import { describe, expect, it } from 'vitest';
import { Chess } from 'chess.js';
import {
  applyMove,
  createChess,
  isPromotionMove,
  legalMoves,
  moveText,
  pieceAt,
} from '../src/core/chess';
import { accuracyFromLoss, expectedScore, newRating, ratingChange } from '../src/core/elo';
import { buildAnalyzedMoves, classifyMove, infoFromLine } from '../src/core/analysis';
import { buildPgn, parsePgn } from '../src/core/format';
import { DEFAULT_SETTINGS, clampVolume } from '../src/core/settings';
import { ACHIEVEMENTS } from '../src/core/achievements';
import { emptyProfile } from '../src/core/storage';
import { DIFFICULTIES } from '../src/core/engine';

const start = new Chess();

describe('chess core', () => {
  it('has the standard starting moves', () => {
    expect(start.moves()).toHaveLength(20);
    expect(start.fen()).toBe('rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQkq - 0 1');
  });

  it('rejects illegal moves and accepts legal ones', () => {
    expect(moveText(start, 'e2', 'e4')).toBe('e4');
    expect(moveText(start, 'e1', 'e3')).toBeNull();
    const afterWhite = new Chess();
    afterWhite.move('e2e4');
    expect(moveText(afterWhite, 'e7', 'e5')).toBe('e5');
  });

  it('supports castling when rights and squares allow', () => {
    const fen = 'r3k2r/8/8/8/8/8/8/R3K2R w KQkq - 0 1';
    const white = new Chess(fen);
    expect(white.moves()).toContain('O-O');
    expect(white.moves()).toContain('O-O-O');
    const black = new Chess(fen.replace(' w ', ' b '));
    expect(black.moves()).toContain('O-O');
    expect(black.moves()).toContain('O-O-O');
  });

  it('supports en passant', () => {
    const chess = new Chess('8/8/8/3pP3/8/8/8/4K2k w - d6 0 1');
    const mv = chess.moves({ verbose: true }).find((m) => m.to === 'd6');
    expect(mv).toBeTruthy();
    expect(mv?.san).toBe('exd6');
    expect(mv?.flags).toBe('e');
    expect(mv?.captured).toBe('p');
  });

  it('supports promotion and marks promotion moves', () => {
    const chess = new Chess('8/P7/8/8/8/8/8/4K2k w - - 0 1');
    expect(isPromotionMove('a7', 'a8', chess)).toBe(true);
    const mv = applyMove(chess, 'a7', 'a8', 'q');
    expect(mv).toBe(true);
    expect(chess.get('a8')?.type).toBe('q');
  });

  it('detects checkmate and stalemate', () => {
    const mate = new Chess('7k/5K2/8/8/8/8/6Q1/8 w - - 0 1');
    const mateMove = mate.moves({ verbose: true }).find((m) => {
      mate.move(m);
      const ok = mate.isCheckmate();
      mate.undo();
      return ok;
    });
    expect(mateMove?.san).toMatch(/^Qg[78]#$/);

    const stalemate = new Chess('7k/5Q2/6K1/8/8/8/8/8 b - - 0 1');
    expect(stalemate.isStalemate()).toBe(true);
    expect(stalemate.isCheckmate()).toBe(false);
  });

  it('exposes pieces and legal move targets', () => {
    const chess = createChess('8/8/8/8/8/8/8/4K2k w - - 0 1');
    expect(pieceAt(chess, 'e1')?.type).toBe('k');
    expect(legalMoves(chess, 'e1').length).toBeGreaterThan(0);
  });

  it('rejects null moves and invalid FENs are rejected by chess.js', () => {
    expect(applyMove(createChess(), 'e2', 'e4')).toBe(true);
    expect(applyMove(createChess(), 'e1', 'e3')).toBe(false);
    expect(() => createChess('not a fen')).toThrow();
  });
});

describe('local Elo', () => {
  it('calculates expected scores and rating changes', () => {
    expect(expectedScore(1200, 1200)).toBe(0.5);
    const change = ratingChange(1200, 1200, 1, 32);
    expect(change).toBe(16);
    expect(newRating({ ...emptyProfile(), rating: 1200 }, { opponentRating: 1200, score: 1 }).change).toBe(16);
    expect(accuracyFromLoss(0)).toBe(100);
    expect(accuracyFromLoss(500)).toBeLessThan(40);
  });
});

describe('PGN', () => {
  it('round-trips a short game', () => {
    const moves = ['e4', 'e5', 'Nf3', 'Nc6', 'Bb5', 'a6'];
    const pgn = buildPgn(moves, 'win');
    const parsed = parsePgn(pgn);
    expect(parsed).not.toBeNull();
    expect(parsed?.moves).toEqual(moves);
    expect(parsed?.result).toBe('win');
  });

  it('rejects invalid move sequences', () => {
    expect(parsePgn('1. e4 e5 e6')).toBeNull();
  });
});

describe('game review classification', () => {
  const mat = { w: 39, b: 39 };

  it('classifies blunders, mistakes and best moves', () => {
    const blunder = classifyMove({
      played: 'h4',
      best: 'Nf3',
      evalBefore: 20,
      evalAfter: -500,
      ply: 10,
      mover: 'w',
      matBefore: mat,
      matAfter: mat,
    });
    expect(blunder.classification).toBe('blunder');

    const mistake = classifyMove({
      played: 'h4',
      best: 'Nf3',
      evalBefore: 20,
      evalAfter: -150,
      ply: 20,
      mover: 'w',
      matBefore: mat,
      matAfter: mat,
    });
    expect(mistake.classification).toBe('mistake');

    const best = classifyMove({
      played: 'Nf3',
      best: 'Nf3',
      evalBefore: 20,
      evalAfter: 35,
      ply: 20,
      mover: 'w',
      matBefore: mat,
      matAfter: mat,
    });
    expect(best.classification).toBe('best');
  });

  it('builds analyzed moves from engine info', () => {
    const infos = [
      { cp: 20, mate: null, pv: ['e4'], best: 'e4' },
      { cp: 35, mate: null, pv: ['e5'], best: 'e5' },
    ];
    const moves = buildAnalyzedMoves({ moves: ['e4', 'e5'], infos, final: infos[1] });
    expect(moves).toHaveLength(2);
    expect(moves[0].evalBefore).toBe(20);
        expect(moves[1].evalBefore).toBe(35);
        expect(moves[0].classification).toBe('best');
        expect(moves[0].from).toBe('e2');
        expect(moves[0].to).toBe('e4');
        expect(moves[0].materialDelta).toBe(0);
      });

  it('converts side-to-move scores to white perspective', () => {
    const info = infoFromLine('8/8/8/8/8/8/8/4K2k b - - 0 1', { cp: -100, mate: null, pv: [], depth: 1 });
    expect(info?.cp).toBe(100);
  });
});

describe('settings and achievements', () => {
  it('clamps volumes and has complete defaults', () => {
    expect(clampVolume(150)).toBe(100);
    expect(clampVolume(-10)).toBe(0);
    expect(DEFAULT_SETTINGS.analysisDepth).toBeGreaterThan(0);
    expect(DEFAULT_SETTINGS.masterVolume).toBeGreaterThanOrEqual(0);
  });

  it('has seven difficulties and achievements', () => {
    expect(Object.keys(DIFFICULTIES)).toHaveLength(7);
    expect(ACHIEVEMENTS.length).toBeGreaterThanOrEqual(10);
  });
});
