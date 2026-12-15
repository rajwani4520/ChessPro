import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Chess } from 'chess.js';
import {
  Download,
  Play,
  Save,
  Trash2,
  X,
  FlipHorizontal2,
  Eye,
  ArrowLeft,
  ArrowRight,
  Sparkles,
  RotateCcw,
  ChevronDown,
} from 'lucide-react';
import type { AnalyzedMove, GameRecord, MoveClass, Review } from '../types';
import type { ChessArrow } from '../components/ArrowOverlay';
import type { BoardMarker } from '../components/Board';
import { useApp } from '../core/store';
import { ChessEngine, createEngine } from '../core/engine';
import type { EngineInfo } from '../core/analysis';
import { buildAnalyzedMoves, infoFromLine, infoFromLines } from '../core/analysis';
import { buildPgn } from '../core/format';
import { PERFORMANCE_PRESETS } from '../core/settings';
import { EvalGraph } from '../components/EvalGraph';
import { Board } from '../components/Board';
import { Button, Card, Badge, EmptyState } from '../components/UI';
import { playSfx } from '../core/sound';
import {
  BEST_CLASSES,
  CLASSIFICATION_ORDER,
  buildBasePositions,
  positionInfosFromMoves,
  accuracyBySide,
  bestMovePly,
  buildPlayout,
  classificationMeta,
  classificationSymbol,
  explainMove,
  formatEval,
  isMistakeClass,
  keyMoments,
  materialDelta,
  nextMistakePly,
  buildMoveSpotlight,
  planBoardAnnotations,
  type EngineEval,
  type PlayoutMove,
  type ViewPosition,
} from '../core/review';

import '../components/ReviewSpotlight.css';

const START_FEN = 'rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQkq - 0 1';

function fenFromMoves(moves: string[], ply: number): string {
  const chess = new Chess();
  for (let i = 0; i < Math.min(ply, moves.length); i++) chess.move(moves[i]);
  return chess.fen();
}

