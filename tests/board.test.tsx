import { Chess } from 'chess.js';
import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it } from 'vitest';
import { Board } from '../src/components/Board';

const CHECK_FEN = '4k3/8/8/8/8/8/4R3/4K3 b - - 0 1';
const CLEAR_FEN = '4k3/8/8/8/8/8/8/4K3 w - - 0 1';

function squareHtml(html: string, square: string): string {
  const match = html.match(new RegExp(`<button[^>]*data-square="${square}"[^>]*>[\\s\\S]*?</button>`));
  if (!match) throw new Error(`square ${square} was not rendered`);
  return match[0];
}

const START_FEN = new Chess().fen();

describe('Board rendering', () => {
  it('renders the full 8x8 grid with 32 starting pieces', () => {
    const html = renderToStaticMarkup(<Board fen={START_FEN} />);
    expect((html.match(/data-square="/g) ?? []).length).toBe(64);
    expect((html.match(/class="piece /g) ?? []).length).toBe(32);
  });
});

describe('Board check indicator', () => {
  it('renders one ring on the checked king and nowhere else', () => {
    const html = renderToStaticMarkup(<Board fen={CHECK_FEN} />);
    expect(html.match(/check-ring/g)).toHaveLength(1);
    expect(squareHtml(html, 'e8')).toContain('check-ring');
    expect(squareHtml(html, 'e8')).toContain('check');
    expect(squareHtml(html, 'e1')).not.toContain('check-ring');
  });

  it('renders no ring when the side to move is not in check', () => {
    expect(renderToStaticMarkup(<Board fen={CLEAR_FEN} />)).not.toContain('check-ring');
  });

  it('renders coordinates on the correct edges', () => {
    const html = renderToStaticMarkup(<Board fen={CLEAR_FEN} />);
    expect(squareHtml(html, 'a1')).toContain('coord rank">1');
    expect(squareHtml(html, 'a1')).toContain('coord file">a');
    expect(squareHtml(html, 'a8')).toContain('coord rank">8');
    expect(squareHtml(html, 'a8')).not.toContain('coord file');
    expect(squareHtml(html, 'h1')).toContain('coord file">h');
    expect(squareHtml(html, 'h1')).not.toContain('coord rank');
  });

  it('highlights both squares of a castling rook move', () => {
    const chess = new Chess();
    for (const move of ['e4', 'e5', 'Nf3', 'Nc6', 'Bc4', 'Nf6', 'O-O']) chess.move(move);
    const html = renderToStaticMarkup(
      <Board fen={chess.fen()} lastMove={{ from: 'e1', to: 'g1' }} />,
    );
    for (const square of ['e1', 'f1', 'g1', 'h1']) {
      expect(squareHtml(html, square)).toContain('last-move');
    }
    expect(squareHtml(html, 'a1')).not.toContain('last-move');
  });
});