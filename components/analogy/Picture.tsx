'use client';

// Draws one analogy picture: a figure (shape, colour, size, outline, turn, mirror, copies, inner shape, corner
// dot) as an SVG, or an emoji. The SVG fills its box, so the same picture works as a small clue or a big option.
import type { Color, Corner, Fig, Item, Shape } from '@/lib/analogy/data';

export const COLOR_HEX: Record<Color, string> = {
  red: '#ef4444', blue: '#3b82f6', yellow: '#facc15', green: '#22c55e',
  purple: '#a855f7', orange: '#f97316', pink: '#ec4899', teal: '#14b8a6',
};

const SIZE_R: Record<NonNullable<Fig['size']>, number> = { sm: 19, md: 28, lg: 37 };

function starPath(): string {
  const pts: string[] = [];
  for (let i = 0; i < 10; i++) {
    const r = i % 2 === 0 ? 1 : 0.45;
    const a = -Math.PI / 2 + (i * Math.PI) / 5;
    pts.push(`${(r * Math.cos(a)).toFixed(3)} ${(r * Math.sin(a)).toFixed(3)}`);
  }
  return 'M' + pts.join(' L') + 'Z';
}

/** Every shape drawn in a box from -1 to 1. Arrow, pac (mouth) and flag point right; the L stands up with its foot right. */
const PATHS: Record<Exclude<Shape, 'circle'>, string> = {
  square: 'M-0.8 -0.8 L0.8 -0.8 L0.8 0.8 L-0.8 0.8Z',
  diamond: 'M0 -1 L1 0 L0 1 L-1 0Z',
  triangle: 'M0 -0.95 L0.95 0.72 L-0.95 0.72Z',
  star: starPath(),
  heart: 'M0 0.9 C-1.35 -0.05 -0.75 -1.1 0 -0.42 C0.75 -1.1 1.35 -0.05 0 0.9Z',
  arrow: 'M-0.9 -0.3 L0.12 -0.3 L0.12 -0.78 L0.95 0 L0.12 0.78 L0.12 0.3 L-0.9 0.3Z',
  pac: 'M0 0 L0.87 -0.5 A1 1 0 1 0 0.87 0.5Z',
  ell: 'M-0.7 -0.95 L-0.18 -0.95 L-0.18 0.42 L0.75 0.42 L0.75 0.95 L-0.7 0.95Z',
  flag: 'M-0.62 -0.95 L-0.36 -0.95 L-0.36 -0.92 L0.8 -0.52 L-0.36 -0.1 L-0.36 0.95 L-0.62 0.95Z',
};

/** One shape at (cx, cy) with radius r: turned first, then mirrored left to right on the screen.
 *  The line width is given in the 100-wide picture box and divided by r, because the path is drawn scaled by r. */
function ShapeMark({ shape, color, cx, cy, r, rot = 0, flip = false, outline = false }: {
  shape: Shape; color: Color; cx: number; cy: number; r: number; rot?: number; flip?: boolean; outline?: boolean;
}) {
  const hex = COLOR_HEX[color];
  const paint = outline
    ? { fill: 'white', stroke: hex, strokeWidth: (r > 15 ? 6 : 4) / r }
    : { fill: hex, stroke: hex, strokeWidth: 1 / r };
  const transform = `translate(${cx} ${cy}) scale(${flip ? -1 : 1} 1) rotate(${rot}) scale(${r})`;
  return (
    <g transform={transform}>
      {shape === 'circle'
        ? <circle cx={0} cy={0} r={1} {...paint} strokeLinejoin="round" />
        : <path d={PATHS[shape]} {...paint} strokeLinejoin="round" />}
      {/* the pac's eye makes it look different in a mirror than after a turn */}
      {shape === 'pac' && <circle cx={0.12} cy={-0.52} r={0.15} fill={outline ? hex : 'white'} />}
    </g>
  );
}

/** Dice-style places for 1-6 copies. */
const SPOTS: Record<number, [number, number][]> = {
  1: [[50, 50]],
  2: [[30, 30], [70, 70]],
  3: [[25, 25], [50, 50], [75, 75]],
  4: [[30, 30], [70, 30], [30, 70], [70, 70]],
  5: [[27, 27], [73, 27], [50, 50], [27, 73], [73, 73]],
  6: [[30, 22], [70, 22], [30, 50], [70, 50], [30, 78], [70, 78]],
};

const DOT_AT: Record<Corner, [number, number]> = { tl: [13, 13], tr: [87, 13], br: [87, 87], bl: [13, 87] };

function FigureSvg({ fig }: { fig: Fig }) {
  const count = Math.max(1, Math.min(6, fig.count ?? 1));
  const r = SIZE_R[fig.size ?? 'md'];
  const innerY = fig.shape === 'triangle' ? 8 : 0;
  return (
    <svg viewBox="0 0 100 100" className="w-full h-full" aria-hidden="true">
      {count === 1 ? (
        <ShapeMark shape={fig.shape} color={fig.color} cx={50} cy={50} r={r} rot={fig.rot} flip={fig.flip} outline={fig.outline} />
      ) : (
        SPOTS[count].map(([x, y], i) => (
          <ShapeMark key={i} shape={fig.shape} color={fig.color} cx={x} cy={y} r={count > 4 ? 11 : 14} rot={fig.rot} flip={fig.flip} outline={fig.outline} />
        ))
      )}
      {fig.inner && count === 1 && (
        <ShapeMark shape={fig.inner.shape} color={fig.inner.color} cx={50} cy={50 + innerY * (r / 28)} r={r * 0.42} />
      )}
      {fig.dot && (
        <circle cx={DOT_AT[fig.dot][0]} cy={DOT_AT[fig.dot][1]} r={8} fill={COLOR_HEX[fig.dotColor ?? 'red']} />
      )}
    </svg>
  );
}

export default function Picture({ item, emojiClass = 'text-4xl' }: { item: Item; emojiClass?: string }) {
  if ('emoji' in item) {
    return <span className={`${emojiClass} leading-none select-none`}>{item.emoji}</span>;
  }
  return <FigureSvg fig={item.fig} />;
}
