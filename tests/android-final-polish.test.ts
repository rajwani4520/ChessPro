import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { describe, expect, it } from 'vitest';

const root = fileURLToPath(new URL('..', import.meta.url));
const read = (path: string) => readFileSync(`${root}/${path}`, 'utf8');

describe('Android final polish', () => {
  it('makes Play vs Computer the primary entry point and replaces Quick Play with a start dialog', () => {
    const source = read('src/android/PlayHome.tsx');
    expect(source).toContain('Play vs Computer');
    expect(source).toContain('Start Game');
    expect(source).not.toContain('Quick play');
    expect(source).not.toContain('Quick Play');
    expect(source).toContain('play-home-start-overlay');
    expect(source).toContain('Discard &amp; start');
    expect(source).toContain('androidExperience');
  });

  it('keeps the Android game board inside the viewport and collapsible panels closed by default', () => {
    const play = read('src/screens/Play.tsx');
    const css = read('src/android/android.css');
    expect(play).toContain("panels-closed");
    expect(play).toContain('captured-bar');
    expect(play).toContain('Return home');
    expect(play).toContain('androidExperience');
    expect(css).toContain('height: 100dvh');
    expect(css).toContain('overflow: hidden');
    expect(css).toContain('calc(100dvh - 440px)');
    expect(css).toContain('.play-side:empty');
    // The board frame must be a real flex item, otherwise the percentage-based
    // board width collapses to a few pixels on narrow Android screens.
    expect(css).toContain('.android-shell .play-page .board-frame');
    expect(css).toContain('width: 100%');
    expect(css).toContain('max(240px, calc(100dvh - 440px))');
  });

  it('stops ambient music when the game screen unmounts, while SFX stay independent', () => {
    const play = read('src/screens/Play.tsx');
    const sound = read('src/core/sound.ts');
    expect(play).toContain('return () => stopMusic()');
    expect(play).toContain('stopMusic');
    expect(sound).toContain('export function stopMusic');
    expect(sound).toContain('!settings.streamerMode');
  });

  it('adds a branded Android puzzle completion overlay and wires it to Puzzle home', () => {
    const experience = read('src/components/PuzzleExperience.tsx');
    const puzzles = read('src/screens/Puzzles.tsx');
    expect(experience).toContain('puzzle-complete-overlay');
    expect(experience).toContain('androidExperience');
    expect(experience).toContain('onExit');
    expect(puzzles).toContain('androidExperience={androidExperience}');
    expect(puzzles).toContain('onExit={onExit}');
  });

  it('adds Android-only Streamer mode and independent music suppression', () => {
    const settings = read('src/core/settings.ts');
    const types = read('src/types.ts');
    const sound = read('src/core/sound.ts');
    const settingsScreen = read('src/screens/Settings.tsx');
    expect(settings).toContain('streamerMode: false');
    expect(types).toContain('streamerMode: boolean');
    expect(sound).toContain('!settings.streamerMode');
    expect(settingsScreen).toContain('Streamer mode');
    expect(settingsScreen).toContain('androidExperience = false');
  });

  it('uses the real ChessPro logo and GitHub star action without auto-starring', () => {
    const about = read('src/android/AndroidAbout.tsx');
    const app = read('src/android/AndroidApp.tsx');
    const logoExists = (() => {
      try {
        const buffer = readFileSync(`${root}/src/assets/chesspro-logo.png`);
        return (
          buffer.length > 0 &&
          createHash('sha256').update(buffer).digest('hex') ===
            'd28f7aaa85669d0694830074920c459f0a7f87a2685791195fe67015ce3c89d6'
        );
      } catch {
        return false;
      }
    })();
    expect(about).toContain('Star on GitHub');
    expect(about).toContain('does not auto-star');
    expect(about).toContain('chesspro-logo.png');
    expect(app).toContain('chesspro-logo.png');
    expect(logoExists).toBe(true);
  });

  it('keeps the original audio licensing record intact', () => {
    const manifest = JSON.parse(read('public/audio/MANIFEST.json'));
    expect(manifest.thirdParty).toBe(false);
    expect(manifest.license).toBe('GPL-3.0-or-later');
    expect(manifest.assets.length).toBeGreaterThan(0);
  });

  it('uses the dedicated Android game layout with a measured board and compact toolbar', () => {
    const play = read('src/screens/Play.tsx');
    const css = read('src/android/android.css');
    for (const marker of [
      'game-header',
      'game-opponent',
      'game-board-area',
      'game-board-frame',
      'game-player-section',
      'game-toolbar',
      'onGameActive',
      'retryEngine',
      'engineRetryToken',
    ]) {
      expect(play).toContain(marker);
    }
    expect(play).toContain('Options');
    expect(play).toContain('Draw');
    expect(play).toContain('Resign');
    expect(play).toContain('Undo');
    expect(css).toContain('.android-shell .android-game-page');
    expect(css).toContain('.android-shell .game-toolbar');
    expect(css).toContain('.android-shell .game-board-frame');
    expect(css).toContain('aspect-ratio: 1');
    expect(css).toContain('.android-shell .puzzle-android-toolbar');
    expect(css).toContain('position: fixed');
    expect(css).toContain('.android-shell.is-puzzle-active .puzzle-page');
  });

  it('adds a puzzle toolbar with working undo and abort controls', () => {
    const experience = read('src/components/PuzzleExperience.tsx');
    const puzzles = read('src/screens/Puzzles.tsx');
    expect(experience).toContain('puzzle-android-toolbar');
    expect(experience).toContain('canUndo');
    expect(experience).toContain('onUndo');
    expect(experience).toContain('Abort');
    expect(puzzles).toContain('canUndo={userMoves.length > 0 || wrong}');
    expect(puzzles).toContain('if (wrong)');
    expect(puzzles).toContain('setWrong(false)');
    expect(puzzles).not.toContain('setUserMoves(userMoves.slice(0, -1));\n      setWrong(false)');
  });

  it('generates a separate Android launcher icon from the approved logo without touching Windows art', () => {
    const logo = read('src/assets/chesspro-logo.png');
    expect(logo.length).toBeGreaterThan(1000);
    const androidMaster = read('build/icon-android.png');
    expect(androidMaster.length).toBeGreaterThan(1000);
    expect(read('android/app/src/main/res/values/ic_launcher_background.xml')).toContain('#101815');
    expect(read('android/app/src/main/res/mipmap-anydpi-v26/ic_launcher.xml')).toContain(
      '@color/ic_launcher_background',
    );
    expect(read('android/app/src/main/AndroidManifest.xml')).toContain('@mipmap/ic_launcher');
    // Windows keeps its own icon; Android assets are generated separately.
    expect(read('build/icon.png').length).toBeGreaterThan(1000);
  });
});