function download(filename: string, text: string) {
  const blob = new Blob([text], { type: 'text/plain;charset=utf-8' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  a.click();
  URL.revokeObjectURL(url);
}

function variationViewPosition(base: ViewPosition, variation: PlayoutMove[], step: number): ViewPosition {
  const move = variation[step - 1];
  const before: EngineInfo =
    step === 1
      ? base.beforeInfo ?? { cp: 0, mate: null, pv: [], best: move.san, alternatives: [] }
      : {
          cp: variation[step - 2].evalAfter,
          mate: variation[step - 2].mateAfter,
          pv: variation.slice(step - 1).map((item) => item.san),
          best: variation[step - 1].san,
          alternatives: [],
        };
  const after: EngineInfo = {
    cp: move.evalAfter,
    mate: move.mateAfter,
    pv: variation.slice(step).map((item) => item.san),
    best: move.bestSan,
    alternatives: [],
  };
  const synthetic: AnalyzedMove = {
    ply: base.ply + step,
    san: move.san,
    fenBefore: move.fenBefore,
    evalBefore: before.cp,
    evalAfter: after.cp,
    bestSan: move.san,
    pv: before.pv,
    classification: 'best',
    note: 'Engine variation move.',
    from: move.from,
    to: move.to,
    isCheck: move.isCheck,
    isCheckmate: move.isCheckmate,
    mateBefore: before.mate,
    mateAfter: after.mate,
    materialDelta: move.materialDelta,
    engineData: true,
  };
  return {
    key: `var-${base.ply}-${step}`,
    fen: move.fenAfter,
    lastMove: { from: move.from, to: move.to },
    ply: base.ply,
    san: move.san,
    classification: 'best',
    isVariation: true,
    playedMove: synthetic,
    beforeFen: move.fenBefore,
    beforeInfo: before,
    afterInfo: after,
  };
}

type VariationState = { moves: PlayoutMove[]; index: number; basePly: number };

type VariationPlayer = {
  variation: VariationState | null;
  playing: boolean;
  currentMove: PlayoutMove | null;
  build: () => Promise<void>;
  step: () => void;
  jump: (index: number) => void;
  play: () => void;
  pause: () => void;
  stop: () => void;
};

/**
 * Play-out controller. The line comes from the engine analysis of the current
 * position; every position in the played-out line is re-analyzed so the
 * evaluations shown are real, not copied from the main game.
 */
function useVariationPlayer(opts: {
  basePly: number;
  line: string[];
  lineKey: string;
  startFen: string;
  analyze: (fen: string) => Promise<EngineEval>;
  enabled: boolean;
}): VariationPlayer {
  const [variation, setVariation] = useState<VariationState | null>(null);
  const [playing, setPlaying] = useState(false);
  const { basePly, line, lineKey, startFen, analyze, enabled } = opts;

  const build = useCallback(async () => {
    if (!enabled || line.length === 0) return;
    const moves = await buildPlayout({ startFen, line, startPly: basePly, analyze, maxMoves: 12 });
    setVariation({ moves, index: 0, basePly });
    setPlaying(false);
  }, [analyze, basePly, enabled, line, lineKey, startFen]);

  useEffect(() => {
    setVariation(null);
    setPlaying(false);
  }, [basePly, lineKey, startFen]);

  useEffect(() => {
    if (!playing) return;
    if (!variation || variation.index >= variation.moves.length) {
      setPlaying(false);
      return;
    }
    const timer = window.setTimeout(() => {
      setVariation((prev) => (prev && prev.index < prev.moves.length ? { ...prev, index: prev.index + 1 } : prev));
    }, 750);
    return () => window.clearTimeout(timer);
  }, [playing, variation]);

  const step = useCallback(() => {
    setVariation((prev) => (prev && prev.index < prev.moves.length ? { ...prev, index: prev.index + 1 } : prev));
  }, []);

  const jump = useCallback((index: number) => {
    setVariation((prev) => (prev ? { ...prev, index: Math.max(0, Math.min(index, prev.moves.length)) } : prev));
  }, []);

  const play = useCallback(() => {
    setVariation((prev) => {
      if (!prev || prev.index >= prev.moves.length) return prev;
      return prev;
    });
    setPlaying(true);
  }, []);

  const pause = useCallback(() => setPlaying(false), []);
  const stop = useCallback(() => {
    setVariation(null);
    setPlaying(false);
  }, []);

  return {
    variation,
    playing,
    currentMove: variation && variation.index > 0 ? variation.moves[variation.index - 1] ?? null : null,
    build,
    step,
    jump,
    play,
    pause,
    stop,
  };
}

function ReviewBoard({
  position,
  orientation,
  showPlayed,
  showBest,
  showAlternative,
  showTactical,
}: {
  position: ViewPosition;
  orientation: 'white' | 'black';
  showPlayed: boolean;
  showBest: boolean;
  showAlternative: boolean;
  showTactical: boolean;
}) {
  const plan = planBoardAnnotations(position, { showPlayed, showBest, showAlternative, showTactical });
  const arrows: ChessArrow[] = plan.arrows.map((arrow) => ({
    from: arrow.from,
    to: arrow.to,
    color: arrow.tone,
    width: arrow.width,
    dash: arrow.dash,
    opacity: arrow.opacity,
  }));
  const markers: BoardMarker[] = plan.markers;

  return <Board fen={position.fen} lastMove={position.lastMove} orientation={orientation} disabled showLegal={false} arrows={arrows} markers={markers} />;
}

function MoveCell({
  move,
  active,
  onClick,
  showEngineBest,
}: {
  move: AnalyzedMove | undefined;
  active: boolean;
  onClick: () => void;
  showEngineBest: boolean;
}) {
  if (!move) return <span className="move-cell empty" aria-hidden="true" />;
  const meta = classificationMeta(move.classification);
  return (
    <button
      type="button"
      className={`move-cell ${move.classification} ${active ? 'active' : ''}`}
      onClick={onClick}
      aria-pressed={active}
      title={`${meta.label} — ${move.note ?? ''}`}
    >
      <span className="move-san">{move.san}</span>
      {meta.symbol && <span className={`class-symbol ${move.classification}`}>{meta.symbol}</span>}
      {showEngineBest && move.bestSan !== move.san && (
        <span className="engine-best" title={`Engine best move: ${move.bestSan}`}>
          best {move.bestSan}
        </span>
      )}
    </button>
  );
}

function MoveList({
  moves,
  currentPly,
  onSelect,
  showEngineBest,
}: {
  moves: AnalyzedMove[];
  currentPly: number;
  onSelect: (ply: number) => void;
  showEngineBest: boolean;
}) {
  if (moves.length === 0) return <p className="muted">No moves analyzed yet.</p>;
  const rows: { num: number; white?: AnalyzedMove; black?: AnalyzedMove }[] = [];
  for (let i = 0; i < moves.length; i += 2) rows.push({ num: i / 2 + 1, white: moves[i], black: moves[i + 1] });
  return (
    <div className="review-move-list" aria-label="Move list">
      {rows.map((row) => (
        <div className="review-move-row" key={row.num}>
          <span className="review-move-num">{row.num}.</span>
          <MoveCell
            move={row.white}
            active={currentPly === row.white?.ply}
            onClick={() => row.white && onSelect(row.white.ply)}
            showEngineBest={showEngineBest}
          />
          <MoveCell
            move={row.black}
            active={currentPly === row.black?.ply}
            onClick={() => row.black && onSelect(row.black.ply)}
            showEngineBest={showEngineBest}
          />
        </div>
      ))}
    </div>
  );
}

function StartingPositionPanel({ position }: { position: ViewPosition }) {
  const info = position.afterInfo ?? position.beforeInfo;
  return (
    <Card className="spotlight-card">
      <div className="spotlight-head">
        <div>
          <span className="spotlight-kicker">Position</span>
          <h3>Starting position</h3>
        </div>
        <Badge tone="blue">Move 0</Badge>
      </div>
      {info ? (
        <>
          <div className="spotlight-eval-strip">
            <span>Evaluation</span>
            <strong>{formatEval(info.cp, info.mate)}</strong>
            <span>Best move</span>
            <strong>{info.best || '—'}</strong>
          </div>
          {info.pv.length > 0 && (
            <div className="pv">
              <strong>Engine line</strong>
              <span>{info.pv.slice(0, 10).join(' ') || '—'}</span>
            </div>
          )}
          <p className="muted small">
            Step through the game or click a move in the list to see what you played, the engine&apos;s best move, and why the
            difference matters.
          </p>
        </>
      ) : (
        <p className="muted">Analysis will appear here.</p>
      )}
    </Card>
  );
}

function MoveSpotlightPanel({ position }: { position: ViewPosition }) {
  const move = position.playedMove;
  const [expanded, setExpanded] = useState(false);

  useEffect(() => {
    setExpanded(false);
  }, [position.key]);

  if (!move) return <StartingPositionPanel position={position} />;

  const spot = buildMoveSpotlight(move);
  const meta = classificationMeta(move.classification);
  const noData = move.engineData === false;
  const toggleId = `spotlight-details-${position.key}`;

  return (
    <Card className="spotlight-card">
      <div className="spotlight-head">
        <div>
          <span className="spotlight-kicker">{position.isVariation ? 'Engine line' : 'Move review'}</span>
          <h3>{position.isVariation ? `Variation ${move.ply}` : `Move ${move.ply}`}</h3>
        </div>
        <div className="spotlight-head-badges">
          {position.isVariation && <Badge tone="blue">Engine line</Badge>}
          <Badge tone={meta.tone}>{meta.symbol ? `${meta.symbol} ${meta.label}` : meta.label}</Badge>
        </div>
      </div>

      <div className="spotlight-eval-strip" aria-label="Evaluation change">
        <span>{formatEval(move.evalBefore, move.mateBefore)}</span>
        <span className="spotlight-eval-arrow" aria-hidden="true">
          →
        </span>
        <strong>{formatEval(move.evalAfter, move.mateAfter)}</strong>
        {spot.lossCp > 0 ? (
          <Badge tone="red">−{Math.round(spot.lossCp)} cp</Badge>
        ) : spot.gainCp > 0 ? (
          <Badge tone="green">+{Math.round(spot.gainCp)} cp</Badge>
        ) : (
          <Badge tone="neutral">No eval swing</Badge>
        )}
      </div>

      <ol className="spotlight-rows">
        {spot.rows.map((row) => (
          <li key={row.label} className={`spotlight-row tone-${row.tone}`}>
            <span className="spotlight-label">{row.label}</span>
            <p>{row.text}</p>
          </li>
        ))}
      </ol>

      <p className="spotlight-summary">{spot.summary}</p>

      <button
        type="button"
        className="spotlight-toggle"
        aria-expanded={expanded}
        aria-controls={toggleId}
        onClick={() => setExpanded((value) => !value)}
      >
        {expanded ? 'Show less' : 'Show analysis'}
        <ChevronDown size={14} className={expanded ? 'spotlight-chevron open' : 'spotlight-chevron'} />
      </button>

      {expanded && (
        <div id={toggleId} className="spotlight-details">
          {noData && (
            <div className="notice notice-warn small">
              Engine data was unavailable for this position, so no classification is claimed.
            </div>
          )}
          {spot.details.sacrifice && (
            <div className="sacrifice-box">
              <h4>Brilliant sacrifice / tactical idea</h4>
              <p>{spot.details.sacrifice}</p>
            </div>
          )}
          <div className="spotlight-detail-grid">
            <div>
              <h4>Tactical consequence</h4>
              <p>{spot.details.tacticalConsequence}</p>
            </div>
            <div>
              <h4>Engine line</h4>
              <p>{spot.details.bestLine}</p>
            </div>
            {spot.details.alternatives.length > 0 && (
              <div>
                <h4>Alternatives</h4>
                <p>{spot.details.alternatives.slice(0, 3).join(' / ')}</p>
              </div>
            )}
            {spot.details.materialDelta !== undefined && (
              <div>
                <h4>Material change</h4>
                <p>
                  {spot.details.materialDelta > 0 ? '+' : ''}
                  {spot.details.materialDelta} pawn units
                </p>
              </div>
            )}
          </div>
          <div className="spotlight-full">
            <h4>What you played — full</h4>
            <p>{spot.details.played}</p>
            <h4>Engine recommendation — full</h4>
            <p>{spot.details.recommendation}</p>
            <h4>Why it is better — full</h4>
            <p>{spot.details.whyBetter}</p>
          </div>
        </div>
      )}
    </Card>
  );
}

function ArrowLegend() {
  return (
    <>
      <div className="arrow-legend" aria-label="Arrow legend">
        <span>
          <i className="legend-swatch best" /> Engine best · thick green
        </span>
        <span>
          <i className="legend-swatch alternative" /> Alternative · dashed blue
        </span>
        <span>
          <i className="legend-swatch mistake" /> Played mistake · red
        </span>
        <span>
          <i className="legend-swatch tactical" /> Tactical played move · amber dashed
        </span>
        <span>
          <i className="legend-swatch played" /> Played move · thin gray
        </span>
      </div>
      <div className="marker-legend" aria-label="Marker legend">
        <span>
          <i className="marker-dot best" /> Best origin
        </span>
        <span>
          <i className="marker-dot alternative" /> Alternative origin
        </span>
        <span>
          <i className="marker-dot mistake" /> Mistake origin
        </span>
        <span>
          <i className="marker-dot tactical" /> Tactical origin
        </span>
        <span>
          <i className="marker-dot played" /> Played origin
        </span>
        <span className="marker-note">Markers sit on the square where the choice was made.</span>
      </div>
    </>
  );
}

function PlayoutPanel({
  player,
  canBuild,
  disabledReason,
}: {
  player: VariationPlayer;
  canBuild: boolean;
  disabledReason: string | null;
}) {
  const { variation, playing, currentMove, build, step, jump, play, pause, stop } = player;
  return (
    <Card>
      <h3>Play out variation</h3>
      {!variation ? (
        <>
          <p className="muted small">
            Plays Stockfish’s top continuation from the current position, re-analyzing each position. The line is
            separate from the game and never overwrites it.
          </p>
          <Button variant="green" size="sm" onClick={() => void build()} disabled={!canBuild}>
            <Play size={14} /> Play out variation
          </Button>
          {!canBuild && <p className="muted small">{disabledReason}</p>}
        </>
      ) : (
        <>
          <div className="playout-status">
            <Badge tone={playing ? 'green' : 'blue'}>{playing ? 'Playing' : `Variation ${variation.index}/${variation.moves.length}`}</Badge>
            <span className="muted small">From move {variation.basePly + 1}</span>
            {currentMove && <Badge tone="neutral">{currentMove.san}</Badge>}
          </div>
          <div className="playout-list">
            {variation.moves.map((move, index) => (
              <button
                key={move.ply}
                type="button"
                className={`playout-row ${index < variation.index ? 'done' : ''} ${index === variation.index - 1 ? 'current' : ''}`}
                onClick={() => jump(index + 1)}
              >
                <span className="playout-ply">{move.ply}.</span>
                <span className="move-san">{move.san}</span>
                <span className="muted small">{formatEval(move.evalAfter, move.mateAfter)}</span>
                <span className="muted small">best {move.bestSan}</span>
              </button>
            ))}
          </div>
          <div className="row playout-controls">
            <Button size="sm" variant="soft" onClick={playing ? pause : play}>
              {playing ? 'Pause' : 'Play'}
            </Button>
            <Button size="sm" variant="ghost" onClick={step} disabled={variation.index >= variation.moves.length}>
              Step
            </Button>
            <Button size="sm" variant="ghost" onClick={() => jump(0)} disabled={variation.index === 0}>
              <RotateCcw size={14} /> Restart
            </Button>
            <Button size="sm" variant="ghost" onClick={stop}>
              Stop
            </Button>
          </div>
        </>
      )}
    </Card>
  );
}

function SummaryCard({
  moves,
  accuracy,
  onJump,
}: {
  moves: AnalyzedMove[];
  accuracy: { white: number; black: number; overall: number };
  onJump: (ply: number) => void;
}) {
  const counts = useMemo(() => {
    const result: Record<string, number> = {};
    for (const move of moves) result[move.classification] = (result[move.classification] ?? 0) + 1;
    return result;
  }, [moves]);
  const moments = useMemo(() => keyMoments(moves, 8), [moves]);
  const mistakes = useMemo(() => moves.filter((move) => isMistakeClass(move.classification)), [moves]);
  const bestMoves = useMemo(
    () => moves.filter((move) => BEST_CLASSES.includes(move.classification)),
    [moves],
  );

  return (
    <Card className="review-summary-card">
      <h2>Review summary</h2>
      <div className="review-summary">
        <div>
          <span>White accuracy</span>
          <strong>{Math.round(accuracy.white)}%</strong>
        </div>
        <div>
          <span>Black accuracy</span>
          <strong>{Math.round(accuracy.black)}%</strong>
        </div>
        <div>
          <span>Overall accuracy</span>
          <strong>{Math.round(accuracy.overall)}%</strong>
        </div>
        <div>
          <span>Moves</span>
          <strong>{moves.length}</strong>
        </div>
        <div>
          <span>Mistakes &amp; misses</span>
          <strong>{mistakes.length}</strong>
        </div>
        <div>
          <span>Best moves</span>
          <strong>{bestMoves.length}</strong>
        </div>
      </div>

      <div className="class-legend">
        {CLASSIFICATION_ORDER.filter((classification) => (counts[classification] ?? 0) > 0).map((classification) => (
          <span key={classification} className={`class-chip ${classification}`}>
            <b>{classificationSymbol(classification)}</b>
            {classificationMeta(classification).label}
            <i>{counts[classification]}</i>
          </span>
        ))}
      </div>

      <div className="review-summary-lists">
        <div>
          <h4>Key moments</h4>
          {moments.length === 0 ? (
            <p className="muted small">No key moments in this game.</p>
          ) : (
            <ul>
              {moments.map((moment) => (
                <li key={moment.ply}>
                  <button type="button" className="moment-row" onClick={() => onJump(moment.ply)}>
                    <strong>{moment.title}</strong>
                    <span className="muted small">{moment.detail}</span>
                  </button>
                </li>
              ))}
            </ul>
          )}
        </div>
        <div>
          <h4>Mistakes &amp; misses</h4>
          {mistakes.length === 0 ? (
            <p className="muted small">No inaccuracies, mistakes, misses or blunders.</p>
          ) : (
            <ul>
              {mistakes.slice(0, 6).map((move) => (
                <li key={move.ply}>
                  <button type="button" className="moment-row" onClick={() => onJump(move.ply)}>
                    <strong>{move.san}</strong>{' '}
                    <Badge tone={classificationMeta(move.classification).tone}>
                      {classificationSymbol(move.classification)
                        ? `${classificationSymbol(move.classification)} ${classificationMeta(move.classification).label}`
                        : classificationMeta(move.classification).label}
                    </Badge>
                    <span className="muted small">{move.note}</span>
                  </button>
                </li>
              ))}
            </ul>
          )}
        </div>
        <div>
          <h4>Best moves &amp; suggestions</h4>
          {bestMoves.length === 0 ? (
            <p className="muted small">No particularly notable best moves in this game.</p>
          ) : (
            <ul>
              {bestMoves.slice(0, 6).map((move) => (
                <li key={move.ply}>
                  <button type="button" className="moment-row" onClick={() => onJump(move.ply)}>
                    <strong>{move.san}</strong>{' '}
                    <Badge tone={classificationMeta(move.classification).tone}>
                      {classificationSymbol(move.classification)
                        ? `${classificationSymbol(move.classification)} ${classificationMeta(move.classification).label}`
                        : classificationMeta(move.classification).label}
                    </Badge>
                    <span className="muted small">{move.note}</span>
                  </button>
                </li>
              ))}
            </ul>
          )}
        </div>
      </div>
    </Card>
  );
}

function useEngine(settings: { engineThreads: number; engineHashMb: number }) {
  const engineRef = useRef<ChessEngine | null>(null);
  useEffect(() => {
    const engine = createEngine();
    engineRef.current = engine;
    engine
      .init()
      .then(() => engine.configure({ threads: settings.engineThreads, hashMb: settings.engineHashMb }))
      .catch(() => undefined);
    return () => {
      engine.dispose();
      engineRef.current = null;
    };
  }, [settings.engineThreads, settings.engineHashMb]);
  return engineRef;
}

function analyzeWith(engineRef: React.MutableRefObject<ChessEngine | null>, depth: number) {
  return async (fen: string): Promise<EngineEval> => {
    const engine = engineRef.current;
    if (!engine) return { cp: 0, mate: null, best: '' };
    try {
      await engine.init();
      const line = await engine.analyze(fen, { depth: Math.min(depth, 14), movetime: 400 });
      const info = line ? infoFromLine(fen, line) : null;
      return { cp: info?.cp ?? 0, mate: info?.mate ?? null, best: info?.best ?? '' };
    } catch {
      return { cp: 0, mate: null, best: '' };
    }
  };
}

function ReviewGameplay({
  title,
  subtitle,
  moves,
  positionInfos,
  enablePlayout,
  saveButton,
  onBack,
  onDelete,
}: {
  title: string;
  subtitle: string;
  moves: AnalyzedMove[];
  positionInfos: (EngineInfo | null)[];
  enablePlayout: boolean;
  saveButton?: React.ReactNode;
  onBack: () => void;
  onDelete?: () => void;
}) {
  const { settings } = useApp();
  const engineRef = useEngine(settings);
  const [currentPly, setCurrentPly] = useState(moves.length);
  const [orientation, setOrientation] = useState<'white' | 'black'>(settings.boardOrientation);
  const [showPlayed, setShowPlayed] = useState(true);
  const [showBest, setShowBest] = useState(true);
  const [showAlternative, setShowAlternative] = useState(true);
  const [showTactical, setShowTactical] = useState(true);
  const [showEngineBest, setShowEngineBest] = useState(true);

  const basePositions = useMemo(() => buildBasePositions(moves, positionInfos), [moves, positionInfos]);
  const analyze = useMemo(() => analyzeWith(engineRef, settings.analysisDepth), [engineRef, settings.analysisDepth]);

  const lineKey = (positionInfos[currentPly]?.pv ?? []).join(' ');
  const variation = useVariationPlayer({
    basePly: currentPly,
    line: positionInfos[currentPly]?.pv ?? [],
    lineKey,
    startFen: fenFromMoves(moves.map((move) => move.san), currentPly),
    analyze,
    enabled: enablePlayout && currentPly < moves.length,
  });

  const currentPosition = useMemo(() => {
    if (variation.variation && variation.variation.index > 0) {
      const base = basePositions[Math.min(variation.variation.basePly, basePositions.length - 1)] ?? basePositions[0];
      return variationViewPosition(base, variation.variation.moves, variation.variation.index);
    }
    return basePositions[Math.min(currentPly, basePositions.length - 1)] ?? basePositions[0];
  }, [variation.variation, currentPly, basePositions]);

  const goTo = useCallback(
    (ply: number) => {
      const max = moves.length;
      setCurrentPly(Math.max(0, Math.min(max, ply)));
    },
    [moves.length],
  );

  const nextMistake = useMemo(() => nextMistakePly(moves, currentPly, 1), [moves, currentPly]);
  const previousMistake = useMemo(() => nextMistakePly(moves, currentPly, -1), [moves, currentPly]);
  const bestPly = useMemo(() => bestMovePly(moves), [moves]);

  const graph = useMemo(
    () => [
      ...(positionInfos[0] ? [{ cp: positionInfos[0]!.cp, mate: positionInfos[0]!.mate, ply: 0 }] : []),
      ...moves.map((move) => ({ cp: move.evalAfter, mate: move.mateAfter ?? null, ply: move.ply })),
    ],
    [moves, positionInfos],
  );

  const accuracy = useMemo(() => accuracyBySide(moves), [moves]);

  return (
    <div className="page">
      <header className="page-head">
        <div>
          <h1>{title}</h1>
          <p className="muted">{subtitle}</p>
        </div>
        <div className="row">
          {saveButton}
          {onDelete && (
            <Button variant="danger" onClick={onDelete}>
              <Trash2 size={16} /> Delete
            </Button>
          )}
          <Button variant="ghost" onClick={onBack}>
            <X size={16} /> Back
          </Button>
        </div>
      </header>

      <SummaryCard moves={moves} accuracy={accuracy} onJump={goTo} />

      <div className="review-layout">
        <div className="review-board-col">
          <div className="review-meta">
            <Badge tone="blue">Accuracy {Math.round(accuracy.overall)}%</Badge>
            <Badge tone="neutral">Depth {settings.analysisDepth}</Badge>
            <Badge tone="neutral">{moves.length} moves</Badge>
          </div>
          <div className="review-toolbar">
            <div className="arrow-toggle-row">
              <Button size="sm" variant={showPlayed ? 'soft' : 'ghost'} onClick={() => setShowPlayed((v) => !v)}>
                <Eye size={14} /> Played
              </Button>
              <Button size="sm" variant={showBest ? 'soft' : 'ghost'} onClick={() => setShowBest((v) => !v)}>
                <Eye size={14} /> Best
              </Button>
              <Button size="sm" variant={showAlternative ? 'soft' : 'ghost'} onClick={() => setShowAlternative((v) => !v)}>
                <Eye size={14} /> Alternative
              </Button>
              <Button size="sm" variant={showTactical ? 'soft' : 'ghost'} onClick={() => setShowTactical((v) => !v)}>
                <Eye size={14} /> Tactical
              </Button>
              <Button size="sm" variant={showEngineBest ? 'soft' : 'ghost'} onClick={() => setShowEngineBest((v) => !v)}>
                Engine tags
              </Button>
            </div>
            <Button
              size="sm"
              variant="ghost"
              onClick={() => setOrientation((value) => (value === 'white' ? 'black' : 'white'))}
            >
              <FlipHorizontal2 size={15} /> Flip
            </Button>
          </div>

          <ReviewBoard
            position={currentPosition}
            orientation={orientation}
            showPlayed={showPlayed}
            showBest={showBest}
            showAlternative={showAlternative}
            showTactical={showTactical}
          />

          <ArrowLegend />

          <div className="review-nav">
            <Button size="sm" variant="ghost" onClick={() => goTo(0)} disabled={currentPly === 0}>
              Start
            </Button>
            <Button size="sm" variant="ghost" onClick={() => goTo(currentPly - 1)} disabled={currentPly === 0}>
              <ArrowLeft size={15} /> Previous
            </Button>
            <Button size="sm" variant="ghost" onClick={() => goTo(currentPly + 1)} disabled={currentPly >= moves.length}>
              Next <ArrowRight size={15} />
            </Button>
            <Button size="sm" variant="ghost" onClick={() => goTo(moves.length)} disabled={currentPly >= moves.length}>
              End
            </Button>
            <Button size="sm" variant="soft" onClick={() => goTo(nextMistake)} disabled={nextMistake === -1}>
              Next mistake
            </Button>
            <Button size="sm" variant="soft" onClick={() => goTo(previousMistake)} disabled={previousMistake === -1}>
              Prev mistake
            </Button>
            <Button size="sm" variant="green" onClick={() => goTo(bestPly)} disabled={bestPly === -1}>
              <Sparkles size={15} /> Best move
            </Button>
          </div>
          {moves.length === 0 && <p className="muted small">No moves to review.</p>}
        </div>

        <aside className="review-side">
          <MoveSpotlightPanel position={currentPosition} />
          <Card>
            <h3>Evaluation graph</h3>
            <EvalGraph data={graph} height={180} />
            <p className="muted small">
              White-positive values from the starting position through every played move. Mate positions are pinned to
              the graph edges.
            </p>
          </Card>
          {enablePlayout && (
            <PlayoutPanel
              player={variation}
              canBuild={currentPly < moves.length && (positionInfos[currentPly]?.pv?.length ?? 0) > 0}
              disabledReason={
                currentPly >= moves.length
                  ? 'The game is finished; start or step back to play out a variation.'
                  : 'No engine line is available for this position.'
              }
            />
          )}
        </aside>
      </div>

      <Card className="review-moves-card">
        <div className="dash-head">
          <div>
            <h3>Move-by-move</h3>
            <Badge tone="neutral">{moves.length} moves</Badge>
          </div>
          <div className="row">
            <Button size="sm" variant="ghost" onClick={() => goTo(0)} disabled={currentPly === 0}>
              Start
            </Button>
            <Button size="sm" variant="ghost" onClick={() => goTo(currentPly - 1)} disabled={currentPly === 0}>
              <ArrowLeft size={15} /> Previous
            </Button>
            <Button size="sm" variant="ghost" onClick={() => goTo(currentPly + 1)} disabled={currentPly >= moves.length}>
              Next <ArrowRight size={15} />
            </Button>
            <Button size="sm" variant="ghost" onClick={() => goTo(moves.length)} disabled={currentPly >= moves.length}>
              End
            </Button>
          </div>
        </div>
        <MoveList moves={moves} currentPly={currentPly} onSelect={goTo} showEngineBest={showEngineBest} />
        <p className="muted small move-list-hint">
          Symbols: Brilliant !! · Great ! · Best ★ · Excellent ✓ · Inaccuracy ?! · Mistake ? · Blunder ?? · Good/Miss
          have no symbol. Blue “best …” tags show the engine’s top choice when it differs from the played move.
        </p>
      </Card>
    </div>
  );
}

export default function Review() {
  const {
    reviewGame,
    reviews,
    history,
    addReview,
    replaceReview,
    deleteReview,
    clearReviewGame,
    navigate,
    settings,
  } = useApp();

  const [target, setTarget] = useState<GameRecord | null>(reviewGame);
  const [view, setView] = useState<Review | null>(null);
  const [analysis, setAnalysis] = useState<AnalyzedMove[] | null>(null);
  const [positionInfos, setPositionInfos] = useState<(EngineInfo | null)[]>([]);
  const [progress, setProgress] = useState(0);
  const [saved, setSaved] = useState<Review | null>(null);
  const [error, setError] = useState<string | null>(null);
  const engineRef = useEngine(settings);

  useEffect(() => {
    setTarget(reviewGame);
    setView(null);
    setSaved(null);
    setAnalysis(null);
    setPositionInfos([]);
    setProgress(0);
    setError(null);
  }, [reviewGame]);

  useEffect(() => {
    if (!target) {
      setAnalysis(null);
      setPositionInfos([]);
      return;
    }
    let active = true;
    setAnalysis(null);
    setPositionInfos([]);
    setProgress(0);
    setError(null);
    void (async () => {
      const engine = engineRef.current;
      if (!engine) return;
      try {
        await engine.init();
        await engine.configure({ threads: settings.engineThreads, hashMb: settings.engineHashMb });
      } catch {
        // The per-position analyses will surface a clearer error if this fails.
      }
      const depth = Math.min(settings.analysisDepth, PERFORMANCE_PRESETS[settings.performanceProfile].engineDepthCap);
      const multipv = Math.max(2, settings.analysisLines);
      const chess = new Chess();
      const infos: (EngineInfo | null)[] = [];
      const alternatives: string[][] = [];
      const alternativeEvals: number[][] = [];
      for (let i = 0; i < target.moves.length; i++) {
        if (!active) return;
        const fen = chess.fen();
        let lines = await engine.analyzeLines(fen, { depth, movetime: 900 }, multipv);
        if (lines.length === 0) {
          const single = await engine.analyze(fen, { depth, movetime: 900 });
          lines = single ? [single] : [];
        }
        const info = infoFromLines(lines, fen);
        infos.push(info);
        alternatives.push(info?.alternatives ?? []);
        alternativeEvals.push(info?.alternativeEvals ?? []);
        chess.move(target.moves[i]);
        setProgress(Math.round(((i + 1) / target.moves.length) * 100));
      }
      const finalFen = chess.fen();
      const finalLines = await engine.analyzeLines(finalFen, { depth, movetime: 900 }, 1);
      const finalInfo = finalLines[0] ? infoFromLine(finalFen, finalLines[0]) : null;
      if (!active) return;
      setPositionInfos([...infos, finalInfo]);
      setAnalysis(
        buildAnalyzedMoves({
          moves: target.moves,
          infos,
          final: finalInfo,
          alternatives,
          alternativeEvals,
        }),
      );
    })().catch((caught) => {
      if (active) setError(caught?.message ?? 'Analysis failed.');
    });
    return () => {
      active = false;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [target?.id, settings.analysisDepth, settings.analysisLines, settings.performanceProfile, settings.engineThreads, settings.engineHashMb]);

  function save() {
    if (!target || !analysis) return;
    const existing = reviews.find((review) => review.gameId === target.id);
    const review: Review = {
      id: existing?.id ?? crypto.randomUUID(),
      gameId: target.id,
      createdAt: existing?.createdAt ?? Date.now(),
      moves: analysis,
      accuracy: Math.round(accuracyBySide(analysis).overall),
      opening: 'ChessPro game',
      depth: settings.analysisDepth,
    };
    if (existing) replaceReview(review);
    else addReview(review);
    setSaved(review);
    playSfx('notification', settings);
  }

  if (view) {
    return (
      <SavedReviewView
        review={view}
        onBack={() => setView(null)}
        onDelete={() => {
          deleteReview(view.id);
          setView(null);
        }}
      />
    );
  }

  if (!target) {
    return (
      <div className="page">
        <header className="page-head">
          <div>
            <h1>Game Review</h1>
            <p className="muted">Analyze a finished game with Stockfish, or open a saved review.</p>
          </div>
          <Button variant="soft" onClick={() => navigate('history')}>
            <Play size={16} /> Choose from history
          </Button>
        </header>

        <section className="review-section">
          <h2>Saved reviews</h2>
          {reviews.length === 0 ? (
            <EmptyState icon="🔍" title="No saved reviews">
              Finish a game, choose Review game, and save the analysis here.
            </EmptyState>
          ) : (
            <div className="review-list">
              {reviews.map((review) => (
                <Card key={review.id} className="review-row">
                  <div>
                    <strong>Game {review.gameId.slice(0, 8)}</strong>
                    <p className="muted small">
                      {review.moves.length} moves · accuracy {review.accuracy}% · depth {review.depth} ·{' '}
                      {new Date(review.createdAt).toLocaleString()}
                    </p>
                  </div>
                  <div className="row">
                    <Button variant="soft" size="sm" onClick={() => setView(review)}>
                      Open
                    </Button>
                    <Button variant="ghost" size="sm" onClick={() => deleteReview(review.id)}>
                      <Trash2 size={16} />
                    </Button>
                  </div>
                </Card>
              ))}
            </div>
          )}
        </section>

        <section className="review-section">
          <h2>Choose a game</h2>
          {history.length === 0 ? (
            <EmptyState icon="📚" title="No finished games">
              Play a game first; finished games appear in history and can be reviewed here.
            </EmptyState>
          ) : (
            <div className="review-list">
              {history.slice(0, 30).map((game) => (
                <Card key={game.id} className="review-row">
                  <div>
                    <strong>{game.mode === 'ai' ? `Computer · ${game.difficulty ?? '—'}` : 'Local game'}</strong>
                    <p className="muted small">
                      {game.moves.length} moves · {new Date(game.date).toLocaleDateString()} · {game.result}
                    </p>
                  </div>
                  <Button
                    variant="soft"
                    size="sm"
                    onClick={() => {
                      setTarget(game);
                      setSaved(null);
                    }}
                  >
                    Analyze
                  </Button>
                </Card>
              ))}
            </div>
          )}
        </section>
      </div>
    );
  }

  if (!analysis) {
    return (
      <div className="page">
        <header className="page-head">
          <div>
            <h1>Game Review</h1>
            <p className="muted">Analyzing {target.moves.length} moves with Stockfish…</p>
          </div>
          <div className="row">
            <Button
              variant="ghost"
              onClick={() => {
                setTarget(null);
                clearReviewGame();
              }}
            >
              <X size={16} /> Back
            </Button>
          </div>
        </header>
        {error && <Card className="notice notice-warn">{error}</Card>}
        <Card>
          <h2>Analysis in progress</h2>
          <div className="progress">
            <span style={{ width: `${progress}%` }} />
          </div>
          <p className="muted small">
            {progress}% analyzed · engine depth{' '}
            {Math.min(settings.analysisDepth, PERFORMANCE_PRESETS[settings.performanceProfile].engineDepthCap)}
          </p>
        </Card>
      </div>
    );
  }

  return (
    <ReviewGameplay
      title="Game Review"
      subtitle={`${target.mode === 'ai' ? `Computer · ${target.difficulty ?? '—'}` : 'Local game'} · ${
        target.moves.length
      } moves · ${new Date(target.date).toLocaleDateString()}`}
      moves={analysis}
      positionInfos={positionInfos}
      enablePlayout
      saveButton={
        <Button
          variant={saved || reviews.some((review) => review.gameId === target.id) ? 'soft' : 'green'}
          onClick={save}
        >
          <Save size={16} /> {saved || reviews.some((review) => review.gameId === target.id) ? 'Saved' : 'Save review'}
        </Button>
      }
      onBack={() => {
        setTarget(null);
        clearReviewGame();
      }}
    />
  );
}

function SavedReviewView({
  review,
  onBack,
  onDelete,
}: {
  review: Review;
  onBack: () => void;
  onDelete: () => void;
}) {
  const { settings } = useApp();
  const engineRef = useEngine(settings);
  const moves = review.moves;
  const positionInfos = useMemo(() => positionInfosFromMoves(moves), [moves]);
  const analyze = useMemo(() => analyzeWith(engineRef, settings.analysisDepth), [engineRef, settings.analysisDepth]);
  const [currentPly, setCurrentPly] = useState(moves.length);
  const [orientation, setOrientation] = useState<'white' | 'black'>(settings.boardOrientation);
  const [showPlayed, setShowPlayed] = useState(true);
  const [showBest, setShowBest] = useState(true);
  const [showAlternative, setShowAlternative] = useState(true);
  const [showTactical, setShowTactical] = useState(true);
  const [showEngineBest, setShowEngineBest] = useState(true);

  const basePositions = useMemo(() => buildBasePositions(moves, positionInfos), [moves, positionInfos]);
  const lineKey = (positionInfos[currentPly]?.pv ?? []).join(' ');
  const variation = useVariationPlayer({
    basePly: currentPly,
    line: positionInfos[currentPly]?.pv ?? [],
    lineKey,
    startFen: fenFromMoves(moves.map((move) => move.san), currentPly),
    analyze,
    enabled: currentPly < moves.length,
  });

  const currentPosition = useMemo(() => {
    if (variation.variation && variation.variation.index > 0) {
      const base = basePositions[Math.min(variation.variation.basePly, basePositions.length - 1)] ?? basePositions[0];
      return variationViewPosition(base, variation.variation.moves, variation.variation.index);
    }
    return basePositions[Math.min(currentPly, basePositions.length - 1)] ?? basePositions[0];
  }, [variation.variation, currentPly, basePositions]);

  const goTo = useCallback(
    (ply: number) => setCurrentPly(Math.max(0, Math.min(moves.length, ply))),
    [moves.length],
  );
  const nextMistake = useMemo(() => nextMistakePly(moves, currentPly, 1), [moves, currentPly]);
  const previousMistake = useMemo(() => nextMistakePly(moves, currentPly, -1), [moves, currentPly]);
  const bestPly = useMemo(() => bestMovePly(moves), [moves]);
  const accuracy = useMemo(() => accuracyBySide(moves), [moves]);
  const graph = useMemo(
    () => [
      ...(positionInfos[0] ? [{ cp: positionInfos[0]!.cp, mate: positionInfos[0]!.mate, ply: 0 }] : []),
      ...moves.map((move) => ({ cp: move.evalAfter, mate: move.mateAfter ?? null, ply: move.ply })),
    ],
    [moves, positionInfos],
  );

  return (
    <div className="page">
      <header className="page-head">
        <div>
          <h1>Saved review</h1>
          <p className="muted">
            {moves.length} moves · accuracy {review.accuracy}% · depth {review.depth} ·{' '}
            {new Date(review.createdAt).toLocaleString()}
          </p>
        </div>
        <div className="row">
          <Button variant="ghost" onClick={onBack}>
            <X size={16} /> All reviews
          </Button>
          <Button variant="danger" onClick={onDelete}>
            <Trash2 size={16} /> Delete
          </Button>
        </div>
      </header>

      <SummaryCard moves={moves} accuracy={accuracy} onJump={goTo} />

      <div className="review-layout">
        <div className="review-board-col">
          <div className="review-meta">
            <Badge tone="blue">Accuracy {review.accuracy}%</Badge>
            <Badge tone="neutral">Depth {review.depth}</Badge>
            <Badge tone="neutral">{moves.length} moves</Badge>
          </div>
          <div className="review-toolbar">
            <div className="arrow-toggle-row">
              <Button size="sm" variant={showPlayed ? 'soft' : 'ghost'} onClick={() => setShowPlayed((v) => !v)}>
                <Eye size={14} /> Played
              </Button>
              <Button size="sm" variant={showBest ? 'soft' : 'ghost'} onClick={() => setShowBest((v) => !v)}>
                <Eye size={14} /> Best
              </Button>
              <Button size="sm" variant={showAlternative ? 'soft' : 'ghost'} onClick={() => setShowAlternative((v) => !v)}>
                <Eye size={14} /> Alternative
              </Button>
              <Button size="sm" variant={showTactical ? 'soft' : 'ghost'} onClick={() => setShowTactical((v) => !v)}>
                <Eye size={14} /> Tactical
              </Button>
              <Button size="sm" variant={showEngineBest ? 'soft' : 'ghost'} onClick={() => setShowEngineBest((v) => !v)}>
                Engine tags
              </Button>
            </div>
            <Button
              size="sm"
              variant="ghost"
              onClick={() => setOrientation((value) => (value === 'white' ? 'black' : 'white'))}
            >
              <FlipHorizontal2 size={15} /> Flip
            </Button>
          </div>

          <ReviewBoard
            position={currentPosition}
            orientation={orientation}
            showPlayed={showPlayed}
            showBest={showBest}
            showAlternative={showAlternative}
            showTactical={showTactical}
          />

          <ArrowLegend />

          <div className="review-nav">
            <Button size="sm" variant="ghost" onClick={() => goTo(0)} disabled={currentPly === 0}>
              Start
            </Button>
            <Button size="sm" variant="ghost" onClick={() => goTo(currentPly - 1)} disabled={currentPly === 0}>
              <ArrowLeft size={15} /> Previous
            </Button>
            <Button size="sm" variant="ghost" onClick={() => goTo(currentPly + 1)} disabled={currentPly >= moves.length}>
              Next <ArrowRight size={15} />
            </Button>
            <Button size="sm" variant="ghost" onClick={() => goTo(moves.length)} disabled={currentPly >= moves.length}>
              End
            </Button>
            <Button size="sm" variant="soft" onClick={() => goTo(nextMistake)} disabled={nextMistake === -1}>
              Next mistake
            </Button>
            <Button size="sm" variant="soft" onClick={() => goTo(previousMistake)} disabled={previousMistake === -1}>
              Prev mistake
            </Button>
            <Button size="sm" variant="green" onClick={() => goTo(bestPly)} disabled={bestPly === -1}>
              <Sparkles size={15} /> Best move
            </Button>
          </div>
        </div>

        <aside className="review-side">
          <MoveSpotlightPanel position={currentPosition} />
          <Card>
            <h3>Evaluation graph</h3>
            <EvalGraph data={graph} height={180} />
            <p className="muted small">Evaluation from the saved analysis, White-positive.</p>
          </Card>
          <PlayoutPanel
            player={variation}
            canBuild={currentPly < moves.length && (positionInfos[currentPly]?.pv?.length ?? 0) > 0}
            disabledReason={
              currentPly >= moves.length
                ? 'The game is finished; start or step back to play out a variation.'
                : 'No engine line is available for this position.'
            }
          />
        </aside>
      </div>

      <Card className="review-moves-card">
        <div className="dash-head">
          <div>
            <h3>Move-by-move</h3>
            <Badge tone="neutral">{moves.length} moves</Badge>
          </div>
          <div className="row">
            <Button size="sm" variant="ghost" onClick={() => goTo(0)} disabled={currentPly === 0}>
              Start
            </Button>
            <Button size="sm" variant="ghost" onClick={() => goTo(currentPly - 1)} disabled={currentPly === 0}>
              <ArrowLeft size={15} /> Previous
            </Button>
            <Button size="sm" variant="ghost" onClick={() => goTo(currentPly + 1)} disabled={currentPly >= moves.length}>
              Next <ArrowRight size={15} />
            </Button>
            <Button size="sm" variant="ghost" onClick={() => goTo(moves.length)} disabled={currentPly >= moves.length}>
              End
            </Button>
          </div>
        </div>
        <MoveList moves={moves} currentPly={currentPly} onSelect={goTo} showEngineBest={showEngineBest} />
        <p className="muted small move-list-hint">
          Symbols are consistent with the live review: Brilliant !! · Great ! · Best ★ · Excellent ✓ · Inaccuracy ?! ·
          Mistake ? · Blunder ?? · Good/Miss have no symbol.
        </p>
      </Card>
    </div>
  );
}