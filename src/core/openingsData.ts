export type Opening = {
  eco: string;
  name: string;
  moves: string[];
  description: string;
  idea: string;
};

export const OPENINGS: Opening[] = [
  {
    eco: 'C00',
    name: 'Italian Game',
    moves: ['e4', 'e5', 'Nf3', 'Nc6', 'Bc4'],
    description: 'A classical developing system with a fast bishop and central pressure.',
    idea: 'Develop with a purpose, aim for a quick castle and look for central or kingside play.',
  },
  {
    eco: 'C00',
    name: 'Giuoco Piano',
    moves: ['e4', 'e5', 'Nf3', 'Nc6', 'Bc4', 'Bc4'],
    description: 'The Italian with an early bishop on c4 for both sides.',
    idea: 'A strategic, open game; pawn breaks and piece activity decide the plan.',
  },
  {
    eco: 'C60',
    name: 'Spanish Game',
    moves: ['e4', 'e5', 'Nf3', 'Nc6', 'Bb5'],
    description: 'The bishop pressure move against the knight defending e5.',
    idea: 'Build a slow bind or strike at the centre; the long-term pressure is the point.',
  },
  {
    eco: 'C65',
    name: 'Scotch Game',
    moves: ['e4', 'e5', 'Nf3', 'Nc6', 'd4'],
    description: 'An immediate centre opening that challenges e5 early.',
    idea: 'Open the centre while you are better developed; active piece play.',
  },
  {
    eco: 'B01',
    name: 'Sicilian Defence',
    moves: ['e4', 'c5'],
    description: 'The most combative response to 1.e4, fighting for the centre asymmetrically.',
    idea: 'Counterattack in the centre and queenside while playing for dynamic compensation.',
  },
  {
    eco: 'C16',
    name: 'Caro-Kann Defence',
    moves: ['e4', 'c6'],
    description: 'A solid pawn setup that prepares d5 and avoids early complications.',
    idea: 'A solid structure with good endgame potential; develop and challenge the centre.',
  },
  {
    eco: 'C10',
    name: 'French Defence',
    moves: ['e4', 'e6'],
    description: 'A closed, pawn-centred defence with a space advantage for White in some lines.',
    idea: 'Fight for d5 and the centre; the locked structure calls for a strategic plan.',
  },
  {
    eco: 'G00',
    name: 'Queen’s Gambit',
    moves: ['d4', 'd5', 'c4'],
    description: 'A classical pawn offer that claims space and central control.',
    idea: 'Use the pawn centre and pressure d5; accept or return the pawn according to the plan.',
  },
  {
    eco: 'D00',
    name: 'London System',
    moves: ['d4', 'Nf6', 'Nf3', 'e6', 'Bf4'],
    description: 'A cohesive system with an early bishop on f4 and a solid setup.',
    idea: 'Develop, castle and attack on the kingside or in the centre with a clear plan.',
  },
  {
    eco: 'B00',
    name: 'King’s Indian Defence',
    moves: ['d4', 'Nf6', 'c4', 'g6'],
    description: 'A flexible counter-attacking defence that allows White space.',
    idea: 'Control the centre with pawns, then strike in the centre and on the queenside.',
  },
  {
    eco: 'B90',
    name: 'Najdorf Variation',
    moves: ['e4', 'c5', 'Nf3', 'd6', 'd4', 'a6'],
    description: 'A sharp, highly theoretical Sicilian line with a flexible a6 setup.',
    idea: 'Fight for the e5 square and the centre; precise calculation is essential.',
  },
  {
    eco: 'B22',
    name: 'Fried Liver Attack',
    moves: ['e4', 'e5', 'Nf3', 'Nc6', 'Bc4', 'Nf6', 'Ng5'],
    description: 'A forcing attacking line in the Two Knights Defence.',
    idea: 'Attack the king with checks and sacrifices; calculate concretely before playing it.',
  },
];
