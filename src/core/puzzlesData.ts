import type { Puzzle } from '../types';

let cache: Puzzle[] | null = null;

export async function loadPuzzles(force = false): Promise<Puzzle[]> {
  if (cache && !force) return cache;
  try {
    const res = await fetch(`${import.meta.env.BASE_URL}puzzles.json`);
    if (!res.ok) return [];
    const data = (await res.json()) as Puzzle[];
    cache = Array.isArray(data) ? data : [];
    return cache;
  } catch {
    return [];
  }
}
