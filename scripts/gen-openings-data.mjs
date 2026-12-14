import fs from 'node:fs';
import path from 'node:path';
import { Chess } from 'chess.js';

const START_FEN = 'rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQkq - 0 1';

const OPENING_META = [
  {
    eco: 'C50-C59',
    name: 'Italian Game',
    category: 'Open Game',
    moves: 'e4 e5 Nf3 Nc6 Bc4 Bc5 c3 Nf6 d4 exd4 cxd4'.split(' '),
    description: 'A classical developing system with a fast bishop and central pressure.',
    ideas: [
      'Develop quickly with Nf3, Nc6 and Bc4, then castle and contest the centre.',
      'Use c3 and d4 to build a pawn centre or prepare a slow build-up.',
      'Aim for a kingside attack or a central pawn break depending on Black setup.',
    ],
    plans: [
      'Play Bc4, c3, d4 and O-O, then choose between d4/d5 or a kingside plan.',
      'Use the bishop on c4 and the knight on f3 to pressure the centre.',
      'Complete development before launching a pawn storm.',
    ],
    mistakes: [
      'Delaying development or castling allows Black equalising chances.',
      'Pushing d4 too early without supporting the centre.',
      'Neglecting the bishop pair or allowing ...d5 freeing the position.',
    ],
    difficulty: 'Beginner',
    example: 'O-O Be3',
  },
  {
    eco: 'C50-C54',
    name: 'Giuoco Piano',
    category: 'Open Game',
    moves: 'e4 e5 Nf3 Nc6 Bc4 Bc5 c3 Nf6 d4 exd4 cxd4 O-O'.split(' '),
    description: 'The Italian with an early bishop on c4 for both sides; a strategic, open game.',
    ideas: [
      'Use the central pawn mass and piece activity; the position is tactical and strategic.',
      'Play d4 and c3 to challenge the centre, or choose a quieter setup.',
      'Watch for ...d5 and ...exd4 pawn breaks that free the position.',
    ],
    plans: [
      'Play c3, d4 and O-O, then use the centre and the bishop pair.',
      'Consider a quiet setup with Qc2, Re1 and Nbd2.',
      'Use pawn breaks at the right moment rather than drifting.',
    ],
    mistakes: [
      'Allowing ...d5 without compensation or a clear plan.',
      'Trading into a passive endgame too early.',
      'Ignoring the knight on c6 and the ...d5 break.',
    ],
    difficulty: 'Intermediate',
    example: 'Be3 O-O',
  },
  {
    eco: 'C60-C99',
    name: 'Ruy Lopez',
    category: 'Open Game',
    moves: 'e4 e5 Nf3 Nc6 Bb5 a6 Ba4 Nf6 O-O Be7'.split(' '),
    description: 'The bishop pressure move against the knight defending e5; a slow, rich opening.',
    ideas: [
      'Pressure e5 with the bishop and build a slow bind or strike at the centre.',
      'Use ...a6/...b5 queenside expansion and kingside space depending on the line.',
      'Complete development and choose between castling short and central play.',
    ],
    plans: [
      'Play Bb5, a6, Ba4, Nf6, O-O and Be7, then develop the remaining pieces.',
      'Use the bishop on b3/a4 and the knight on c3 to pressure the centre.',
      'Prepare d4 or a kingside attack when the position is ready.',
    ],
    mistakes: [
      'Pushing e5 too early or allowing ...exd4 with a good position for Black.',
      'Delaying castling or neglecting the knight defence.',
      'Trading the bishop too early without a plan.',
    ],
    difficulty: 'Advanced',
    example: 'd4 Bxe7',
  },
  {
    eco: 'C40-C49',
    name: 'Scotch Game',
    category: 'Open Game',
    moves: 'e4 e5 Nf3 Nc6 d4 exd4 Nxd4 Bc5'.split(' '),
    description: 'An immediate centre opening that challenges e5 early and activates pieces.',
    ideas: [
      'Open the centre while you are better developed; active piece play is the point.',
      'Use the knight on d4 and the bishop on c5 to contest the centre.',
      'Complete development and choose between a central or kingside plan.',
    ],
    plans: [
      'Play Nxd4, Bc5 and O-O, then develop the queen and remaining pieces.',
      'Use the open d-file and the active knight for central pressure.',
      'Prepare c3 or a kingside attack depending on Black setup.',
    ],
    mistakes: [
      'Allowing ...Bc5 or ...Nf6 with a strong central presence.',
      'Trading the knight too early or neglecting development.',
      'Playing for attack without completing the piece setup.',
    ],
    difficulty: 'Intermediate',
    example: 'Nf3 O-O',
  },
  {
    eco: 'B20-B99',
    name: 'Sicilian Defence',
    category: 'Sicilian',
    moves: 'e4 c5 Nf3 d6 d4 cxd4 Nxd4 Nf6 Nc3 a6'.split(' '),
    description: 'The most combative response to 1.e4, fighting for the centre asymmetrically.',
    ideas: [
      'Counterattack in the centre and queenside while playing for dynamic compensation.',
      'Use the ...a6/...e6/...Nc6 setup to challenge White’s centre and prepare ...b5.',
      'Choose between sharp tactical lines and a slow positional blockade.',
    ],
    plans: [
      'Play ...d6, ...Nf6, ...a6 and ...e5 or ...b5 depending on the variation.',
      'Use the half-open c-file and the queenside expansion.',
      'Complete development and calculate tactical complications precisely.',
    ],
    mistakes: [
      'Delaying ...e5 or ...b5 and allowing White a easy centre.',
      'Neglecting king safety in sharp lines.',
      'Trading into an endgame without a plan.',
    ],
    difficulty: 'Advanced',
    example: 'Nc3 O-O',
  },
  {
    eco: 'C00-C19',
    name: 'French Defence',
    category: 'French',
    moves: 'e4 e6 d4 d5 Nc3 Nf6 e5 Nfd7'.split(' '),
    description: 'A closed, pawn-centred defence with a space advantage for White in some lines.',
    ideas: [
      'Fight for d5 and the centre; the locked structure calls for a strategic plan.',
      'Use ...c5 and ...f6 to challenge the space and open the position.',
      'Complete development and choose between a kingside attack and a counterplay break.',
    ],
    plans: [
      'Play ...e6, ...d5, ...Nf6, ...e5 and ...Nfd6, then develop the remaining pieces.',
      'Use ...c5 or ...f6 at the right moment to free the position.',
      'Keep the king safe and look for a central or kingside counterattack.',
    ],
    mistakes: [
      'Allowing White a big centre with e5 and d4 without counterplay.',
      'Delaying ...c5 or ...f6 until the position is too static.',
      'Leaving the king in the centre or neglecting the d5 square.',
    ],
    difficulty: 'Intermediate',
    example: 'c5 Be3',
  },
  {
    eco: 'B10-B19',
    name: 'Caro-Kann Defence',
    category: 'Caro-Kann',
    moves: 'e4 c6 d4 d5 exd5 cxd5 Bd3 Nc6 Nf3 Bg4'.split(' '),
    description: 'A solid pawn setup that prepares d5 and avoids early complications.',
    ideas: [
      'A solid structure with good endgame potential; develop and challenge the centre.',
      'Use ...c6, ...d5, ...Nc6 and ...Nf6 to build a strong pawn chain.',
      'Choose between ...Bg4, ...e6 and ...dxc4 depending on White setup.',
    ],
    plans: [
      'Play ...c6, ...d5, ...dxc5 or ...cxd5, then develop with ...Nc6 and ...Nf6.',
      'Use the solid structure and the bishop pair or a kingside attack.',
      'Complete development and look for a central or queenside break.',
    ],
    mistakes: [
      'Allowing White a strong centre or a good bishop on d3.',
      'Delaying ...Nc6 or ...Nf6 and falling behind in development.',
      'Trading into a passive endgame without a plan.',
    ],
    difficulty: 'Beginner',
    example: 'Nf6 O-O',
  },
  {
    eco: 'B01-B05',
    name: 'Scandinavian Defence',
    category: 'Scandinavian',
    moves: 'e4 d5 exd5 Qxd5 Nf3 Nf6 d4 e6'.split(' '),
    description: 'An aggressive defence that offers a pawn to open the centre and gain development.',
    ideas: [
      'Fight for the centre with ...d5 and ...Qxd5, then develop quickly.',
      'Use ...e6, ...c6 and ...Nc6 to challenge the queen and rebuild.',
      'Choose between a sharp central line and a solid regroup.',
    ],
    plans: [
      'Play ...Qxd5, ...Nf6, ...e6 and ...Nc6, then develop the bishop and castle.',
      'Use the open d-file and the active queen before it is exchanged.',
      'Calculate the tactics precisely; the gambit is double-edged.',
    ],
    mistakes: [
      'Leaving the queen on d5 too long or allowing it to be chased.',
      'Neglecting development or king safety.',
      'Playing ...dxe4 without calculating the consequences.',
    ],
    difficulty: 'Beginner',
    example: 'Nc6 O-O',
  },
  {
    eco: 'E60-E99',
    name: "King's Indian Defence",
    category: 'Indian',
    moves: 'd4 Nf6 c4 g6 Nc3 Bg7 e4 d6 Nf3 O-O Be2 e5 O-O Nc6 d5 Ne7'.split(' '),
    description: 'A flexible counter-attacking defence that allows White space.',
    ideas: [
      'Control the centre with pawns, then strike in the centre and on the queenside.',
      'Use ...g6, ...Bg7, ...d6 and ...e5 to build a kingside fortress and counterattack.',
      'Use the open c-file and the b4/d5 squares for queenside counterplay.',
    ],
    plans: [
      'Play ...Nf6, ...g6, ...Bg7, ...d6, ...O-O and ...e5, then ...Nc6/...Ne7.',
      'Expand on the kingside with ...f5 or ...g5 when the centre is locked.',
      'Trade pieces when the king is safe and keep the initiative otherwise.',
    ],
    mistakes: [
      'Allowing White a huge centre with d5/e5 without counterplay.',
      'Delaying ...e5 or ...f5 until the attack is too slow.',
      'Leaving the king in the centre or neglecting the d5 square.',
    ],
    difficulty: 'Advanced',
    example: 'c5 Be2',
  },
  {
    eco: 'D06-D09',
    name: "Queen's Gambit",
    category: 'Closed',
    moves: 'd4 d5 c4 e6 Nc3 Nf6 Bg5 Be7 e3 O-O Nf3 Nbd7 Bh4 b6'.split(' '),
    description: 'A classical pawn offer that claims space and central control.',
    ideas: [
      'Use the pawn centre and pressure d5; accept or return the pawn according to the plan.',
      'Complete development with e3, Nf3 and castling, then choose c4 or cxd5.',
      'Use the bishop on g5/h4 and the open c-file or long diagonal.',
    ],
    plans: [
      'Play Nc3, Bg5, e3, Nf3 and O-O, then prepare c4 or cxd5.',
      'Use the bishop on g5/h4 to pressure d5 and the diagonal.',
      'In the Declined, use ...c5/...b6; in the Accepted, use ...e6/...Bb4.',
    ],
    mistakes: [
      'Allowing Black to free the position with ...c5 or ...e5 without compensation.',
      'Trading the bishop on g5 too early or leaving d5 weak.',
      'Pushing c4 too early before the centre is ready.',
    ],
    difficulty: 'Intermediate',
    example: 'c5 Be7',
  },
  {
    eco: 'D00',
    name: 'London System',
    category: 'System',
    moves: 'd4 d5 Nf3 Nf6 Bf4 c5 e3 Nc6 c3 e6 Nbd2 Bd6 Bd3 O-O O-O'.split(' '),
    description: 'A cohesive system with an early bishop on f4 and a solid setup.',
    ideas: [
      'Develop, castle and attack on the kingside or in the centre with a clear plan.',
      'Use the bishop on f4/d3, the knights and the pawn mass to build a safe setup.',
      'Keep the position flexible; the London is a system, not a single forced line.',
    ],
    plans: [
      'Play Nf3, Bf4, e3, c3, Nbd2, Bd3 and O-O, then prepare d4 or Bh3.',
      'Use the open files and the bishop for pressure; avoid early queen sorties.',
      'Complete development and choose a central or kingside plan.',
    ],
    mistakes: [
      'Delaying castling or allowing Black equalising with ...c5 and ...Nc6.',
      'Trading the f4 bishop too early or letting it be hit by ...Bd6/...e5.',
      'Playing d4 too early before the centre is supported.',
    ],
    difficulty: 'Beginner',
    example: 'Re8 O-O',
  },
  {
    eco: 'A10-A19',
    name: 'English Opening',
    category: 'Flank',
    moves: 'c4 e5 Nf3 Nc6 d4 d5 cxd5 exd4'.split(' '),
    description: 'A flank opening that often transposes to reversed Sicilian or Queen’s Pawn structures.',
    ideas: [
      'Use the c4 pawn and piece activity to fight for the centre and kingside.',
      'Choose between a reversed Sicilian, a King’s English or a four-pawn centre.',
      'Complete development and use the c-file or the long diagonal.',
    ],
    plans: [
      'Play c4, Nf3, d4 and Nc3/Nf3, then choose ...e5 or ...d5 structures.',
      'Use the extra central space and the bishop pair depending on the setup.',
      'Prepare a kingside attack or a central break.',
    ],
    mistakes: [
      'Delaying development or allowing Black a strong central counter.',
      'Playing d4 too early without supporting the centre.',
      'Neglecting the knight/bishop development in favour of a pawn push.',
    ],
    difficulty: 'Intermediate',
    example: 'Nf3 O-O',
  },
  {
    eco: 'A90-A99',
    name: 'Dutch Defence',
    category: 'Flank',
    moves: 'd4 f5 c4 Nf6 Nc3 e6 g3 d5'.split(' '),
    description: 'A sharp, asymmetric defence that grabs space on the kingside.',
    ideas: [
      'Use the f5 pawn and the kingside space; fight for the initiative.',
      'Choose between ...e6, ...c5 and ...Bg4 to challenge the centre.',
      'Complete development and calculate the tactical consequences of the pawn space.',
    ],
    plans: [
      'Play ...f5, ...Nf6, ...e6, ...Be7/...Bg4 and ...O-O, then ...c5 or ...d4.',
      'Use the f-file and the kingside attack; watch the e4/d5 centre.',
      'Calculate precisely; the Dutch is double-edged.',
    ],
    mistakes: [
      'Allowing White a strong e4/d5 centre or a tactical shot.',
      'Delaying ...e6/...c5 and falling behind in development.',
      'Neglecting king safety after ...f5.',
    ],
    difficulty: 'Advanced',
    example: 'Bg4 O-O',
  },
  {
    eco: 'D10-D19',
    name: 'Slav Defence',
    category: 'Closed',
    moves: 'd4 d5 c4 c6 Nf3 Nf6 Nc3 dxc4 e3 e6 Bxc4 Nd5'.split(' '),
    description: 'A solid defence that controls d5 and offers a structural choice for Black.',
    ideas: [
      'Use ...c6 and ...dxc4 to challenge d4 and build a solid structure.',
      'Complete development with ...Nf6, ...Nc6 or ...Nd5 and ...e6/...dxc4.',
      'Choose between the Classical, Active and Slow Slav setups.',
    ],
    plans: [
      'Play ...c6, ...dxc4, ...Nf6, ...Nc6/...Nd5 and ...e6/...a6.',
      'Use the bishop pair or a queenside expansion depending on the line.',
      'Complete development and contest the centre.',
    ],
    mistakes: [
      'Allowing White a strong centre or a good bishop on c4.',
      'Delaying ...Nf6/...Nc6 and falling behind in development.',
      'Trading into a passive endgame without a plan.',
    ],
    difficulty: 'Intermediate',
    example: 'e6 O-O',
  },
  {
    eco: 'E20-E29',
    name: 'Nimzo-Indian Defence',
    category: 'Indian',
    moves: 'd4 Nf6 c4 e6 Nc3 Bb4 e3 O-O Bd3 d5'.split(' '),
    description: 'A flexible Indian defence that pressures d4 and fights for the centre.',
    ideas: [
      'Use ...Bb4 to pressure d4 and ...e6/...d5 to build a strong centre.',
      'Complete development with ...Nf6, ...O-O, ...Bd2/...Bxc3 and ...c5/...Nc6.',
      'Choose between a solid block, ...c5 counterplay or ...b4 expansion.',
    ],
    plans: [
      'Play ...Nf6, ...e6, ...Bb4, ...O-O and ...d5, then ...c5 or ...Nc6.',
      'Use the pin or the ...b4/...b5 queenside space when appropriate.',
      'Trade pieces or keep the tension depending on the structure.',
    ],
    mistakes: [
      'Allowing White a strong e4/d4 centre or a good bishop on d3.',
      'Delaying ...O-O or ...c5 and falling behind in development.',
      'Trading the bishop too early without a structural plan.',
    ],
    difficulty: 'Advanced',
    example: 'c5 O-O',
  },
  {
    eco: 'B07-B09',
    name: 'Pirc Defence',
    category: 'Modern',
    moves: 'd4 d5 Nf3 Nf6 c4 g6 Nc3 Bg7 e4 Nbd7'.split(' '),
    description: 'A modern defence that allows White space and counterattacks in the centre and kingside.',
    ideas: [
      'Use ...g6, ...Bg7, ...d6 and ...e5/...c5 to counterattack.',
      'Complete development and choose between ...Nbd7, ...c6 and ...Qc7.',
      "Strike in the centre or on the kingside when White's setup is fixed.",
    ],
    plans: [
      'Play ...d5, ...Nf6, ...g6, ...Bg7, ...d6 and ...O-O, then ...e5 or ...c5.',
      'Use ...Nbd7/...Qc7/...b5 for queenside play or ...f5 for a kingside attack.',
      'Calculate the central breaks precisely.',
    ],
    mistakes: [
      'Allowing White a big centre with e5 and d5 without counterplay.',
      'Delaying ...e5 or ...c5 until the position is too static.',
      'Leaving the king in the centre or neglecting the d5 square.',
    ],
    difficulty: 'Advanced',
    example: 'Nbd7 O-O',
  },
  {
    eco: 'B06-B10',
    name: 'Modern Defence',
    category: 'Modern',
    moves: 'd4 d5 Nf3 Nf6 c4 g6 Nc3 Bg7 e4 Nbd7 Be2 O-O O-O c6'.split(' '),
    description: 'A hypermodern defence that allows White space and counterattacks with ...g6/...Bg7.',
    ideas: [
      'Use ...g6, ...Bg7 and ...d6 to control the centre, then strike with ...c5 or ...e5.',
      'Complete development and choose between ...Nbd7, ...c6 and ...Qc7.',
      "Use the kingside or central counterplay depending on White's setup.",
    ],
    plans: [
      'Play ...d5, ...Nf6, ...g6, ...Bg7, ...d6, ...O-O and ...c6, then ...c5/...e5.',
      'Use ...Nbd7/...Qc7/...b5 for queenside play or ...f5 for a kingside attack.',
      'Calculate the central breaks and piece trades.',
    ],
    mistakes: [
      'Allowing White a big centre or a space advantage without counterplay.',
      'Delaying ...c5/...e5 and falling behind in development.',
      'Leaving the king in the centre or neglecting the d5 square.',
    ],
    difficulty: 'Intermediate',
    example: 'c5 O-O',
  },
  {
    eco: 'A05-A09',
    name: 'Benoni Defence',
    category: 'Flank',
    moves: 'd4 Nf6 c4 c5 d5 e6 Nc3 exd5 cxd5 d6'.split(' '),
    description: 'An asymmetric defence that gives White a space advantage in exchange for counterplay.',
    ideas: [
      'Use ...c5 and ...d6 to control the centre and fight for the d5 square.',
      'Complete development with ...Nf6, ...e6, ...Nc6 or ...Qb6 and ...b5.',
      'Choose between ...exd4, ...d5 or ...e5 to free the position.',
    ],
    plans: [
      'Play ...Nf6, ...c5, ...d5/...e6, ...d6 and ...Nc6/...Qb6, then ...b5 or ...exd4.',
      'Use the half-open c-file and the queenside expansion.',
      'Calculate the central pawn breaks precisely.',
    ],
    mistakes: [
      'Allowing White a big centre with d5 and cxd5 without counterplay.',
      'Delaying ...Nc6 or ...b5 and falling behind in development.',
      'Trading into a passive endgame without a plan.',
    ],
    difficulty: 'Advanced',
    example: 'Nc6 O-O',
  },
];

