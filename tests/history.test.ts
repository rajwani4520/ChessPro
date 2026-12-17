import { describe, expect, it } from 'vitest';
import type { GameRecord } from '../src/types';
import { mergeGameHistory } from '../src/core/history';

const record = (id: string): GameRecord => ({
  id,
  date: 1,
  mode: 'ai',
  difficulty: 'medium',
  playerColor: 'white',
  result: 'win',
  winner: 'white',
  pgn: '1. e4 e5',
  fen: 'rnbqkbnr/pppppppp/8/8/4P3/8/PPPP1PPP/RNBQKBNR b KQkq - 0 1',
  moves: ['e4', 'e5'],
  durationSec: 60,
  endedReason: 'Checkmate',
  clockWhiteMs: 60000,
  clockBlackMs: 60000,
  startedAt: 0,
});

describe('history dedupe', () => {
  it('replaces a finished game with the same id instead of duplicating it', () => {
    const first = record('g1');
    const second = record('g2');
    const updated = { ...first, result: 'loss' } as GameRecord;

    expect(mergeGameHistory([first, second], updated)).toEqual([updated, second]);
    expect(mergeGameHistory([first], first)).toHaveLength(1);
  });

  it('caps the history at 500 entries', () => {
    const history = Array.from({ length: 500 }, (_, index) => record(`g${index}`));
    const merged = mergeGameHistory(history, record('new'));
    expect(merged).toHaveLength(500);
    expect(merged[0].id).toBe('new');
  });
});
