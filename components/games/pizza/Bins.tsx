'use client';

// The topping bins on the counter. Tap a bin to drop one piece on the pizza, or drag from the bin.
import type { PointerEvent as ReactPointerEvent } from 'react';
import { motion } from 'framer-motion';
import { TOPPING, type ToppingId } from '@/lib/games/pizza/toppings';

export interface BinHandlers {
  onPointerDown: (i: number) => (e: ReactPointerEvent<HTMLButtonElement>) => void;
  onPointerMove: (e: ReactPointerEvent<HTMLButtonElement>) => void;
  onPointerUp: (e: ReactPointerEvent<HTMLButtonElement>) => void;
  onPointerCancel: (e: ReactPointerEvent<HTMLButtonElement>) => void;
}

export default function Bins({
  bins, size, cols, focus, showKeys, pulse, ghost, bumpKey, reduced, handlers,
}: {
  bins: ToppingId[];
  size: number;
  /** Bins per row (all in one row unless set). */
  cols?: number;
  /** Keyboard focus (-1 for none). */
  focus: number;
  showKeys: boolean;
  /** Idle hint: the bin to pulse. */
  pulse: ToppingId | null;
  /** Show the demo hand over the first bin. */
  ghost: boolean;
  /** Last bin used and a counter, so it bounces each time. */
  bumpKey: { i: number; n: number };
  reduced: boolean;
  handlers: BinHandlers;
}) {
  return (
    <div className="grid gap-3.5 justify-center" style={{ gridTemplateColumns: `repeat(${cols ?? bins.length}, ${size}px)` }}>
      {bins.map((t, i) => {
        const top = TOPPING[t];
        const pulsing = pulse === t && !reduced;
        return (
          <div key={t} className="relative">
            {ghost && i === 0 && (
              <motion.span className="absolute -top-16 left-1/2 -translate-x-1/2 text-6xl z-10 pointer-events-none" aria-hidden
                animate={reduced ? undefined : { y: [0, 16, 0] }} transition={{ duration: 1.1, repeat: Infinity }}>👇</motion.span>
            )}
            <motion.button type="button" aria-label={`Add ${top.word}`}
              onPointerDown={handlers.onPointerDown(i)} onPointerMove={handlers.onPointerMove}
              onPointerUp={handlers.onPointerUp} onPointerCancel={handlers.onPointerCancel}
              className={`relative rounded-3xl border-4 border-b-8 bg-amber-50 border-amber-300 shadow-lg flex items-center justify-center outline-none touch-none
                ${showKeys && focus === i ? 'ring-4 ring-yellow-300 ring-offset-2 ring-offset-amber-800' : ''}`}
              style={{ width: size, height: size }}
              animate={pulsing ? { scale: [1, 1.1, 1] } : { scale: 1 }}
              transition={pulsing ? { duration: 1, repeat: Infinity } : { duration: 0.18 }}
              whileTap={{ scale: 0.92 }}>
              <span className="absolute inset-3 rounded-full bg-amber-200/70" aria-hidden />
              <motion.span key={bumpKey.i === i ? bumpKey.n : 0} className="relative leading-none" style={{ fontSize: size * 0.55 }} aria-hidden
                initial={reduced || bumpKey.i !== i || !bumpKey.n ? undefined : { scale: 1.25 }} animate={{ scale: 1 }}>
                {top.emoji}
              </motion.span>
              {showKeys && (
                <span className="absolute top-1.5 left-1.5 w-9 h-9 rounded-xl bg-slate-800 text-white text-xl font-black flex items-center justify-center" aria-hidden>{i + 1}</span>
              )}
            </motion.button>
          </div>
        );
      })}
    </div>
  );
}
