'use client';

// Start of a Brain Quiz round: big picture cards, one per kind of question, plus 🎲 MIX.
// Tap or click a card; on a keyboard, arrows move the yellow ring and Enter or Space picks (or 1 to 7).
import { useState } from 'react';
import { motion } from 'framer-motion';
import { sfx } from '@/lib/sfx';
import { CATS, type PickId } from '@/lib/games/quiz/things';
import { useKeys, useStageSize } from '../hooks';

const LAST_KEY = 'aiden:quiz:last';

/** The card he picked last time (this browser session only), so Enter replays it. */
function lastPick(): number {
  try {
    const i = CATS.findIndex(c => c.id === sessionStorage.getItem(LAST_KEY));
    return i >= 0 ? i : 0;
  } catch { return 0; }
}

export function rememberPick(id: PickId) {
  try { sessionStorage.setItem(LAST_KEY, id); } catch { /* private mode: no memory, no problem */ }
}

export default function Picker({ onPick, paused, kbd }: { onPick: (id: PickId) => void; paused: boolean; kbd: boolean }) {
  const { ref, width, height } = useStageSize<HTMLDivElement>();
  const [focus, setFocus] = useState(lastPick);
  const cols = width >= 760 ? 4 : width >= 520 ? 3 : 2;
  const rows = Math.ceil(CATS.length / cols);
  const cardH = height ? Math.max(72, Math.min(190, (height - 24 - (rows - 1) * 12) / rows)) : 150;
  const big = cardH >= 130;

  const pick = (i: number) => { sfx.pop(); onPick(CATS[i].id); };
  const move = (d: number) => setFocus(f => (f + d + CATS.length) % CATS.length);
  const keys: Record<string, () => void> = {
    ArrowLeft: () => move(-1), ArrowRight: () => move(1), ArrowUp: () => move(-cols), ArrowDown: () => move(cols),
    // With the ring hidden, the first Enter only shows which card it would pick.
    Enter: () => { if (kbd) pick(focus); }, ' ': () => { if (kbd) pick(focus); },
  };
  CATS.forEach((_, i) => { keys[String(i + 1)] = () => pick(i); });
  useKeys(keys, !paused);

  return (
    <div ref={ref} className="h-full w-full flex items-center justify-center p-3 overflow-hidden">
      <div className="grid gap-3 w-full max-w-5xl" style={{ gridTemplateColumns: `repeat(${cols}, minmax(0, 1fr))` }}>
        {CATS.map((c, i) => (
          <motion.button key={c.id} type="button" aria-label={c.title}
            initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: i * 0.06, duration: 0.25 }}
            whileTap={{ scale: 0.94, y: 4 }} whileHover={{ scale: 1.03 }}
            onClick={() => pick(i)}
            className={`rounded-3xl bg-gradient-to-br ${c.color} border-b-8 shadow-xl flex flex-col items-center justify-center
              text-white font-black outline-none ${kbd && focus === i ? 'ring-4 ring-yellow-300 ring-offset-4 ring-offset-indigo-950' : ''}`}
            style={{ height: cardH }}>
            <span className={`${big ? 'text-6xl sm:text-7xl' : 'text-4xl'} leading-none`} aria-hidden>{c.emoji}</span>
            <span className={`${big ? 'text-2xl mt-2' : 'text-lg mt-1'} tracking-wide`}>{c.title}</span>
          </motion.button>
        ))}
      </div>
    </div>
  );
}
