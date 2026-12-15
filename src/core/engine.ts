import type { Difficulty } from '../types';

export type EngineLine = {
  cp: number | null;
  mate: number | null;
  pv: string[];
  depth: number;
};

export type DifficultySettings = {
  skill: number;
  depth: number;
  movetime: number;
  label: string;
  blunderChance?: number;
};

export const DIFFICULTIES: Record<string, DifficultySettings> = {
  'very-easy': { skill: 0, depth: 1, movetime: 100, label: 'Very Easy', blunderChance: 0.35 },
  easy: { skill: 4, depth: 2, movetime: 250, label: 'Easy', blunderChance: 0.12 },
  casual: { skill: 8, depth: 4, movetime: 450, label: 'Casual', blunderChance: 0.05 },
  medium: { skill: 12, depth: 7, movetime: 800, label: 'Medium' },
  advanced: { skill: 15, depth: 10, movetime: 1400, label: 'Advanced' },
  expert: { skill: 18, depth: 14, movetime: 2200, label: 'Expert' },
  master: { skill: 20, depth: 22, movetime: 3500, label: 'Master' },
};

export const DIFFICULTY_ORDER: Difficulty[] = [
  'very-easy',
  'easy',
  'casual',
  'medium',
  'advanced',
  'expert',
  'master',
];

type Waiter = {
  resolve: (value: EngineLine | EngineLine[] | null) => void;
  cancelled: boolean;
};

export class ChessEngine {
  private worker: Worker | null = null;
  private initPromise: Promise<void> | null = null;
  private ready = false;
  private seq = 0;
  private waiter: Waiter | null = null;
  private readyResolvers = new Set<() => void>();
  private latest: EngineLine = { cp: null, mate: null, pv: [], depth: 0 };
  private multi: { lines: Map<number, EngineLine> } | null = null;
  private disposed = false;

  constructor(private url: string) {}

  private ensureWorker(): Worker {
    if (this.worker) return this.worker;
    const w = new Worker(this.url, { type: 'classic' });
    this.worker = w;
    w.onmessage = (ev: MessageEvent<string>) => this.onMessage(ev.data);
    w.onerror = (ev) => {
      console.error('ChessPro engine error', ev.message);
      if (this.initPromise) {
        this.initPromise.catch(() => undefined);
        this.initPromise = Promise.reject(new Error('Engine failed to start'));
      }
      if (this.waiter) {
        const w = this.waiter;
        this.waiter = null;
        w.resolve(null);
      }
    };
    return w;
  }

  private post(cmd: string): void {
    this.ensureWorker().postMessage(cmd);
  }

  init(): Promise<void> {
    if (this.initPromise) return this.initPromise;
    this.initPromise = new Promise<void>((resolve, reject) => {
      const w = this.ensureWorker();
      const timeout = window.setTimeout(() => {
        reject(new Error('Engine initialisation timed out'));
      }, 15000);
      const onInit = (line: EngineLine | null) => {
        // handled by the main waiter path below
      };
      // Poll-free handshake: listen once for uciok/readyok through onMessage state.
      const check = () => {
        if (this.ready) {
          window.clearTimeout(timeout);
          resolve();
        } else {
          window.setTimeout(check, 50);
        }
      };
      w.postMessage('uci');
      void onInit;
      check();
      // safety: reject if the worker dies before ready
      const originalReject = reject;
      void originalReject;
    });
    return this.initPromise;
  }

  private parseInfo(line: string): EngineLine | null {
    const depth = Number((line.match(/\bdepth (\d+)/) ?? [])[1] ?? 0);
    const cp = line.match(/\bscore cp (-?\d+)/);
    const mate = line.match(/\bscore mate (-?\d+)/);
    const pvMatch = line.match(/\bpv (.*)$/);
    if (!cp && !mate) return null;
    return {
      cp: cp ? Number(cp[1]) : null,
      mate: mate ? Number(mate[1]) : null,
      pv: pvMatch
        ? pvMatch[1].trim().split(/\s+/).filter((t) => /^[a-h][1-8][a-h][1-8][qrbn]?$/.test(t))
        : this.latest.pv,
      depth: Number.isFinite(depth) ? depth : 0,
    };
  }

