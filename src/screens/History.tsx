import { useMemo, useState } from 'react';
import { Download, Flag, Trash2, Trophy } from 'lucide-react';
import type { GameRecord, GameResult } from '../types';
import { useApp } from '../core/store';
import { buildPgn } from '../core/format';
import { Button, Card, Badge, EmptyState } from '../components/UI';
import { ConfirmDialog } from '../components/Modal';
import { playSfx } from '../core/sound';

type Filter = 'all' | 'ai' | 'pvp';
type ResultFilter = 'all' | GameResult;

function download(filename: string, text: string) {
  const blob = new Blob([text], { type: 'text/plain;charset=utf-8' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  a.click();
  URL.revokeObjectURL(url);
}

export default function History() {
  const { history, removeGame, clearHistory, openReviewFor, navigate, settings } = useApp();
  const [modeFilter, setModeFilter] = useState<Filter>('all');
  const [resultFilter, setResultFilter] = useState<ResultFilter>('all');
  const [query, setQuery] = useState('');
  const [confirmDelete, setConfirmDelete] = useState<string | null>(null);
  const [confirmClear, setConfirmClear] = useState(false);

  const filtered = useMemo(() => {
    return history.filter((g) => {
      if (modeFilter !== 'all' && g.mode !== modeFilter) return false;
      if (resultFilter !== 'all' && g.result !== resultFilter) return false;
      if (query) {
        const hay = `${g.difficulty ?? ''} ${g.result} ${g.moves.length} ${new Date(g.date).toLocaleString()}`.toLowerCase();
        if (!hay.includes(query.toLowerCase())) return false;
      }
      return true;
    });
  }, [history, modeFilter, resultFilter, query]);

  const resultTone = (r: GameResult) => (r === 'win' ? 'green' : r === 'loss' ? 'red' : 'amber');

  return (
    <div className="page">
      <header className="page-head">
        <div>
          <h1>History</h1>
          <p className="muted">
            {history.length} saved games · your local rating history and results live on this device.
          </p>
        </div>
        <div className="row">
          <Button variant="ghost" onClick={() => navigate('statistics')}>
            Statistics
          </Button>
          <Button variant="danger" onClick={() => setConfirmClear(true)} disabled={history.length === 0}>
            <Trash2 size={16} /> Clear history
          </Button>
        </div>
      </header>

      <div className="filter-bar">
        <select value={modeFilter} onChange={(e) => setModeFilter(e.target.value as Filter)}>
          <option value="all">All modes</option>
          <option value="ai">vs Computer</option>
          <option value="pvp">Local</option>
        </select>
        <select value={resultFilter} onChange={(e) => setResultFilter(e.target.value as ResultFilter)}>
          <option value="all">All results</option>
          <option value="win">Wins</option>
          <option value="loss">Losses</option>
          <option value="draw">Draws</option>
        </select>
        <input
          className="input"
          placeholder="Search games…"
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          aria-label="Search games"
        />
        <Badge tone="blue">{filtered.length} shown</Badge>
      </div>

      {filtered.length === 0 ? (
        <EmptyState icon={<Flag size={28} aria-hidden="true" />} title="No games match this view">
          Play a game or clear the filters to see everything.
        </EmptyState>
      ) : (
        <div className="history-list">
          {filtered.map((g) => (
            <Card key={g.id} className="history-row">
              <div className="history-main">
                <div className="row">
                  <Badge tone={resultTone(g.result)}>{g.result}</Badge>
                  <Badge tone="neutral">{g.mode === 'ai' ? `Computer · ${g.difficulty ?? '—'}` : 'Local'}</Badge>
                  {g.ratingChange !== undefined && (
                    <Badge tone={g.ratingChange >= 0 ? 'green' : 'red'}>
                      {g.ratingChange >= 0 ? '+' : ''}
                      {g.ratingChange}
                    </Badge>
                  )}
                </div>
                <strong>
                  {g.moves.length} moves · {g.durationSec}s · {new Date(g.date).toLocaleString()}
                </strong>
                <p className="muted small">{g.endedReason ?? 'Game finished'}</p>
              </div>
              <div className="history-actions">
                <Button variant="soft" size="sm" onClick={() => openReviewFor(g)}>
                  Review
                </Button>
                <Button
                  variant="ghost"
                  size="sm"
                  ariaLabel="Download game as PGN"
                  onClick={() =>
                    download(`chesspro-${g.id}.pgn`, buildPgn(g.moves, g.result === 'draw' ? 'draw' : g.result === 'win' ? 'win' : 'loss'))
                  }
                >
                  <Download size={16} aria-hidden="true" />
                </Button>
                <Button variant="ghost" size="sm" ariaLabel="Delete game" onClick={() => setConfirmDelete(g.id)}>
                  <Trash2 size={16} aria-hidden="true" />
                </Button>
              </div>
            </Card>
          ))}
        </div>
      )}

      <ConfirmDialog
        open={confirmDelete !== null}
        onClose={() => setConfirmDelete(null)}
        onConfirm={() => {
          if (confirmDelete) removeGame(confirmDelete);
          playSfx('ui', settings);
        }}
        title="Delete this game?"
        message="The game will be removed from history. Reviews tied to it may remain in your saved reviews."
        confirmLabel="Delete"
        danger
      />
      <ConfirmDialog
        open={confirmClear}
        onClose={() => setConfirmClear(false)}
        onConfirm={() => clearHistory()}
        title="Clear all history?"
        message={`This removes all ${history.length} saved games. Saved reviews are kept unless you delete them separately.`}
        confirmLabel="Clear history"
        danger
      />
    </div>
  );
}
