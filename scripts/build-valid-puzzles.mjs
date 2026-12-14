import fs from 'node:fs';
const out = [
  {
    id: 'm1-seed-1',
    fen: 'k7/8/1K6/1Q6/8/8/8/8 w - - 0 1',
    solution: ['Qe8#'],
    category: 'mate-1',
    level: 'beginner',
    title: 'Mate in one',
    hint: 'Find the checking move that cannot be answered.',
    explanation: 'Forced mate in one: Qe8#. The queen delivers check and the white king covers the escape squares.',
  },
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
    id: 'm1-queen-b8',
    fen: 'k7/2K5/8/8/8/8/8/1Q6 w - - 0 1',
    solution: ['Qb8#'],
    category: 'mate-1',
    level: 'beginner',
    title: 'Mate in one — protected interposition',
    hint: 'Find the checking move that cannot be answered.',
    explanation: 'Qb8# is mate: the queen lands next to the king, protected by the white king, and covers every escape square.',
  },
  {
    id: 'm1-queen-b1-a1',
    fen: '1Q6/8/8/8/8/8/2K5/k7 w - - 0 1',
    solution: ['Qb1#'],
    category: 'mate-1',
    level: 'beginner',
    title: 'Mate in one — quiet queen lift',
    hint: 'Find the checking move that cannot be answered.',
    explanation: 'Qb1# is mate: the queen slides to the first rank, gives check to the corner king, and the white king covers the escape squares.',
  },
];
fs.writeFileSync('public/puzzles.json', JSON.stringify(out, null, 2) + '\n');
fs.writeFileSync('public/puzzles.partial.json', JSON.stringify([], null, 2) + '\n');
console.log('wrote', out.length);