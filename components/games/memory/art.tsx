'use client';

// Card faces and backs for Space Memory.
import type { Face } from '@/lib/games/memory/deck';

/** Card back: a ringed planet and stars, in a different colour and pattern per level. */
const BACKS = [
  { from: '#8b5cf6', to: '#c026d3', ring: '#f5d0fe' },
  { from: '#6366f1', to: '#0ea5e9', ring: '#bae6fd' },
  { from: '#d946ef', to: '#f97316', ring: '#fed7aa' },
  { from: '#0ea5e9', to: '#10b981', ring: '#a7f3d0' },
  { from: '#7c3aed', to: '#0f766e', ring: '#fde68a' },
];

export function CardBack({ level }: { level: number }) {
  const c = BACKS[(Math.max(1, level) - 1) % BACKS.length];
  const id = `mem-back-${level}`;
  return (
    <svg viewBox="0 0 100 100" className="absolute inset-0 h-full w-full" aria-hidden preserveAspectRatio="xMidYMid slice">
      <defs>
        <linearGradient id={id} x1="0" y1="0" x2="1" y2="1">
          <stop offset="0" stopColor={c.from} />
          <stop offset="1" stopColor={c.to} />
        </linearGradient>
      </defs>
      <rect width="100" height="100" fill={`url(#${id})`} />
      {[[16, 18], [82, 22], [22, 80], [78, 84], [50, 12]].map(([x, y], i) => (
        <circle key={i} cx={x} cy={y} r={i % 2 ? 2.2 : 3} fill="white" opacity={0.7} />
      ))}
      <g transform={`rotate(${-20 + level * 12} 50 52)`}>
        <circle cx="50" cy="52" r="16" fill="white" opacity={0.28} />
        <ellipse cx="50" cy="52" rx="30" ry="8" fill="none" stroke={c.ring} strokeWidth="4" opacity={0.85} />
      </g>
    </svg>
  );
}

/** Dots in a ten-frame (1 to 10), on a light card. */
function Dots({ n, width }: { n: number; width: number }) {
  return (
    <svg width={width} height={width * 0.4} viewBox="0 0 50 20" aria-hidden>
      {Array.from({ length: 10 }, (_, i) => {
        const x = (i % 5) * 10 + 5;
        const y = Math.floor(i / 5) * 10 + 5;
        return (
          <g key={i}>
            <rect x={x - 4.5} y={y - 4.5} width={9} height={9} rx={1.5} fill="#ede9fe" stroke="#a78bfa" strokeWidth={0.7} />
            {i < n && <circle cx={x} cy={y} r={3.4} fill="#7c3aed" />}
          </g>
        );
      })}
    </svg>
  );
}

/** What a card shows face up, sized to the card. */
export function FaceView({ face, size }: { face: Face; size: number }) {
  switch (face.kind) {
    case 'picture':
      return <span className="leading-none" style={{ fontSize: size * 0.56 }}>{face.emoji}</span>;
    case 'word':
      return <span className="font-black text-slate-800 leading-none" style={{ fontSize: Math.max(18, Math.min(size * 0.34, (size * 1.5) / face.text.length)) }}>{face.text}</span>;
    case 'number':
      return <span className="font-black text-violet-700 leading-none" style={{ fontSize: size * 0.5 }}>{face.n}</span>;
    case 'sum': {
      const text = `${face.a}+${face.b}`;
      return <span className="font-black text-sky-700 leading-none" style={{ fontSize: Math.max(18, Math.min(size * 0.36, (size * 1.6) / text.length)) }}>{text}</span>;
    }
    case 'dots':
      return <Dots n={face.n} width={size * 0.8} />;
  }
}

/** The small picture on the shelf for a found pair. */
export function ShelfView({ face, size }: { face: Face; size: number }) {
  if (face.kind === 'picture') return <span className="leading-none" style={{ fontSize: size * 0.62 }}>{face.emoji}</span>;
  const text = face.kind === 'number' || face.kind === 'dots' ? String(face.n) : face.kind === 'sum' ? String(face.a + face.b) : face.text;
  return <span className="font-black text-white leading-none" style={{ fontSize: Math.max(16, size * 0.42) }}>{text}</span>;
}
