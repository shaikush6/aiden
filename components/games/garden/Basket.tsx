'use client';

// The basket of veggies (tap one, or drag it onto a plot) and the dig-up button.
import { motion } from 'framer-motion';
import type { PointerEvent as ReactPointerEvent } from 'react';
import { LAYOUT, VEGGIES, basketDepth, basketLength } from './veggies';

type Handlers = {
  onPointerDown: (e: ReactPointerEvent<Element>) => void;
  onPointerMove: (e: ReactPointerEvent<Element>) => void;
  onPointerUp: (e: ReactPointerEvent<Element>) => void;
  onPointerCancel: () => void;
};

export default function Basket({ count, vertical, held, greyed, dragging, canDig, wobble, showKeys, handlers, onDig }: {
  count: number;
  vertical: boolean;
  /** The veggie picked up by a tap (waiting for a plot). */
  held: number | null;
  /** Veggies that cannot go in the selected plot (only on levels with this help). */
  greyed: Set<number>;
  dragging: number | null;
  canDig: boolean;
  /** A greyed veggie that was tapped anyway (wobbles); key changes replay it. */
  wobble: { value: number; n: number } | null;
  showKeys: boolean;
  handlers: (id: string) => Handlers;
  onDig: () => void;
}) {
  const B = LAYOUT.button;
  return (
    <div
      className="rounded-[2rem] bg-amber-200 border-4 border-b-8 border-amber-500 shadow-xl flex items-center justify-center"
      style={{
        width: vertical ? basketDepth() : basketLength(count),
        height: vertical ? basketLength(count) : basketDepth(),
        flexDirection: vertical ? 'column' : 'row',
        gap: LAYOUT.buttonGap,
        backgroundImage: 'repeating-linear-gradient(45deg, rgba(180,83,9,0.12) 0 6px, transparent 6px 14px)',
      }}
      role="group"
      aria-label="Basket of veggies"
    >
      {VEGGIES.slice(0, count).map((v, i) => {
        const grey = greyed.has(i);
        const isHeld = held === i;
        return (
          <motion.button
            key={`${v.name}-${wobble?.value === i ? wobble.n : 0}`}
            type="button"
            aria-label={v.name}
            aria-pressed={isHeld}
            {...handlers(`v${i}`)}
            initial={wobble?.value === i ? { x: 0 } : false}
            animate={wobble?.value === i ? { x: [0, -10, 10, -7, 7, 0] } : { x: 0, y: isHeld ? -10 : 0 }}
            transition={{ duration: 0.4 }}
            whileTap={{ scale: 0.92, y: 4 }}
            className={`relative shrink-0 rounded-3xl border-4 border-b-8 flex items-center justify-center outline-none touch-none
              ${isHeld ? 'bg-yellow-200 border-yellow-500 ring-4 ring-yellow-300 shadow-[0_0_24px_rgba(253,224,71,0.9)]' : 'bg-amber-50 border-amber-400'}
              ${grey ? 'opacity-35 grayscale' : ''} ${dragging === i ? 'opacity-50' : ''}`}
            style={{ width: B, height: B, fontSize: B * 0.58 }}
          >
            <span aria-hidden className="leading-none pointer-events-none">{v.emoji}</span>
            {showKeys && (
              <span aria-hidden className="absolute top-1 left-2 font-black text-amber-700 pointer-events-none" style={{ fontSize: 26 }}>{i + 1}</span>
            )}
          </motion.button>
        );
      })}
      <motion.button
        type="button"
        aria-label="Dig up"
        onClick={onDig}
        disabled={!canDig}
        whileTap={canDig ? { scale: 0.92, y: 4 } : undefined}
        className={`shrink-0 rounded-3xl border-4 border-b-8 flex items-center justify-center outline-none
          ${canDig ? 'bg-stone-100 border-stone-400' : 'bg-stone-100/50 border-stone-300/60 opacity-40'}`}
        style={{ width: B, height: B, fontSize: B * 0.5 }}
      >
        <span aria-hidden className="leading-none">🪏</span>
      </motion.button>
    </div>
  );
}
