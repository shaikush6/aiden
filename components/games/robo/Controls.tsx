'use client';

// The program row (tiles in slots) and the pad: four arrows, the x2 / x3 repeat tiles, GO and the broom.
import type { ReactNode } from 'react';
import { motion } from 'framer-motion';
import { isArrow, repeatCount, type Dir, type Tile } from '@/lib/games/robo/engine';

const ROTATE: Record<Dir, number> = { U: 0, R: 90, D: 180, L: 270 };
const DIR_NAME: Record<Dir, string> = { U: 'up', D: 'down', L: 'left', R: 'right' };

/** A thick arrow, drawn so it looks the same on every device. */
export function ArrowIcon({ dir, className = 'w-10 h-10' }: { dir: Dir; className?: string }) {
  return (
    <svg viewBox="0 0 100 100" className={className} style={{ transform: `rotate(${ROTATE[dir]}deg)` }} aria-hidden>
      <path d="M50 8 L90 50 H64 V92 H36 V50 H10 Z" fill="currentColor" stroke="rgba(0,0,0,0.25)" strokeWidth="5" strokeLinejoin="round" />
    </svg>
  );
}

function PadButton({ onClick, label, hint, disabled, className, children }: {
  onClick: () => void; label: string; hint?: boolean; disabled?: boolean; className: string; children: ReactNode;
}) {
  return (
    <motion.button type="button" aria-label={label} disabled={disabled} onClick={onClick}
      whileTap={disabled ? undefined : { scale: 0.92, y: 4 }}
      animate={hint ? { scale: [1, 1.12, 1] } : { scale: 1 }}
      transition={hint ? { duration: 0.9, repeat: Infinity } : { duration: 0.15 }}
      className={`${className} rounded-3xl border-b-8 font-black text-white shadow-xl flex items-center justify-center outline-none
        focus-visible:ring-4 focus-visible:ring-yellow-300 disabled:opacity-50 ${hint ? 'ring-4 ring-yellow-300' : ''}`}>
      {children}
    </motion.button>
  );
}

export type PadHint = { kind: 'add'; tile: Tile } | { kind: 'remove'; index: number } | { kind: 'go' } | null;

export interface RunMark { tile: number; rep: number; turn: number }

interface Props {
  live: boolean;
  repeat: boolean;
  program: Tile[];
  budget: number;
  running: boolean;
  /** The tile running now (lit), and tiles already done (dimmed). */
  active: RunMark | null;
  /** The amber tile to fix, or the amber empty slot where steps are missing. */
  failTile: number;
  failSlot: number;
  hint: PadHint;
  /** Changes when the row or the pad should wobble (full row, empty GO). */
  rowWobble: number;
  padWobble: number;
  onAdd: (t: Tile) => void;
  onRemove: (i: number) => void;
  onGo: () => void;
  onClear: () => void;
}

