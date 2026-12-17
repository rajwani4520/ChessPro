import { useState, type ComponentType } from 'react';
import {
  ArrowLeft,
  Gamepad2,
  Home,
  MoreHorizontal,
  Puzzle,
  Scale,
  Star,
} from 'lucide-react';
import chessProLogo from '../assets/chesspro-logo.png';
import { useApp } from '../core/store';
import type { AppScreen } from '../types';
import Onboarding from '../components/Onboarding';
import Review from '../screens/Review';
import Lessons from '../screens/Lessons';
import Openings from '../screens/Openings';
import History from '../screens/History';
import Statistics from '../screens/Statistics';
import Achievements from '../screens/Achievements';
import Settings from '../screens/Settings';
import { MOBILE_NAV, MORE_ITEMS, isMoreScreen } from './navigation';
import AndroidHome from './AndroidHome';
import AndroidMore from './AndroidMore';
import AndroidAbout from './AndroidAbout';
import PlayHome from './PlayHome';
import PuzzleHome from './PuzzleHome';
import './android.css';

const AndroidSettings = () => <Settings androidExperience />;

const EXISTING_MORE_SCREENS: Partial<Record<AppScreen, ComponentType>> = {
  lessons: Lessons,
  openings: Openings,
  history: History,
  statistics: Statistics,
  achievements: Achievements,
  settings: AndroidSettings,
};

export default function AndroidApp() {
  const { screen, settings, profile, navigate } = useApp();
  const [moreOpen, setMoreOpen] = useState(false);
  const [returnScreen, setReturnScreen] = useState<AppScreen>('dashboard');
  const [gameActive, setGameActive] = useState(false);
  const [puzzleActive, setPuzzleActive] = useState(false);

  const moreActive = moreOpen || isMoreScreen(screen);
  const headerTitle = moreOpen
    ? 'More'
    : isMoreScreen(screen)
      ? (MORE_ITEMS.find((item) => item.screen === screen)?.label ?? 'More')
      : screen === 'play'
        ? 'Play'
        : screen === 'puzzles'
          ? 'Puzzles'
          : screen === 'review'
            ? 'Review'
            : 'ChessPro';

  const openMore = () => {
    setReturnScreen(screen);
    setMoreOpen(true);
  };

  const closeMore = () => {
    setMoreOpen(false);
    navigate(returnScreen);
  };

  const go = (next: AppScreen) => {
    setMoreOpen(false);
    navigate(next);
  };

  const selectMore = (next: AppScreen) => {
    setMoreOpen(false);
    navigate(next);
  };

  const openMoreFromScreen = () => {
    setReturnScreen(screen);
    setMoreOpen(true);
  };

  let content: React.ReactNode;
  if (!settings.onboardingCompleted) {
    content = <Onboarding />;
  } else if (moreOpen) {
    content = <AndroidMore onSelect={selectMore} />;
  } else if (screen === 'dashboard') {
    content = <AndroidHome />;
  } else if (screen === 'play') {
    content = <PlayHome onGameActive={setGameActive} />;
  } else if (screen === 'puzzles') {
    content = <PuzzleHome onPuzzleActive={setPuzzleActive} />;
  } else if (screen === 'review') {
    content = <Review />;
  } else if (screen === 'about') {
    content = <AndroidAbout />;
  } else {
    const Existing = EXISTING_MORE_SCREENS[screen];
    content = Existing ? <Existing /> : <AndroidHome />;
  }

  return (
    <div
      className={`android-shell${gameActive ? ' is-game-active' : ''}${
        puzzleActive ? ' is-puzzle-active' : ''
      }`}
      data-android="true"
    >
      {!gameActive && (
        <header className="android-header">
          {moreOpen || isMoreScreen(screen) ? (
            <button
              type="button"
              className="android-back"
              onClick={moreOpen ? closeMore : openMoreFromScreen}
              aria-label={moreOpen ? 'Back' : 'More screens'}
            >
              <ArrowLeft size={21} />
            </button>
          ) : (
            <img
              className="android-brand-logo"
              src={chessProLogo}
              alt=""
              aria-hidden="true"
            />
          )}
          <div className="android-header-heading">
            <strong>{headerTitle}</strong>
            <span>Offline chess</span>
          </div>
          <div className="android-header-rating">
            <Star size={14} aria-hidden="true" />
            {profile.rating}
          </div>
        </header>
      )}

      <main
        className={`android-content${gameActive ? ' game-content' : ''}${
          puzzleActive ? ' puzzle-content' : ''
        }`}
      >
        {content}
      </main>

      {!gameActive && (
        <nav className={`android-tabbar${puzzleActive ? ' puzzle-hidden' : ''}`} aria-label="Primary navigation">
          {MOBILE_NAV.map((tab) => {
            const Icon =
              tab.id === 'home'
                ? Home
                : tab.id === 'play'
                  ? Gamepad2
                  : tab.id === 'puzzles'
                    ? Puzzle
                    : tab.id === 'review'
                      ? Scale
                      : MoreHorizontal;
            const active = tab.id === 'more' ? moreActive : screen === tab.screen;
            return (
              <button
                key={tab.id}
                type="button"
                className={`android-tab${active ? ' active' : ''}`}
                onClick={() => (tab.id === 'more' ? openMore() : go(tab.screen!))}
                aria-current={active ? 'page' : undefined}
              >
                <Icon size={22} aria-hidden="true" />
                <span>{tab.label}</span>
              </button>
            );
          })}
        </nav>
      )}
    </div>
  );
}