import { useEffect, useState } from 'react';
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
  Puzzle,
  Scale,
  Settings as SettingsIcon,
  Sparkles,
  Star,
  Volume2,
  VolumeX,
} from 'lucide-react';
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

import { Trophy } from 'lucide-react';

export default function Layout({ children }: { children: React.ReactNode }) {
  const { settings, profile, screen, navigate, updateSettings: update } = useApp();
  const [moreOpen, setMoreOpen] = useState(false);
  const [isFullscreen, setIsFullscreen] = useState(false);
  const musicOn = settings.musicEnabled && !settings.mute && settings.musicVolume > 0 && settings.masterVolume > 0;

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
                className={`nav-item ${activeItem === item.screen ? 'active' : ''}`}
                onClick={() => {
                  patch({});
                  navigate(item.screen);
                }}
              >
                <Icon size={19} />
                <span>{item.label}</span>
              </button>
            );
          })}
        </nav>
        <button className="nav-item" onClick={toggleFullscreen}>
          {isFullscreen ? <Minimize2 size={19} /> : <Maximize2 size={19} />}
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
          <span>ChessPro 1.2</span>
          <button onClick={() => navigate('about')}>About</button>
        </div>
        <span className="footer-credit">ChessPro – Created by RW GAMER</span>
      </aside>

      <div className="app-main">
        <header className="topbar">
          <div className="topbar-mobile">
            <div className="brand small">
              <div className="brand-mark">
                <Crown size={22} />
              </div>
              <strong>ChessPro</strong>
            </div>
            <div className="topbar-actions">
              <span className="rating-pill">
                <Star size={14} /> {profile.rating}
              </span>
              <button
                className="icon-btn"
                aria-label={isFullscreen ? 'Exit full screen' : 'Enter full screen'}
                onClick={toggleFullscreen}
              >
                {isFullscreen ? <Minimize2 size={19} /> : <Maximize2 size={19} />}
              </button>
              <button
                className="icon-btn"
                aria-label={musicOn ? 'Mute music' : 'Enable music'}
                onClick={toggleMusic}
              >
                {musicOn ? <Volume2 size={19} /> : <VolumeX size={19} />}
              </button>
              <button
                className="icon-btn"
                aria-label="Open navigation"
                onClick={() => setMoreOpen(true)}
              >
                <Menu size={20} />
              </button>
            </div>
          </div>
          <div className="topbar-desktop">
            <div className="topbar-title">
              <button className="icon-btn only-mobile" aria-label="Navigation" onClick={() => setMoreOpen(true)}>
                <Menu size={20} />
              </button>
              <span>ChessPro</span>
            </div>
            <div className="topbar-actions">
              <span className="rating-pill">
                <Star size={14} /> {profile.rating}
              </span>
              <button
                className="icon-btn"
                aria-label={isFullscreen ? 'Exit full screen' : 'Enter full screen'}
                onClick={toggleFullscreen}
              >
                {isFullscreen ? <Minimize2 size={19} /> : <Maximize2 size={19} />}
              </button>
              <button
                className="icon-btn"
                aria-label={musicOn ? 'Mute music' : 'Enable music'}
                onClick={toggleMusic}
              >
                {musicOn ? <Volume2 size={19} /> : <VolumeX size={19} />}
              </button>
              <button
                className="icon-btn"
                aria-label="Toggle theme"
                onClick={() =>
                  patch({
                    theme: settings.theme === 'dark' ? 'light' : settings.theme === 'light' ? 'system' : 'dark',
                  })
                }
              >
                {settings.theme === 'dark' ? '🌙' : settings.theme === 'light' ? '☀️' : '🖥️'}
              </button>
            </div>
          </div>
        </header>

        <main className="content">{children}</main>
      </div>

      <nav className="bottom-nav" aria-label="Mobile">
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
              className={activeItem === item.screen ? 'active' : ''}
              onClick={() => navigate(item.screen)}
            >
              <Icon size={21} />
              <span>{item.label}</span>
            </button>
          );
        })}
      </nav>

      {moreOpen && (
        <div className="modal-backdrop" onMouseDown={(e) => e.target === e.currentTarget && setMoreOpen(false)}>
          <div className="modal modal-sm" role="dialog" aria-modal="true" aria-label="All screens">
            <header className="modal-head">
              <h2>All screens</h2>
              <button className="icon-btn" onClick={() => setMoreOpen(false)} aria-label="Close">
                ✕
              </button>
            </header>
            <div className="more-grid">
              {NAV.filter((n) => !['play', 'puzzles', 'review', 'dashboard', 'settings'].includes(n.screen)).map((n) => {
                const Icon = n.icon;
                return (
                  <button
                    key={n.screen}
                    className="more-item"
                    onClick={() => {
                      setMoreOpen(false);
                      navigate(n.screen);
                    }}
                  >
                    <Icon size={20} />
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