export default function Controls(p: Props) {
  const hintAdd = (t: Tile) => p.hint?.kind === 'add' && p.hint.tile === t;
  const arrowSize = p.live ? 'w-[5.5rem] h-[5.5rem] sm:w-24 sm:h-24' : 'w-[4.5rem] h-[4.5rem] sm:w-20 sm:h-20';
  const arrowIcon = p.live ? 'w-12 h-12 sm:w-14 sm:h-14' : 'w-10 h-10 sm:w-11 sm:h-11';
  const arrow = (d: Dir) => (
    <PadButton key={d} label={`${p.live ? 'Move' : 'Add'} ${DIR_NAME[d]}`} onClick={() => p.onAdd(d)} hint={hintAdd(d)} disabled={p.running}
      className={`${arrowSize} bg-sky-500 border-sky-700`}>
      <ArrowIcon dir={d} className={arrowIcon} />
    </PadButton>
  );
  const rep = (n: 2 | 3) => {
    const t: Tile = n === 2 ? 'x2' : 'x3';
    return (
      <PadButton key={t} label={`Repeat the next arrow ${n === 2 ? 'two' : 'three'} times`} onClick={() => p.onAdd(t)} hint={hintAdd(t)} disabled={p.running}
        className={`${arrowSize} bg-fuchsia-500 border-fuchsia-700 text-3xl`}>
        ×{n}
      </PadButton>
    );
  };

  const pad = (
    <motion.div key={p.padWobble} className="grid grid-cols-3 gap-2 sm:gap-3"
      animate={p.padWobble ? { x: [0, -10, 10, -6, 0] } : undefined} transition={{ duration: 0.4 }}>
      {p.repeat ? rep(2) : <span />}
      {arrow('U')}
      {p.repeat ? rep(3) : <span />}
      {arrow('L')}
      {arrow('D')}
      {arrow('R')}
    </motion.div>
  );

  if (p.live) return <div className="flex items-center justify-center">{pad}</div>;

  return (
    <div className="flex flex-col items-center gap-3 sm:gap-4">
      {/* the program */}
      <motion.div key={p.rowWobble} className="grid grid-cols-5 gap-1.5 sm:gap-2 rounded-3xl bg-slate-950/50 border-2 sm:border-4 border-white/10 p-1 sm:p-2"
        animate={p.rowWobble ? { x: [0, -10, 10, -6, 0] } : undefined} transition={{ duration: 0.4 }}
        aria-label="Your program">
        {Array.from({ length: p.budget }, (_, i) => {
          const t = p.program[i];
          if (t === undefined) {
            const amber = i === p.failSlot;
            return (
              <motion.div key={`e${i}`} className={`w-16 h-16 rounded-2xl border-4 border-dashed ${amber ? 'border-amber-300 bg-amber-300/20' : 'border-white/15'}`}
                animate={amber ? { scale: [1, 1.1, 1] } : { scale: 1 }} transition={{ duration: 0.5 }} />
            );
          }
          const on = p.active && (p.active.tile === i || p.active.rep === i);
          const done = p.active && !on && i < p.active.tile;
          const fail = i === p.failTile;
          const hint = p.hint?.kind === 'remove' && p.hint.index === i;
          const base = isArrow(t) ? 'bg-sky-400 border-sky-600' : 'bg-fuchsia-400 border-fuchsia-600';
          const look = on ? 'bg-yellow-300 border-yellow-500 text-yellow-950 ring-4 ring-yellow-200'
            : fail ? 'bg-amber-300 border-amber-500 text-amber-950' : `${base} text-white`;
          const repTurn = on && p.active && p.active.rep === i ? p.active.turn : 0;
          return (
            <motion.button key={`t${i}-${t}`} type="button" disabled={p.running} onClick={() => p.onRemove(i)}
              aria-label={`Tile ${i + 1}: ${isArrow(t) ? DIR_NAME[t] : `repeat ${repeatCount(t)} times`}. Tap to take it away.`}
              initial={{ scale: 0.4, opacity: 0 }}
              animate={fail ? { scale: 1, opacity: 1, x: [0, -8, 8, -5, 0], rotate: [0, -6, 6, 0] } : hint ? { scale: [1, 1.12, 1], opacity: 1 } : { scale: on ? 1.12 : 1, opacity: done ? 0.55 : 1 }}
              transition={hint ? { duration: 0.9, repeat: Infinity } : { type: 'spring', stiffness: 420, damping: 22 }}
              className={`relative w-16 h-16 rounded-2xl border-b-4 flex flex-col items-center justify-center font-black outline-none
                focus-visible:ring-4 focus-visible:ring-yellow-300 ${look} ${hint ? 'ring-4 ring-yellow-300' : ''}`}>
              {isArrow(t) ? <ArrowIcon dir={t} className="w-9 h-9 sm:w-10 sm:h-10" /> : <span className="text-2xl sm:text-3xl leading-none">×{repeatCount(t)}</span>}
              {!isArrow(t) && (
                <span className="flex gap-0.5 mt-0.5" aria-hidden>
                  {Array.from({ length: repeatCount(t) }, (_, k) => (
                    <span key={k} className={`w-2 h-2 rounded-full ${k < repTurn ? 'bg-yellow-950' : 'bg-white/60'}`} />
                  ))}
                </span>
              )}
            </motion.button>
          );
        })}
      </motion.div>

      <div className="flex items-center gap-3 sm:gap-4">
        {pad}
        <div className="flex flex-col gap-2 sm:gap-3">
          <PadButton label="Go" onClick={p.onGo} hint={p.hint?.kind === 'go'} disabled={p.running}
            className="w-[5.5rem] h-[5.5rem] sm:w-24 sm:h-28 bg-emerald-500 border-emerald-700 text-2xl flex-col">
            <span className="text-4xl leading-none" aria-hidden>▶</span>
            <span>GO</span>
          </PadButton>
          <PadButton label="Clear the program" onClick={p.onClear} disabled={p.running || p.program.length === 0}
            className="w-[5.5rem] h-16 sm:w-24 sm:h-[4.5rem] bg-slate-500 border-slate-700 text-3xl">
            🧹
          </PadButton>
        </div>
      </div>
    </div>
  );
}
