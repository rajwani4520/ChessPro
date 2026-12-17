import { describe, expect, it } from 'vitest';
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';

// @ts-nocheck
// Regression guard for the unfinished-game bug: the static server must keep a
// stable origin, otherwise Chromium localStorage is keyed to a different origin
// on every launch and the saved current game is invisible after restart.
describe('Electron static-server origin stability', () => {
  const source = readFileSync(resolve(__dirname, '../electron/main.cjs'), 'utf8');

  it('uses the fixed loopback port and never requests a random port', () => {
    expect(source).toContain('const STATIC_PORT = Number(process.env.CHESSPRO_PORT || 3111)');
    expect(source).toContain("staticServer.listen(STATIC_PORT, '127.0.0.1')");
    expect(source).not.toContain('listen(0');
  });

  it('applies a QA-only userData override before Electron readiness', () => {
    const setPathIndex = source.indexOf('applyUserDataOverride(app');
    const readyIndex = source.indexOf('await app.whenReady()');

    expect(setPathIndex).toBeGreaterThan(-1);
    expect(readyIndex).toBeGreaterThan(-1);
    expect(setPathIndex).toBeLessThan(readyIndex);
  });
});