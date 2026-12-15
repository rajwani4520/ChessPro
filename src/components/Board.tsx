import { useCallback, useLayoutEffect, useMemo, useRef, useState } from 'react';
import { createChess, isPromotionMove, pieceAt, pieceUnicode, squareColor } from '../core/chess';
import { getCheckSquare } from '../core/check';
import { coordLabels } from '../core/coords';
import { ArrowOverlay, type ChessArrow } from './ArrowOverlay';
import './board.css';

export type BoardMarkerTone = 'best' | 'alternative' | 'mistake' | 'tactical' | 'played';

export type BoardMarker = {
  square: string;
  tone?: BoardMarkerTone;
};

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
  showCheckIndicator?: boolean;
  disabled?: boolean;
  showLegal?: boolean;
  boardColor?: 'green' | 'brown' | 'blue' | 'purple' | 'mono';
  pieceStyle?: 'classic' | 'neo';
  arrows?: ChessArrow[];
  markers?: BoardMarker[];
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

function fileIndex(square: string): number {
  return square.charCodeAt(0) - 97;
}

type MoveTarget = { from: string; to: string };

/**
 * Return the pieces that actually changed square for the last move. The board
 * only has the resulting FEN and the last from/to pair, so a move is valid for
 * animation only when the source is empty and the destination holds the
 * opponent of the side to move. Castling includes the rook; promotion still
 * animates the pawn's destination piece. No index-based pairing: that is what
 * used to make unrelated pieces inherit transforms.
 */
