export type Lesson = {
  id: string;
  title: string;
  level: 'Beginner' | 'Intermediate' | 'Advanced';
  tag: string;
  sections: { heading: string; body: string }[];
  fen?: string;
};

export const LESSONS: Lesson[] = [
  {
    id: 'piece-moves',
    title: 'How the pieces move',
    level: 'Beginner',
    tag: 'Basics',
    fen: 'rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQkq - 0 1',
    sections: [
      { heading: 'The king', body: 'The king moves one square in any direction. It may not move into check. If the king is checkmated, the game is lost.' },
      { heading: 'The queen', body: 'The queen combines the rook and bishop: any number of squares along a rank, file or diagonal.' },
      { heading: 'Rooks, bishops and knights', body: 'Rooks move along ranks and files. Bishops move diagonally and stay on one colour. Knights jump in an L-shape and are the only piece that can jump over others.' },
      { heading: 'Pawns', body: 'Pawns move forward one square (two from their starting square) and capture diagonally. They never move backward. On reaching the last rank they promote to queen, rook, bishop or knight.' },
    ],
  },
  {
    id: 'check-mate',
    title: 'Check, checkmate and stalemate',
    level: 'Beginner',
    tag: 'Rules',
    sections: [
      { heading: 'Check', body: 'The king is in check when an enemy piece attacks its square. You must get out of check by moving the king, blocking the attack, or capturing the attacker.' },
      { heading: 'Checkmate', body: 'Checkmate is when the king is in check and there is no legal way to escape. The game ends immediately.' },
      { heading: 'Stalemate', body: 'If the player to move is not in check but has no legal move, the game is a draw.' },
      { heading: 'Other draws', body: 'Insufficient material, threefold repetition, the fifty-move rule and agreed draws also end the game in a draw.' },
    ],
  },
  {
    id: 'castling-ep',
    title: 'Castling and en passant',
    level: 'Beginner',
    tag: 'Rules',
    sections: [
      { heading: 'Castling', body: 'Castling moves the king two squares toward a rook and the rook to the other side of the king. It is legal only if neither piece has moved, the squares between are empty, the king is not in check, and it does not pass through an attacked square.' },
      { heading: 'En passant', body: 'When a pawn moves two squares forward and lands beside an enemy pawn, that enemy pawn may capture it as if it had moved one square. This must be done immediately on the next move.' },
      { heading: 'Promotion', body: 'A pawn reaching the last rank becomes a new queen, rook, bishop or knight of the same colour. You choose the piece.' },
    ],
  },
  {
    id: 'forks-pins',
    title: 'Forks, pins and skewers',
    level: 'Intermediate',
    tag: 'Tactics',
    sections: [
      { heading: 'Fork', body: 'A fork is one move that attacks two or more enemy pieces at once. Knights are famous forks because they jump to many squares.' },
      { heading: 'Pin', body: 'A pin locks a piece to the king (or queen) so it cannot move without exposing something more valuable.' },
      { heading: 'Skewer', body: 'A skewer is a reversed pin: a valuable piece is attacked in front and must move, revealing a less valuable piece behind it.' },
      { heading: 'Discovered attacks', body: 'Moving one piece can reveal an attack from a bishop, rook or queen behind it. Look for lines before you move.' },
    ],
  },
  {
    id: 'opening-principles',
    title: 'Opening principles',
    level: 'Intermediate',
    tag: 'Openings',
    sections: [
      { heading: 'Control the centre', body: 'Central squares give pieces more scope. Fight for d4/e4/d5/e5 with pawns and pieces.' },
      { heading: 'Develop quickly', body: 'Bring knights and bishops out early, preferably toward the centre. Avoid moving the same piece twice without reason.' },
      { heading: 'King safety', body: 'Castle early and keep the pawn shield intact. Do not push pawns in front of your king without a plan.' },
      { heading: 'Connect rooks', body: 'Complete development and put rooks on open or semi-open files. Do not launch an attack before your pieces are active.' },
    ],
  },
  {
    id: 'king-safety',
    title: 'King safety and the centre',
    level: 'Intermediate',
    tag: 'Strategy',
    sections: [
      { heading: 'Pawn shields', body: "Pawns are the king's armour. Loose pawns in front of the king can become targets and open lines." },
      { heading: 'Centre control', body: 'A piece in the centre attacks more squares. Knights are strongest in the centre; bishops need open diagonals.' },
      { heading: 'Weak squares', body: 'Squares that cannot be defended by pawns can become outposts for enemy knights. Avoid giving them up.' },
      { heading: 'King walks', body: 'The king can become a strong piece in the endgame. In the middle game, keep it safe unless there is a concrete reason.' },
    ],
  },
  {
    id: 'endgame-king-pawn',
    title: 'King and pawn endgames',
    level: 'Advanced',
    tag: 'Endgame',
    sections: [
      { heading: 'The king is a fighter', body: 'In endgames, walk the king in front of your pawn. A active king often decides the game.' },
      { heading: 'Key squares', body: "For a rook pawn and other pawn structures, key squares are the squares the king must reach to promote. Learn the patterns for your pawn's file and rank." },
      { heading: 'Opposition', body: 'When kings face each other with one square between them, the player who must move gives ground. The opposition is a fundamental tool.' },
      { heading: 'Promotion and blockade', body: 'Blockade a passed pawn in front of it. If the defending king cannot reach the blockade, the pawn may promote.' },
    ],
  },
  {
    id: 'endgame-rook',
    title: 'Rook endings and basic mates',
    level: 'Advanced',
    tag: 'Endgame',
    sections: [
      { heading: 'The rook activates', body: 'Place rooks on open files and behind passed pawns. A rook on the seventh rank is often very strong.' },
      { heading: 'Lucena and Philidor', body: 'Learn the basic methods for saving and winning rook-and-pawn positions. They appear often in club play.' },
      { heading: 'Basic mates', body: 'King and queen or king and rook can force mate against a lone king. Use the edge of the board to restrict the king.' },
      { heading: 'Drawing technique', body: 'With insufficient material or a well-blockaded pawn, know how to trade into a drawn ending rather than fight for a win.' },
    ],
  },
  {
    id: 'calculation',
    title: 'Calculation and common mistakes',
    level: 'Advanced',
    tag: 'Improvement',
    sections: [
      { heading: 'Checks, captures, threats', body: 'Before every move, ask about checks, captures and threats. This simple habit prevents many blunders.' },
      { heading: 'Look ahead', body: 'Calculate two or three moves deep in forcing positions. If a line is unclear, compare candidates instead of fixating on one.' },
      { heading: 'Blunder check', body: 'Before pressing a move, ask: is my king safe? is a piece loose? does my move leave a piece hanging?' },
      { heading: 'Review honestly', body: 'Use game review to see where the evaluation changed. Classify mistakes by their cost, not by how they felt.' },
    ],
  },
];
