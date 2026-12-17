import { useEffect, useRef, useState } from 'react';
import { Download, RotateCcw, Save, ShieldCheck, Upload, HardDrive } from 'lucide-react';
import type { Difficulty, Settings as SettingsType } from '../types';
import { useApp } from '../core/store';
import { DEFAULT_SETTINGS, PERFORMANCE_PRESETS } from '../core/settings';
import { DIFFICULTIES, DIFFICULTY_ORDER } from '../core/engine';
import { Button, Card, Toggle, Slider, Select, Badge } from '../components/UI';
import { ConfirmDialog } from '../components/Modal';
import { playSfx } from '../core/sound';
import { clearCache, storageInfo } from '../core/storage';

const THEMES = [
  { value: 'dark', label: 'Dark' },
  { value: 'light', label: 'Light' },
  { value: 'system', label: 'System' },
];

const BOARDS = [
  { value: 'green', label: 'Green' },
  { value: 'brown', label: 'Brown' },
  { value: 'blue', label: 'Blue' },
  { value: 'purple', label: 'Purple' },
  { value: 'mono', label: 'Mono' },
];

const PIECES = [
  { value: 'classic', label: 'Classic' },
  { value: 'neo', label: 'Neo' },
];

const SOUND_PRESETS: { name: string; label: string }[] = [
  { name: 'move', label: 'Move' },
  { name: 'capture', label: 'Capture' },
  { name: 'check', label: 'Check' },
  { name: 'checkmate', label: 'Checkmate' },
  { name: 'castling', label: 'Castling' },
  { name: 'promotion', label: 'Promotion' },
  { name: 'start', label: 'Game start' },
  { name: 'end', label: 'Game end' },
  { name: 'victory', label: 'Victory' },
  { name: 'draw', label: 'Draw' },
  { name: 'click', label: 'Click' },
  { name: 'navigation', label: 'Navigation' },
  { name: 'ui', label: 'UI tick' },
  { name: 'puzzle-success', label: 'Puzzle success' },
  { name: 'puzzle-incorrect', label: 'Puzzle incorrect' },
  { name: 'puzzle-complete', label: 'Puzzle complete' },
  { name: 'notification', label: 'Notification' },
  { name: 'achievement', label: 'Achievement' },
];

