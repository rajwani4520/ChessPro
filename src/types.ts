export type ThemeMode = 'dark' | 'light' | 'system';
export type BoardColor = 'green' | 'brown' | 'blue' | 'purple' | 'mono';
export type PieceStyle = 'classic' | 'neo';
export type Difficulty =
  | 'very-easy'
  | 'easy'
  | 'casual'
  | 'medium'
  | 'advanced'
  | 'expert'
  | 'master';

export type BotProfile = {
  id: string;
  name: string;
  avatar: string;
  eloMin: number;
  eloMax: number;
  difficulty: Difficulty;
  style: string;
  personality: string;
  bio: string;
  intro: string;
  characteristics: string[];
  accent: string;
};
export type PuzzleLevel = 'beginner' | 'easy' | 'intermediate' | 'advanced' | 'expert' | 'master';
export type PuzzleCategory =
  | 'mate-1'
  | 'mate-2'
  | 'mate-3'
  | 'forks'
  | 'pins'
  | 'skewers'
  | 'discovered'
  | 'double-attacks'
  | 'deflection'
  | 'attraction'
  | 'back-rank'
  | 'endgame';

export type Profile = {
  rating: number;
  ratingHistory: { date: number; rating: number; games: number }[];
  gamesPlayed: number;
  wins: number;
  losses: number;
  draws: number;
  byLevel: Record<Difficulty, { games: number; wins: number; losses: number; draws: number }>;
  achievements: string[];
  puzzleAttempted: number;
  puzzleSolved: number;
  puzzleStreak: number;
  bestPuzzleStreak: number;
  puzzleByCategory: Record<string, { attempted: number; solved: number }>;
  reviewsSaved: number;
  createdAt: number;
};

export type GameMode = 'ai' | 'pvp';
export type GameResult = 'win' | 'loss' | 'draw' | 'ongoing';
export type Winner = 'white' | 'black' | 'draw';

export type GameRecord = {
  id: string;
  date: number;
  mode: GameMode;
  difficulty?: Difficulty;
  playerColor: 'white' | 'black' | 'both';
  result: GameResult;
  winner: Winner;
  pgn: string;
  fen: string;
  moves: string[];
  ratingChange?: number;
  durationSec: number;
  endedReason?: string;
  reviewId?: string;
  clockWhiteMs?: number;
  clockBlackMs?: number;
  startedAt?: number;
  botId?: string;
  botName?: string;
};

export type MoveClass =
  | 'brilliant'
  | 'great'
  | 'best'
  | 'excellent'
  | 'good'
  | 'book'
  | 'inaccuracy'
  | 'mistake'
  | 'blunder'
  | 'missed-opportunity';

export type AnalyzedMove = {
  ply: number;
  san: string;
  fenBefore: string;
  evalBefore: number;
  evalAfter: number;
  bestSan: string;
  pv: string[];
  classification: MoveClass;
  note?: string;
};

export type Review = {
  id: string;
  gameId: string;
  createdAt: number;
  moves: AnalyzedMove[];
  accuracy: number;
  opening: string;
  depth: number;
};

export type Settings = {
  theme: ThemeMode;
  boardColor: BoardColor;
  pieceStyle: PieceStyle;
  interfaceScale: number;
  animations: boolean;
  reducedMotion: boolean;
  defaultDifficulty: Difficulty;
  defaultClock: number;
  moveConfirmation: boolean;
  showLegalIndicators: boolean;
  boardOrientation: 'white' | 'black';
  analysisDepth: number;
  engineThreads: number;
  engineHashMb: number;
  analysisLines: number;
  masterVolume: number;
  sfxVolume: number;
  musicVolume: number;
  musicEnabled: boolean;
  mute: boolean;
  performanceProfile: 'battery' | 'balanced' | 'performance';
  showCheckIndicator: boolean;
  confirmReset: boolean;
  onboardingCompleted: boolean;
  onboardingDifficulty: Difficulty;
};

export type Puzzle = {
  id: string;
  fen: string;
  solution: string[];
  category: PuzzleCategory;
  level: PuzzleLevel;
  title: string;
  hint: string;
  explanation: string;
};

export type PuzzleProgress = {
  attempted: number;
  solved: number;
  streak: number;
  bestStreak: number;
  byCategory: Record<string, { attempted: number; solved: number }>;
  solvedIds: string[];
};

export type AppScreen =
  | 'dashboard'
  | 'play'
  | 'puzzles'
  | 'lessons'
  | 'openings'
  | 'review'
  | 'history'
  | 'statistics'
  | 'achievements'
  | 'settings'
  | 'about';
