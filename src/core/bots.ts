import type { BotProfile, Difficulty } from '../types';
import { DIFFICULTIES } from './engine';

/**
 * Original ChessPro characters. Names, personalities and bios are written for
 * this project; no third-party character names or artwork are used.
 */
export const BOTS: BotProfile[] = [
  {
    id: 'pip',
    name: 'Pip',
    avatar: '🐣',
    eloMin: 600,
    eloMax: 800,
    difficulty: 'very-easy',
    style: 'Beginner-friendly',
    personality: 'Curious, cheerful and eager to improve.',
    bio: 'Pip is a young apprentice who loves every new piece. Pip will show you the board and explain ideas in simple terms.',
    intro: 'Hello! I am Pip. Let us play a gentle game and take our time.',
    characteristics: ['Slow builds', 'Offers many chances', 'Likes simple plans'],
    accent: '#7ec8a8',
  },
  {
    id: 'momo',
    name: 'Momo',
    avatar: '🐼',
    eloMin: 900,
    eloMax: 1100,
    difficulty: 'easy',
    style: 'Calm and defensive',
    personality: 'Patient, steady and hard to push around.',
    bio: 'Momo prefers solid development and a safe position. Momo will not panic when the centre opens.',
    intro: 'Good afternoon. I like a calm game; let us build something sturdy.',
    characteristics: ['Solid defence', 'Careful piece play', 'Fewer risky sacrifices'],
    accent: '#9dbd7e',
  },
  {
    id: 'bram',
    name: 'Bram',
    avatar: '🦊',
    eloMin: 1100,
    eloMax: 1300,
    difficulty: 'casual',
    style: 'Balanced and playful',
    personality: 'Friendly, alert and fond of a active middlegame.',
    bio: 'Bram mixes development with a few practical tricks. Bram is fun to play against without being cruel.',
    intro: 'Hi! I am Bram. Let us play a lively game and see where it goes.',
    characteristics: ['Active pieces', 'Practical chances', 'Balanced attack and defence'],
    accent: '#e0a35e',
  },
  {
    id: 'tessa',
    name: 'Tessa',
    avatar: '🦉',
    eloMin: 1300,
    eloMax: 1500,
    difficulty: 'medium',
    style: 'Positional and strategic',
    personality: 'Thoughtful, patient and interested in long-term plans.',
    bio: 'Tessa likes better squares, healthy pawn structures and slow pressure. Tessa rewards preparation.',
    intro: 'Hello Tessa here. I prefer to understand the position before I act.',
    characteristics: ['Strong squares', 'Pawn structure', 'Proportional plans'],
    accent: '#8aa9d6',
  },
  {
    id: 'kael',
    name: 'Kael',
    avatar: '🐐',
    eloMin: 1500,
    eloMax: 1700,
    difficulty: 'advanced',
    style: 'Tactical and aggressive',
    personality: 'Bold, energetic and always looking for a shortcut.',
    bio: 'Kael probes for weak points and is happy to open lines when the compensation is clear.',
    intro: 'Kael here. Expect some sharp tactics and quick decisions.',
    characteristics: ['Tactical shots', 'Open lines', 'Attacking energy'],
    accent: '#d97b6b',
  },
  {
    id: 'nova',
    name: 'Nova',
    avatar: '🐙',
    eloMin: 1700,
    eloMax: 1900,
    difficulty: 'expert',
    style: 'Tactical and precise',
    personality: 'Sharp, composed and difficult to surprise.',
    bio: 'Nova calculates concrete lines and switches between attack and defence as the position demands.',
    intro: 'Nova at your service. Let us see who handles the complications better.',
    characteristics: ['Calculation', 'Flexible planning', 'Strong tactics'],
    accent: '#b07fd6',
  },
  {
    id: 'orion',
    name: 'Orion',
    avatar: '🐢',
    eloMin: 1900,
    eloMax: 2100,
    difficulty: 'master',
    style: 'Solid and endgame specialist',
    personality: 'Steady, precise and unfazed by pressure.',
    bio: 'Orion defends soundly, converts small advantages and knows the endgame well.',
    intro: 'Orion here. I will play solidly and look for the long-term edge.',
    characteristics: ['Solid defence', 'Endgame technique', 'Conversion'],
    accent: '#c9b46b',
  },
  {
    id: 'lumen',
    name: 'Lumen',
    avatar: '🌙',
    eloMin: 800,
    eloMax: 1000,
    difficulty: 'easy',
    style: 'Quiet and positional',
    personality: 'Soft-spoken, observant and fond of simple improvements.',
    bio: 'Lumen prefers quiet moves and small concessions that add up. Lumen is a forgiving first opponent.',
    intro: 'Hello, I am Lumen. Let us keep things simple and learn from the game.',
    characteristics: ['Quiet moves', 'Small improvements', 'Forgiving style'],
    accent: '#7f8fd0',
  },
];

export function getBot(id: string): BotProfile | undefined {
  return BOTS.find((bot) => bot.id === id);
}

export function botElo(bot: BotProfile): number {
  return Math.round((bot.eloMin + bot.eloMax) / 2);
}

export function botsForDifficulty(difficulty: Difficulty): BotProfile[] {
  return BOTS.filter((bot) => bot.difficulty === difficulty);
}

export function difficultyLabel(difficulty: Difficulty): string {
  return DIFFICULTIES[difficulty]?.label ?? difficulty;
}