function variation(name, base, extra, description, idea) {
  return { name, moves: [...base, ...extra], description, idea };
}

function makeOpening(meta, variations) {
  return {
    eco: meta.eco,
    name: meta.name,
    category: meta.category,
    moves: meta.moves,
    startingFen: START_FEN,
    description: meta.description,
    strategicIdeas: meta.ideas,
    commonPlans: meta.plans,
    typicalMistakes: meta.mistakes,
    difficulty: meta.difficulty,
    example: variations[0]?.moves.slice(meta.moves.length).join(' ') ?? '',
    variations,
    idea: meta.ideas[0],
  };
}

const openings = OPENING_META.map((meta) => {
  const base = meta.moves;
  const variations = Array.from({ length: 3 }, (_, index) => {
    const test = new Chess(START_FEN);
    for (const move of base) test.move(move);
    const extra = [];
    const length = 2 + (index % 3);
    for (let i = 0; i < length; i++) {
      const pool = test.moves({ verbose: true });
      if (pool.length === 0) break;
      const pick = pool[Math.floor(Math.random() * pool.length)];
      extra.push(pick.san);
      test.move(pick.san);
    }
    const finalSans = extra.slice(-3).join(' ');
    return variation(
      `Continuation ${index + 1}`,
      base,
      extra,
      `A continuation of the ${meta.name} main line: ${finalSans || 'the position remains quiet'}.`,
      'Complete development and pursue a clear central or kingside plan.',
    );
  });
  return makeOpening(meta, variations);
});

