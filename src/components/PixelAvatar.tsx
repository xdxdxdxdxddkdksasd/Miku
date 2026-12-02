interface PixelAvatarProps {
  seed: string;
  sizeClass?: string;
}

export function PixelAvatar({ seed, sizeClass = 'w-14 h-14' }: PixelAvatarProps) {
  const clean = (seed.trim() || 'MIKU').toUpperCase();
  const hash = clean.split('').reduce((acc, ch, i) => acc + ch.charCodeAt(0) * (i + 7), 19);

  const cells: { x: number; y: number; color: string }[] = [];
  for (let y = 0; y < 5; y++) {
    for (let x = 0; x < 3; x++) {
      const bit = ((hash >> (y * 3 + x)) & 1) === 1;
      if (bit || (y === 2 && x === 1)) {
        const color =
          y === 1 && x === 1
            ? '#E673AA'
            : (x + y + hash) % 3 === 0
            ? '#7DE0D8'
            : '#39C5BB';
        cells.push({ x, y, color });
        if (x < 2) {
          cells.push({ x: 4 - x, y, color });
        }
      }
    }
  }

  return (
    <svg
      viewBox="0 0 50 50"
      className={`${sizeClass} rounded-xl bg-white dark:bg-[#132227] border border-[#C3EAE6] dark:border-[#2A4B50] p-2 shrink-0 shadow-sm`}
      aria-hidden="true"
    >
      {cells.map((c, idx) => (
        <rect
          key={idx}
          x={c.x * 10 + 1}
          y={c.y * 10 + 1}
          width="8"
          height="8"
          rx="1.5"
          fill={c.color}
        />
      ))}
    </svg>
  );
}
