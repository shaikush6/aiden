'use client';

// Drawings for Rocket Count: the rocket on its launch pad and the ten-frame dots shown on some rocks.
import { motion } from 'framer-motion';

/** A friendly SVG rocket, nose up. With `flame`, the engine fires (for lift-off). */
export function RocketArt({ height, flame, reduced }: { height: number; flame: boolean; reduced: boolean }) {
  const width = height * 0.6;
  return (
    <svg width={width} height={height} viewBox="0 0 60 100" aria-label="Rocket" role="img" className="overflow-visible drop-shadow-[0_6px_10px_rgba(0,0,0,0.5)]">
      {flame && (
        <motion.g style={{ originX: '30px', originY: '82px' }}
          animate={reduced ? undefined : { scaleY: [1, 1.35, 0.9, 1.25, 1] }} transition={{ duration: 0.35, repeat: Infinity }}>
          <path d="M20 80 Q30 122 40 80 Z" fill="#fb923c" />
          <path d="M24 80 Q30 108 36 80 Z" fill="#fde047" />
        </motion.g>
      )}
      {/* fins */}
      <path d="M17 58 L4 80 L17 76 Z" fill="#8b5cf6" stroke="#5b21b6" strokeWidth="2" strokeLinejoin="round" />
      <path d="M43 58 L56 80 L43 76 Z" fill="#8b5cf6" stroke="#5b21b6" strokeWidth="2" strokeLinejoin="round" />
      {/* body */}
      <path d="M30 2 C46 16 46 50 43 80 L17 80 C14 50 14 16 30 2 Z" fill="#f1f5f9" stroke="#94a3b8" strokeWidth="2" />
      {/* nose */}
      <path d="M30 2 C37 8 40 14 41.5 22 L18.5 22 C20 14 23 8 30 2 Z" fill="#f97316" />
      {/* window */}
      <circle cx="30" cy="40" r="9" fill="#38bdf8" stroke="#475569" strokeWidth="3" />
      <circle cx="27" cy="37" r="3" fill="#e0f2fe" />
      {/* nozzle */}
      <path d="M21 80 L39 80 L36 86 L24 86 Z" fill="#64748b" />
      <path d="M30 80 L30 64" stroke="#cbd5e1" strokeWidth="2" />
    </svg>
  );
}

/** n dots (1 to 20) in ten-frames: one frame of 5 × 2, a second frame below for 11 to 20. */
export function TenFrames({ n, width }: { n: number; width: number }) {
  const frames = n > 10 ? 2 : 1;
  const cell = 10;
  const h = frames * 2 * cell + (frames - 1) * 4;
  return (
    <svg width={width} height={(width * h) / (5 * cell)} viewBox={`0 0 ${5 * cell} ${h}`} aria-hidden className="relative">
      {Array.from({ length: frames * 10 }, (_, i) => {
        const f = Math.floor(i / 10);
        const k = i % 10;
        const x = (k % 5) * cell + cell / 2;
        const y = f * (2 * cell + 4) + Math.floor(k / 5) * cell + cell / 2;
        return (
          <g key={i}>
            <rect x={x - cell / 2 + 0.5} y={y - cell / 2 + 0.5} width={cell - 1} height={cell - 1} rx={1.5} fill="rgba(15,23,42,0.45)" stroke="rgba(255,255,255,0.35)" strokeWidth={0.6} />
            {i < n && <circle cx={x} cy={y} r={3.4} fill="#fde047" />}
          </g>
        );
      })}
    </svg>
  );
}
