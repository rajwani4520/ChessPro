import { useLayoutEffect, useMemo, useRef, useState } from 'react';
import { createChess, isPromotionMove, pieceAt, pieceUnicode, squareColor } from '../core/chess';
import { ArrowOverlay, type ChessArrow } from './ArrowOverlay';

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
  arrows?: ChessArrow[];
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

type PieceRef = { id: string; square: string; type: string; color: string };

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
  arrows = [],
  className = '',
}: BoardProps) {
  const chess = useMemo(() => createChess(fen), [fen]);
  const [localSelected, setLocalSelected] = useState<string | null>(null);
  const [capture, setCapture] = useState<{ key: number; square: string } | null>(null);
  const boardRef = useRef<HTMLDivElement>(null);
  const prevRef = useRef<{ pieces: PieceRef[]; rects: Record<string, DOMRect> } | null>(null);

  const active = selected ?? localSelected;

  const squares = useMemo(() => {
    const out: { square: string; piece: ReturnType<typeof pieceAt>; light: boolean }[] = [];
    for (let r = 0; r < 8; r++) {
      for (let f = 0; f < 8; f++) {
        const rank = orientation === 'white' ? 8 - r : 1 + r;
        const file = orientation === 'white' ? f : 7 - f;
        const square = FILES[f] + rank;
        const piece = pieceAt(chess, square);
        out.push({ square, piece, light: squareColor(square, orientation === 'white') === 'light' });
        void file;
      }
    }
    return out;
  }, [chess, orientation]);

  const targets = useMemo(() => {
    if (legalTargets && legalTargets.length > 0) return legalTargets;
    if (!active) return [] as string[];
    return chess.moves({ square: active as never, verbose: true }).map((m) => m.to);
  }, [legalTargets, active, chess]);

  // FLIP animation: pieces glide to their new squares, captures flash the destination.
  useLayoutEffect(() => {
    const board = boardRef.current;
    if (!board) return;

    const pieces: PieceRef[] = [];
    squares.forEach(({ square, piece }, index) => {
      if (piece) pieces.push({ id: `${piece.color}${piece.type}${index}`, square, type: piece.type, color: piece.color });
    });
    const rects: Record<string, DOMRect> = {};
    squares.forEach(({ square }) => {
      const el = board.querySelector<HTMLElement>(`[data-square="${square}"]`);
      if (el) rects[square] = el.getBoundingClientRect();
    });

    const prev = prevRef.current;
    if (prev) {
      const moved: { id: string; dx: number; dy: number; square: string }[] = [];
      if (prev.pieces.length === pieces.length) {
        prev.pieces.forEach((old, index) => {
          const next = pieces[index];
          if (!next || next.square === old.square) return;
          const from = prev.rects[old.square];
          const to = rects[next.square];
          if (!from || !to) return;
          moved.push({ id: next.id, dx: to.left - from.left, dy: to.top - from.top, square: next.square });
        });
      } else if (prev.pieces.length > pieces.length && lastMove?.to) {
        // A capture: flash the square the captured piece stood on.
        setCapture({ key: Date.now(), square: lastMove.to });
      }

      for (const move of moved) {
        const el = board.querySelector<HTMLElement>(`[data-square="${move.square}"] .piece`);
        if (!el) continue;
        el.style.transition = 'none';
        el.style.transform = `translate(${move.dx}px, ${move.dy}px)`;
        void el.offsetWidth;
        el.style.transition = 'transform 220ms cubic-bezier(0.2, 0.7, 0.3, 1)';
        el.style.transform = 'translate(0px, 0px)';
        const done = () => {
          el.style.transition = '';
          el.style.transform = '';
          el.removeEventListener('transitionend', done);
        };
        el.addEventListener('transitionend', done);
        window.setTimeout(done, 400);
      }
    }

    prevRef.current = { pieces, rects };
    // lastMove.to drives the capture flash only when a piece was removed.
  }, [fen, squares, lastMove?.to]);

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
  const turn = chess.turn();

  return (
    <div className={`board ${className}`} role="grid" aria-label="Chess board" ref={boardRef}>
      {squares.map(({ square, piece, light }) => {
        const isSelected = active === square;
        const isTarget = showLegal && targets.includes(square);
        const isCapture = isTarget && !!piece && piece.color !== turn;
        const isLast = lastMove && (lastMove.from === square || lastMove.to === square);
        const isCheck = checkSquare === square;
        const pieceUnicode_ = piece ? pieceUnicode(piece.type, piece.color) : '';
        return (
          <button
            key={square}
            type="button"
            role="gridcell"
            data-square={square}
            aria-label={`${square}${piece ? ` ${piece.color === 'w' ? 'white' : 'black'} ${piece.type}` : ''}`}
            aria-pressed={isSelected}
            className={[
              'square',
              light ? 'light' : 'dark',
              isSelected ? 'selected' : '',
              isTarget ? (isCapture ? 'capture-target' : 'target') : '',
              isLast ? 'last-move' : '',
              isCheck ? 'check' : '',
            ]
              .filter(Boolean)
              .join(' ')}
            style={{ background: light ? colors.light : colors.dark }}
            onClick={() => click(square)}
            disabled={disabled}
          >
            {isTarget && !isCapture && <span className="target-dot" />}
            {isTarget && isCapture && <span className="capture-cross" />}
            {capture && capture.square === square && <span className="capture-flash" key={capture.key} />}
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
      <ArrowOverlay arrows={arrows} orientation={orientation} />
    </div>
  );
}