import { Chess } from 'chess.js';

const stockfish = (await import('stockfish')).default;
const engine = stockfish('lite-single', (line) => {
  if (line.startsWith('bestmove')) console.log('BEST', line);
  else if (line.includes('score cp')) console.log('INFO', line.slice(0, 160));
});
engine.processCommand('uci');
engine.processCommand('setoption name Hash value 16');
engine.processCommand('isready');
engine.processCommand('position startpos');
engine.processCommand('go depth 12');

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
        if (!mateIn(chess, n - 2)) forced = false;
        chess.undo();
        if (!forced) break;
      }
      chess.undo();
      if (forced) return true;
    } else {
      chess.undo();
    }
  }
  return false;
}

const c = new Chess();
c.move('f3');
c.move('e5');
c.move('g4');
console.log('mate in 1?', mateIn(c, 1), 'moves', c.moves().length);
console.log('mate in 2?', mateIn(c, 2));
process.exit(0);
