import { useState } from 'react';
import {
  AlertTriangle,
  ArrowLeft,
  ArrowRight,
  Check,
  FlipHorizontal2,
  Lightbulb,
  MoreHorizontal,
  RotateCcw,
  Star,
  Trophy,
  Undo2,
  X,
} from 'lucide-react';
import type { BoardColor, Puzzle } from '../types';
import { Board } from './Board';
import { Button, Badge } from './UI';
import { Modal, ConfirmDialog } from './Modal';
import { categoryLabel, levelLabel, puzzleTheme } from '../core/puzzleLabels';
import { turnLabel, turnPiece } from '../core/puzzleSession';

const THEMES: { value: BoardColor; label: string }[] = [
  { value: 'green', label: 'Green' },
  { value: 'brown', label: 'Brown' },
  { value: 'blue', label: 'Blue' },
  { value: 'purple', label: 'Purple' },
  { value: 'mono', label: 'Mono' },
];

export type PuzzleExperienceProps = {
  puzzle: Puzzle;
  fen: string;
  orientation: 'white' | 'black';
  orientationOverride: boolean;
  solverTurn: 'w' | 'b';
  turn: 'w' | 'b';
  busy: boolean;
  solved: boolean;
  wrong: boolean;
  lastAttempt: string | null;
  fullLine: string[];
  userMoves: string[];
  expected: string | null;
  hint: boolean;
  hintIndex: number;
  hintComplete: boolean;
  hintMove: { from: string; to: string } | null;
  theme: BoardColor;
  favorite: boolean;
  lastMove: { from: string; to: string } | null;
  solverMoves: number;
  solvedInFilter: number;
  filterTotal: number;
  accuracy: number;
  streak: number;
  bestStreak: number;
  solvedTotal: number;
  onMove: (from: string, to: string) => void;
  onPromotion: (from: string, to: string) => void;
  onHint: () => void;
  onReset: () => void;
  onRetry: () => void;
  onPrevious: () => void;
  onNext: () => void;
  onFlip: () => void;
  onAutoOrientation: () => void;
  onTheme: (theme: BoardColor) => void;
  onToggleFavorite: () => void;
  androidHintStages?: boolean;
  androidExperience?: boolean;
  onExit?: () => void;
  onBack: () => void;
  onUndo?: () => void;
  canUndo?: boolean;
};

