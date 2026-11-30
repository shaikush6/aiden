'use client';

// The mission map shown for a moment before each round: six planets on a path, the ship flying to this
// round's planet, best stars under the ones already done. A tap (or Space/Enter) skips it.
import { motion } from 'framer-motion';
import { ZONES } from '@/lib/games/galaxy/levels';

export default function MissionMap({ zoneIndex, zoneStars, reduced }: { zoneIndex: number; zoneStars: number[]; reduced: boolean }) {
  const zone = ZONES[zoneIndex];
  return (
    <motion.div
      className="absolute inset-0 z-10 flex flex-col items-center justify-center gap-4 sm:gap-6 bg-slate-950/70 px-4 pointer-events-none"
      initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} transition={{ duration: 0.25 }}
    >
      <p className="font-black text-2xl sm:text-3xl text-yellow-300 tracking-wide">MISSION {zoneIndex + 1}</p>
      <div className="relative flex items-end justify-center gap-2 sm:gap-5">
        {/* the dotted flight path behind the planets */}
        <div className="absolute left-6 right-6 top-1/2 -translate-y-6 border-t-4 border-dashed border-white/25" aria-hidden />
        {ZONES.map((z, i) => {
          const here = i === zoneIndex;
          const stars = zoneStars[i] || 0;
          return (
            <div key={z.name} className="relative flex flex-col items-center gap-1 w-12 sm:w-20">
              {here && (
                <motion.span
                  className="absolute -top-12 sm:-top-14 text-4xl sm:text-5xl"
                  initial={reduced ? false : { x: -90, y: 20, rotate: 20, opacity: 0 }}
                  animate={{ x: 0, y: 0, rotate: 0, opacity: 1 }}
                  transition={{ duration: 0.9, ease: 'easeOut' }}
                  aria-hidden
                >🚀</motion.span>
              )}
              <motion.span
                className={`flex items-center justify-center rounded-full leading-none ${here
                  ? 'w-16 h-16 sm:w-24 sm:h-24 text-5xl sm:text-7xl bg-yellow-300/25 ring-4 ring-yellow-300'
                  : 'w-12 h-12 sm:w-16 sm:h-16 text-3xl sm:text-5xl bg-white/10'} ${i > zoneIndex ? 'opacity-50' : ''}`}
                initial={here && !reduced ? { scale: 0.6 } : false}
                animate={{ scale: 1 }}
                transition={{ type: 'spring', delay: 0.5 }}
                aria-hidden
              >{z.emoji}</motion.span>
              <span className="text-base leading-none text-yellow-300 h-4" aria-hidden>{stars ? '★'.repeat(stars) : ''}</span>
            </div>
          );
        })}
      </div>
      <p className="font-black text-3xl sm:text-5xl text-white text-center">{zone.emoji} {zone.name}</p>
    </motion.div>
  );
}
