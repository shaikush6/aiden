'use client';

// The row under the canvas: one 64 px button per blaster (keys 1 to 4) and the big super-shot button
// (Space or Enter). The super button's charge ring is painted directly from the game loop through
// `superRef` (it changes every frame, so it never goes through React state).
import { forwardRef } from 'react';
import { motion } from 'framer-motion';
import { WEAPONS } from '@/lib/games/galaxy/weapons';
import type { WeaponId } from '@/lib/games/galaxy/types';

interface Props {
  weapon: WeaponId;
  unlocked: WeaponId[];
  showKeys: boolean;
  autoFire: boolean;
  onWeapon: (id: WeaponId) => void;
  onSuper: () => void;
}

const noFocus = (e: React.PointerEvent) => e.preventDefault();

const Controls = forwardRef<HTMLButtonElement, Props>(function Controls({ weapon, unlocked, showKeys, autoFire, onWeapon, onSuper }, superRef) {
  return (
    <div className="shrink-0 flex items-center justify-between gap-2 px-2 sm:px-4 pb-2 pt-2">
      <div className="flex gap-1.5 sm:gap-3" role="radiogroup" aria-label="Blasters">
        {WEAPONS.map((w, i) => {
          const open = unlocked.includes(w.id);
          const sel = weapon === w.id;
          return (
            <motion.button
              key={w.id}
              type="button"
              role="radio"
              aria-checked={sel}
              aria-label={open ? w.name : 'Locked'}
              disabled={!open}
              tabIndex={-1}
              whileTap={open ? { scale: 0.92, y: 3 } : undefined}
              onPointerDown={noFocus}
              onClick={() => onWeapon(w.id)}
              className={`relative w-16 h-16 rounded-2xl border-4 border-b-8 text-3xl flex items-center justify-center
                ${sel ? 'bg-indigo-600 border-yellow-300' : open ? 'bg-white/10 border-white/20' : 'bg-white/5 border-white/10 opacity-50'}`}
              style={sel ? { boxShadow: `0 0 18px ${w.glow}` } : undefined}
            >
              <span aria-hidden>{open ? w.emoji : '🔒'}</span>
              {showKeys && open && (
                <span className="absolute -top-2 -right-2 min-w-6 h-6 px-1 rounded-lg bg-slate-700 text-base font-black leading-6 text-white" aria-hidden>{i + 1}</span>
              )}
            </motion.button>
          );
        })}
      </div>
      <motion.button
        ref={superRef}
        type="button"
        aria-label="Super shot"
        tabIndex={-1}
        whileTap={{ scale: 0.9, y: 3 }}
        onPointerDown={e => { e.preventDefault(); onSuper(); }}
        onClick={e => { if (e.detail === 0) onSuper(); }}
        className="relative w-16 h-16 sm:w-20 sm:h-20 rounded-full p-1.5 shrink-0 data-[ready=1]:shadow-[0_0_24px_#fde047]"
      >
        <span className="flex w-full h-full items-center justify-center rounded-full bg-slate-900 text-3xl sm:text-4xl" aria-hidden>💥</span>
        {showKeys && (
          <span className="absolute -top-2 -right-3 h-6 px-1.5 rounded-lg bg-slate-700 text-base font-black leading-6 text-white" aria-hidden>
            {autoFire ? 'SPACE' : 'ENTER'}
          </span>
        )}
      </motion.button>
    </div>
  );
});

export default Controls;
