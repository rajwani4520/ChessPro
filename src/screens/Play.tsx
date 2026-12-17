import { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import { ArrowLeft, Hand, MoreHorizontal, Settings, Undo2, X } from 'lucide-react';
import type { Difficulty, GameMode, GameRecord, GameResult, Winner } from '../types';
import { DIFFICULTIES, DIFFICULTY_ORDER, ChessEngine, createEngine } from '../core/engine';
import type { EngineLine } from '../core/engine';
import { BOTS, botElo, botsForDifficulty, getBot } from '../core/bots';
import type { BotProfile } from '../types';
import { createChess, isPromotionMove, pieceUnicode } from '../core/chess';
import { buildPgn } from '../core/format';
import { ratingChange } from '../core/elo';
import { Board } from '../components/Board';
import { Clock, formatTimeMs } from '../components/Clock';
import { MoveList } from '../components/MoveList';
import { ConfirmDialog, Modal } from '../components/Modal';
import { Button, Card, Badge } from '../components/UI';
import BotPicker from '../components/BotPicker';
import { playSfx, setMusic, stopMusic, syncMusic } from '../core/sound';
import { useApp } from '../core/store';
import { PERFORMANCE_PRESETS } from '../core/settings';
import { EvalBar } from '../components/EvalBar';
import { PlayerChip } from '../components/PlayerChip';
import { PlayPanels } from '../components/PlayPanels';
import { sanForUci, sanLine } from '../core/notation';
import type { EvalPoint } from '../components/EvalGraph';

const AI_RATINGS: Record<Difficulty, number> = {
  'very-easy': 800,
  easy: 1000,
  casual: 1200,
  medium: 1400,
  advanced: 1600,
  expert: 1800,
  master: 2000,
};

const newId = () => (crypto?.randomUUID?.() ?? `g${Date.now()}${Math.random().toString(16).slice(2)}`);
const initialClocks = (seconds: number) => ({ w: seconds * 1000, b: seconds * 1000 });

type GameOver = {
  over: boolean;
  winner: Winner;
  reason: string;
  result: GameResult;
};

type ChessInstance = ReturnType<typeof createChess>;

function statusOf(chess: ChessInstance): GameOver {
  if (chess.isCheckmate()) {
    return {
      over: true,
      winner: chess.turn() === 'w' ? 'black' : 'white',
      reason: 'Checkmate',
      result: chess.turn() === 'w' ? 'loss' : 'win',
    };
  }
  if (chess.isDraw()) {
    const reason = chess.isStalemate()
      ? 'Stalemate'
      : chess.isInsufficientMaterial()
        ? 'Insufficient material'
        : chess.isThreefoldRepetition()
          ? 'Threefold repetition'
          : chess.isDraw()
            ? 'Fifty-move rule'
            : 'Draw';
    return { over: true, winner: 'draw', reason, result: 'draw' };
  }
  return { over: false, winner: 'draw', reason: '', result: 'ongoing' };
}

function kingSquare(chess: ChessInstance, color: 'w' | 'b'): string | null {
  const board = chess.board();
  for (let r = 0; r < 8; r++) {
    for (let f = 0; f < 8; f++) {
      const p = board[r][f];
      if (p?.type === 'k' && p.color === color) return `${String.fromCharCode(97 + f)}${8 - r}`;
    }
  }
  return null;
}

type PlayProps = {
  initialDifficulty?: Difficulty;
  initialBotId?: string;
  initialColor?: 'white' | 'black' | 'random';
  initialMinutes?: number;
  autoStart?: boolean;
  onHome?: () => void;
  androidExperience?: boolean;
  logo?: string;
  onGameActive?: (active: boolean) => void;
};

export default function Play({
  initialDifficulty,
  initialBotId,
  initialColor,
  initialMinutes,
  autoStart = false,
  onHome,
  androidExperience = false,
  logo,
  onGameActive,
}: PlayProps = {}) {
  const {
    settings,
    profile,
    current,
    finishGame,
    clearCurrent,
    persistCurrent,
    openReviewFor,
    navigate,
    updateSettings,
  } = useApp();

  const engineRef = useRef<ChessEngine | null>(null);
  const [engineReady, setEngineReady] = useState(false);
  const [engineRetryToken, setEngineRetryToken] = useState(0);
  const lastMoveByAI = useRef(false);
  const finishing = useRef(false);
  const clocksRef = useRef({ w: settings.defaultClock * 1000, b: settings.defaultClock * 1000 });
  const baseClockRef = useRef(settings.defaultClock * 1000);

  const [mode, setMode] = useState<GameMode>(current?.mode ?? 'ai');
  const [difficulty, setDifficulty] = useState<Difficulty>(
    current?.difficulty ?? initialDifficulty ?? settings.defaultDifficulty,
  );
  const [botId, setBotId] = useState<string>(
    current?.botId ??
      initialBotId ??
      botsForDifficulty(initialDifficulty ?? settings.defaultDifficulty)[0]?.id ??
      BOTS[0].id,
  );
  const [configBotId, setConfigBotId] = useState<string>(botId);
  const [botPickerOpen, setBotPickerOpen] = useState(false);
  const [playerColor, setPlayerColor] = useState<'white' | 'black' | 'both'>(
    current
      ? current.mode === 'ai'
        ? current.playerColor === 'black'
          ? 'black'
          : 'white'
        : 'both'
      : initialColor === 'random'
        ? Math.random() < 0.5
          ? 'white'
          : 'black'
        : initialColor ?? 'white',
  );
  const [moves, setMoves] = useState<string[]>(current?.moves ?? []);
  const [clockW, setClockW] = useState(current?.clockWhiteMs ?? settings.defaultClock * 1000);
  const [clockB, setClockB] = useState(current?.clockBlackMs ?? settings.defaultClock * 1000);
  const [startedAt, setStartedAt] = useState(current?.startedAt ?? Date.now());
  const [selected, setSelected] = useState<string | null>(null);
  const [lastMove, setLastMove] = useState<{ from: string; to: string } | null>(null);

  // Derive the last move from the move list so a resumed/reloaded game shows
  // the same highlight as a live game. The move handlers also set it, but a
  // single source avoids a null highlight after reload/resume.
  useEffect(() => {
    if (moves.length === 0) {
      setLastMove(null);
      return;
    }
    const chess = createChess();
    let last: { from: string; to: string } | null = null;
    for (const san of moves) {
      const mv = chess.move(san);
      if (!mv) break;
      last = { from: mv.from, to: mv.to };
    }
    setLastMove(last);
  }, [moves]);
  const [checkSquare, setCheckSquare] = useState<string | null>(null);
  const [over, setOver] = useState(false);
  const [showResult, setShowResult] = useState(false);
  const [result, setResult] = useState<GameOver | null>(null);
  const [finalRecord, setFinalRecord] = useState<GameRecord | null>(null);
  const [aiThinking, setAiThinking] = useState(false);
  const [promotion, setPromotion] = useState<{ from: string; to: string } | null>(null);
  const [showPanel, setShowPanel] = useState(autoStart ? false : !current);
  const [panelsOpen, setPanelsOpen] = useState(false);
  const [startPopup, setStartPopup] = useState(false);
  const [paused, setPaused] = useState(false);
  const [confirmNew, setConfirmNew] = useState(false);
  const [confirmResign, setConfirmResign] = useState(false);
  const [redoMoves, setRedoMoves] = useState<string[]>([]);
  const [engineError, setEngineError] = useState<string | null>(null);
  const [evalLine, setEvalLine] = useState<{ cp: number | null; mate: number | null; pv: string[]; depth: number } | null>(null);
  const [evalHistory, setEvalHistory] = useState<EvalPoint[]>([]);
  const [evalReady, setEvalReady] = useState(false);
  const [evalBusy, setEvalBusy] = useState(false);
  const evalEngineRef = useRef<ChessEngine | null>(null);
  const [configMode, setConfigMode] = useState<GameMode>(current?.mode ?? 'ai');
  const [configColor, setConfigColor] = useState<'white' | 'black' | 'random'>(
    current?.mode === 'ai' && current?.playerColor !== 'both'
      ? (current.playerColor as 'white' | 'black')
      : (initialColor ?? 'white'),
  );
  const [configDifficulty, setConfigDifficulty] = useState<Difficulty>(
    current?.difficulty ?? initialDifficulty ?? settings.defaultDifficulty,
  );
  const [configMinutes, setConfigMinutes] = useState(() =>
    Math.max(1, Math.round((current?.clockWhiteMs ?? (initialMinutes ? initialMinutes * 60000 : settings.defaultClock * 1000)) / 60000)),
  );
  const [resumeOpen, setResumeOpen] = useState(Boolean(current) && !autoStart);
  const aiRequestRef = useRef<string | null>(null);
  const [aiRetryToken, setAiRetryToken] = useState(0);
  const gameBoardAreaRef = useRef<HTMLDivElement>(null);
  const [gameBoardSize, setGameBoardSize] = useState(0);
  const [gameMenuOpen, setGameMenuOpen] = useState(false);
  const [settingsOpen, setSettingsOpen] = useState(false);
  const [confirmLeave, setConfirmLeave] = useState(false);

  const activeBot = getBot(botId) ?? BOTS[0];
  const configBot = getBot(configBotId) ?? BOTS[0];

  // Measure the actual board viewport. The board is a square child of this
  // flex container, so its size follows width and height together instead of
  // relying on a hard-coded height that can collapse on small/landscape screens.
  useLayoutEffect(() => {
    const element = gameBoardAreaRef.current;
    if (!element) return;
    const update = () => {
      const rect = element.getBoundingClientRect();
      const next = Math.max(0, Math.floor(Math.min(rect.width, rect.height, 640)));
      setGameBoardSize((previous) => (previous === next ? previous : next));
    };
    update();
    if (typeof ResizeObserver === 'undefined') {
      window.addEventListener('resize', update);
      return () => window.removeEventListener('resize', update);
    }
    const observer = new ResizeObserver(update);
    observer.observe(element);
    return () => observer.disconnect();
  }, []);

  // The Android game owns its own header; tell the shell to hide the global
  // header/tab bar while this screen is mounted.
  useEffect(() => {
    onGameActive?.(true);
    return () => onGameActive?.(false);
  }, [onGameActive]);

  // Engine scores are always from the side to move; the evaluation bar and
  // graph are displayed from White's perspective.
  const recordEngineLine = useCallback((line: EngineLine, ply: number, turn: 'w' | 'b') => {
    const sign = turn === 'b' ? -1 : 1;
    const next = {
      cp: line.cp === null ? null : Math.max(-1000, Math.min(1000, sign * line.cp)),
      mate: line.mate === null ? null : sign * line.mate,
      pv: line.pv,
      depth: line.depth,
    };
    setEvalLine(next);
    setEvalHistory((prev) => {
      const filtered = prev.filter((point) => point.ply !== ply);
      return [...filtered, { ply, cp: next.cp ?? 0, mate: next.mate }].sort((a, b) => (a.ply ?? 0) - (b.ply ?? 0));
    });
  }, []);

  function changeDifficulty(difficulty: Difficulty) {
    setConfigDifficulty(difficulty);
    const next = botsForDifficulty(difficulty)[0];
    if (next) setConfigBotId(next.id);
  }

  const chess = useMemo(() => {
    const c = createChess();
    for (const san of moves) {
      try {
        c.move(san);
      } catch {
        break;
      }
    }
    return c;
  }, [moves]);

  const fen = chess.fen();
  const capturedPieces = useMemo(() => {
    const initial: Record<'w' | 'b', Record<string, number>> = {
      w: { p: 8, n: 2, b: 2, r: 2, q: 1, k: 1 },
      b: { p: 8, n: 2, b: 2, r: 2, q: 1, k: 1 },
    };
    const remaining: Record<'w' | 'b', Record<string, number>> = {
      w: { ...initial.w },
      b: { ...initial.b },
    };
    chess.board().forEach((row) => {
      row.forEach((piece) => {
        if (piece) remaining[piece.color][piece.type] -= 1;
      });
    });
    const capturedByWhite: string[] = [];
    const capturedByBlack: string[] = [];
    (['p', 'n', 'b', 'r', 'q', 'k'] as const).forEach((type) => {
      const missingWhite = initial.w[type] - remaining.w[type];
      const missingBlack = initial.b[type] - remaining.b[type];
      for (let index = 0; index < missingWhite; index += 1) capturedByWhite.push(type);
      for (let index = 0; index < missingBlack; index += 1) capturedByBlack.push(type);
    });
    return { capturedByWhite, capturedByBlack };
  }, [chess]);
  const turnColor = chess.turn();
  const humanTurn =
    mode === 'ai' && playerColor !== 'both'
      ? turnColor === (playerColor === 'white' ? 'w' : 'b')
      : true;
  const activeClock: 'w' | 'b' = turnColor === 'b' ? 'b' : 'w';
  const aiToMove =
    mode === 'ai' && playerColor !== 'both' && turnColor !== (playerColor === 'white' ? 'w' : 'b');

  const legalTargets = useMemo(() => {
    if (!selected) return [];
    return chess.moves({ square: selected as never, verbose: true }).map((m) => m.to);
  }, [chess, selected]);

  const settingsRef = useRef(settings);
  settingsRef.current = settings;

  useEffect(() => {
    clocksRef.current = { w: clockW, b: clockB };
  }, [clockW, clockB]);

  useEffect(() => {
    baseClockRef.current = settings.defaultClock * 1000;
  }, [settings.defaultClock]);

  useEffect(() => {
    const engine = createEngine();
    engineRef.current = engine;
    engine
      .init()
      .then(() =>
        engine.configure({
          threads: settingsRef.current.engineThreads,
          hashMb: settingsRef.current.engineHashMb,
        }),
      )
      .then(() => {
        setEngineReady(true);
      })
      .catch((err) => {
        setEngineReady(false);
        setEngineError(err?.message ?? 'The chess engine could not be started.');
      });
    return () => {
      engine?.dispose();
      engineRef.current = null;
      setEngineReady(false);
    };
  }, [engineRetryToken]);

  // A second, lightweight engine powers the evaluation bar and analysis panel.
  // It is kept separate from the engine that plays the game so a live evaluation
  // never competes with the opponent's move.
  useEffect(() => {
    const engine = createEngine();
    evalEngineRef.current = engine;
    let active = true;
    engine
      .init()
      .then(() => engine.configure({ threads: 1, hashMb: 64 }))
      .then(() => {
        if (active) setEvalReady(true);
      })
      .catch(() => {
        if (active) setEvalReady(false);
      });
    return () => {
      active = false;
      engine.dispose();
      evalEngineRef.current = null;
      setEvalReady(false);
    };
  }, []);

  // Starting a new game (or undoing to the initial position) invalidates the
  // previous evaluation history.
  useEffect(() => {
    if (moves.length === 0) {
      setEvalLine(null);
      setEvalHistory([]);
    }
  }, [moves.length]);

  useEffect(() => {
    if (!evalReady) return;
    if (!over && (aiThinking || aiToMove)) return;
    const engine = evalEngineRef.current;
    if (!engine) return;
    const controller = new AbortController();
    setEvalBusy(true);
    const timer = window.setTimeout(() => {
      const depth = Math.min(18, Math.max(12, settings.analysisDepth));
      engine
        .analyze(fen, { depth, movetime: 1200, abortSignal: controller.signal })
        .then((line) => {
          if (!line || controller.signal.aborted) return;
          recordEngineLine(line, moves.length, turnColor);
        })
        .catch(() => undefined)
        .finally(() => {
          if (!controller.signal.aborted) setEvalBusy(false);
        });
    }, 250);
    return () => {
      window.clearTimeout(timer);
      controller.abort();
      setEvalBusy(false);
    };
  }, [fen, moves.length, turnColor, over, aiThinking, aiToMove, evalReady, settings.analysisDepth, recordEngineLine]);

  useEffect(() => {
    const engine = engineRef.current;
    if (!engine) return;
    engine
      .configure({
        threads: settings.engineThreads,
        hashMb: settings.engineHashMb,
        skill: DIFFICULTIES[difficulty].skill,
      })
      .catch(() => undefined);
  }, [difficulty, settings.engineThreads, settings.engineHashMb, engineReady]);

  useEffect(() => {
    setMusic(settings, true);
    syncMusic(settings);
    // Music belongs to the game screen. Leaving it must stop the ambient track;
    // returning to the screen starts it again only if settings allow it.
    return () => stopMusic();
  }, [settings]);

  // Persist after every human/AI move (clock ticks are intentionally not persisted).
  useEffect(() => {
    if (over || moves.length === 0) return;
    const rec: GameRecord = {
      id: current?.id ?? newId(),
      date: current?.date ?? Date.now(),
      mode,
      difficulty: mode === 'ai' ? difficulty : undefined,
      playerColor: mode === 'ai' ? playerColor : 'both',
      result: 'ongoing',
      winner: 'draw',
      pgn: buildPgn(moves, 'unknown'),
      fen: chess.fen(),
      moves,
      durationSec: Math.max(0, Math.round((Date.now() - startedAt) / 1000)),
      endedReason: 'in-progress',
      clockWhiteMs: clocksRef.current.w,
      clockBlackMs: clocksRef.current.b,
      startedAt,
    };
    persistCurrent(rec);
  }, [moves, over, current?.id, mode, difficulty, playerColor, startedAt, persistCurrent]);

  useEffect(() => {
    const onBeforeUnload = () => {
      if (over || moves.length === 0) return;
      persistCurrent({
        id: current?.id ?? newId(),
        date: current?.date ?? Date.now(),
        mode,
        difficulty: mode === 'ai' ? difficulty : undefined,
        playerColor: mode === 'ai' ? playerColor : 'both',
        result: 'ongoing',
        winner: 'draw',
        pgn: buildPgn(moves, 'unknown'),
        fen: chess.fen(),
        moves,
        durationSec: Math.max(0, Math.round((Date.now() - startedAt) / 1000)),
        endedReason: 'in-progress',
        clockWhiteMs: clocksRef.current.w,
        clockBlackMs: clocksRef.current.b,
        startedAt,
      });
    };
    window.addEventListener('beforeunload', onBeforeUnload);
    return () => window.removeEventListener('beforeunload', onBeforeUnload);
  }, [moves, over, current?.id, mode, difficulty, playerColor, startedAt, chess, persistCurrent]);

  useEffect(() => {
    if (over || paused) return;
    const id = window.setInterval(() => {
      setClockW((v) => (activeClock === 'w' ? Math.max(0, v - 200) : v));
      setClockB((v) => (activeClock === 'b' ? Math.max(0, v - 200) : v));
    }, 200);
    return () => window.clearInterval(id);
  }, [over, paused, activeClock]);

  useEffect(() => {
    if (over) return;
    if (clockW <= 0 || clockB <= 0) {
      const winner: Winner = clockW <= 0 ? 'black' : 'white';
      finishGameNow(winner, 'Timeout');
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [clockW, clockB, over]);

  function finishGameNow(winner: Winner, reason: string) {
    const base: GameRecord = {
      id: current?.id ?? newId(),
      date: current?.date ?? Date.now(),
      mode,
      difficulty: mode === 'ai' ? difficulty : undefined,
      playerColor: mode === 'ai' ? playerColor : 'both',
      result: 'ongoing',
      winner,
      pgn: buildPgn(moves, 'unknown'),
      fen: chess.fen(),
      moves,
      durationSec: Math.max(0, Math.round((Date.now() - startedAt) / 1000)),
      endedReason: reason,
      clockWhiteMs: clocksRef.current.w,
      clockBlackMs: clocksRef.current.b,
      startedAt,
    };
    completeGame(base, winner, reason);
  }

  function completeGame(base: GameRecord, winner: Winner, reason: string) {
    if (finishing.current || over) return;
    finishing.current = true;
    const go: GameOver = {
      over: true,
      winner,
      reason,
      result: winner === 'draw' ? 'draw' : winner === 'white' ? 'win' : 'loss',
    };
    setOver(true);
    setResult(go);
    setShowResult(true);
    let rec = base;
    let score: 0 | 0.5 | 1 = 0;
    let aiRating = 0;

    if (mode === 'ai') {
      const human = playerColor === 'black' ? 'black' : 'white';
      score = winner === 'draw' ? 0.5 : winner === human ? 1 : 0;
      aiRating = botElo(activeBot);
      rec = {
        ...base,
        botId: activeBot.id,
        botName: activeBot.name,
        result: score === 1 ? 'win' : score === 0 ? 'loss' : 'draw',
        winner,
        ratingChange: ratingChange(profile.rating, aiRating, score),
        endedReason: reason,
        pgn: buildPgn(base.moves, score === 1 ? 'win' : score === 0 ? 'loss' : 'draw'),
      };
      playSfx(winner === 'draw' ? 'draw' : winner === human ? 'victory' : 'checkmate', settings);
    } else {
      const whiteWin = winner === 'white';
      rec = {
        ...base,
        result: winner === 'draw' ? 'draw' : whiteWin ? 'win' : 'loss',
        winner,
        endedReason: reason,
        pgn: buildPgn(base.moves, winner === 'draw' ? 'draw' : whiteWin ? 'win' : 'loss'),
      };
      playSfx(winner === 'draw' ? 'draw' : 'victory', settings);
    }

    setFinalRecord(rec);
    finishGame(rec, {
      opponentRating: aiRating || profile.rating,
      score,
      difficulty: mode === 'ai' ? difficulty : undefined,
      rate: mode === 'ai',
    });
    // Layered result sting first; the neutral end sting follows once it has finished,
    // so the two never overlap.
    window.setTimeout(() => playSfx('end', settings), 1500);
    window.setTimeout(() => {
      finishing.current = false;
    }, 1000);
  }

  function commitMove(from: string, to: string, promotion?: 'q' | 'r' | 'b' | 'n', byAI = false) {
    if (over) return;
    const mv = chess.move({ from, to, promotion: promotion ?? 'q' });
    if (!mv) return;
    const isCapture = mv.captured !== undefined;
    const isCheck = mv.san.includes('+') || mv.san.includes('#');
    const isMate = mv.san.includes('#');
    const isPromotion = mv.promotion !== undefined;
    const isCastle = mv.san === 'O-O' || mv.san === 'O-O-O';

    setMoves((prev) => [...prev, mv.san]);
    setLastMove({ from: mv.from, to: mv.to });
    setSelected(null);
    setRedoMoves([]);
    const after = createChess();
    for (const san of [...moves, mv.san]) after.move(san);
    setCheckSquare(after.isCheck() ? kingSquare(after, after.turn()) : null);
    lastMoveByAI.current = byAI;
    playSfx(
      isMate ? 'checkmate' : isCapture ? 'capture' : isPromotion ? 'promotion' : isCastle ? 'castling' : isCheck ? 'check' : 'move',
      settings,
    );

    window.setTimeout(() => {
      const st = statusOf(after);
      if (st.over) {
        const base: GameRecord = {
          id: current?.id ?? newId(),
          date: current?.date ?? Date.now(),
          mode,
          difficulty: mode === 'ai' ? difficulty : undefined,
          playerColor: mode === 'ai' ? playerColor : 'both',
          result: 'ongoing',
          winner: 'draw',
          pgn: buildPgn([...moves, mv.san], 'unknown'),
          fen: after.fen(),
          moves: [...moves, mv.san],
          durationSec: Math.max(0, Math.round((Date.now() - startedAt) / 1000)),
          endedReason: st.reason,
          clockWhiteMs: clocksRef.current.w,
          clockBlackMs: clocksRef.current.b,
          startedAt,
        };
        completeGame(base, st.winner, st.reason);
      }
    }, 30);
  }

  function handleMove(from: string, to: string) {
    if (over || aiThinking || paused) return;
    if (mode === 'ai' && playerColor !== 'both') {
      const mover = chess.turn();
      if ((playerColor === 'white' && mover !== 'w') || (playerColor === 'black' && mover !== 'b')) return;
    }
    if (isPromotionMove(from, to, chess)) {
      setPromotion({ from, to });
      return;
    }
    commitMove(from, to);
  }

  function applyPromotion(piece: 'q' | 'r' | 'b' | 'n') {
    if (!promotion) return;
    commitMove(promotion.from, promotion.to, piece);
    setPromotion(null);
  }

  useEffect(() => {
    if (mode !== 'ai' || over || playerColor === 'both') return;
    if (turnColor === (playerColor === 'white' ? 'w' : 'b')) return;
    const engine = engineRef.current;
    if (!engine || !engineReady) return;
    const fenKey = fen;
    if (aiRequestRef.current === fenKey) return;
    const cfg = DIFFICULTIES[difficulty];
    const controller = new AbortController();
    aiRequestRef.current = fenKey;
    setAiThinking(true);
    setEngineError(null);
    const timeout = window.setTimeout(() => {
      controller.abort();
      aiRequestRef.current = null;
      setAiThinking(false);
      setEngineError('The chess engine timed out. Please try again.');
    }, Math.max(5000, cfg.movetime + 5000));

    const run = async () => {
      try {
        await engine.configure({
          threads: settings.engineThreads,
          hashMb: settings.engineHashMb,
          skill: cfg.skill,
        });
        const line = await engine.analyze(fen, {
          depth: cfg.depth,
          movetime: cfg.movetime,
          abortSignal: controller.signal,
        });
        if (controller.signal.aborted) return;
        if (!line?.pv?.length) {
          aiRequestRef.current = null;
          setAiThinking(false);
          setEngineError('The engine returned no move. Please try again.');
          return;
        }
        recordEngineLine(line, moves.length, chess.turn());
        const mv = line.pv[0];
        if (!/^[a-h][1-8][a-h][1-8][qrbn]?$/.test(mv)) {
          aiRequestRef.current = null;
          setAiThinking(false);
          setEngineError('The engine returned an invalid move. Please try again.');
          return;
        }
        commitMove(mv.slice(0, 2), mv.slice(2, 4), mv.length > 4 ? (mv[4] as 'q' | 'r' | 'b' | 'n') : undefined, true);
        aiRequestRef.current = null;
        setAiThinking(false);
      } catch (err) {
        if (controller.signal.aborted) return;
        aiRequestRef.current = null;
        setAiThinking(false);
        setEngineError(err instanceof Error ? err.message : 'The chess engine could not calculate a move.');
      }
    };
    void run();
    return () => {
      controller.abort();
      window.clearTimeout(timeout);
      if (aiRequestRef.current === fenKey) aiRequestRef.current = null;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [fen, mode, playerColor, over, difficulty, settings.engineThreads, settings.engineHashMb, engineReady, aiRetryToken]);

  function retryAi() {
    aiRequestRef.current = null;
    setEngineError(null);
    setAiRetryToken((value) => value + 1);
  }

  function retryEngine() {
    aiRequestRef.current = null;
    setEngineError(null);
    setEngineReady(false);
    setEngineRetryToken((value) => value + 1);
  }

  function requestLeave() {
    if (moves.length > 0 && !over) {
      setConfirmLeave(true);
      return;
    }
    onHome?.();
  }

  function undo() {
    if (over || aiThinking || moves.length === 0) return;
    const remove = mode === 'ai' && playerColor !== 'both' && lastMoveByAI.current ? 2 : 1;
    if (moves.length < remove) return;
    const next = moves.slice(0, -remove);
    setMoves(next);
    setRedoMoves(moves.slice(-remove));
    setOver(false);
    setShowResult(false);
    setResult(null);
    setFinalRecord(null);
    setCheckSquare(null);
    setLastMove(null);
    setSelected(null);
    setClockW(baseClockRef.current);
    setClockB(baseClockRef.current);
    lastMoveByAI.current = false;
    playSfx('click', settings);
  }

  function redo() {
    if (over || redoMoves.length === 0) return;
    const san = redoMoves[redoMoves.length - 1];
    const test = createChess();
    let ok = true;
    for (const s of [...moves, san]) {
      if (!test.move(s)) {
        ok = false;
        break;
      }
    }
    if (!ok) return;
    const last = test.history({ verbose: true }).pop();
    setMoves((prev) => [...prev, san]);
    setRedoMoves(redoMoves.slice(0, -1));
    if (last) setLastMove({ from: last.from, to: last.to });
    setCheckSquare(null);
    playSfx('ui', settings);
  }

  function flipBoard() {
    updateSettings({ boardOrientation: settings.boardOrientation === 'white' ? 'black' : 'white' });
    playSfx('ui', settings);
  }

  function newGame(override?: {
    bot?: BotProfile;
    mode?: GameMode;
    color?: 'white' | 'black' | 'random';
    minutes?: number;
  }) {
    const bot = override?.bot ?? configBot;
    const mode = override?.mode ?? configMode;
    const color = override?.color ?? configColor;
    const minutes = override?.minutes ?? configMinutes;
    clearCurrent();
    const clocks = initialClocks(minutes * 60);
    clocksRef.current = clocks;
    baseClockRef.current = clocks.w;
    setMoves([]);
    setLastMove(null);
    setSelected(null);
    setOver(false);
    setShowResult(false);
    setResult(null);
    setFinalRecord(null);
    setRedoMoves([]);
    setCheckSquare(null);
    setClockW(clocks.w);
    setClockB(clocks.b);
    setStartedAt(Date.now());
    setMode(mode);
    setBotId(bot.id);
    setDifficulty(bot.difficulty);
    setPlayerColor(
      mode === 'pvp'
        ? 'both'
        : color === 'random'
          ? Math.random() < 0.5
            ? 'white'
            : 'black'
          : color,
    );
    setShowPanel(false);
    setPaused(false);
    lastMoveByAI.current = false;
    finishing.current = false;
    playSfx('start', settings);
  }

  function resign() {
    finishing.current = false;
    const winner: Winner =
      mode === 'ai'
        ? playerColor === 'white'
          ? 'black'
          : 'white'
        : chess.turn() === 'w'
          ? 'black'
          : 'white';
    finishGameNow(winner, 'Resignation');
  }

  function claimDraw() {
    finishGameNow('draw', 'Draw agreement');
  }

  const difficultyCfg = DIFFICULTIES[difficulty];

  const isAiGame = mode === 'ai';
  const bestMove = useMemo(
    () => (evalLine?.pv?.[0] ? sanForUci(fen, evalLine.pv[0]) : null),
    [evalLine, fen],
  );
  const pvSan = useMemo(() => (evalLine ? sanLine(fen, evalLine.pv).slice(0, 8) : []), [evalLine, fen]);
  const visibleEvalHistory = evalHistory.filter((point) => (point.ply ?? 0) <= moves.length);
  const reviewTarget = over ? finalRecord : current;
  const openReview = () => {
    if (reviewTarget) openReviewFor(reviewTarget);
  };

  const whiteName = mode === 'ai' ? (playerColor === 'black' ? activeBot.name : 'You') : 'Player 1';
  const blackName = mode === 'ai' ? (playerColor === 'white' ? activeBot.name : 'You') : 'Player 2';
  const whiteAvatar = mode === 'ai' ? (playerColor === 'black' ? activeBot.avatar : '😀') : '1️⃣';
  const blackAvatar = mode === 'ai' ? (playerColor === 'white' ? activeBot.avatar : '😀') : '2️⃣';
  const chipState = (color: 'w' | 'b'): 'active' | 'waiting' | 'paused' | 'over' => {
    if (over) return 'over';
    if (paused) return 'paused';
    return activeClock === color ? 'active' : 'waiting';
  };
  const whiteLow = !over && !paused && activeClock === 'w' && clockW < 20000;
  const blackLow = !over && !paused && activeClock === 'b' && clockB < 20000;
  const outcomeTitle = !finalRecord
    ? ''
    : isAiGame
      ? finalRecord.result === 'win'
        ? 'Victory'
        : finalRecord.result === 'loss'
          ? 'Defeat'
          : 'Draw'
      : finalRecord.winner === 'draw'
        ? 'Draw'
        : finalRecord.winner === 'white'
          ? 'White wins'
          : 'Black wins';
  const outcomeIcon = !finalRecord
    ? '⚖️'
    : finalRecord.winner === 'draw'
      ? '🤝'
      : finalRecord.winner === 'white'
        ? '♔'
        : '♚';
  const outcomeLabel = !finalRecord
    ? ''
    : finalRecord.winner === 'draw'
      ? 'DRAW'
      : finalRecord.winner === 'white'
        ? 'WHITE WIN'
        : 'BLACK WIN';

  const opponentColor =
    isAiGame && playerColor !== 'both' ? (playerColor === 'black' ? 'white' : 'black') : null;
  const opponentClock =
    isAiGame && opponentColor ? (opponentColor === 'white' ? clockW : clockB) : 0;
  const playerClock = isAiGame ? (playerColor === 'black' ? clockB : clockW) : clockW;
  const opponentName = isAiGame ? activeBot.name : 'Second player';
  const opponentAvatar = isAiGame ? activeBot.avatar : '👥';
  const opponentDetail = isAiGame
    ? `${DIFFICULTIES[difficulty].label} · ${activeBot.eloMin}–${activeBot.eloMax} Elo`
    : 'Local two-player';
  const playerName = isAiGame ? 'You' : 'Player 1';
  const playerAvatar = isAiGame ? '😀' : '1️⃣';
  const playerColorLabel = playerColor === 'both' ? 'Both' : playerColor === 'black' ? 'Black' : 'White';
  const statusText = over
    ? result?.reason ?? 'Game over'
    : paused
      ? 'Paused'
      : aiThinking
        ? isAiGame
          ? 'Opponent is thinking'
          : 'Opponent replies…'
        : checkSquare
          ? 'Check!'
          : humanTurn
            ? isAiGame
              ? 'Your move'
              : chess.turn() === 'w'
                ? 'White to move'
                : 'Black to move'
            : moves.length === 0
              ? 'Game started'
              : 'Opponent to move';
  const statusTone = over
    ? 'red'
    : paused
      ? 'amber'
      : aiThinking
        ? 'blue'
        : checkSquare
          ? 'red'
          : 'green';
  const playerActive = over
    ? false
    : paused
      ? false
      : isAiGame
        ? humanTurn
        : chess.turn() === 'w';
  const opponentActive = isAiGame ? !humanTurn : false;
  const p1Active = !over && !paused && chess.turn() === 'w';
  const p2Active = !over && !paused && chess.turn() === 'b';

  function formatDuration(sec: number): string {
    const m = Math.floor(sec / 60);
    const s = sec % 60;
    return `${m}:${String(s).padStart(2, '0')}`;
  }

  const showAndroidGame = androidExperience && Boolean(onHome);
  return (
    <>
      {showAndroidGame ? (
        <div className="android-game-page">
          <header className="game-header">
            <button type="button" className="game-icon-button" onClick={requestLeave} aria-label="Back">
              <ArrowLeft size={22} aria-hidden="true" />
            </button>
            <div className="game-brand">
              {logo ? (
                <img className="game-logo" src={logo} alt="ChessPro" />
              ) : (
                <span className="game-brand-mark" aria-hidden="true">
                  ♞
                </span>
              )}
              <div className="game-brand-text">
                <strong>ChessPro</strong>
                <span>
                  {isAiGame ? `${activeBot.name} · ${DIFFICULTIES[difficulty].label}` : 'Local two-player'}
                </span>
              </div>
            </div>
            <button
              type="button"
              className="game-icon-button"
              onClick={() => setSettingsOpen(true)}
              aria-label="Game settings"
            >
              <Settings size={21} aria-hidden="true" />
            </button>
          </header>

          <section className={`game-opponent ${opponentActive ? 'active' : ''}`}>
            <div className="game-opponent-id">
              <span className="game-opponent-avatar" aria-hidden="true">
                {opponentAvatar}
              </span>
              <div>
                <strong>{opponentName}</strong>
                <span>{opponentDetail}</span>
              </div>
            </div>
            {isAiGame && (
              <div className="game-opponent-clock">
                <span>Opponent</span>
                <strong>{formatTimeMs(opponentClock)}</strong>
              </div>
            )}
            <div className={`game-status ${statusTone}`} role="status" aria-live="polite">
              <span className="game-status-dot" aria-hidden="true" />
              {statusText}
            </div>
          </section>

          {engineError && (
            <div className="game-engine-banner" role="alert">
              <span>Engine issue: {engineError}</span>
              <Button size="sm" onClick={retryEngine}>
                Retry
              </Button>
            </div>
          )}

          <div className="game-board-area" ref={gameBoardAreaRef}>
            <div
              className="game-board-frame"
              style={gameBoardSize ? { width: `${gameBoardSize}px` } : undefined}
            >
              <Board
                fen={fen}
                orientation={settings.boardOrientation}
                selected={selected}
                onSelect={setSelected}
                onMove={handleMove}
                onPromotion={(from, to) => setPromotion({ from, to })}
                legalTargets={legalTargets}
                lastMove={lastMove}
                checkSquare={checkSquare}
                showCheckIndicator={settings.showCheckIndicator}
                disabled={over || aiThinking || paused}
                showLegal={settings.showLegalIndicators}
                boardColor={settings.boardColor}
                pieceStyle={settings.pieceStyle}
                className="game-board"
              />
            </div>
          </div>

          <section className="game-player-section">
            <div className={`game-player ${playerActive ? 'active' : ''}`}>
              <span className="game-player-avatar" aria-hidden="true">
                {playerAvatar}
              </span>
              <div className="game-player-meta">
                <strong>{playerName}</strong>
                <span>
                  {playerColorLabel} · {isAiGame ? 'You' : 'Player 1'}
                </span>
              </div>
              <div className="game-player-clock">{formatTimeMs(playerClock)}</div>
            </div>
            {mode === 'pvp' && (
              <div className={`game-player second ${p2Active ? 'active' : ''}`}>
                <span className="game-player-avatar" aria-hidden="true">
                  2️⃣
                </span>
                <div className="game-player-meta">
                  <strong>Player 2</strong>
                  <span>Black · Player 2</span>
                </div>
                <div className="game-player-clock">{formatTimeMs(clockB)}</div>
              </div>
            )}
            <div className="game-captured" aria-label="Captured pieces">
              <span className="game-captured-label">Captured</span>
              <span className="game-captured-group">
                <i className="captured-dot white" aria-hidden="true" />
                {capturedPieces.capturedByWhite.length}
              </span>
              <span className="game-captured-group">
                <i className="captured-dot black" aria-hidden="true" />
                {capturedPieces.capturedByBlack.length}
              </span>
              {(capturedPieces.capturedByWhite.length > 0 ||
                capturedPieces.capturedByBlack.length > 0) && (
                <span className="game-captured-icons">
                  {capturedPieces.capturedByWhite.slice(0, 8).map((type, index) => (
                    <i key={`w-${type}-${index}`} className="captured-piece black" aria-hidden="true">
                      {pieceUnicode(type, 'b')}
                    </i>
                  ))}
                  {capturedPieces.capturedByBlack.slice(0, 8).map((type, index) => (
                    <i key={`b-${type}-${index}`} className="captured-piece white" aria-hidden="true">
                      {pieceUnicode(type, 'w')}
                    </i>
                  ))}
                  {capturedPieces.capturedByWhite.length + capturedPieces.capturedByBlack.length > 16 && (
                    <em>+</em>
                  )}
                </span>
              )}
            </div>
          </section>

          <div className="game-toolbar" role="group" aria-label="Game actions">
            <Button onClick={() => setGameMenuOpen(true)}>
              <MoreHorizontal size={18} aria-hidden="true" />
              Options
            </Button>
            <Button variant="soft" onClick={claimDraw} disabled={over}>
              <Hand size={18} aria-hidden="true" />
              Draw
            </Button>
            <Button variant="soft" onClick={() => setConfirmResign(true)} disabled={over}>
              <X size={18} aria-hidden="true" />
              Resign
            </Button>
            <Button
              variant="soft"
              onClick={undo}
              disabled={over || aiThinking || moves.length === 0}
            >
              <Undo2 size={18} aria-hidden="true" />
              Undo
            </Button>
          </div>
        </div>
      ) : (
        <div className="page play-page">
      <header className="page-head">
        <div className="play-head-title">
          {logo && <img className="play-logo" src={logo} alt="" aria-hidden="true" />}
          <div>
            <h1>Play</h1>
            <p className="muted">
              {mode === 'ai'
                ? `Against ${activeBot.name} (${activeBot.eloMin}–${activeBot.eloMax}) · ${DIFFICULTIES[difficulty].label}`
                : 'Local two-player'}{' '}
              · {playerColor === 'both' ? 'Split board' : `You play ${playerColor}`}
            </p>
          </div>
        </div>
        <div className="head-actions">
          {androidExperience && (
            <Button variant="ghost" size="sm" onClick={() => setPanelsOpen((v) => !v)}>
              {panelsOpen ? 'Hide panels' : 'Panels'}
            </Button>
          )}
          {onHome && (
            <Button variant="ghost" size="sm" onClick={onHome}>
              Play Home
            </Button>
          )}
          <Button variant="ghost" size="sm" onClick={() => setShowPanel((v) => !v)}>
            {showPanel ? 'Game settings' : 'New game'}
          </Button>
          <Button variant="soft" size="sm" onClick={() => setPaused((v) => !v)}>
            {paused ? 'Resume' : 'Pause'}
          </Button>
        </div>
      </header>

      {engineError && (
        <Card className="notice notice-warn">
          <strong>Engine unavailable</strong>
          <p className="muted">{engineError} You can keep playing locally; computer moves need the engine.</p>
        </Card>
      )}

      {showPanel && (
        <Card className="setup-card">
          <h2>New game</h2>
          <div className="setup-grid">
            <label className="field">
              <span>Mode</span>
              <select value={configMode} onChange={(e) => setConfigMode(e.target.value as GameMode)}>
                <option value="ai">Player vs Computer</option>
                <option value="pvp">Local Player vs Player</option>
              </select>
            </label>
            <label className="field">
              <span>Your colour</span>
              <select value={configColor} onChange={(e) => setConfigColor(e.target.value as 'white' | 'black' | 'random')}>
                <option value="white">White</option>
                <option value="black">Black</option>
                <option value="random">Random</option>
              </select>
            </label>
            <label className="field">
              <span>Difficulty</span>
              <select value={configDifficulty} onChange={(e) => changeDifficulty(e.target.value as Difficulty)}>
                {DIFFICULTY_ORDER.map((d) => (
                  <option key={d} value={d}>
                    {DIFFICULTIES[d].label}
                  </option>
                ))}
              </select>
            </label>
            <div className="field field-wide">
              <span>Opponent</span>
              <div className="bot-summary">
                <span className="bot-avatar small">{configBot.avatar}</span>
                <span className="bot-summary-text">
                  <strong>{configBot.name}</strong>
                  <small>
                    {configBot.eloMin}–{configBot.eloMax} · {configBot.style}
                  </small>
                </span>
                <Button variant="soft" size="sm" onClick={() => setBotPickerOpen(true)}>
                  Change
                </Button>
              </div>
            </div>
            <label className="field">
              <span>Clock (minutes)</span>
              <select value={configMinutes} onChange={(e) => setConfigMinutes(Number(e.target.value))}>
                {[5, 10, 15, 30].map((m) => (
                  <option key={m} value={m}>
                    {m} minutes
                  </option>
                ))}
              </select>
            </label>
          </div>
          <div className="setup-actions">
            <Button
              variant="green"
              onClick={() => setStartPopup(true)}
            >
              Start game
            </Button>
            {current && (
              <Button variant="ghost" onClick={() => setConfirmNew(true)}>
                Discard current game
              </Button>
            )}
          </div>
        </Card>
      )}

      <div
        className={`play-layout ${androidExperience && !panelsOpen ? 'panels-closed' : ''}`}
      >
        <section className="board-column" aria-label="Game board">
          <div className="players-bar">
            <PlayerChip
              name={whiteName}
              avatar={whiteAvatar}
              color="white"
              timeMs={clockW}
              state={chipState('w')}
              lowTime={whiteLow}
            />
            <PlayerChip
              name={blackName}
              avatar={blackAvatar}
              color="black"
              timeMs={clockB}
              state={chipState('b')}
              lowTime={blackLow}
            />
          </div>

          <div className="captured-bar" aria-label="Captured pieces">
            <div className="captured-group">
              <span className="captured-label">
                <span className="captured-dot white" /> White captured
              </span>
              <div className="captured-pieces">
                {capturedPieces.capturedByWhite.length > 0 ? (
                  capturedPieces.capturedByWhite.map((type, index) => (
                    <span key={`w-${type}-${index}`} className={`captured-piece black`}>
                      {pieceUnicode(type, 'b')}
                    </span>
                  ))
                ) : (
                  <span className="muted small">None</span>
                )}
              </div>
            </div>
            <div className="captured-group">
              <span className="captured-label">
                <span className="captured-dot black" /> Black captured
              </span>
              <div className="captured-pieces">
                {capturedPieces.capturedByBlack.length > 0 ? (
                  capturedPieces.capturedByBlack.map((type, index) => (
                    <span key={`b-${type}-${index}`} className={`captured-piece white`}>
                      {pieceUnicode(type, 'w')}
                    </span>
                  ))
                ) : (
                  <span className="muted small">None</span>
                )}
              </div>
            </div>
          </div>

          <div className="board-shell">
            <div className="board-wrap">
              <div className="board-frame">
                <Board
                  fen={fen}
                  orientation={settings.boardOrientation}
                  selected={selected}
                  onSelect={setSelected}
                  onMove={handleMove}
                  onPromotion={(from, to) => setPromotion({ from, to })}
                  legalTargets={legalTargets}
                  lastMove={lastMove}
                  checkSquare={checkSquare}
                  showCheckIndicator={settings.showCheckIndicator}
                  disabled={over || aiThinking || paused}
                  showLegal={settings.showLegalIndicators}
                  boardColor={settings.boardColor}
                  pieceStyle={settings.pieceStyle}
                />
              </div>
              <EvalBar value={evalLine} busy={evalBusy} orientation="vertical" />
            </div>
            <EvalBar value={evalLine} busy={evalBusy} orientation="horizontal" />

            <div className="board-controls">
              <div className="board-status">
                <Badge tone={paused ? 'amber' : over ? 'red' : aiThinking ? 'blue' : 'green'}>
                  {paused
                    ? 'Paused'
                    : over
                      ? 'Game over'
                      : aiThinking
                        ? 'Engine thinking'
                        : humanTurn
                          ? 'Your move'
                          : 'Opponent move'}
                </Badge>
                <Badge tone="neutral">{mode === 'ai' ? DIFFICULTIES[difficulty].label : 'Local'}</Badge>
              </div>
              <div className="board-controls-actions">
                <Button variant="soft" size="sm" onClick={undo} disabled={over || aiThinking || moves.length === 0}>
                  Undo
                </Button>
                <Button variant="soft" size="sm" onClick={redo} disabled={over || redoMoves.length === 0}>
                  Redo
                </Button>
                <Button variant="soft" size="sm" onClick={claimDraw} disabled={over}>
                  Draw
                </Button>
                <Button variant="danger" size="sm" onClick={() => setConfirmResign(true)} disabled={over}>
                  Resign
                </Button>
                <Button variant="ghost" size="sm" onClick={flipBoard}>
                  Flip board
                </Button>
              </div>
            </div>
            {engineError && (
              <Card className="engine-error">
                <div>
                  <strong>Engine issue</strong>
                  <p className="muted">{engineError}</p>
                </div>
                <Button size="sm" onClick={retryAi}>
                  Retry
                </Button>
              </Card>
            )}
          </div>
        </section>

        <aside className="play-side">
          {(!androidExperience || panelsOpen) && (
            <PlayPanels
              moves={moves}
              currentEval={evalLine}
              evalBusy={evalBusy}
              evalHistory={visibleEvalHistory}
              bestMove={bestMove}
              pv={pvSan}
              depth={evalLine?.depth ?? 0}
              over={over}
              game={reviewTarget}
              mode={mode}
              difficulty={difficulty}
              opponentName={mode === 'ai' ? activeBot.name : 'Second player'}
              rating={profile.rating}
              onOpenReview={openReview}
            />
          )}
        </aside>
      </div>

      {current && !showPanel && !autoStart && (
        <Card className="resume-banner">
          <div>
            <strong>Resuming an unfinished game</strong>
            <p className="muted">
              {moves.length} moves played · {mode === 'ai' ? DIFFICULTIES[difficulty].label : 'Local'} ·{' '}
              {String(Math.floor(clockW / 60000)).padStart(2, '0')}:{String(Math.floor((clockW % 60000) / 1000)).padStart(2, '0')}{' '}
              left for White
            </p>
          </div>
          <div className="row">
            <Button variant="green" size="sm" onClick={() => setResumeOpen(false)}>
              Resume game
            </Button>
            <Button variant="soft" size="sm" onClick={() => setConfirmNew(true)}>
              New game
            </Button>
            <Button variant="ghost" size="sm" onClick={() => navigate('history')}>
              Game history
            </Button>
          </div>
        </Card>
      )}

      </div>
    )}

      <Modal
        open={gameMenuOpen}
        onClose={() => setGameMenuOpen(false)}
        title="Game options"
        description="Secondary game actions. Primary actions stay in the toolbar."
        size="sm"
        footer={
          <Button variant="ghost" onClick={() => setGameMenuOpen(false)}>
            Close
          </Button>
        }
      >
        <div className="game-menu-list">
          <button type="button" onClick={() => { setGameMenuOpen(false); redo(); }} disabled={over || redoMoves.length === 0}>
            <Undo2 size={17} aria-hidden="true" /> Redo
          </button>
          <button type="button" onClick={() => { setGameMenuOpen(false); flipBoard(); }}>
            <MoreHorizontal size={17} aria-hidden="true" /> Flip board
          </button>
          <button type="button" onClick={() => { setGameMenuOpen(false); setStartPopup(true); }}>
            <MoreHorizontal size={17} aria-hidden="true" /> New game
          </button>
          <button type="button" onClick={() => { setGameMenuOpen(false); openReview(); }}>
            <MoreHorizontal size={17} aria-hidden="true" /> Review game
          </button>
        </div>
      </Modal>

      <Modal
        open={settingsOpen}
        onClose={() => setSettingsOpen(false)}
        title="Game settings"
        description="Quick game display options. Full settings remain in Settings."
        size="sm"
        footer={
          <Button variant="ghost" onClick={() => setSettingsOpen(false)}>
            Close
          </Button>
        }
      >
        <div className="game-settings-list">
          <button type="button" onClick={() => { flipBoard(); setSettingsOpen(false); }}>
            <MoreHorizontal size={17} aria-hidden="true" /> Flip board
          </button>
          <button
            type="button"
            onClick={() => updateSettings({ showLegalIndicators: !settings.showLegalIndicators })}
          >
            <MoreHorizontal size={17} aria-hidden="true" /> Legal moves:{' '}
            {settings.showLegalIndicators ? 'On' : 'Off'}
          </button>
          <button
            type="button"
            onClick={() => updateSettings({ showCheckIndicator: !settings.showCheckIndicator })}
          >
            <MoreHorizontal size={17} aria-hidden="true" /> Check highlight:{' '}
            {settings.showCheckIndicator ? 'On' : 'Off'}
          </button>
          <button type="button" onClick={() => { setSettingsOpen(false); setStartPopup(true); }}>
            <MoreHorizontal size={17} aria-hidden="true" /> New game
          </button>
        </div>
      </Modal>

      <ConfirmDialog
        open={confirmLeave}
        onClose={() => setConfirmLeave(false)}
        onConfirm={() => {
          setConfirmLeave(false);
          onHome?.();
        }}
        title="Leave this game?"
        message="Your current game will be saved so you can resume it later."
        confirmLabel="Leave game"
      />

      <Modal
        open={resumeOpen && Boolean(current)}
        onClose={() => setResumeOpen(false)}
        title="Resume game?"
        description={`${moves.length} moves played · ${mode === 'ai' ? DIFFICULTIES[difficulty].label : 'Local'} · ${String(Math.floor(clockW / 60000)).padStart(2, '0')}:${String(Math.floor((clockW % 60000) / 1000)).padStart(2, '0')} left for White`}
        footer={
          <>
            <Button variant="ghost" onClick={() => setConfirmNew(true)}>
              New game
            </Button>
            <Button variant="green" onClick={() => setResumeOpen(false)}>
              Resume game
            </Button>
          </>
        }
      >
        <div className="resume-summary">
          <span className="start-avatar">{mode === 'ai' ? activeBot.avatar : '👥'}</span>
          <div>
            <strong>{mode === 'ai' ? activeBot.name : 'Second player'}</strong>
            <p className="muted">
              {mode === 'ai'
                ? `${activeBot.eloMin}–${activeBot.eloMax} Elo · ${DIFFICULTIES[difficulty].label}`
                : 'Local player vs player'}
            </p>
          </div>
        </div>
      </Modal>

      <BotPicker
        open={botPickerOpen}
        onClose={() => setBotPickerOpen(false)}
        onSelect={(bot) => {
          newGame({ bot, mode: 'ai', color: 'white', minutes: configMinutes });
          setBotPickerOpen(false);
        }}
        selectedId={configBotId}
      />

      <Modal
        open={promotion !== null}
        onClose={() => setPromotion(null)}
        title="Promote pawn"
        description="Choose the promotion piece."
        size="sm"
      >
        <div className="promotion-grid">
          {(['q', 'r', 'b', 'n'] as const).map((p) => (
            <button key={p} className="promotion-btn" onClick={() => applyPromotion(p)}>
              <span className={`piece w classic`}>{pieceUnicode(p, 'w')}</span>
              <strong>{p.toUpperCase()}</strong>
            </button>
          ))}
        </div>
      </Modal>

      <ConfirmDialog
        open={confirmNew}
        onClose={() => setConfirmNew(false)}
        onConfirm={() => {
          setConfirmNew(false);
          newGame();
        }}
        title="Start a new game?"
        message="The current game will be discarded. Finished games are always saved."
        confirmLabel="Discard and start"
        danger
      />

      <ConfirmDialog
        open={confirmResign}
        onClose={() => setConfirmResign(false)}
        onConfirm={resign}
        title="Resign this game?"
        message="This cannot be undone. The result will be saved."
        confirmLabel="Resign"
        danger
      />

      <Modal
        open={startPopup}
        onClose={() => setStartPopup(false)}
        title="Ready to play?"
        description="Confirm the match details before the clock starts."
        size="md"
        footer={
          <>
            <Button variant="ghost" onClick={() => setStartPopup(false)}>
              Back
            </Button>
            <Button
              variant="green"
              onClick={() => {
                setStartPopup(false);
                setShowPanel(false);
                newGame();
              }}
            >
              Start game
            </Button>
          </>
        }
      >
        <div className="start-popup">
          <div className="start-hero">
            <span className="start-avatar">{configMode === 'pvp' ? '👥' : configBot.avatar}</span>
            <div>
              <h3>{configMode === 'pvp' ? 'Local two-player game' : `Play ${configBot.name}`}</h3>
              <p className="muted">
                {configMode === 'pvp'
                  ? 'Same device, take turns'
                  : `${configBot.eloMin}–${configBot.eloMax} Elo · ${configBot.style}`}
              </p>
            </div>
          </div>
          <div className="start-grid">
            <div>
              <span>Opponent</span>
              <strong>{configMode === 'pvp' ? 'Second player' : configBot.name}</strong>
            </div>
            <div>
              <span>Elo</span>
              <strong>{configMode === 'pvp' ? '—' : `${configBot.eloMin}–${configBot.eloMax}`}</strong>
            </div>
            <div>
              <span>Difficulty</span>
              <strong>{configMode === 'pvp' ? '—' : DIFFICULTIES[configDifficulty].label}</strong>
            </div>
            <div>
              <span>Your colour</span>
              <strong>{configMode === 'pvp' ? 'Both' : configColor === 'random' ? 'Random' : configColor}</strong>
            </div>
            <div>
              <span>Time control</span>
              <strong>{configMinutes} minutes</strong>
            </div>
            <div>
              <span>Mode</span>
              <strong>{configMode === 'ai' ? 'Player vs Computer' : 'Local player vs player'}</strong>
            </div>
          </div>
          {current && (
            <p className="start-warning">
              Starting a new game discards the unfinished game ({moves.length} moves). Finished games are always saved.
            </p>
          )}
        </div>
      </Modal>

      {showResult && finalRecord && (
        <div className="result-overlay" role="dialog" aria-modal="true" aria-label="Game result">
          <Card className={`result-card ${finalRecord.result}`}>
            <div className="result-brand">
              {logo && <img className="result-logo" src={logo} alt="ChessPro" />}
            </div>
            <div className="result-celebration" aria-hidden="true">
              {Array.from({ length: 14 }).map((_, index) => (
                <span
                  key={index}
                  style={{
                    left: `${(index * 7 + 5) % 100}%`,
                    animationDelay: `${index * 0.08}s`,
                    animationDuration: `${1.8 + (index % 5) * 0.2}s`,
                  }}
                />
              ))}
            </div>
            <div className="result-kicker">
              {finalRecord.result === 'win' ? 'VICTORY' : finalRecord.result === 'loss' ? 'DEFEAT' : 'DRAW'}
            </div>
            <div className="result-icon">{outcomeIcon}</div>
            <h2>{outcomeTitle}</h2>
            <p className="muted">
              {result?.reason} · {finalRecord.moves.length} moves · {formatDuration(finalRecord.durationSec)}
            </p>
            <div className="result-opponent">
              <span className="bot-avatar">{isAiGame ? activeBot.avatar : '👥'}</span>
              <div>
                <strong>{isAiGame ? activeBot.name : 'Second player'}</strong>
                <small>
                  {isAiGame
                    ? `${activeBot.eloMin}–${activeBot.eloMax} Elo · ${DIFFICULTIES[difficulty].label}`
                    : finalRecord.winner === 'draw'
                      ? 'Even game'
                      : `${finalRecord.winner === 'white' ? 'White' : 'Black'} wins`}
                </small>
              </div>
            </div>
            <div className="result-stats">
              <div>
                <span>Moves</span>
                <strong>{finalRecord.moves.length}</strong>
              </div>
              <div>
                <span>Time</span>
                <strong>{formatDuration(finalRecord.durationSec)}</strong>
              </div>
              <div>
                <span>Rating</span>
                <strong>
                  {isAiGame && finalRecord.ratingChange !== undefined
                    ? `${finalRecord.ratingChange > 0 ? '+' : ''}${finalRecord.ratingChange}`
                    : '—'}
                </strong>
              </div>
              <div>
                <span>Result</span>
                <strong>{outcomeLabel}</strong>
              </div>
            </div>
            <div className="result-actions">
              <Button
                variant="green"
                onClick={() => {
                  if (finalRecord) openReviewFor(finalRecord);
                }}
              >
                Review game
              </Button>
              <Button
                variant="soft"
                onClick={() => {
                  setShowPanel(true);
                  newGame();
                }}
              >
                New game
              </Button>
              <Button variant="ghost" onClick={() => navigate('dashboard')}>
                Dashboard
              </Button>
              {onHome && (
                <Button variant="ghost" onClick={onHome}>
                  Return home
                </Button>
              )}
              <Button variant="ghost" size="sm" onClick={() => setShowResult(false)}>
                View board
              </Button>
            </div>
          </Card>
        </div>
      )}
    </>
  );
}
