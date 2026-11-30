'use client';

// The little robot: a rounded body, a face screen whose eyes look where it is going, one wheel that
// spins while it rolls, and an antenna bulb that lights up when it reaches the battery.
import { motion } from 'framer-motion';
import type { Dir } from '@/lib/games/robo/engine';

export type RobotMood = 'idle' | 'roll' | 'bump' | 'happy' | 'shrug';

const LOOK: Record<Dir, { x: number; y: number }> = { U: { x: 0, y: -3 }, D: { x: 0, y: 3 }, L: { x: -4, y: 0 }, R: { x: 4, y: 0 } };

export default function Robot({ dir, mood, carryKey, reduced }: { dir: Dir; mood: RobotMood; carryKey: boolean; reduced: boolean }) {
  const look = LOOK[dir];
  const happy = mood === 'happy';
  const sad = mood === 'shrug' || mood === 'bump';
  return (
    <svg viewBox="0 0 100 100" className="w-full h-full overflow-visible drop-shadow-[0_6px_6px_rgba(0,0,0,0.45)]" aria-hidden>
      {/* antenna */}
      <line x1="50" y1="9" x2="50" y2="22" stroke="#0c4a6e" strokeWidth="4" strokeLinecap="round" />
      <motion.circle cx="50" cy="8" r="6" fill={happy ? '#bef264' : sad ? '#fcd34d' : '#facc15'}
        animate={happy && !reduced ? { scale: [1, 1.5, 1] } : { scale: 1 }} transition={{ duration: 0.5, repeat: happy ? 2 : 0 }} />
      {/* arms */}
      <motion.rect x="4" y="44" width="12" height="20" rx="6" fill="#0284c7" style={{ originX: 0.5, originY: 0.1 }}
        animate={{ rotate: mood === 'shrug' ? -40 : happy ? -70 : 0 }} transition={{ type: 'spring', stiffness: 300, damping: 14 }} />
      <motion.rect x="84" y="44" width="12" height="20" rx="6" fill="#0284c7" style={{ originX: 0.5, originY: 0.1 }}
        animate={{ rotate: mood === 'shrug' ? 40 : happy ? 70 : 0 }} transition={{ type: 'spring', stiffness: 300, damping: 14 }} />
      {/* wheel */}
      <g transform="translate(50 84)">
        <motion.g animate={mood === 'roll' && !reduced ? { rotate: dir === 'L' ? -360 : 360 } : { rotate: 0 }}
          transition={mood === 'roll' ? { duration: 0.5, repeat: Infinity, ease: 'linear' } : { duration: 0 }}>
          <circle r="12" fill="#334155" stroke="#0f172a" strokeWidth="4" />
          <line x1="-8" y1="0" x2="8" y2="0" stroke="#94a3b8" strokeWidth="3" strokeLinecap="round" />
          <line x1="0" y1="-8" x2="0" y2="8" stroke="#94a3b8" strokeWidth="3" strokeLinecap="round" />
        </motion.g>
      </g>
      {/* body */}
      <rect x="14" y="20" width="72" height="58" rx="20" fill="#38bdf8" stroke="#0369a1" strokeWidth="4" />
      <rect x="22" y="24" width="30" height="8" rx="4" fill="#bae6fd" opacity="0.7" />
      {/* face screen */}
      <rect x="24" y="33" width="52" height="32" rx="11" fill="#0f172a" />
      <motion.g animate={{ x: look.x, y: look.y }} transition={{ duration: 0.15 }}>
        <motion.g
          animate={reduced || happy ? { scaleY: 1 } : { scaleY: [1, 1, 0.1, 1] }}
          transition={reduced || happy ? undefined : { duration: 3.2, times: [0, 0.92, 0.96, 1], repeat: Infinity }}>
          {happy ? (
            <>
              <path d="M34 47 Q40 39 46 47" stroke="#67e8f9" strokeWidth="4" fill="none" strokeLinecap="round" />
              <path d="M54 47 Q60 39 66 47" stroke="#67e8f9" strokeWidth="4" fill="none" strokeLinecap="round" />
            </>
          ) : (
            <>
              <circle cx="40" cy="45" r="6.5" fill={sad ? '#fcd34d' : '#67e8f9'} />
              <circle cx="60" cy="45" r="6.5" fill={sad ? '#fcd34d' : '#67e8f9'} />
              <circle cx="41.5" cy="43.5" r="2" fill="#ecfeff" />
              <circle cx="61.5" cy="43.5" r="2" fill="#ecfeff" />
            </>
          )}
        </motion.g>
        <path d={happy ? 'M42 55 Q50 62 58 55' : sad ? 'M43 58 Q50 54 57 58' : 'M43 56 Q50 59 57 56'}
          stroke={sad ? '#fcd34d' : '#67e8f9'} strokeWidth="3" fill="none" strokeLinecap="round" />
      </motion.g>
      {/* carried key */}
      {carryKey && <text x="72" y="30" fontSize="26" textAnchor="middle">🔑</text>}
    </svg>
  );
}
