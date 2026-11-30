'use client';

// The wooden raised bed: soil plots (pre-planted ones have a stone border), the fences between the little
// beds on the top level, row / column / bed highlight bars, and the bloom with a hopping rabbit at the end.
import { AnimatePresence, motion } from 'framer-motion';
import type { Cell, UnitKind } from '@/lib/games/garden/grid';
import { FLOWERS, LAYOUT, VEGGIES, bedSide, cellSize, plotOffset } from './veggies';

export interface Mark { kind: UnitKind; index: number; tone: 'oops' | 'soft' }

export default function Bed({
  size, beds, givens, cells, helped, fresh, selected, hintCell, wobble, deadCell, marks, bloom, reduced, plotRef, onPlot,
}: {
  size: number;
  beds: boolean;
  givens: Cell[];
  cells: Cell[];
  /** Plots the game planted as help (fixed, with a soft glow). */
  helped: number[];
  /** The plot planted just now (its veggie sprouts in; others appear without replaying that). */
  fresh: number | null;
  selected: number | null;
  /** The idle hint: a plot where only one veggie fits. */
  hintCell: number | null;
  /** Plots wobbling after a clash; the key changes to replay it. */
  wobble: { cells: number[]; n: number };
  /** A plot where nothing fits any more. */
  deadCell: number | null;
  marks: Mark[];
  bloom: boolean;
  reduced: boolean;
  plotRef: (i: number, el: HTMLButtonElement | null) => void;
  onPlot: (i: number) => void;
}) {
  const side = bedSide(size, beds);
  const c = cellSize(size);
  const span = (from: number, to: number) => ({ start: plotOffset(from, size, beds) - 6, length: plotOffset(to, size, beds) + c - plotOffset(from, size, beds) + 12 });

  const markBox = (m: Mark) => {
    const all = { start: LAYOUT.pad - 8, length: side - 2 * LAYOUT.pad + 16 };
    if (m.kind === 'row') { const r = span(m.index, m.index); return { left: all.start, width: all.length, top: r.start, height: r.length }; }
    if (m.kind === 'column') { const r = span(m.index, m.index); return { top: all.start, height: all.length, left: r.start, width: r.length }; }
    const r0 = Math.floor(m.index / 2) * 2;
    const c0 = (m.index % 2) * 2;
    const rows = span(r0, r0 + 1);
    const cols = span(c0, c0 + 1);
    return { left: cols.start, width: cols.length, top: rows.start, height: rows.length };
  };

  // The middle of the fence gap (between plot 1 and plot 2 on each side).
  const fenceAt = (plotOffset(1, size, beds) + c + plotOffset(2, size, beds)) / 2;

  return (
    <div
      className="relative rounded-[2rem] border-b-[10px] border-amber-950 shadow-2xl"
      style={{
        width: side, height: side,
        background: 'linear-gradient(180deg, #a16207 0%, #854d0e 100%)',
        boxShadow: 'inset 0 0 0 6px rgba(254,215,170,0.25), 0 20px 30px rgba(0,0,0,0.25)',
      }}
    >
      {/* Highlight bars (under the plots) */}
      {marks.map((m, k) => (
        <motion.div
          key={`${m.kind}-${m.index}-${m.tone}-${k}`}
          className={`absolute rounded-2xl pointer-events-none ${m.tone === 'oops' ? 'bg-amber-300/70 ring-4 ring-amber-200' : 'bg-white/25'}`}
          style={markBox(m)}
          initial={{ opacity: 0 }} animate={{ opacity: 1 }} transition={{ duration: 0.2 }}
        />
      ))}

      {/* Fences between the little beds */}
      {beds && size === 4 && (
        <>
          <div aria-hidden className="absolute rounded-full bg-amber-300 border-2 border-amber-600 pointer-events-none"
            style={{ left: fenceAt - 5, top: 8, width: 10, height: side - 16 }} />
          <div aria-hidden className="absolute rounded-full bg-amber-300 border-2 border-amber-600 pointer-events-none"
            style={{ top: fenceAt - 5, left: 8, height: 10, width: side - 16 }} />
          <div aria-hidden className="absolute rounded-md bg-amber-200 border-2 border-amber-600 pointer-events-none"
            style={{ left: fenceAt - 11, top: fenceAt - 11, width: 22, height: 22 }} />
        </>
      )}

      {/* Plots */}
      {cells.map((v, i) => {
        const r = Math.floor(i / size);
        const col = i % size;
        const given = givens[i] !== null;
        const isHelped = helped.includes(i);
        const isSel = selected === i;
        const wob = wobble.cells.includes(i);
        const glow = hintCell === i && v === null;
        const dead = deadCell === i;
        return (
          <motion.button
            key={i}
            ref={el => plotRef(i, el)}
            type="button"
            aria-label={`Row ${r + 1}, column ${col + 1}: ${v === null ? 'empty' : VEGGIES[v].name}${given ? ', already growing' : ''}`}
            onClick={() => onPlot(i)}
            className={`absolute rounded-2xl outline-none flex items-center justify-center
              ${given ? 'border-[6px] border-dotted border-stone-300' : 'border-b-4 border-black/30'}
              ${isSel ? 'ring-[6px] ring-yellow-300 z-10' : ''}
              ${dead ? 'ring-[6px] ring-amber-300 z-10' : ''}`}
            style={{
              left: plotOffset(col, size, beds), top: plotOffset(r, size, beds), width: c, height: c,
              background: isSel
                ? 'radial-gradient(circle at 50% 40%, #92400e 0%, #6b3410 70%)'
                : 'radial-gradient(circle at 50% 35%, #7c3f12 0%, #5a2d0c 75%)',
            }}
            animate={glow ? (reduced ? { scale: 1.04 } : { scale: [1, 1.07, 1], boxShadow: ['0 0 0px rgba(253,224,71,0)', '0 0 34px rgba(253,224,71,1)', '0 0 0px rgba(253,224,71,0)'] }) : { scale: isSel ? 1.04 : 1, boxShadow: isHelped ? '0 0 26px rgba(110,231,183,0.95)' : '0 0 0px rgba(253,224,71,0)' }}
            transition={glow && !reduced ? { duration: 1.3, repeat: Infinity } : { duration: 0.15 }}
            whileTap={{ scale: 0.95 }}
          >
            {/* soil specks */}
            <span aria-hidden className="absolute inset-0 rounded-2xl pointer-events-none opacity-40"
              style={{ backgroundImage: 'radial-gradient(rgba(0,0,0,0.35) 1.5px, transparent 2px)', backgroundSize: '18px 18px' }} />
            <motion.span
              key={wob ? `w${wobble.n}` : 'still'}
              className="relative flex items-center justify-center w-full h-full pointer-events-none"
              initial={wob ? { x: 0 } : false}
              animate={wob ? { x: [0, -10, 10, -8, 8, 0] } : { x: 0 }}
              transition={{ duration: 0.4 }}
            >
              {wob && <span aria-hidden className="absolute inset-1 rounded-xl bg-amber-300/50" />}
              <AnimatePresence>
                {v !== null && (
                  <motion.span
                    key={`v${v}`}
                    aria-hidden
                    className="relative leading-none drop-shadow-[0_4px_0_rgba(0,0,0,0.25)]"
                    style={{ fontSize: c * 0.6 }}
                    initial={fresh === i ? { scale: 0, y: 24 } : false}
                    animate={bloom && !reduced ? { scale: [1, 1.2, 1], y: 0, rotate: [0, -8, 8, 0] } : { scale: 1, y: 0 }}
                    exit={{ scale: 0, y: -30, opacity: 0 }}
                    transition={bloom ? { duration: 0.6, delay: (r + col) * 0.08 } : { type: 'spring', stiffness: 420, damping: 16 }}
                  >
                    {VEGGIES[v].emoji}
                  </motion.span>
                )}
              </AnimatePresence>
              {/* a little sprout that pops out when the child plants */}
              <AnimatePresence>
                {v !== null && fresh === i && !reduced && (
                  <motion.span key={`s${v}`} aria-hidden className="absolute leading-none pointer-events-none"
                    style={{ fontSize: c * 0.3, top: 2, right: 6 }}
                    initial={{ scale: 0, y: 10, opacity: 1 }} animate={{ scale: [0, 1.2, 1], y: -6, opacity: [1, 1, 0] }}
                    transition={{ duration: 0.9 }}>🌱</motion.span>
                )}
              </AnimatePresence>
              {dead && <span aria-hidden className="absolute font-black text-amber-200 leading-none" style={{ fontSize: c * 0.5 }}>?</span>}
            </motion.span>
          </motion.button>
        );
      })}

      {/* The bloom: flowers around the bed and a rabbit hopping through */}
      <AnimatePresence>
        {bloom && (
          <motion.div key="bloom" className="absolute inset-0 pointer-events-none" initial={{ opacity: 1 }} exit={{ opacity: 0 }}>
            {FLOWERS.map((f, k) => {
              const pos = [
                { left: -26, top: -26 }, { left: side / 2 - 24, top: -40 }, { left: side - 24, top: -26 }, { left: side + 4, top: side / 2 - 24 },
                { left: side - 24, top: side - 20 }, { left: side / 2 - 24, top: side - 6 }, { left: -26, top: side - 20 }, { left: -44, top: side / 2 - 24 },
              ][k];
              return (
                <motion.span key={k} aria-hidden className="absolute leading-none" style={{ ...pos, fontSize: 48 }}
                  initial={{ scale: 0, rotate: -90 }} animate={{ scale: 1, rotate: 0 }} transition={{ delay: 0.1 + k * 0.07, type: 'spring' }}>{f}</motion.span>
              );
            })}
            <motion.span aria-hidden className="absolute leading-none" style={{ fontSize: 84, top: side / 2 - 50 }}
              initial={reduced ? { left: side / 2 - 42, y: 0 } : { left: -110, y: 0 }}
              animate={reduced ? { left: side / 2 - 42 } : { left: side + 30, y: [0, -70, 0, -70, 0, -70, 0, -70, 0] }}
              transition={{ duration: 2.4, ease: 'linear', delay: 0.3 }}>🐰</motion.span>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}