function getMoveTargets(chess: ReturnType<typeof createChess>, lastMove: { from: string; to: string } | null): MoveTarget[] {
  if (!lastMove) return [];
  const { from, to } = lastMove;
  const mover = pieceAt(chess, to);
  if (!mover || pieceAt(chess, from)) return [];
  if (mover.color === chess.turn()) return [];

  const targets: MoveTarget[] = [{ from, to }];
  if (mover.type === 'k' && Math.abs(fileIndex(to) - fileIndex(from)) === 2) {
    const backRank = mover.color === 'w' ? '1' : '8';
    const kingside = fileIndex(to) > fileIndex(from);
    const rookFrom = `${kingside ? 'h' : 'a'}${backRank}`;
    const rookTo = `${kingside ? 'f' : 'd'}${backRank}`;
    const rook = pieceAt(chess, rookTo);
    if (rook?.type === 'r' && rook.color === mover.color && !pieceAt(chess, rookFrom)) {
      targets.push({ from: rookFrom, to: rookTo });
    }
  }
  return targets;
}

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
  showCheckIndicator = true,
  disabled = false,
  showLegal = true,
  boardColor = 'green',
  pieceStyle = 'classic',
  arrows = [],
  markers = [],
  className = '',
}: BoardProps) {
  const chess = useMemo(() => createChess(fen), [fen]);
  const [localSelected, setLocalSelected] = useState<string | null>(null);
  const boardRef = useRef<HTMLDivElement>(null);
  const prevFenRef = useRef<string | null>(null);
  const prevOrientationRef = useRef(orientation);
  const animRef = useRef<{ id: number; active: boolean; timers: number[]; els: HTMLElement[] }>({
    id: 0,
    active: false,
    timers: [],
    els: [],
  });

  // Clear any in-flight transform. Rapid moves can replace the FEN before the
  // 180ms flight finishes; without this the old piece would stay parked mid-board
  // and the next move would animate from a stale offset.
  const stopAnimation = useCallback(() => {
    const anim = animRef.current;
    if (!anim.active) return;
    for (const el of anim.els) {
      el.style.transition = '';
      el.style.transform = '';
    }
    anim.active = false;
    anim.els = [];
    for (const timer of anim.timers) window.clearTimeout(timer);
    anim.timers = [];
  }, []);

  const active = selected ?? localSelected;

  const markerBySquare = useMemo(
    () => new Map(markers.map((marker) => [marker.square, marker.tone ?? 'played'])),
    [markers],
  );

  const squares = useMemo(() => {
    const out: { square: string; piece: ReturnType<typeof pieceAt>; light: boolean; marker?: BoardMarkerTone }[] = [];
    for (let r = 0; r < 8; r++) {
      for (let f = 0; f < 8; f++) {
        const rank = orientation === 'white' ? 8 - r : 1 + r;
        const file = orientation === 'white' ? f : 7 - f;
        const square = FILES[file] + rank;
        const piece = pieceAt(chess, square);
        out.push({ square, piece, light: squareColor(square, orientation === 'white') === 'light', marker: markerBySquare.get(square) });
      }
    }
    return out;
  }, [chess, orientation, markerBySquare]);

  const targets = useMemo(() => {
    if (legalTargets && legalTargets.length > 0) return legalTargets;
    if (!active) return [] as string[];
    return chess.moves({ square: active as never, verbose: true }).map((m) => m.to);
  }, [legalTargets, active, chess]);

  // Highlight every square involved in the last move, including the rook that
  // moves with castling. Falls back to the from/to pair if the FEN no longer
  // matches (e.g. a position viewed out of context).
  const lastSquares = useMemo(() => {
    if (!lastMove) return new Set<string>();
    const targets = getMoveTargets(chess, lastMove);
    const squares = new Set(targets.flatMap((target) => [target.from, target.to]));
    if (squares.size === 0) {
      squares.add(lastMove.from);
      squares.add(lastMove.to);
    }
    return squares;
  }, [chess, lastMove]);

  // Animate only the pieces that actually moved. The old implementation paired
  // non-null pieces by array index; a move shifted that list and unrelated
  // pieces inherited transforms, which caused the full-board flicker.
  useLayoutEffect(() => {
    const board = boardRef.current;
    if (!board) return;
    const previousFen = prevFenRef.current;
    prevFenRef.current = fen;
    if (prevOrientationRef.current !== orientation) {
      // Flipping re-parents every square; drop transforms so no piece keeps an
      // offset from the previous orientation.
      prevOrientationRef.current = orientation;
      stopAnimation();
      return;
    }
    if (!previousFen || previousFen === fen) return;
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) {
      stopAnimation();
      return;
    }
    // A new move can land while the previous flight is still running. Stop it
    // before starting the next so rapid play never leaves a piece offset.
    stopAnimation();

    const targets = getMoveTargets(chess, lastMove);
    if (targets.length === 0) return;

    const animations: { el: HTMLElement; dx: number; dy: number }[] = [];
    for (const target of targets) {
      const source = board.querySelector<HTMLElement>(`[data-square="${target.from}"]`);
      const destination = board.querySelector<HTMLElement>(`[data-square="${target.to}"]`);
      const piece = destination?.querySelector<HTMLElement>('.piece');
      if (!source || !destination || !piece) continue;
      const sourceRect = source.getBoundingClientRect();
      const destinationRect = destination.getBoundingClientRect();
      const dx = sourceRect.left - destinationRect.left;
      const dy = sourceRect.top - destinationRect.top;
      if (Math.abs(dx) < 0.5 && Math.abs(dy) < 0.5) continue;
      animations.push({ el: piece, dx, dy });
    }
    if (animations.length === 0) return;

    const id = animRef.current.id + 1;
    animRef.current.id = id;
    animRef.current.active = true;
    animRef.current.els = animations.map((animation) => animation.el);

    const clear = () => {
      if (animRef.current.id !== id) return;
      for (const { el } of animations) {
        el.style.transition = '';
        el.style.transform = '';
      }
      animRef.current.active = false;
      animRef.current.els = [];
      for (const timer of animRef.current.timers) window.clearTimeout(timer);
      animRef.current.timers = [];
    };

    for (const { el, dx, dy } of animations) {
      el.style.transition = 'none';
      el.style.transform = `translate(${dx}px, ${dy}px)`;
      void el.offsetWidth;
      el.style.transition = 'transform 180ms cubic-bezier(0.2, 0.7, 0.3, 1)';
      el.style.transform = 'translate(0px, 0px)';
      el.addEventListener('transitionend', clear, { once: true });
    }
    animRef.current.timers.push(window.setTimeout(clear, 260));
  }, [fen, lastMove?.from, lastMove?.to, orientation, stopAnimation]);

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
  // The FEN is authoritative: a parent that lags behind (or forgets to clear
  // checkSquare on undo/redo) cannot leave a stale ring on the board.
  const resolvedCheck = getCheckSquare(fen) ?? checkSquare;

  return (
    <div className={`board ${className}`} role="grid" aria-label="Chess board" ref={boardRef}>
      {squares.map(({ square, piece, light, marker }) => {
        const isSelected = active === square;
        const isTarget = showLegal && targets.includes(square);
        const isCapture = isTarget && !!piece && piece.color !== turn;
        const isLast = lastSquares.has(square);
        // Only the checked king gets the ring; never a stale non-king square.
        const isCheck = showCheckIndicator && resolvedCheck === square && piece?.type === 'k' && piece.color === turn;
        const { file: fileLabel, rank: rankLabel } = coordLabels(square, orientation);
        const pieceUnicode_ = piece ? pieceUnicode(piece.type, piece.color) : '';
        return (
          <button
            key={square}
            type="button"
            role="gridcell"
            data-square={square}
            aria-label={`${square}${piece ? ` ${piece.color === 'w' ? 'white' : 'black'} ${piece.type}` : ''}${isCheck ? ', in check' : ''}`}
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
            {piece && <span className={`piece ${piece.color} ${pieceStyle}`}>{pieceUnicode_}</span>}
            {marker && <span className={`board-marker ${marker}`} aria-hidden="true" />}
            {isCheck && <span className="check-ring" aria-hidden="true" />}
            {rankLabel && <span className="coord rank">{rankLabel}</span>}
            {fileLabel && <span className="coord file">{fileLabel}</span>}
          </button>
        );
      })}
      <ArrowOverlay arrows={arrows} orientation={orientation} />
    </div>
  );
}