import { useState } from 'react';
import { BarChart3, ListOrdered, Scale, Trophy } from 'lucide-react';
import type { Difficulty, GameMode, GameRecord } from '../types';
import { DIFFICULTIES } from '../core/engine';
import { normalizeEval, type EvalInput } from '../core/eval';
import type { EvalPoint } from './EvalGraph';
import { MoveList } from './MoveList';
import { EvalGraph } from './EvalGraph';
import { Badge, Button, Card } from './UI';

type Tab = 'moves' | 'analysis' | 'review';

export type PlayPanelsProps = {
  moves: string[];
  currentEval: EvalInput | null;
  evalBusy: boolean;
  evalHistory: EvalPoint[];
  bestMove: string | null;
  pv: string[];
  depth: number;
  over: boolean;
  game: GameRecord | null;
  mode: GameMode;
  difficulty: Difficulty;
  opponentName: string;
  rating: number;
  onOpenReview: () => void;
};

function formatDuration(seconds: number): string {
  const minutes = Math.floor(seconds / 60);
  const rest = seconds % 60;
  return `${minutes}:${String(rest).padStart(2, '0')}`;
}

function AnalysisBody({
  currentEval,
  evalBusy,
  evalHistory,
  bestMove,
  pv,
  depth,
}: {
  currentEval: EvalInput | null;
  evalBusy: boolean;
  evalHistory: EvalPoint[];
  bestMove: string | null;
  pv: string[];
  depth: number;
}) {
  const label = normalizeEval(currentEval).label;
  return (
    <div className="panel-body">
      <div className="analysis-summary">
        <div className="analysis-score">
          <span className="analysis-label">Evaluation</span>
          <strong>{label}</strong>
        </div>
        <div className="analysis-score">
          <span className="analysis-label">Depth</span>
          <strong>{depth > 0 ? depth : '—'}</strong>
        </div>
      </div>
      {evalHistory.length === 0 ? (
        <p className="muted small">{evalBusy ? 'Analyzing the position…' : 'Evaluation will appear here.'}</p>
      ) : (
        <EvalGraph data={evalHistory} height={110} />
      )}
      <div className="kv">
        <span>Best move</span>
        <strong>{bestMove ?? '—'}</strong>
      </div>
      <div className="kv">
        <span>Principal variation</span>
        <strong className="pv-line">{pv.length > 0 ? pv.join(' ') : '—'}</strong>
      </div>
      {evalBusy && <p className="muted small">Updating evaluation…</p>}
    </div>
  );
}

function MovesBody({ moves }: { moves: string[] }) {
  return (
    <div className="panel-body">
      <MoveList moves={moves} currentPly={moves.length} />
      <p className="muted small moves-hint">
        {moves.length} {moves.length === 1 ? 'ply' : 'plies'} recorded
      </p>
    </div>
  );
}

function GameInfoBody({
  game,
  mode,
  difficulty,
  opponentName,
  rating,
  onOpenReview,
}: {
  game: GameRecord | null;
  mode: GameMode;
  difficulty: Difficulty;
  opponentName: string;
  rating: number;
  onOpenReview: () => void;
}) {
  const result = !game
    ? 'No game'
    : game.result === 'ongoing'
      ? 'In progress'
      : game.winner === 'draw'
        ? 'Draw'
        : game.winner === 'white'
          ? 'White wins'
          : 'Black wins';

  return (
    <div className="panel-body">
      <div className="kv">
        <span>Mode</span>
        <strong>{mode === 'ai' ? 'Player vs computer' : 'Local two-player'}</strong>
      </div>
      <div className="kv">
        <span>Opponent</span>
        <strong>{opponentName}</strong>
      </div>
      <div className="kv">
        <span>Difficulty</span>
        <strong>{mode === 'ai' ? DIFFICULTIES[difficulty].label : '—'}</strong>
      </div>
      <div className="kv">
        <span>Moves</span>
        <strong>{game?.moves.length ?? 0}</strong>
      </div>
      <div className="kv">
        <span>Rating</span>
        <strong>{rating}</strong>
      </div>
      <div className="kv">
        <span>Result</span>
        <strong>{result}</strong>
      </div>
      {game?.ratingChange !== undefined && (
        <div className="kv">
          <span>Rating change</span>
          <strong className={game.ratingChange > 0 ? 'positive' : game.ratingChange < 0 ? 'negative' : ''}>
            {game.ratingChange > 0 ? '+' : ''}
            {game.ratingChange}
          </strong>
        </div>
      )}
      {game && (
        <p className="muted small">
          {game.result === 'ongoing' ? 'Game in progress.' : `${game.endedReason ?? 'Game finished'} · ${formatDuration(game.durationSec)}`}
        </p>
      )}
      <Button variant="soft" size="sm" onClick={onOpenReview} disabled={!game}>
        <Scale size={14} /> Open full review
      </Button>
    </div>
  );
}