export function PuzzleExperience({
  puzzle,
  fen,
  orientation,
  orientationOverride,
  solverTurn,
  turn,
  busy,
  solved,
  wrong,
  lastAttempt,
  fullLine,
  userMoves,
  expected,
  hint,
  hintIndex,
  hintComplete,
  hintMove,
  theme,
  favorite,
  lastMove,
  solverMoves,
  solvedInFilter,
  filterTotal,
  accuracy,
  streak,
  bestStreak,
  solvedTotal,
  onMove,
  onPromotion,
  onHint,
  onReset,
  onRetry,
  onPrevious,
  onNext,
  onFlip,
  onAutoOrientation,
  onTheme,
  onToggleFavorite,
  onBack,
  androidHintStages = false,
  androidExperience = false,
  onExit,
  onUndo,
  canUndo,
}: PuzzleExperienceProps) {
  const [puzzleMenuOpen, setPuzzleMenuOpen] = useState(false);
  const [confirmAbort, setConfirmAbort] = useState(false);
  const completed = Math.min(userMoves.length, solverMoves);
  const progress = solverMoves > 0 ? (completed / solverMoves) * 100 : 0;
  const showHint = hint && !solved;
  const arrow = showHint && hintMove && !busy ? [{ from: hintMove.from, to: hintMove.to, color: 'best' as const }] : [];
  const markers =
    showHint && hintMove && !busy
      ? [
          { square: hintMove.from, tone: 'best' as const },
          { square: hintMove.to, tone: 'best' as const },
        ]
      : [];
  const yourMove = turn === solverTurn;
  const subtitle = yourMove ? 'Your move' : 'Opponent replies…';
  const hintStage = Math.min(hintIndex, solverMoves);
  const showKeyTarget = hintIndex >= 2 && Boolean(hintMove);
  const showRecommendedMove = hintIndex >= 3 && Boolean(expected);

  return (
    <div
      className="puzzle-experience"
      data-puzzle-id={puzzle.id}
      data-turn={turn}
      data-orientation={orientation}
      data-solved={solved ? 'true' : 'false'}
    >
      <div className="puzzle-turnbar">
        <div
          className={`puzzle-turn puzzle-turn-${turn}`}
          role="status"
          aria-live="polite"
          aria-label={`${turnLabel(turn)}. ${subtitle}`}
        >
          <span className="puzzle-turn-piece" aria-hidden="true">
            {turnPiece(turn)}
          </span>
          <span className="puzzle-turn-text">
            <strong>{turnLabel(turn)}</strong>
            <small>{subtitle}</small>
          </span>
        </div>

        <div className="puzzle-turn-tools">
          <span className="puzzle-rating" title="Puzzle rating">
            <Star size={13} fill="currentColor" aria-hidden="true" />
            {puzzle.rating}
          </span>
          <div className="puzzle-themes" role="group" aria-label="Board theme">
            {THEMES.map((themeOption) => (
              <button
                key={themeOption.value}
                type="button"
                className={`puzzle-theme theme-${themeOption.value}${theme === themeOption.value ? ' is-active' : ''}`}
                onClick={() => onTheme(themeOption.value)}
                aria-label={`${themeOption.label} board theme`}
                aria-pressed={theme === themeOption.value}
                title={`${themeOption.label} theme`}
              />
            ))}
          </div>
          <button
            type="button"
            className="puzzle-flip"
            onClick={onFlip}
            aria-label={`Flip board (currently ${orientation === 'white' ? 'white' : 'black'} at the bottom)`}
            title="Flip board"
          >
            <FlipHorizontal2 size={15} aria-hidden="true" />
            Flip
          </button>
          {orientationOverride && (
            <button
              type="button"
              className="puzzle-auto"
              onClick={onAutoOrientation}
              aria-label="Use the solver-side board orientation"
              title="Use solver orientation"
            >
              Auto
            </button>
          )}
        </div>
      </div>

      <div className="puzzle-main">
        <div className={`puzzle-board-frame${solved ? ' is-solved' : ''}${wrong ? ' is-wrong' : ''}`}>
          <Board
            fen={fen}
            orientation={orientation}
            onMove={onMove}
            onPromotion={onPromotion}
            disabled={solved || wrong || busy}
            lastMove={lastMove}
            showLegal={false}
            boardColor={theme}
            arrows={arrow}
            markers={markers}
          />
        </div>

        <div className="puzzle-status">
          <Badge tone={solved ? 'green' : wrong ? 'red' : 'blue'}>
            {solved ? (
              <>
                <Trophy size={14} /> Solved
              </>
            ) : wrong ? (
              <>Not the winning move</>
            ) : (
              <>
                Move {completed} of {solverMoves}
              </>
            )}
          </Badge>
          {busy && <Badge tone="amber">Opponent replies…</Badge>}
          {hint && !solved && <Badge tone="amber">Hint {Math.min(hintIndex, solverMoves)} of {solverMoves}</Badge>}
        </div>

        {(solved || wrong) && (
          <div className={`puzzle-feedback ${solved ? 'is-success' : 'is-error'}`} role="status" aria-live="polite">
            {solved ? (
              <>
                <span className="puzzle-feedback-icon" aria-hidden="true">
                  <Check size={20} />
                </span>
                <div className="puzzle-feedback-text">
                  <strong>Solved!</strong>
                  <p>
                    {puzzle.title} · {puzzle.rating} · progress saved locally.
                  </p>
                </div>
                <div className="puzzle-feedback-actions">
                  <Button variant="green" size="sm" onClick={onNext}>
                    Next puzzle <ArrowRight size={14} />
                  </Button>
                  <Button variant="ghost" size="sm" onClick={onBack}>
                    Library
                  </Button>
                </div>
              </>
            ) : (
              <>
                <span className="puzzle-feedback-icon" aria-hidden="true">
                  <AlertTriangle size={20} />
                </span>
                <div className="puzzle-feedback-text">
                  <strong>Not the winning move</strong>
                  <p>
                    {lastAttempt ? `You played ${lastAttempt}. ` : ''}
                    Try {expected ?? 'the position again'}.
                    {hint ? ' Your hint is below.' : ' Use Hint for a nudge.'}
                  </p>
                </div>
                <div className="puzzle-feedback-actions">
                  <Button variant="soft" size="sm" onClick={onRetry}>
                    Try again
                  </Button>
                  <Button variant="ghost" size="sm" onClick={onReset}>
                    Reset
                  </Button>
                </div>
              </>
            )}
          </div>
        )}

        {showHint && (
          <div className="puzzle-hint" role="status">
            <Lightbulb size={16} aria-hidden="true" />
            <div className="puzzle-hint-text">
              {androidHintStages ? (
                <>
                  <strong>Hint {hintStage} of {solverMoves}</strong>
                  {hintIndex === 1 && <p>{puzzle.hint}</p>}
                  {showKeyTarget && hintMove && (
                    <p className="puzzle-hint-move">
                      Key target: <strong>{hintMove.from} → {hintMove.to}</strong>
                    </p>
                  )}
                  {showRecommendedMove && expected && (
                    <p className="puzzle-hint-move">
                      Recommended move: <strong>{expected}</strong>
                    </p>
                  )}
                  {hintIndex >= 2 && hintMove && expected && hintIndex < 3 && (
                    <p className="muted small">
                      Use the highlighted target, then try the move. The next hint reveals the full recommended move.
                    </p>
                  )}
                  {hintIndex >= 3 && expected && (
                    <p className="muted small">
                      Play the recommended move, then continue the solution. Progress is saved locally.
                    </p>
                  )}
                </>
              ) : (
                <>
                  <strong>
                    Hint {Math.min(hintIndex, solverMoves)} of {solverMoves}
                  </strong>
                  <p>{puzzle.hint}</p>
                  {hintMove && expected && (
                    <p className="puzzle-hint-move">
                      Play <strong>{expected}</strong> from {hintMove.from} to {hintMove.to}.
                    </p>
                  )}
                  {hintIndex > 1 && (
                    <ol className="puzzle-hint-list">
                      {Array.from(
                        {
                          length: Math.min(
                            hintIndex,
                            Math.max(0, puzzle.solution.length - fullLine.length),
                          ),
                        },
                        (_, index) => (
                          <li key={index}>{puzzle.solution[fullLine.length + index] ?? '—'}</li>
                        ),
                      )}
                    </ol>
                  )}
                </>
              )}
            </div>
          </div>
        )}
      </div>

      <aside className="puzzle-side">
        <div className="puzzle-panel">
          <div className="puzzle-panel-head">
            <div>
              <h3>{puzzle.title}</h3>
              <p className="muted small">
                {categoryLabel(puzzle.category)} · {levelLabel(puzzle.level)} · {puzzleTheme(puzzle)}
              </p>
            </div>
            <div className="puzzle-panel-badges">
              {solved && <Badge tone="green">Solved</Badge>}
              <button
                type="button"
                className={`puzzle-favorite-button${favorite ? ' is-favorite' : ''}`}
                onClick={onToggleFavorite}
                aria-label={favorite ? 'Remove from favorites' : 'Add to favorites'}
                aria-pressed={favorite}
                title={favorite ? 'Remove from favorites' : 'Add to favorites'}
              >
                <Star size={16} fill={favorite ? 'currentColor' : 'none'} />
              </button>
            </div>
          </div>

          <div className="move-list compact">
            {fullLine.length === 0 ? (
              <span className="muted small">Make the first move on the board.</span>
            ) : (
              fullLine.map((san, index) => (
                <span
                  key={`${index}-${san}`}
                  className={`move-san ${index % 2 === 0 ? 'done' : 'opponent'}`}
                >
                  {index % 2 === 0 ? `${index / 2 + 1}. ` : '...'}
                  {san}
                </span>
              ))
            )}
          </div>

          <div className="puzzle-progress">
            <div className="puzzle-progress-head">
              <span>
                Move {completed} of {solverMoves}
              </span>
              <span className="muted small">
                {solvedInFilter}/{filterTotal} solved in filter
              </span>
            </div>
            <div
              className="puzzle-progress-track"
              role="progressbar"
              aria-valuemin={0}
              aria-valuemax={solverMoves}
              aria-valuenow={completed}
              aria-label="Puzzle progress"
            >
              <span style={{ width: `${progress}%` }} />
            </div>
          </div>

          <div className="puzzle-actions">
            <Button variant="soft" size="sm" onClick={onHint} disabled={solved || busy || hintComplete}>
              <Lightbulb size={15} /> {hint && !hintComplete ? `Hint ${Math.min(hintIndex, solverMoves)}` : 'Hint'}
            </Button>
            <Button variant="ghost" size="sm" onClick={onReset} disabled={solved || busy}>
              <RotateCcw size={15} /> Reset
            </Button>
            <Button variant="ghost" size="sm" onClick={onPrevious} disabled={busy || filterTotal <= 1}>
              <ArrowLeft size={15} /> Previous
            </Button>
            <Button variant="primary" size="sm" onClick={onNext} disabled={busy || filterTotal <= 1}>
              Next <ArrowRight size={14} />
            </Button>
          </div>

          <details className="puzzle-details">
            <summary>Explanation &amp; full line</summary>
            <p className="small">{puzzle.explanation}</p>
            <p className="muted small">Full line: {puzzle.solution.join(' ')}</p>
            {solved && (
              <div className="success-box">
                <strong>Correct!</strong>
                <p className="muted small">Progress has been saved locally.</p>
              </div>
            )}
          </details>

          <div className="puzzle-stats">
            <span>
              Accuracy <strong>{accuracy}%</strong>
            </span>
            <span>
              Streak <strong>{streak}</strong> <span className="muted">(best {bestStreak})</span>
            </span>
            <span>
              Solved <strong>{solvedTotal}</strong>
            </span>
          </div>
        </div>
      </aside>

      {androidExperience && (
        <>
          <div className="puzzle-android-toolbar" role="group" aria-label="Puzzle actions">
            <Button onClick={() => setPuzzleMenuOpen(true)}>
              <MoreHorizontal size={17} aria-hidden="true" />
              Options
            </Button>
            <Button variant="soft" onClick={() => setConfirmAbort(true)}>
              <X size={17} aria-hidden="true" />
              Abort
            </Button>
            <Button variant="soft" onClick={onHint} disabled={solved || busy || hintComplete}>
              <Lightbulb size={17} aria-hidden="true" />
              Hint
            </Button>
            <Button
              variant="soft"
              onClick={onUndo}
              disabled={solved || busy || !onUndo || canUndo === false}
            >
              <Undo2 size={17} aria-hidden="true" />
              Undo
            </Button>
          </div>

          <Modal
            open={puzzleMenuOpen}
            onClose={() => setPuzzleMenuOpen(false)}
            title="Puzzle options"
            description="Change puzzle or board view."
            size="sm"
            footer={
              <Button variant="ghost" onClick={() => setPuzzleMenuOpen(false)}>
                Close
              </Button>
            }
          >
            <div className="puzzle-menu-list">
              <button type="button" onClick={() => { setPuzzleMenuOpen(false); onReset(); }}>
                <RotateCcw size={16} aria-hidden="true" /> Reset
              </button>
              <button type="button" onClick={() => { setPuzzleMenuOpen(false); onPrevious(); }}>
                <ArrowLeft size={16} aria-hidden="true" /> Previous
              </button>
              <button type="button" onClick={() => { setPuzzleMenuOpen(false); onNext(); }}>
                <ArrowRight size={16} aria-hidden="true" /> Next
              </button>
              <button type="button" onClick={() => { setPuzzleMenuOpen(false); onFlip(); }}>
                <FlipHorizontal2 size={16} aria-hidden="true" /> Flip board
              </button>
            </div>
          </Modal>

          <ConfirmDialog
            open={confirmAbort}
            onClose={() => setConfirmAbort(false)}
            onConfirm={() => {
              setConfirmAbort(false);
              (onExit ?? onBack)();
            }}
            title="Abort this puzzle?"
            message="The current attempt will be abandoned. Solved progress is saved locally."
            confirmLabel="Abort puzzle"
            danger
          />
        </>
      )}

      {androidExperience && solved && (
        <div
          className="puzzle-complete-overlay"
          role="dialog"
          aria-modal="true"
          aria-label="Puzzle completed"
        >
          <div className="puzzle-complete-card">
            <span className="puzzle-complete-icon" aria-hidden="true">
              <Trophy size={28} />
            </span>
            <p className="puzzle-complete-kicker">Puzzle complete</p>
            <h2>{puzzle.title}</h2>
            <p>
              {puzzle.rating} · {completed}/{solverMoves} moves · progress saved locally.
            </p>
            <div className="puzzle-complete-actions">
              <Button variant="green" onClick={onNext}>
                Next puzzle <ArrowRight size={16} />
              </Button>
              {onExit && (
                <Button variant="ghost" onClick={onExit}>
                  Puzzle home
                </Button>
              )}
              <Button variant="ghost" onClick={onBack}>
                Library
              </Button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}