export default function Settings({ androidExperience = false }: { androidExperience?: boolean }) {
  const {
    settings,
    updateSettings,
    resetSettings,
    exportData,
    importData,
    resetAllData,
  } = useApp();
  const [confirmResetAll, setConfirmResetAll] = useState(false);
  const [message, setMessage] = useState<string | null>(null);
  const [sfxOn, setSfxOn] = useState(settings.sfxVolume > 0);
  const lastSfx = useRef(settings.sfxVolume > 0 ? settings.sfxVolume : 70);
  const data = storageInfo();
  const fileRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    document.documentElement.style.setProperty('--ui-scale', String(settings.interfaceScale));
  }, [settings.interfaceScale]);

  function setSfxEnabled(on: boolean) {
    setSfxOn(on);
    updateSettings({ sfxVolume: on ? lastSfx.current || 70 : 0 });
  }

  async function onImportFile(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    if (!file) return;
    const text = await file.text();
    const result = importData(text);
    setMessage(result.ok ? `Import complete: ${result.counts?.games ?? 0} games, ${result.counts?.reviews ?? 0} reviews.` : result.error ?? 'Import failed.');
    e.target.value = '';
  }

  return (
    <div className="page">
      <header className="page-head">
        <div>
          <h1>Settings</h1>
          <p className="muted">Every setting is stored locally and persists after restarting the app.</p>
        </div>
        <Badge tone="green">
          <ShieldCheck size={14} /> Offline & private
        </Badge>
      </header>

      {message && (
        <Card className="notice">
          {message}
          <Button variant="ghost" size="sm" onClick={() => setMessage(null)}>
            Dismiss
          </Button>
        </Card>
      )}

      <section className="settings-section">
        <h2>Appearance</h2>
        <Card>
          <Select
            label="Theme"
            value={settings.theme}
            onChange={(v) => updateSettings({ theme: v as SettingsType['theme'] })}
            options={THEMES}
          />
          <Select
            label="Board colours"
            value={settings.boardColor}
            onChange={(v) => updateSettings({ boardColor: v as SettingsType['boardColor'] })}
            options={BOARDS}
          />
          <Select
            label="Piece style"
            value={settings.pieceStyle}
            onChange={(v) => updateSettings({ pieceStyle: v as SettingsType['pieceStyle'] })}
            options={PIECES}
          />
          <Slider
            label="Interface scaling"
            value={settings.interfaceScale}
            min={0.85}
            max={1.25}
            step={0.05}
            onChange={(v) => updateSettings({ interfaceScale: v })}
            format={(v) => `${Math.round(v * 100)}%`}
          />
          <Toggle
            label="Animations"
            description="Lightweight CSS transitions on the board and UI."
            checked={settings.animations}
            onChange={(v) => updateSettings({ animations: v })}
          />
          <Toggle
            label="Reduced motion"
            description="Removes non-essential animation for comfort and low-power devices."
            checked={settings.reducedMotion}
            onChange={(v) => updateSettings({ reducedMotion: v })}
          />
        </Card>
      </section>

      <section className="settings-section">
        <h2>Gameplay</h2>
        <Card>
          <Select
            label="Default difficulty"
            value={settings.defaultDifficulty}
            onChange={(v) => updateSettings({ defaultDifficulty: v as Difficulty })}
            options={DIFFICULTY_ORDER.map((d) => ({ value: d, label: DIFFICULTIES[d].label }))}
          />
          <Select
            label="Default clock"
            value={String(settings.defaultClock)}
            onChange={(v) => updateSettings({ defaultClock: Number(v) })}
            options={[300, 600, 900, 1800].map((s) => ({ value: String(s), label: `${s / 60} minutes` }))}
          />
          <Toggle
            label="Move confirmation"
            description="Ask before a move that gives check or captures the queen."
            checked={settings.moveConfirmation}
            onChange={(v) => updateSettings({ moveConfirmation: v })}
          />
          <Toggle
            label="Legal move indicators"
            description="Show dots on squares where the selected piece can move."
            checked={settings.showLegalIndicators}
            onChange={(v) => updateSettings({ showLegalIndicators: v })}
          />
          <Select
            label="Board orientation"
            value={settings.boardOrientation}
            onChange={(v) => updateSettings({ boardOrientation: v as 'white' | 'black' })}
            options={[
              { value: 'white', label: 'White at the bottom' },
              { value: 'black', label: 'Black at the bottom' },
            ]}
          />
          <Select
            label="Puzzle board orientation"
            value={settings.puzzleOrientation}
            onChange={(v) => updateSettings({ puzzleOrientation: v as 'solver' | 'preference' })}
            options={[
              { value: 'solver', label: 'Follow the side to move (recommended)' },
              { value: 'preference', label: 'Use my board preference' },
            ]}
          />
          <Toggle
            label="Check indicator"
            checked={settings.showCheckIndicator}
            onChange={(v) => updateSettings({ showCheckIndicator: v })}
          />
        </Card>
      </section>

      <section className="settings-section">
        <h2>Engine</h2>
        <Card>
          <Select
            label="Performance profile"
            value={settings.performanceProfile}
            onChange={(v) => updateSettings({ performanceProfile: v as SettingsType['performanceProfile'] })}
            options={Object.entries(PERFORMANCE_PRESETS).map(([k, v]) => ({ value: k, label: v.label }))}
          />
          <Slider
            label="Analysis depth"
            value={settings.analysisDepth}
            min={6}
            max={24}
            onChange={(v) => updateSettings({ analysisDepth: v })}
          />
          <Slider
            label="Engine threads"
            value={settings.engineThreads}
            min={1}
            max={8}
            onChange={(v) => updateSettings({ engineThreads: v })}
          />
          <Slider
            label="Hash memory (MB)"
            value={settings.engineHashMb}
            min={16}
            max={1024}
            step={16}
            onChange={(v) => updateSettings({ engineHashMb: v })}
          />
          <Select
            label="Analysis lines"
            value={String(settings.analysisLines)}
            onChange={(v) => updateSettings({ analysisLines: Number(v) })}
            options={[
              { value: '1', label: '1 line' },
              { value: '3', label: '3 lines' },
            ]}
          />
          <p className="muted small">
            The bundled Stockfish build is single-threaded for size and mobile compatibility; thread and hash settings
            are honoured where the build supports them.
          </p>
        </Card>
      </section>

      <section className="settings-section">
        <h2>Audio</h2>
        <Card>
          <Toggle
            label="Sound effects"
            description="Turn game and UI sounds on or off independently from music."
            checked={sfxOn}
            onChange={setSfxEnabled}
          />
          <Slider
            label="Master volume"
            value={settings.masterVolume}
            onChange={(v) => updateSettings({ masterVolume: v })}
          />
          <Slider
            label="Sound effects volume"
            value={settings.sfxVolume}
            onChange={(v) => {
              lastSfx.current = v;
              setSfxOn(v > 0);
              updateSettings({ sfxVolume: v });
            }}
          />
          <Slider
            label="Music volume"
            value={settings.musicVolume}
            onChange={(v) => updateSettings({ musicVolume: v })}
          />
          <Toggle
            label="Music"
            description="Play or stop the ambient track independently from sound effects."
            checked={settings.musicEnabled}
            onChange={(v) => updateSettings({ musicEnabled: v })}
          />
          {androidExperience && (
            <Toggle
              label="Streamer mode"
              description="Mute background music only; sound effects stay available for gameplay recordings."
              checked={settings.streamerMode}
              onChange={(v) => updateSettings({ streamerMode: v })}
            />
          )}
          <Toggle
            label="Mute all audio"
            description="Silences effects and music together."
            checked={settings.mute}
            onChange={(v) => updateSettings({ mute: v })}
          />
          <div className="row">
            {SOUND_PRESETS.map((preset) => (
              <Button key={preset.name} variant="soft" size="sm" onClick={() => playSfx(preset.name, settings)}>
                {preset.label}
              </Button>
            ))}
          </div>
          <p className="muted small">
            All sound files are original synthesized audio generated locally by
            <code> scripts/gen-audio.py </code> and shipped with the app — no third-party,
            CC0 or commercial sample is bundled, so no external licence lookup is needed.
            Preview any sound to check the current mix. See THIRD_PARTY_LICENSES.md for
            attribution/licence text.
          </p>
        </Card>
      </section>

      <section className="settings-section">
        <h2>Privacy & storage</h2>
        <Card>
          <p className="muted small">
            All games, ratings, reviews and settings are stored in this device’s local storage. There is no account,
            analytics or network request for core features.
          </p>
          <div className="storage-note">
            <HardDrive size={18} />
            <span className="small">
              {data.mode} · {data.profileGames} games · {data.history} history entries · {data.reviews} reviews ·{' '}
              {data.puzzlesSolved} puzzles solved · current game: {data.current ? 'yes' : 'no'}
            </span>
          </div>
          <div className="row" style={{ marginTop: '0.6rem' }}>
            <Button
              variant="ghost"
              size="sm"
              onClick={() => {
                clearCache();
                setMessage('Local cache cleared. Your games and progress were not touched.');
              }}
            >
              Clear cache
            </Button>
            <Button
              variant="ghost"
              size="sm"
              onClick={() => {
                updateSettings({ onboardingCompleted: false });
                setMessage('Welcome screen will be shown again.');
              }}
            >
              Replay welcome
            </Button>
          </div>
          <div className="row">
            <Button
              variant="soft"
              onClick={() => {
                const blob = new Blob([exportData()], { type: 'application/json' });
                const url = URL.createObjectURL(blob);
                const a = document.createElement('a');
                a.href = url;
                a.download = 'chesspro-backup.json';
                a.click();
                URL.revokeObjectURL(url);
              }}
            >
              <Download size={16} /> Export data
            </Button>
            <Button variant="soft" onClick={() => fileRef.current?.click()}>
              <Upload size={16} /> Import backup
            </Button>
            <input
              ref={fileRef}
              type="file"
              accept="application/json,.json"
              className="hidden-input"
              onChange={onImportFile}
            />
            <Button variant="ghost" onClick={() => { resetSettings(); setMessage('Settings restored to defaults.'); }}>
              <RotateCcw size={16} /> Reset settings
            </Button>
          </div>
          <div className="row">
            <Button variant="danger" onClick={() => setConfirmResetAll(true)}>
              <Save size={16} /> Reset all data
            </Button>
          </div>
          <p className="muted small">
            Resetting all data removes games, rating history, reviews, puzzle progress and the current game. Settings
            are kept unless you use “Reset settings”.
          </p>
        </Card>
      </section>

      <ConfirmDialog
        open={confirmResetAll}
        onClose={() => setConfirmResetAll(false)}
        onConfirm={() => {
          resetAllData();
          setMessage('All local data has been reset.');
        }}
        title="Reset all data?"
        message="This permanently removes games, ratings, reviews, puzzle progress and the current game from this device."
        confirmLabel="Reset everything"
        danger
      />
    </div>
  );
}
