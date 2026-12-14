import { useMemo, useState } from 'react';
import { createChess, isPromotionMove, pieceAt, pieceUnicode, squareColor } from '../core/chess';

export type BoardProps = {
  fen: string;
  orientation?: 'white' | 'black';
  selected?: string | null;
  onSelect?: (square: string | null) => void;
  onMove?: (from: string, to: string) => void;
  onPromotion?: (from: string, to: string) => void;
  legalTargets?: string[];
  lastMove?: { from: string; to: string } | null;
  checkSquare?: string | null;
  disabled?: boolean;
  showLegal?: boolean;
  boardColor?: 'green' | 'brown' | 'blue' | 'purple' | 'mono';
  pieceStyle?: 'classic' | 'neo';
  className?: string;
};

const COLORS: Record<string, { light: string; dark: string }> = {
  green: { light: '#a9c791', dark: '#4f6b57' },
  brown: { light: '#ddbb92', dark: '#8b5e3c' },
  blue: { light: '#a9bed3', dark: '#4b5e78' },
  purple: { light: '#c0aedb', dark: '#5d4b78' },
  mono: { light: '#dcdcdc', dark: '#3b3b3b' },
};

const FILES = 'abcdefgh';
const RANKS = '87654321';

export function Board({
  fen,
  orientation = 'white',
  selected,
  onSelect,
  onMove,
  onPromotion,
  legalTargets = [],
  lastMove = null,
  checkSquare = null,
  disabled = false,
  showLegal = true,
  boardColor = 'green',
  pieceStyle = 'classic',
  className = '',
}: BoardProps) {
  const chess = useMemo(() => createChess(fen), [fen]);
  const [localSelected, setLocalSelected] = useState<string | null>(null);
  const active = selected ?? localSelected;

  const squares = useMemo(() => {
    const board = chess.board();
    const out: { square: string; piece: ReturnType<typeof pieceAt>; light: boolean }[] = [];
    for (let r = 0; r < 8; r++) {
      for (let f = 0; f < 8; f++) {
        const rank = orientation === 'white' ? 8 - r : 1 + r;
        const file = orientation === 'white' ? f : 7 - f;
        const square = FILES[f] + rank;
        const piece = pieceAt(chess, square);
        out.push({ square, piece, light: squareColor(square, orientation === 'white') === 'light' });
        void board;
      }
    }
    return out;
  }, [chess, orientation]);

  const targets = useMemo(() => {
    if (legalTargets && legalTargets.length > 0) return legalTargets;
    if (!active) return [] as string[];
    return chess.moves({ square: active as never, verbose: true }).map((m) => m.to);
  }, [legalTargets, active, chess]);

  function click(square: string) {
    if (disabled) return;
    const piece = pieceAt(chess, square);
    if (active) {
      if (active === square) {
        onSelect?.(null);
        setLocalSelected(null);
        return;
      }
      const clicked = chess.get(square as never);
      if (clicked && clicked.color === chess.turn()) {
        // pick another own piece
        onSelect?.(square);
        setLocalSelected(square);
        return;
      }
      if (isPromotionMove(active, square, chess)) {
        onPromotion?.(active, square);
        onSelect?.(null);
        setLocalSelected(null);
        return;
      }
      if (targets.includes(square)) {
        onMove?.(active, square);
        onSelect?.(null);
        setLocalSelected(null);
      } else {
        onSelect?.(null);
        setLocalSelected(null);
      }
      return;
    }
    if (piece && piece.color === chess.turn()) {
      onSelect?.(square);
      setLocalSelected(square);
    }
  }

  const colors = COLORS[boardColor] ?? COLORS.green;

  return (
    <div className={`board ${className}`} role="grid" aria-label="Chess board">
      {squares.map(({ square, piece, light }) => {
        const isSelected = active === square;
        const isTarget = targets.includes(square);
        const isLast = lastMove && (lastMove.from === square || lastMove.to === square);
        const isCheck = checkSquare === square;
        const pieceUnicode_ = piece ? pieceUnicode(piece.type, piece.color) : '';
        return (
          <button
            key={square}
            type="button"
            role="gridcell"
            aria-label={`${square}${piece ? ` ${piece.color === 'w' ? 'white' : 'black'} ${piece.type}` : ''}`}
            aria-pressed={isSelected}
            className={[
              'square',
              light ? 'light' : 'dark',
              isSelected ? 'selected' : '',
              isTarget ? 'target' : '',
              isLast ? 'last-move' : '',
              isCheck ? 'check' : '',
            ].join(' ')}
            style={{
              background: isSelected ? '#2f8f6b' : isTarget ? undefined : light ? colors.light : colors.dark,
            }}
            onClick={() => click(square)}
            disabled={disabled}
          >
            {isTarget && <span className="target-dot" />}
            {piece && <span className={`piece ${piece.color} ${pieceStyle}`}>{pieceUnicode_}</span>}
            {square[0] === (orientation === 'white' ? 'a' : 'h') && (
              <span className="coord file">{square[1]}</span>
            )}
            {square[1] === (orientation === 'white' ? '1' : '8') && (
              <span className="coord rank">{FILES[square.charCodeAt(0) - 97]}</span>
            )}
          </button>
        );
      })}
    </div>
  );
}
