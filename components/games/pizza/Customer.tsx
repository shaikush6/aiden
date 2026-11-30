'use client';

// The hungry friend at the counter: a big animal with a speech bubble (its mood) and, on level 5,
// a patience bar that only decides a bonus coin.
import type { Ref } from 'react';
import { motion } from 'framer-motion';
import type { Friend } from '@/lib/games/pizza/toppings';
import type { ServeAnim } from './Pizza';

export type Mood = 'yum' | 'eek' | 'think' | 'nom' | 'love' | 'yawn' | null;

const MOOD_FACE: Record<Exclude<Mood, null>, string> = {
  yum: '😋', eek: '😳', think: '🤔', nom: '😋', love: '😍', yawn: '🥱',
};

export default function Customer({
  friend, idx, mood, anim, patience, patienceRef, tapKey, reduced, onTap,
}: {
  friend: Friend;
  idx: number;
  mood: Mood;
  anim: ServeAnim;
  patience: boolean;
  patienceRef: Ref<HTMLDivElement>;
  /** Changes on every tap, so the friend giggles again. */
  tapKey: number;
  reduced: boolean;
  onTap: () => void;
}) {
  const leaving = anim === 'leave';
  const eating = anim === 'eat';
  return (
    <motion.div key={idx} className="relative flex flex-col items-center gap-3"
      initial={reduced ? { opacity: 0 } : { x: -320, opacity: 0 }}
      animate={leaving ? { x: -320, opacity: 0 } : { x: 0, opacity: 1 }}
      transition={leaving ? { duration: 0.4, ease: 'easeIn' } : { type: 'spring', stiffness: 160, damping: 18 }}>
      {/* speech bubble */}
      <motion.div key={`${mood}-${tapKey}`} className="relative bg-white rounded-3xl px-4 py-1 shadow-lg min-w-[96px] min-h-[72px] flex items-center justify-center gap-1 text-slate-800"
        initial={reduced ? undefined : { scale: 0.6 }} animate={{ scale: 1 }} transition={{ type: 'spring', stiffness: 400, damping: 14 }}>
        <span className="text-5xl leading-none" aria-hidden>{mood ? MOOD_FACE[mood] : '🍕'}</span>
        {mood === 'nom' && <span className="text-3xl font-black">NOM!</span>}
        {!mood && <span className="text-4xl font-black text-amber-600">?</span>}
        <span className="absolute -bottom-3 left-1/2 -translate-x-1/2 w-0 h-0 border-l-[14px] border-r-[14px] border-t-[16px] border-l-transparent border-r-transparent border-t-white" />
      </motion.div>
      {/* the friend */}
      <motion.button type="button" onClick={onTap} aria-label="The customer. Tap to hear the order again."
        className={`w-40 h-40 rounded-full ${friend.tint} border-4 border-white shadow-xl flex items-center justify-center outline-none focus-visible:ring-4 focus-visible:ring-yellow-300`}
        animate={reduced ? undefined : eating ? { y: [0, -24, 0, -16, 0], rotate: [0, -8, 8, 0] } : mood === 'eek' || mood === 'think' ? { rotate: [0, -12, 12, -8, 0] } : { y: [0, -6, 0] }}
        transition={eating ? { duration: 0.9 } : mood === 'eek' || mood === 'think' ? { duration: 0.5 } : { duration: 2.6, repeat: Infinity, ease: 'easeInOut' }}
        whileTap={{ scale: 0.92 }}>
        <motion.span key={tapKey} className="text-[6.5rem] leading-none" aria-hidden
          animate={reduced || !tapKey ? undefined : { rotate: [0, -15, 15, -10, 0], scale: [1, 1.1, 1] }} transition={{ duration: 0.5 }}>
          {friend.emoji}
        </motion.span>
      </motion.button>
      {patience && (
        <div className="w-40 h-6 rounded-full bg-white/80 border-4 border-white shadow overflow-hidden" aria-label="Patience">
          <div ref={patienceRef} className="h-full rounded-full bg-lime-400" style={{ width: '100%', transformOrigin: 'left' }} />
        </div>
      )}
    </motion.div>
  );
}
