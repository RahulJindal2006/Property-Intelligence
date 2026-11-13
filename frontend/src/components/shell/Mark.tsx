/** The logo: a block of units with one vacant. */
export default function Mark({ size = 22 }: { size?: number }) {
  const cells = [0, 1, 2].flatMap((row) => [0, 1, 2].map((col) => ({ row, col })));
  return (
    <svg width={size} height={size} viewBox="0 0 22 22" aria-hidden="true">
      {cells.map(({ row, col }) =>
        row === 0 && col === 2 ? (
          <rect key="vacant" x={col * 8 + 0.75} y={0.75} width="4.5" height="4.5" rx="1" fill="none" stroke="var(--vac)" strokeWidth="1.5" />
        ) : (
          <rect key={`${row}${col}`} x={col * 8} y={row * 8} width="6" height="6" rx="1.4" fill="currentColor" />
        )
      )}
    </svg>
  );
}