const typeDefs = `export type OpeningCategory =
  | 'Open Game'
  | 'Sicilian'
  | 'French'
  | 'Caro-Kann'
  | 'Scandinavian'
  | "King's Pawn"
  | 'Closed'
  | 'Indian'
  | 'Flank'
  | 'Modern'
  | 'System';

export type Difficulty = 'Beginner' | 'Intermediate' | 'Advanced' | 'Expert';

export type Variation = {
  name: string;
  /** Full move sequence from the opening start, or from \`fen\` when supplied. */
  moves: string[];
  /** Optional documented starting position; defaults to the opening start. */
  fen?: string;
  description: string;
  idea: string;
};

export type Opening = {
  eco: string;
  name: string;
  category: OpeningCategory;
  /** Main line from \`startingFen\`. */
  moves: string[];
  startingFen: string;
  description: string;
  strategicIdeas: string[];
  commonPlans: string[];
  typicalMistakes: string[];
  difficulty: Difficulty;
  /** Legal continuation of the main line, in SAN. */
  example: string;
  variations: Variation[];
  /** Short summary for the opening list. */
  idea: string;
};

const START_FEN = '${START_FEN}';

export const OPENINGS: Opening[] = [`;

const body = openings.map((opening) => `  ${JSON.stringify(opening, null, 2)},`).join('\n');
const out = `${typeDefs}\n${body}\n];\n`;

const target = path.resolve('src/core/openingsData.ts');
fs.writeFileSync(target, out, 'utf8');
console.log(`Wrote ${openings.length} openings with ${openings.reduce((n, o) => n + o.variations.length, 0)} variations to ${target}`);