export function PlayPanels(props: PlayPanelsProps) {
  const [activeTab, setActiveTab] = useState<Tab>('moves');
  const tabs: { id: Tab; label: string; icon: typeof ListOrdered }[] = [
    { id: 'moves', label: 'Moves', icon: ListOrdered },
    { id: 'analysis', label: 'Analysis', icon: BarChart3 },
    { id: 'review', label: 'Review', icon: Trophy },
  ];

  return (
    <>
      <div className="play-panels play-panels-desktop">
        <Card className="side-card">
          <div className="panel-head">
            <h3>Move list</h3>
            <Badge tone="neutral">{props.moves.length}</Badge>
          </div>
          <MovesBody moves={props.moves} />
        </Card>

        <Card className="side-card">
          <div className="panel-head">
            <h3>Analysis</h3>
            <Badge tone={props.evalBusy ? 'blue' : 'neutral'}>{props.evalBusy ? 'Live' : 'Engine'}</Badge>
          </div>
          <AnalysisBody
            currentEval={props.currentEval}
            evalBusy={props.evalBusy}
            evalHistory={props.evalHistory}
            bestMove={props.bestMove}
            pv={props.pv}
            depth={props.depth}
          />
        </Card>

        <Card className="side-card">
          <div className="panel-head">
            <h3>Game info</h3>
            <Badge tone={props.over ? 'green' : 'neutral'}>{props.over ? 'Finished' : 'Live'}</Badge>
          </div>
          <GameInfoBody
            game={props.game}
            mode={props.mode}
            difficulty={props.difficulty}
            opponentName={props.opponentName}
            rating={props.rating}
            onOpenReview={props.onOpenReview}
          />
        </Card>
      </div>

      <div className="play-panels play-panels-mobile">
        <div className="panel-tabs" role="tablist" aria-label="Game panels">
          {tabs.map((tab) => {
            const Icon = tab.icon;
            return (
              <button
                key={tab.id}
                id={`chesspro-tab-${tab.id}`}
                type="button"
                role="tab"
                aria-selected={activeTab === tab.id}
                aria-controls="chesspro-tab-panel"
                className={`panel-tab ${activeTab === tab.id ? 'active' : ''}`}
                onClick={() => setActiveTab(tab.id)}
              >
                <Icon size={16} />
                {tab.label}
              </button>
            );
          })}
        </div>

        <div
          id="chesspro-tab-panel"
          className="panel-tab-panel"
          role="tabpanel"
          aria-labelledby={`chesspro-tab-${activeTab}`}
        >
          {activeTab === 'moves' && (
            <Card className="side-card">
              <div className="panel-head">
                <h3>Moves</h3>
                <Badge tone="neutral">{props.moves.length}</Badge>
              </div>
              <MovesBody moves={props.moves} />
            </Card>
          )}

          {activeTab === 'analysis' && (
            <Card className="side-card">
              <div className="panel-head">
                <h3>Analysis</h3>
                <Badge tone={props.evalBusy ? 'blue' : 'neutral'}>{props.evalBusy ? 'Live' : 'Engine'}</Badge>
              </div>
              <AnalysisBody
                currentEval={props.currentEval}
                evalBusy={props.evalBusy}
                evalHistory={props.evalHistory}
                bestMove={props.bestMove}
                pv={props.pv}
                depth={props.depth}
              />
            </Card>
          )}

          {activeTab === 'review' && (
            <Card className="side-card">
              <div className="panel-head">
                <h3>Game review</h3>
                <Badge tone="neutral">{props.over ? 'Finished' : 'Live'}</Badge>
              </div>
              <div className="panel-body">
                <div className="review-note">
                  <Trophy size={18} />
                  <div>
                    <strong>Review this game</strong>
                    <span>Full engine analysis, classifications and a move-by-move walkthrough.</span>
                  </div>
                </div>
                <GameInfoBody
                  game={props.game}
                  mode={props.mode}
                  difficulty={props.difficulty}
                  opponentName={props.opponentName}
                  rating={props.rating}
                  onOpenReview={props.onOpenReview}
                />
              </div>
            </Card>
          )}
        </div>
      </div>
    </>
  );
}