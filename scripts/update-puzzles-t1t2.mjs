import fs from 'node:fs';
const p = 'public/puzzles.json';
const data = JSON.parse(fs.readFileSync(p, 'utf8'));
const keep = data.filter((x) => x.id !== 't1' && x.id !== 't2');
const additions = [
  {
    id: 'm1-rook-back-rank',
    fen: '6k1/5ppp/8/8/8/8/8/R6K w - - 0 1',
    solution: ['Ra8#'],
    category: 'mate-1',
    level: 'beginner',
    title: 'Mate in one — back rank',
    hint: 'Find the checking move that cannot be answered.',
    explanation: 'Ra8# is mate: the rook cuts off the back rank, and the black pawns on f7/g7/h7 block the king\'s escape squares.',
  },
  {
    id: 'm1-queen-edge-a',
    fen: 'k7/2K5/8/8/8/8/8/Q7 w - - 0 1',
    solution: ['Qa1#'],
    category: 'mate-1',
    level: 'beginner',
    title: 'Mate in one — edge file',
    hint: 'Find the checking move that cannot be answered.',
    explanation: 'Qa1# is mate: the queen controls the a-file and the white king covers the king\'s escape squares.',
  },
];
const out = [...keep, ...additions];
fs.writeFileSync(p, JSON.stringify(out, null, 2) + '\n');
console.log('wrote', out.length);