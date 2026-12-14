import { Chess } from 'chess.js';
import { bestMove, shortestMate, materialScore } from './puzzle-core.mjs';

const fen = process.argv[2] || 'r1bqkbnr/pppp1ppp/2n5/4p3/2B1P3/5Q2/PPPP1PPP/RNB1K1NR w KQkq - 4 4';
for (const d of [1, 2, 3]) {
  const t0 = Date.now();
  const r = bestMove(fen, d, 20000);
  console.log('depth', d, 'ms', Date.now() - t0, 'move', r.move, 'score', r.score);
}