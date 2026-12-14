import { useEffect, useMemo, useRef, useState } from 'react';
import type { Difficulty, GameMode, GameRecord, GameResult, Winner } from '../types';
import { DIFFICULTIES, DIFFICULTY_ORDER, ChessEngine, createEngine } from '../core/engine';
import { START_FEN, createChess, isPromotionMove, pieceUnicode } from '../core/chess';
import { buildPgn } from '../core/format';
import { ratingChange } from '../core/elo';
import { Board } from '../components/Board';
import { Clock } from '../components/Clock';
import { MoveList } from '../components/MoveList';
import { ConfirmDialog, Modal } from '../components/Modal';
import { Button, Card, Badge } from '../components/UI';
import { playSfx, setMusic, syncMusic } from '../core/sound';
import { useApp } from '../core/store';
import { PERFORMANCE_PRESETS } from '../core/settings';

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

export default function Play() {
  const {
    settings,
    profile,
    current,
    finishGame,
    clearCurrent,
    persistCurrent,
    openReviewFor,
    navigate,
  } = useApp();

  const engineRef = useRef<ChessEngine | null>(null);
  const [engineReady, setEngineReady] = useState(false);
  const lastMoveByAI = useRef(false);
  const finishing = useRef(false);
  const clocksRef = useRef({ w: settings.defaultClock * 1000, b: settings.defaultClock * 1000 });
  const baseClockRef = useRef(settings.defaultClock * 1000);

  const [mode, setMode] = useState<GameMode>(current?.mode ?? 'ai');
  const [difficulty, setDifficulty] = useState<Difficulty>(current?.difficulty ?? settings.defaultDifficulty);
  const [playerColor, setPlayerColor] = useState<'white' | 'black' | 'both'>(
    current?.mode === 'ai' ? (current?.playerColor === 'black' ? 'black' : 'white') : 'both',
  );
  const [moves, setMoves] = useState<string[]>(current?.moves ?? []);
  const [clockW, setClockW] = useState(current?.clockWhiteMs ?? settings.defaultClock * 1000);
  const [clockB, setClockB] = useState(current?.clockBlackMs ?? settings.defaultClock * 1000);
  const [startedAt, setStartedAt] = useState(current?.startedAt ?? Date.now());
  const [selected, setSelected] = useState<string | null>(null);
  const [lastMove, setLastMove] = useState<{ from: string; to: string } | null>(null);
  const [checkSquare, setCheckSquare] = useState<string | null>(null);
  const [over, setOver] = useState(false);
  const [showResult, setShowResult] = useState(false);
  const [result, setResult] = useState<GameOver | null>(null);
  const [finalRecord, setFinalRecord] = useState<GameRecord | null>(null);
  const [aiThinking, setAiThinking] = useState(false);
  const [promotion, setPromotion] = useState<{ from: string; to: string } | null>(null);
  const [showPanel, setShowPanel] = useState(!current);
  const [paused, setPaused] = useState(false);
  const [confirmNew, setConfirmNew] = useState(false);
  const [confirmResign, setConfirmResign] = useState(false);
  const [redoMoves, setRedoMoves] = useState<string[]>([]);
  const [engineError, setEngineError] = useState<string | null>(null);
  const [configMode, setConfigMode] = useState<GameMode>(current?.mode ?? 'ai');
  const [configColor, setConfigColor] = useState<'white' | 'black' | 'random'>(
    current?.mode === 'ai' && current?.playerColor !== 'both' ? (current.playerColor as 'white' | 'black') : 'white',
  );
  const [configDifficulty, setConfigDifficulty] = useState<Difficulty>(current?.difficulty ?? settings.defaultDifficulty);
  const [configMinutes, setConfigMinutes] = useState(Math.max(1, Math.round(settings.defaultClock / 60)));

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
  const turnColor = chess.turn();
  const humanTurn =
    mode === 'ai' && playerColor !== 'both'
      ? turnColor === (playerColor === 'white' ? 'w' : 'b')
      : true;
  const activeClock: 'w' | 'b' = turnColor === 'b' ? 'b' : 'w';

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
  }, []);

  useEffect(() => {
    const engine = engineRef.current;
    if (!engine) return;
    engine
      .configure({ threads: settings.engineThreads, hashMb: settings.engineHashMb })
      .catch(() => undefined);
  }, [settings.engineThreads, settings.engineHashMb]);

  useEffect(() => {
    setMusic(settings, true);
    syncMusic(settings);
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
      aiRating = AI_RATINGS[difficulty];
      rec = {
        ...base,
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
    window.setTimeout(() => playSfx('end', settings), 600);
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
    setCheckSquare(isCheck ? kingSquare(chess, chess.turn()) : null);
    lastMoveByAI.current = byAI;
    playSfx(
      isMate ? 'checkmate' : isCapture ? 'capture' : isPromotion ? 'promotion' : isCastle ? 'castling' : isCheck ? 'check' : 'move',
      settings,
    );

    window.setTimeout(() => {
      const now = createChess();
      for (const s of [...moves, mv.san]) now.move(s);
      const st = statusOf(now);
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
          fen: now.fen(),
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
    if (mode !== 'ai' || over || aiThinking || playerColor === 'both') return;
    if (turnColor === (playerColor === 'white' ? 'w' : 'b')) return;
    const engine = engineRef.current;
    if (!engine || !engineReady) return;
    const cfg = DIFFICULTIES[difficulty];
    const cap = PERFORMANCE_PRESETS[settings.performanceProfile].engineDepthCap;
    const depth = Math.min(cfg.depth, cap);
    setAiThinking(true);
    const ac = new AbortController();
    engine
      .analyze(fen, { depth, movetime: cfg.movetime, abortSignal: ac.signal })
      .then((line) => {
        if (!line?.pv?.length) {
          setAiThinking(false);
          return;
        }
        const mv = line.pv[0];
        if (!/^[a-h][1-8][a-h][1-8][qrbn]?$/.test(mv)) {
          setAiThinking(false);
          return;
        }
        commitMove(mv.slice(0, 2), mv.slice(2, 4), mv.length > 4 ? (mv[4] as 'q' | 'r' | 'b' | 'n') : undefined, true);
        setAiThinking(false);
      })
      .catch(() => setAiThinking(false));
    return () => ac.abort();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [fen, mode, playerColor, over, aiThinking, difficulty, settings.performanceProfile, engineReady]);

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
    playSfx('ui', settings);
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

  function newGame() {
    clearCurrent();
    const clocks = initialClocks(configMinutes * 60);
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
    setMode(configMode);
    setDifficulty(configDifficulty);
    setPlayerColor(
      configMode === 'pvp'
        ? 'both'
        : configColor === 'random'
          ? Math.random() < 0.5
            ? 'white'
            : 'black'
          : configColor,
    );
    setShowPanel(false);
    setPaused(false);
    lastMoveByAI.current = false;
    finishing.current = false;
    playSfx('start', settings);
  }

  function resign() {
    finishing.current = false;
    const winner: Winner = mode === 'ai' && playerColor === 'white' ? 'black' : 'black';
    finishGameNow(winner, 'Resignation');
  }

  function claimDraw() {
    finishGameNow('draw', 'Draw agreement');
  }

  const difficultyCfg = DIFFICULTIES[difficulty];

  return (
    <div className="page play-page">
      <header className="page-head">
        <div>
          <h1>Play</h1>
          <p className="muted">
            {mode === 'ai' ? `Against ${DIFFICULTIES[difficulty].label}` : 'Local two-player'} ·{' '}
            {playerColor === 'both' ? 'Split board' : `You play ${playerColor}`}
          </p>
        </div>
        <div className="head-actions">
          <Button variant="ghost" size="sm" onClick={() => setShowPanel((v) => !v)}>
            {showPanel ? 'Game settings' : 'New game'}
          </Button>
          <Button variant="soft" size="sm" onClick={undo} disabled={over || moves.length === 0 || aiThinking}>
            Undo
          </Button>
          <Button variant="soft" size="sm" onClick={redo} disabled={over || redoMoves.length === 0}>
            Redo
          </Button>
          <Button variant="ghost" size="sm" onClick={() => setPaused((v) => !v)}>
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
              <select value={configDifficulty} onChange={(e) => setConfigDifficulty(e.target.value as Difficulty)}>
                {DIFFICULTY_ORDER.map((d) => (
                  <option key={d} value={d}>
                    {DIFFICULTIES[d].label}
                  </option>
                ))}
              </select>
            </label>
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
              onClick={() => {
                setShowPanel(false);
                newGame();
              }}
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

      {current && !showPanel && (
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
            <Button variant="soft" size="sm" onClick={() => setConfirmNew(true)}>
              New game
            </Button>
            <Button variant="ghost" size="sm" onClick={() => navigate('history')}>
              Game history
            </Button>
          </div>
        </Card>
      )}

      <div className="play-layout">
        <section className="board-stage">
          <div className="board-meta">
            <Badge tone="blue">{mode === 'ai' ? DIFFICULTIES[difficulty].label : 'Local'}</Badge>
            <Badge tone="neutral">
              {aiThinking ? 'Engine thinking…' : over ? 'Game over' : humanTurn ? 'Your move' : 'Opponent move'}
            </Badge>
            <span className="spacer" />
            <Badge tone={paused ? 'amber' : 'green'}>{paused ? 'Paused' : 'Running'}</Badge>
          </div>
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
            disabled={over || aiThinking || paused}
            showLegal={settings.showLegalIndicators}
            boardColor={settings.boardColor}
            pieceStyle={settings.pieceStyle}
          />
          <div className="board-footer">
            <Clock whiteMs={clockW} blackMs={clockB} active={activeClock} running={!paused && !over} compact />
            <div className="board-footer-actions">
              <Button variant="soft" size="sm" onClick={claimDraw} disabled={over}>
                Draw
              </Button>
              <Button variant="danger" size="sm" onClick={() => setConfirmResign(true)} disabled={over}>
                Resign
              </Button>
            </div>
          </div>
        </section>

        <aside className="play-side">
          <Card className="side-card">
            <h3>Move list</h3>
            <MoveList moves={moves} currentPly={moves.length} />
            <div className="side-actions">
              <Button variant="soft" size="sm" onClick={undo} disabled={moves.length === 0 || aiThinking}>
                Undo
              </Button>
              <Button variant="soft" size="sm" onClick={redo} disabled={redoMoves.length === 0}>
                Redo
              </Button>
            </div>
          </Card>

          <Card className="side-card">
            <h3>Game info</h3>
            <div className="kv">
              <span>Mode</span>
              <strong>{mode === 'ai' ? 'vs Computer' : 'Local'}</strong>
            </div>
            <div className="kv">
              <span>Difficulty</span>
              <strong>{mode === 'ai' ? DIFFICULTIES[difficulty].label : '—'}</strong>
            </div>
            <div className="kv">
              <span>Move</span>
              <strong>{moves.length}</strong>
            </div>
            <div className="kv">
              <span>Rating</span>
              <strong>{profile.rating}</strong>
            </div>
            <div className="side-actions">
              <Button variant="ghost" size="sm" onClick={() => navigate('history')}>
                History
              </Button>
              <Button variant="ghost" size="sm" onClick={() => navigate('statistics')}>
                Statistics
              </Button>
            </div>
          </Card>

          <Card className="side-card">
            <h3>Engine</h3>
            <p className="muted small">
              Stockfish 19 · depth {Math.min(difficultyCfg.depth, PERFORMANCE_PRESETS[settings.performanceProfile].engineDepthCap)} ·{' '}
              {settings.performanceProfile}
            </p>
            <div className="kv">
              <span>Analysis depth</span>
              <strong>{settings.analysisDepth}</strong>
            </div>
            <div className="kv">
              <span>Hash</span>
              <strong>{settings.engineHashMb} MB</strong>
            </div>
          </Card>
        </aside>
      </div>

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

      {showResult && finalRecord && (
        <div className="result-overlay" role="dialog" aria-modal="true" aria-label="Game result">
          <Card className="result-card">
            <div className="result-icon">
              {result?.winner === 'draw' ? '🤝' : result?.winner === 'white' ? '♔' : '♚'}
            </div>
            <h2>
              {result?.winner === 'draw'
                ? 'Draw'
                : result?.winner === 'white'
                  ? 'White wins'
                  : 'Black wins'}
            </h2>
            <p className="muted">
              {result?.reason} · {finalRecord.moves.length} moves · {finalRecord.durationSec}s
            </p>
            {mode === 'ai' && (
              <p className="rating-change">
                {finalRecord.ratingChange && finalRecord.ratingChange > 0 ? '+' : ''}
                {finalRecord.ratingChange ?? 0} rating · local rating {profile.rating}
              </p>
            )}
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
              <Button variant="ghost" onClick={() => setShowResult(false)}>
                View board
              </Button>
            </div>
          </Card>
        </div>
      )}
    </div>
  );
}
