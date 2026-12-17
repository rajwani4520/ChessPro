import { describe, expect, it } from 'vitest';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { createRequire } from 'node:module';

const require = createRequire(import.meta.url);
const { applyUserDataOverride } = require('../electron/startup.cjs');
const mainSource = fs.readFileSync(path.join(__dirname, '..', 'electron', 'main.cjs'), 'utf8');

describe('Electron userData initialization', () => {
  it('leaves the default userData path unchanged when no override is set', () => {
    const calls: Array<[string, string]> = [];
    const result = applyUserDataOverride(
      {
        setPath: (name: string, value: string) => calls.push([name, value]),
      },
      {},
    );

    expect(result.enabled).toBe(false);
    expect(result.path).toBeNull();
    expect(calls).toEqual([]);
  });

  it('applies a valid override before Electron readiness', () => {
    const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'chesspro-test-'));
    const calls: Array<[string, string]> = [];

    try {
      const result = applyUserDataOverride(
        {
          setPath: (name: string, value: string) => calls.push([name, value]),
        },
        { CHESSPRO_USER_DATA: dir },
      );

      expect(result.enabled).toBe(true);
      expect(result.path).toBe(path.resolve(dir));
      expect(calls).toEqual([['userData', path.resolve(dir)]]);
    } finally {
      fs.rmSync(dir, { recursive: true, force: true });
    }
  });

  it('rejects unusable override paths safely', () => {
    const root = path.parse(process.cwd()).root;
    expect(() =>
      applyUserDataOverride({ setPath() {} }, { CHESSPRO_USER_DATA: root }),
    ).toThrow(/non-root/);

    const file = path.join(os.tmpdir(), `chesspro-file-${Date.now()}.txt`);
    fs.writeFileSync(file, 'x');
    try {
      expect(() =>
        applyUserDataOverride({ setPath() {} }, { CHESSPRO_USER_DATA: file }),
      ).toThrow(/not usable/);
    } finally {
      fs.rmSync(file, { force: true });
    }
  });

  it('configures the override before app readiness', () => {
    const setPathIndex = mainSource.indexOf('applyUserDataOverride(app');
    const readyIndex = mainSource.indexOf('await app.whenReady()');

    expect(setPathIndex).toBeGreaterThan(-1);
    expect(readyIndex).toBeGreaterThan(-1);
    expect(setPathIndex).toBeLessThan(readyIndex);
  });
});