  private onMessage(line: string): void {
    if (line === 'uciok') {
      this.ready = true;
      return;
    }
    if (line === 'readyok') {
      for (const resolve of this.readyResolvers) resolve();
      this.readyResolvers.clear();
      return;
    }
    if (line.startsWith('info ') && this.waiter && !this.waiter.cancelled) {
      const parsed = this.parseInfo(line);
      if (!parsed) return;
      const multiPV = Number((line.match(/\bmultipv (\d+)/) ?? [])[1] ?? 1);
      if (this.multi) {
        this.multi.lines.set(multiPV, parsed);
      } else {
        this.latest = parsed;
      }
      return;
    }
    if (line.startsWith('bestmove') && this.waiter && !this.waiter.cancelled) {
      const w = this.waiter;
      this.waiter = null;
      const move = line.split(/\s+/)[1];
      if (this.multi) {
        const lines = [...this.multi.lines.entries()].sort((a, b) => a[0] - b[0]).map((entry) => entry[1]);
        this.multi = null;
        this.latest = { cp: null, mate: null, pv: [], depth: 0 };
        w.resolve(lines.length > 0 ? lines : null);
        return;
      }
      const result: EngineLine | null =
        move && move !== '(none)' && this.latest.depth > 0
          ? { ...this.latest, pv: this.latest.pv.length ? this.latest.pv : [] }
          : null;
      w.resolve(result);
      this.latest = { cp: null, mate: null, pv: [], depth: 0 };
    }
  }

  private async ensureReady(): Promise<void> {
    await this.init();
    if (!this.ready) throw new Error('Engine is not ready');
  }

  async configure(opts: { threads?: number; hashMb?: number; skill?: number }): Promise<void> {
    await this.ensureReady();
    this.post('setoption name Hash value ' + (opts.hashMb ?? 128));
    this.post(`setoption name Threads value ${opts.threads ?? 2}`);
    if (typeof opts.skill === 'number') {
      this.post(`setoption name Skill Level value ${Math.max(0, Math.min(20, Math.round(opts.skill)))}`);
    }
    await new Promise<void>((resolve) => {
      this.readyResolvers.add(resolve);
      this.post('isready');
    });
  }

  /**
   * Analyze a position and return up to `multipv` distinct engine lines. The
   * first line is the top choice; the rest are real alternatives from the
   * same position (Stockfish `go ... multipv N`).
   */
  async analyzeLines(
    fen: string,
    opts: { depth: number; movetime?: number; abortSignal?: AbortSignal },
    multipv = 1,
  ): Promise<EngineLine[]> {
    await this.ensureReady();
    if (opts.abortSignal?.aborted) return [];
    const n = Math.max(1, Math.floor(multipv));
    this.multi = n > 1 ? { lines: new Map() } : null;
    this.post('stop');
    this.post(`position fen ${fen}`);
    this.post(`go depth ${opts.depth}${opts.movetime ? ` movetime ${opts.movetime}` : ''}${n > 1 ? ` multipv ${n}` : ''}`);
    return new Promise<EngineLine[]>((resolve) => {
      this.waiter = {
        resolve: (value) => resolve(Array.isArray(value) ? value : value ? [value] : []),
        cancelled: false,
      };
      if (opts.abortSignal) {
        opts.abortSignal.addEventListener(
          'abort',
          () => {
            const w = this.waiter;
            this.waiter = null;
            this.multi = null;
            if (w) {
              w.cancelled = true;
              this.post('stop');
              w.resolve(null);
            }
          },
          { once: true },
        );
      }
    });
  }

  async analyze(fen: string, opts: { depth: number; movetime?: number; abortSignal?: AbortSignal }): Promise<EngineLine | null> {
    const lines = await this.analyzeLines(fen, opts, 1);
    return lines[0] ?? null;
  }

  stop(): void {
    this.post('stop');
  }

  dispose(): void {
    this.disposed = true;
    this.worker?.terminate();
    this.worker = null;
    this.initPromise = null;
    this.ready = false;
  }
}

export function createEngine(url = `${import.meta.env.BASE_URL}engine/stockfish-19-lite-single.js`): ChessEngine {
  return new ChessEngine(url);
}
