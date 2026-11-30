'use client';

// The pizza on its wooden board: an SVG base (crust, sauce, cheese) with emoji toppings on the 24 spots.
import type { PointerEvent as ReactPointerEvent, Ref } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import { SLOTS, type Piece } from '@/lib/games/pizza/pizza';
import { TOPPING, type ToppingId } from '@/lib/games/pizza/toppings';

export const PIZZA_SIZE = 340;
const R = PIZZA_SIZE / 2;
const PIECE = 40;

export type ServeAnim = 'idle' | 'box' | 'deliver' | 'eat' | 'leave';

function PizzaArt() {
  return (
    <svg viewBox="0 0 340 340" className="absolute inset-0 w-full h-full" aria-hidden>
      <circle cx="170" cy="170" r="169" fill="#d98f3f" />
      <circle cx="170" cy="170" r="161" fill="#f0b765" />
      {Array.from({ length: 18 }, (_, i) => {
        const a = (i / 18) * Math.PI * 2;
        return <circle key={i} cx={170 + Math.cos(a) * 154} cy={170 + Math.sin(a) * 154} r={2.6} fill="#c97d33" opacity={0.7} />;
      })}
      <circle cx="170" cy="170" r="143" fill="#e2552e" />
      <circle cx="170" cy="170" r="143" fill="none" stroke="#c4441f" strokeWidth="4" />
      <path d="M170 38 C230 36 296 80 300 150 C306 214 262 290 186 298 C112 306 48 262 40 186 C34 116 96 40 170 38 Z" fill="#fbd96b" />
      {[[110, 96, 12], [236, 120, 10], [214, 236, 13], [96, 214, 9], [168, 168, 8], [262, 196, 7], [140, 270, 8], [70, 150, 7]].map(([x, y, r], i) => (
        <circle key={i} cx={x} cy={y} r={r} fill="#e2552e" opacity={0.45} />
      ))}
      {[[130, 70, 22, 9], [250, 160, 18, 8], [180, 250, 24, 9], [80, 180, 16, 7], [200, 110, 14, 6]].map(([x, y, rx, ry], i) => (
        <ellipse key={i} cx={x} cy={y} rx={rx} ry={ry} fill="#fef3c7" opacity={0.75} />
      ))}
    </svg>
  );
}

/** A tilt per piece, from its id, so pieces look hand-placed (and stay put between renders). */
const tilt = (id: number) => ((id * 37) % 41) - 20;

export default function Pizza({
  boardRef, idx, pieces, anim, deliver, hot, glow, pulse, reduced, onPointerDown,
}: {
  boardRef: Ref<HTMLDivElement>;
  idx: number;
  pieces: Piece[];
  anim: ServeAnim;
  /** Where the pizza flies when it is served (offset from its place, in stage units). */
  deliver: { x: number; y: number };
  /** A topping is being dragged over the pizza. */
  hot: boolean;
  /** Pieces the friend is pointing at (too many, or not ordered). */
  glow: ToppingId | null;
  /** Idle hint: pieces to take off. */
  pulse: ToppingId | null;
  reduced: boolean;
  onPointerDown: (e: ReactPointerEvent<HTMLDivElement>) => void;
}) {
  const away = anim === 'deliver' || anim === 'eat' || anim === 'leave';
  return (
    <div ref={boardRef} onPointerDown={onPointerDown} className="relative shrink-0 cursor-pointer" style={{ width: PIZZA_SIZE, height: PIZZA_SIZE }}
      role="group" aria-label={`Pizza with ${pieces.length} toppings. Tap a topping to take it off.`}>
      <div className="absolute -inset-3 rounded-full bg-gradient-to-br from-amber-600 to-amber-900 shadow-2xl" />
      <motion.div key={idx} className="absolute inset-0"
        initial={reduced ? { opacity: 0 } : { scale: 0.5, opacity: 0, rotate: -30 }}
        animate={away ? { x: deliver.x, y: deliver.y, scale: 0.3, opacity: 0 } : { x: 0, y: 0, scale: 1, opacity: 1, rotate: 0 }}
        transition={away ? { duration: 0.5, ease: 'easeIn' } : { type: 'spring', stiffness: 220, damping: 20 }}>
        <PizzaArt />
        <AnimatePresence>
          {pieces.map(p => {
            const s = SLOTS[p.slot];
            const glowing = glow === p.topping;
            const pulsing = pulse === p.topping;
            return (
              <motion.span key={p.id} className="absolute flex items-center justify-center leading-none pointer-events-none"
                style={{
                  left: R + s.x * R - PIECE / 2, top: R + s.y * R - PIECE / 2, width: PIECE, height: PIECE, fontSize: PIECE - 4,
                  filter: glowing ? 'drop-shadow(0 0 6px #fbbf24) drop-shadow(0 0 3px #f59e0b)' : 'drop-shadow(0 2px 1px rgba(0,0,0,0.25))',
                }}
                initial={reduced ? { opacity: 0 } : { y: -60, scale: 1.7, opacity: 0, rotate: tilt(p.id) }}
                animate={
                  glowing && !reduced ? { y: 0, opacity: 1, rotate: [tilt(p.id) - 14, tilt(p.id) + 14, tilt(p.id)], scale: 1.12 }
                    : pulsing && !reduced ? { y: 0, opacity: 1, rotate: tilt(p.id), scale: [1, 1.25, 1] }
                      : { y: 0, scale: 1, opacity: 1, rotate: tilt(p.id) }
                }
                exit={reduced ? { opacity: 0 } : { y: -40, scale: 0.2, opacity: 0, transition: { duration: 0.25 } }}
                transition={pulsing ? { duration: 1, repeat: Infinity } : { type: 'spring', stiffness: 420, damping: 18 }}>
                {TOPPING[p.topping].emoji}
              </motion.span>
            );
          })}
        </AnimatePresence>
        <AnimatePresence>
          {(anim === 'box' || anim === 'deliver') && (
            <motion.div className="absolute -inset-2 rounded-[2rem] bg-amber-300 border-4 border-b-8 border-amber-500 shadow-xl flex flex-col items-center justify-center"
              style={{ originY: 0 }} initial={{ scaleY: 0 }} animate={{ scaleY: 1 }} exit={{ opacity: 0 }} transition={{ duration: 0.3 }}>
              <span className="text-8xl" aria-hidden>🍕</span>
              <span className="text-3xl font-black text-amber-800 tracking-wide">PIZZA PALS</span>
            </motion.div>
          )}
        </AnimatePresence>
      </motion.div>
      {hot && <div className="absolute -inset-5 rounded-full ring-8 ring-emerald-300/90 pointer-events-none" />}
    </div>
  );
}
