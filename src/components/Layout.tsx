import { useEffect, useRef, useState } from 'react';
import {
  BarChart3,
  Crown,
  CircleHelp,
  Gamepad2,
  History,
  Home,
  Lightbulb,
  Maximize2,
  Menu,
  Minimize2,
  Monitor,
  Moon,
  Puzzle,
  Scale,
  Settings as SettingsIcon,
  Sparkles,
  Star,
  Sun,
  Trophy,
  Volume2,
  VolumeX,
  X,
} from 'lucide-react';
import { IconButton } from './UI';
import type { AppScreen, Settings } from '../types';
import { useApp } from '../core/store';
import { playSfx, setMusic } from '../core/sound';

const NAV: { screen: AppScreen; label: string; icon: typeof Home }[] = [
  { screen: 'dashboard', label: 'Dashboard', icon: Home },
  { screen: 'play', label: 'Play', icon: Gamepad2 },
  { screen: 'puzzles', label: 'Puzzles', icon: Puzzle },
  { screen: 'lessons', label: 'Lessons', icon: Lightbulb },
  { screen: 'openings', label: 'Openings', icon: Sparkles },
  { screen: 'review', label: 'Game Review', icon: Scale },
  { screen: 'history', label: 'History', icon: History },
  { screen: 'statistics', label: 'Statistics', icon: BarChart3 },
  { screen: 'achievements', label: 'Achievements', icon: Trophy },
  { screen: 'settings', label: 'Settings', icon: SettingsIcon },
  { screen: 'about', label: 'About', icon: CircleHelp },
];

