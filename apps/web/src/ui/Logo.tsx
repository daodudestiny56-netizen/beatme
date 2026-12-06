/** The BeatMe mark: a 3x3 board with a mint winning diagonal. Same art as public/favicon.svg. */
export function LogoMark({ size = 28 }: { size?: number }) {
  const tiles = [0, 1, 2].flatMap((row) => [0, 1, 2].map((col) => ({ row, col })));
  return (
    <svg width={size} height={size} viewBox="0 0 64 64" aria-hidden>
      <rect width="64" height="64" rx="14" fill="#000" stroke="rgb(255 255 255 / 0.12)" />
      {tiles.map(({ row, col }) => {
        const lit = row === col;
        return (
          <rect
            key={`${row}-${col}`}
            x={12 + col * 14}
            y={12 + row * 14}
            width="12"
            height="12"
            rx="2.5"
            fill={lit ? "#18efb1" : "#1c1f1f"}
            opacity={lit ? [0.55, 0.8, 1][row] : 1}
          />
        );
      })}
    </svg>
  );
}

export function Logo() {
  return (
    <span className="inline-flex items-center gap-2.5">
      <LogoMark />
      <span className="font-display text-lg font-bold tracking-tight text-ink-50">BeatMe</span>
    </span>
  );
}
