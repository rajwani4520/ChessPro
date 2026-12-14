import { Chess } from 'chess.js';
import stockfish from 'stockfish';

const sf = stockfish('lite-single', (line) => {
  if (line.startsWith('bestmove') || line.includes('score cp') || line.includes('score mate')) console.log(line.slice(0, 140));
});
sf.processCommand('uci');
sf.processCommand('setoption name Hash value 16');
sf.processCommand('isready');

function mateIn(chess, n) {
  if (n <= 0) return false;
  for (const m of chess.moves({ verbose: true })) {
    chess.move(m);
    if (chess.isCheckmate()) {
      chess.undo();
      return true;
    }
    if (n >= 2) {
      let forced = true;
      for (const r of chess.moves({ verbose: true })) {
        chess.move(r);
        if (!mateIn(chess, n - 1)) forced = false;
        chess.undo();
        if (!forced) break;
      }
      chess.undo();
      if (forced) return true;
    } else chess.undo();
  }
  return false;
}

const fens = [
  '7k/8/8/8/8/8/8/K6Q w - - 0 1',
  '7k/8/8/8/8/8/8/KQ6 w - - 0 1',
  '8/8/8/8/8/8/8/K6k w - - 0 1',
];
for (const fen of fens) {
  console.log('FEN', fen, 'mateIn1', mateIn(new Chess(fen), 1), 'mateIn2', mateIn(new Chess(fen), 2));
  sf.processCommand(`position fen ${fen}`);
  sf.processCommand('go depth 18');
  await new Promise((r) => setTimeout(r, 4000));
}
process.exit(0);