export default function Layout({ children }: { children: React.ReactNode }) {
  const { settings, profile, screen, navigate, updateSettings: update } = useApp();
  const [moreOpen, setMoreOpen] = useState(false);
  const [isFullscreen, setIsFullscreen] = useState(false);
  const moreDialogRef = useRef<HTMLDivElement>(null);
  const musicOn = settings.musicEnabled && !settings.mute && settings.musicVolume > 0 && settings.masterVolume > 0;

  useEffect(() => {
    const root = document.documentElement;
    root.style.setProperty('--ui-scale', String(settings.interfaceScale));
    root.classList.toggle('reduce-motion', settings.reducedMotion);
    root.classList.toggle('no-animations', !settings.animations);
  }, [settings.interfaceScale, settings.reducedMotion, settings.animations]);

  useEffect(() => {
    const electron = (window as any).chesspro;
    const update = () => setIsFullscreen(Boolean(document.fullscreenElement));
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'F11') {
        event.preventDefault();
        void toggleFullscreen();
      }
      if (event.key === 'Escape') {
        if (electron?.isFullscreen) {
          electron.isFullscreen()
            .then((full: boolean) => {
              if (full) electron.exitFullscreen?.();
            })
            .catch(() => undefined);
        } else if (document.fullscreenElement) {
          document.exitFullscreen?.().catch(() => undefined);
        }
      }
    };
    electron?.onFullscreenChange?.((full: boolean) => setIsFullscreen(Boolean(full)));
    document.addEventListener('fullscreenchange', update);
    window.addEventListener('keydown', onKeyDown);
    return () => {
      document.removeEventListener('fullscreenchange', update);
      window.removeEventListener('keydown', onKeyDown);
    };
  }, []);

  async function toggleFullscreen() {
    const electron = (window as any).chesspro;
    if (electron?.toggleFullscreen) {
      try {
        await electron.toggleFullscreen();
        const full = await electron.isFullscreen?.();
        setIsFullscreen(Boolean(full));
        return;
      } catch {
        // Fall through to the web Fullscreen API.
      }
    }
    try {
      if (!document.fullscreenElement) {
        await document.documentElement.requestFullscreen();
      } else {
        await document.exitFullscreen();
      }
    } catch {
      /* Fullscreen may be blocked by the host; the button still updates its state. */
    }
  }

  useEffect(() => {
    setMusic(settings, musicOn);
  }, [settings, musicOn]);

  useEffect(() => {
    if (!moreOpen) return;
    const previous = document.activeElement as HTMLElement | null;
    moreDialogRef.current?.focus();
    const onKey = (event: KeyboardEvent) => {
      if (event.key === 'Escape') setMoreOpen(false);
    };
    document.addEventListener('keydown', onKey);
    return () => {
      document.removeEventListener('keydown', onKey);
      previous?.focus?.();
    };
  }, [moreOpen]);

  function patch(patch: Partial<Settings>) {
    update(patch);
    playSfx('ui', settings);
  }

  function toggleMusic() {
    const next = !settings.musicEnabled;
    patch(
      next
        ? { musicEnabled: true, musicVolume: settings.musicVolume > 0 ? settings.musicVolume : 40 }
        : { musicEnabled: false },
    );
  }

  const activeItem = NAV.find((n) => n.screen === screen)?.screen ?? 'dashboard';

  return (
    <div className="app-shell">
      <aside className="sidebar">
        <div className="brand">
          <div className="brand-mark">
            <Crown size={26} />
          </div>
          <div>
            <strong>ChessPro</strong>
            <span>Offline chess</span>
          </div>
        </div>
        <nav className="nav" aria-label="Main">
          {NAV.map((item) => {
            const Icon = item.icon;
            return (
              <button
                key={item.screen}
                type="button"
                className={`nav-item ${activeItem === item.screen ? 'active' : ''}`}
                aria-current={activeItem === item.screen ? 'page' : undefined}
                title={item.label}
                onClick={() => {
                  patch({});
                  navigate(item.screen);
                }}
              >
                <Icon size={19} aria-hidden="true" />
                <span>{item.label}</span>
              </button>
            );
          })}
        </nav>
        <button type="button" className="nav-item" onClick={toggleFullscreen}>
          {isFullscreen ? <Minimize2 size={19} aria-hidden="true" /> : <Maximize2 size={19} aria-hidden="true" />}
          <span>{isFullscreen ? 'Exit full screen' : 'Full screen'}</span>
        </button>
        <div className="sidebar-card">
          <div className="sidebar-rating">
            <span>Local rating</span>
            <strong>{profile.rating}</strong>
          </div>
          <div className="sidebar-meta">
            <span>{profile.wins}W · {profile.losses}L · {profile.draws}D</span>
            <span>{profile.gamesPlayed} games</span>
          </div>
        </div>
        <div className="sidebar-foot">
          <span>ChessPro 1.2.2</span>
          <button type="button" onClick={() => navigate('about')}>
            About
          </button>
        </div>
        <span className="footer-credit">ChessPro – Created by RW GAMER</span>
      </aside>

      <div className="app-main">
        <header className="topbar">
          <div className="topbar-mobile glass">
            <div className="brand small">
              <div className="brand-mark">
                <Crown size={22} aria-hidden="true" />
              </div>
              <strong>ChessPro</strong>
            </div>
            <div className="topbar-actions">
              <span className="rating-pill">
                <Star size={14} aria-hidden="true" /> {profile.rating}
              </span>
              <IconButton
                label={isFullscreen ? 'Exit full screen' : 'Enter full screen'}
                onClick={toggleFullscreen}
              >
                {isFullscreen ? <Minimize2 size={19} aria-hidden="true" /> : <Maximize2 size={19} aria-hidden="true" />}
              </IconButton>
              <IconButton label={musicOn ? 'Mute music' : 'Enable music'} onClick={toggleMusic}>
                {musicOn ? <Volume2 size={19} aria-hidden="true" /> : <VolumeX size={19} aria-hidden="true" />}
              </IconButton>
              <IconButton label="Open navigation" onClick={() => setMoreOpen(true)}>
                <Menu size={20} aria-hidden="true" />
              </IconButton>
            </div>
          </div>
          <div className="topbar-desktop">
            <div className="topbar-title">
              <IconButton label="Navigation" className="only-mobile" onClick={() => setMoreOpen(true)}>
                <Menu size={20} aria-hidden="true" />
              </IconButton>
              <span>ChessPro</span>
            </div>
            <div className="topbar-actions">
              <span className="rating-pill">
                <Star size={14} aria-hidden="true" /> {profile.rating}
              </span>
              <IconButton
                label={isFullscreen ? 'Exit full screen' : 'Enter full screen'}
                onClick={toggleFullscreen}
              >
                {isFullscreen ? <Minimize2 size={19} aria-hidden="true" /> : <Maximize2 size={19} aria-hidden="true" />}
              </IconButton>
              <IconButton label={musicOn ? 'Mute music' : 'Enable music'} onClick={toggleMusic}>
                {musicOn ? <Volume2 size={19} aria-hidden="true" /> : <VolumeX size={19} aria-hidden="true" />}
              </IconButton>
              <IconButton
                label={
                  settings.theme === 'dark'
                    ? 'Switch to light theme'
                    : settings.theme === 'light'
                      ? 'Switch to system theme'
                      : 'Switch to dark theme'
                }
                onClick={() =>
                  patch({
                    theme: settings.theme === 'dark' ? 'light' : settings.theme === 'light' ? 'system' : 'dark',
                  })
                }
              >
                {settings.theme === 'dark' ? (
                  <Moon size={19} aria-hidden="true" />
                ) : settings.theme === 'light' ? (
                  <Sun size={19} aria-hidden="true" />
                ) : (
                  <Monitor size={19} aria-hidden="true" />
                )}
              </IconButton>
            </div>
          </div>
        </header>

        <main className="content">{children}</main>
      </div>

      <nav className="bottom-nav glass" aria-label="Mobile">
        {[
          { screen: 'play' as AppScreen, label: 'Play', icon: Gamepad2 },
          { screen: 'puzzles' as AppScreen, label: 'Puzzles', icon: Puzzle },
          { screen: 'review' as AppScreen, label: 'Review', icon: Scale },
          { screen: 'dashboard' as AppScreen, label: 'Home', icon: Home },
          { screen: 'settings' as AppScreen, label: 'Settings', icon: SettingsIcon },
        ].map((item) => {
          const Icon = item.icon;
          return (
            <button
              key={item.screen}
              type="button"
              className={activeItem === item.screen ? 'active' : ''}
              aria-current={activeItem === item.screen ? 'page' : undefined}
              onClick={() => navigate(item.screen)}
            >
              <Icon size={21} aria-hidden="true" />
              <span>{item.label}</span>
            </button>
          );
        })}
      </nav>

      {moreOpen && (
        <div className="modal-backdrop" onMouseDown={(e) => e.target === e.currentTarget && setMoreOpen(false)}>
          <div
          className="modal modal-sm"
          role="dialog"
          aria-modal="true"
          aria-label="All screens"
          ref={moreDialogRef}
          tabIndex={-1}
        >
          <header className="modal-head">
            <h2>All screens</h2>
            <IconButton label="Close navigation" onClick={() => setMoreOpen(false)}>
              <X size={18} aria-hidden="true" />
            </IconButton>
          </header>
          <div className="more-grid">
            {NAV.filter((n) => !['play', 'puzzles', 'review', 'dashboard', 'settings'].includes(n.screen)).map((n) => {
              const Icon = n.icon;
              return (
                <button
                  key={n.screen}
                  type="button"
                  className="more-item"
                  onClick={() => {
                    setMoreOpen(false);
                    navigate(n.screen);
                  }}
                >
                  <Icon size={20} aria-hidden="true" />
                  {n.label}
                </button>
              );
            })}
          </div>
        </div>
        </div>
      )}
    </div>
  );
}
