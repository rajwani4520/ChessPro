export function MoveList({
  moves,
  currentPly = 0,
  onSelect,
}: {
  moves: string[];
  currentPly?: number;
  onSelect?: (ply: number) => void;
}) {
  const pairs: { num: number; white?: string; black?: string }[] = [];
  for (let i = 0; i < moves.length; i += 2) {
    pairs.push({ num: i / 2 + 1, white: moves[i], black: moves[i + 1] });
  }
  return (
    <div className="move-list" aria-label="Move list">
      {pairs.map((p, idx) => {
        const whitePly = idx * 2;
        const blackPly = idx * 2 + 1;
        return (
          <div className="move-row" key={idx}>
            <span className="move-num">{p.num}.</span>
            <button
              className={`move-san ${currentPly === whitePly + 1 ? 'active' : ''}`}
              onClick={() => onSelect?.(whitePly + 1)}
              disabled={!onSelect}
            >
              {p.white ?? ''}
            </button>
            <button
              className={`move-san ${currentPly === blackPly + 1 ? 'active' : ''}`}
              onClick={() => onSelect?.(blackPly + 1)}
              disabled={!onSelect || !p.black}
            >
              {p.black ?? ''}
            </button>
          </div>
        );
      })}
      {moves.length === 0 && <div className="move-empty">No moves yet.</div>}
    </div>
  );
}
