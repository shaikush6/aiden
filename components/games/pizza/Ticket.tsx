'use client';

// The order ticket. Level 1: picture + dots. 2: numeral + picture. 3: numeral + word (small picture).
// 4: numeral + word only. 5: a sum + picture. Tapping a line reads it aloud.
import { motion } from 'framer-motion';
import type { OrderLine, TicketStyle } from '@/lib/games/pizza/orders';
import { TOPPING } from '@/lib/games/pizza/toppings';

function Dots({ n }: { n: number }) {
  return (
    <span className="flex flex-wrap gap-1.5 w-[84px]" aria-hidden>
      {Array.from({ length: n }, (_, i) => <span key={i} className="w-6 h-6 rounded-full bg-slate-800" />)}
    </span>
  );
}

function LineFace({ line, style }: { line: OrderLine; style: TicketStyle }) {
  const t = TOPPING[line.topping];
  switch (style) {
    case 'dots':
      return <><span className="text-5xl leading-none">{t.emoji}</span><Dots n={line.n} /></>;
    case 'numeral':
      return <><span className="text-7xl leading-none w-12 text-center">{line.n}</span><span className="text-6xl leading-none">{t.emoji}</span></>;
    case 'word':
      return (
        <>
          <span className="text-6xl leading-none w-9 text-center">{line.n}</span>
          <span className="text-5xl leading-none whitespace-nowrap">{t.word}</span>
          <span className="text-2xl leading-none opacity-80">{t.emoji}</span>
        </>
      );
    case 'wordOnly':
      return <><span className="text-6xl leading-none w-9 text-center">{line.n}</span><span className="text-5xl leading-none whitespace-nowrap">{t.word}</span></>;
    case 'sum':
      return (
        <>
          <span className="text-5xl leading-none whitespace-nowrap">{line.a} + {line.b}</span>
          <span className="text-5xl leading-none">{t.emoji}</span>
        </>
      );
  }
}

export default function Ticket({
  lines, style, counts, chip, hintLine, hintKey, pulseLine, reduced, friend, onLine,
}: {
  lines: OrderLine[];
  style: TicketStyle;
  /** How many of each line's topping are on the pizza now. */
  counts: number[];
  chip: boolean;
  /** The line the friend points at after a wrong bell (or null). */
  hintLine: number | null;
  /** Changes with each new hint, so the wobble plays again. */
  hintKey: number;
  /** Idle hint: the line to look at. */
  pulseLine: number | null;
  reduced: boolean;
  friend: string;
  onLine: (i: number) => void;
}) {
  return (
    <motion.div className="relative w-full bg-white rounded-3xl shadow-xl border-4 border-amber-200 px-3 pt-2 pb-3 text-slate-800 font-black"
      initial={reduced ? { opacity: 0 } : { y: -40, rotate: -8, opacity: 0 }} animate={{ y: 0, rotate: -2, opacity: 1 }}
      transition={{ type: 'spring', stiffness: 200, damping: 16 }}>
      <div className="flex items-center justify-between border-b-4 border-dashed border-amber-200 pb-1 mb-2">
        <span className="text-3xl" aria-hidden>🧾</span>
        <span className="text-2xl tracking-widest text-amber-700">ORDER</span>
        <span className="text-3xl" aria-hidden>{friend}</span>
      </div>
      <div className="flex flex-col gap-2">
        {lines.map((line, i) => {
          const pointed = hintLine === i;
          const have = counts[i] ?? 0;
          const chipColor = have === line.n ? 'bg-emerald-400 text-emerald-950' : have > line.n ? 'bg-amber-300 text-amber-950' : 'bg-slate-100 text-slate-500';
          return (
            <div key={`${i}-${line.topping}`} className="relative">
              {pointed && (
                <motion.span className="absolute -left-14 top-1/2 -translate-y-1/2 text-5xl pointer-events-none" aria-hidden
                  initial={{ x: -20, opacity: 0 }} animate={reduced ? { x: 0, opacity: 1 } : { x: [0, 8, 0], opacity: 1 }}
                  transition={reduced ? undefined : { duration: 0.8, repeat: 3 }}>👉</motion.span>
              )}
              <motion.button key={pointed ? `hint-${hintKey}` : 'line'} type="button" onClick={() => onLine(i)}
                aria-label={`Ticket line ${i + 1}. Tap to hear it.`}
                animate={pointed && !reduced ? { x: [0, -10, 10, -6, 6, 0] } : pulseLine === i && !reduced ? { scale: [1, 1.06, 1] } : { x: 0, scale: 1 }}
                transition={pulseLine === i && !pointed ? { duration: 1, repeat: Infinity } : { duration: 0.4 }}
                whileTap={{ scale: 0.96 }}
                className={`w-full min-h-[76px] flex items-center gap-2 px-2 rounded-2xl outline-none focus-visible:ring-4 focus-visible:ring-yellow-300
                  ${pointed ? 'bg-amber-100 ring-4 ring-amber-400' : 'bg-amber-50/60 hover:bg-amber-50'}`}>
                <LineFace line={line} style={style} />
                {chip && <span className={`ml-auto shrink-0 rounded-full px-2 py-1 text-2xl ${chipColor}`} aria-label={`${have} of ${line.n}`}>{have}/{line.n}</span>}
              </motion.button>
            </div>
          );
        })}
      </div>
    </motion.div>
  );
}
