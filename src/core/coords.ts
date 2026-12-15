export type CoordLabels = { file: string | null; rank: string | null };

/**
 * Coordinate labels for a square in the current display orientation.
 *
 * File letters belong on the bottom edge (a-h left-to-right for White, h-a for
 * Black) and rank numbers on the left edge (1-8 top-to-bottom for White, 8-1
 * for Black). Keeping this pure makes the orientation easy to unit-test and
 * prevents the labels from drifting out of sync with the rendered squares.
 */
export function coordLabels(square: string, orientation: 'white' | 'black'): CoordLabels {
  const file = square[0];
  const rank = square[1];
  const onLeftEdge = orientation === 'white' ? file === 'a' : file === 'h';
  const onBottomRank = orientation === 'white' ? rank === '1' : rank === '8';
  return { file: onBottomRank ? file : null, rank: onLeftEdge ? rank : null };
}