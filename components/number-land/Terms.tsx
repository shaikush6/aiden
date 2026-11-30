'use client';

import { useMemo, type ReactNode } from 'react';
import { motion } from 'framer-motion';
import { lineClip, say } from '@/lib/reading-quest/audio';
import { buddyLayout, numeralColor } from '@/lib/number-land/buddy';
import { NL } from '@/lib/number-land/lines';
import { SIGN_TOPIC, SHAPE_SIDES, type Option, type ShapeName, type Sign, type Term } from '@/lib/number-land/terms';
import { lookupLexicon, numberName } from '@/lib/number-land/words';
import { timeName } from '@/lib/number-land/big/families';
import { WordView } from '@/components/reading-quest/ui';
import NumberBuddy from './NumberBuddy';
import { useExplain } from './ExplainContext';
import { useCounting } from './useCounting';

export type Scale = 'sm' | 'md' | 'lg';

const NUM_TEXT: Record<Scale, string> = { sm: 'text-4xl w-14 h-14', md: 'text-5xl w-20 h-20', lg: 'text-7xl w-28 h-28' };
const SIGN_TEXT: Record<Scale, string> = { sm: 'text-4xl w-10 h-14', md: 'text-6xl w-14 h-20', lg: 'text-8xl w-20 h-28' };
const LABEL_TEXT: Record<Scale, string> = { sm: 'text-lg', md: 'text-2xl', lg: 'text-3xl' };

/** Block size so the tallest buddy in a row fits, scaled by how much room the row has. */
function blockSize(terms: Term[], scale: Scale): number {
  const rows = Math.max(1, ...terms.map(t => (t.t === 'buddy' ? buddyLayout(t.n).rows : 1)));
  const maxHeight = scale === 'lg' ? 190 : scale === 'md' ? 130 : 90;
  const wide = terms.filter(t => t.t === 'buddy').length > 2 ? 0.8 : 1;
  return Math.max(9, Math.min(scale === 'lg' ? 50 : 34, Math.floor((maxHeight * wide) / rows) - 3));
}

/** A numeral on a coloured tile. Tap it to hear its name. */
export function NumeralTile({ n, scale = 'md', glow = false, onClick }: { n: number; scale?: Scale; glow?: boolean; onClick?: () => void }) {
  const wide = n >= 10 ? 'px-3 min-w-[1.4em]' : '';
  return (
    <motion.button
      type="button"
      onClick={onClick ?? (() => { say(lineClip(numberName(n), 'word')); })}
      whileTap={{ scale: 0.9 }}
      animate={glow ? { scale: [1, 1.12, 1] } : { scale: 1 }}
      transition={glow ? { duration: 1.2, repeat: Infinity } : undefined}
      className={`${NUM_TEXT[scale]} ${wide} ${numeralColor(n)} bg-white dark:bg-slate-800 border-4 border-b-8 rounded-2xl font-black leading-none
        flex items-center justify-center shadow-md select-none ${glow ? 'ring-4 ring-yellow-300' : ''}`}
      aria-label={`The number ${numberName(n)}`}
    >
      {n}
    </motion.button>
  );
}

const SIGN_COLOR: Record<Sign, string> = {
  '+': 'text-emerald-500', '−': 'text-rose-500', '=': 'text-violet-500', '<': 'text-orange-500', '>': 'text-orange-500', '×': 'text-sky-500', '÷': 'text-amber-500',
};

/** A + − = < > × ÷ sign. Tap it and Kit explains what it means. */
export function SignTile({ s, scale = 'md', glow = false, onClick }: { s: Sign; scale?: Scale; glow?: boolean; onClick?: () => void }) {
  const { open } = useExplain();
  return (
    <motion.button
      type="button"
      onClick={onClick ?? (() => open(SIGN_TOPIC[s]))}
      whileTap={{ scale: 0.88 }}
      animate={glow ? { scale: [1, 1.18, 1], rotate: [0, -6, 6, 0] } : { scale: 1 }}
      transition={glow ? { duration: 1.3, repeat: Infinity } : undefined}
      className={`${SIGN_TEXT[scale]} font-black leading-none flex items-center justify-center select-none rounded-2xl
        ${SIGN_COLOR[s]}
        ${glow ? 'bg-yellow-100/70 dark:bg-yellow-400/10 ring-4 ring-yellow-300' : ''}`}
      aria-label={`The ${s} sign. Tap to hear what it means.`}
    >
      {s}
    </motion.button>
  );
}

function TappableBuddy({ n, size, fx, asleep }: { n: number; size: number; fx?: 'pairs' | 'leftover' | 'glow'; asleep?: boolean }) {
  const { lit, run } = useCounting();
  return (
    <motion.button
      type="button"
      onClick={() => { void run(n); }}
      whileTap={{ scale: 0.94 }}
      animate={fx === 'glow' ? { scale: [1, 1.08, 1] } : { scale: 1 }}
      transition={fx === 'glow' ? { duration: 1.2, repeat: Infinity } : undefined}
      className={`rounded-2xl p-1 ${fx === 'glow' ? 'bg-yellow-100/70 dark:bg-yellow-400/10 ring-4 ring-yellow-300' : ''}`}
      aria-label={`Block Buddy ${n}. Tap to count it.`}
    >
      <NumberBuddy n={n} size={size} lit={lit} asleep={asleep} leftover={fx === 'leftover'} pairs={fx === 'pairs'} />
    </motion.button>
  );
}

function Items({ emoji, n, faded = 0, scale }: { emoji: string; n: number; faded?: number; scale: Scale }) {
  const size = scale === 'lg' ? 'text-6xl' : scale === 'md' ? 'text-5xl' : 'text-3xl';
  const rows = n > 5 ? [Math.ceil(n / 2), Math.floor(n / 2)] : [n];
  let index = 0;
  return (
    <div className="flex flex-col items-center gap-1" aria-label={`${n} ${emoji}`}>
      {rows.map((count, r) => (
        <div key={r} className="flex gap-1">
          {Array.from({ length: count }, () => {
            const i = index++;
            return (
              <motion.span
                key={i}
                initial={{ scale: 0 }}
                animate={{ scale: 1, opacity: i >= n - faded ? 0.25 : 1 }}
                transition={{ delay: i * 0.04, type: 'spring', stiffness: 300 }}
                className={`${size} leading-none`}
                aria-hidden
              >
                {emoji}
              </motion.span>
            );
          })}
        </div>
      ))}
    </div>
  );
}

function ClueCard({ term, scale }: { term: Extract<Term, { t: 'clue' }>; scale: Scale }) {
  const big = scale === 'lg' ? 'text-6xl' : 'text-5xl';
  const Q = <span className={`${big} font-black text-violet-500`}>?</span>;
  let body: ReactNode;
  switch (term.kind) {
    case 'more': body = <>{Q}<span className={`${big} font-black text-orange-500`}>&gt;</span><span className={`${big} font-black ${numeralColor(term.n).split(' ')[0]}`}>{term.n}</span></>; break;
    case 'less': body = <>{Q}<span className={`${big} font-black text-orange-500`}>&lt;</span><span className={`${big} font-black ${numeralColor(term.n).split(' ')[0]}`}>{term.n}</span></>; break;
    case 'onemore': body = <>{Q}<span className={`${big} font-black text-violet-500`}>=</span><span className={`${big} font-black ${numeralColor(term.n).split(' ')[0]}`}>{term.n}</span><span className={`${big} font-black text-emerald-500`}>+1</span></>; break;
    case 'odd': body = <><span className={big} aria-hidden>☝️</span><span className="font-black text-3xl text-sky-600">odd</span></>; break;
    case 'even': body = <><span className={big} aria-hidden>✌️</span><span className="font-black text-3xl text-pink-600">even</span></>; break;
  }
  return (
    <motion.button
      type="button"
      onClick={() => { say(term.text); }}
      whileTap={{ scale: 0.94 }}
      className="bg-amber-50 dark:bg-slate-800 border-4 border-b-8 border-amber-300 rounded-3xl px-5 py-3 flex flex-col items-center gap-1 shadow-md"
      aria-label={term.text}
    >
      <span className="flex items-center gap-2">{body}</span>
      <span className="font-extrabold text-base text-slate-500 dark:text-slate-300">{term.text}</span>
    </motion.button>
  );
}

function Strip({ term, scale }: { term: Extract<Term, { t: 'strip' }>; scale: Scale }) {
  const nums = Array.from({ length: term.to - term.from + 1 }, (_, i) => term.from + i);
  const size = scale === 'sm' ? 'w-9 h-11 text-2xl' : 'w-12 h-14 text-3xl';
  return (
    <div className="flex flex-wrap justify-center gap-1.5">
      {nums.map(n => {
        const out = term.out.includes(n);
        const glow = term.glow?.includes(n);
        return (
          <motion.span
            key={n}
            animate={out ? { opacity: 0.25, scale: 0.85 } : glow ? { scale: [1, 1.2, 1] } : { opacity: 1, scale: 1 }}
            transition={glow ? { duration: 1, repeat: Infinity } : { duration: 0.5 }}
            className={`${size} ${numeralColor(n)} bg-white dark:bg-slate-800 border-4 rounded-xl font-black flex items-center justify-center relative
              ${glow ? 'ring-4 ring-yellow-300' : ''}`}
          >
            {n}
            {out && <span className="absolute inset-0 flex items-center justify-center text-rose-500 text-4xl" aria-hidden>✕</span>}
          </motion.span>
        );
      })}
    </div>
  );
}

function WordTerm({ text, scale }: { text: string; scale: Scale }) {
  const found = lookupLexicon(text);
  if (!found) return <span className={`${LABEL_TEXT[scale]} font-black`}>{text}</span>;
  return (
    <div className="bg-white/90 dark:bg-slate-800/90 rounded-[2rem] shadow-md px-5 py-3">
      <WordView word={found.word} size={scale === 'lg' ? 'xl' : 'lg'} buttons heart={found.heart} />
    </div>
  );
}

function Blank({ scale }: { scale: Scale }) {
  return (
    <motion.button
      type="button"
      onClick={() => { say(NL.blankHelp); }}
      animate={{ scale: [1, 1.05, 1] }}
      transition={{ duration: 1.6, repeat: Infinity }}
      className={`${NUM_TEXT[scale]} border-4 border-dashed border-violet-300 rounded-2xl font-black text-violet-500 flex items-center justify-center bg-violet-50/60 dark:bg-violet-900/20`}
      aria-label="The mystery spot"
    >
      ?
    </motion.button>
  );
}


// ---------- big-number pictures ----------

/** A number as gold ten-rods and single cubes. Tap it to hear the number. */
function TensBlocks({ n, scale }: { n: number; scale: Scale }) {
  const cell = scale === 'lg' ? 13 : scale === 'md' ? 10 : 7;
  const rods = Math.floor(n / 10);
  const ones = n % 10;
  const Cube = ({ gold }: { gold?: boolean }) => (
    <span
      style={{ width: cell, height: cell }}
      className={`block rounded-[3px] border ${gold ? 'bg-amber-400 border-amber-600' : 'bg-sky-400 border-sky-600'}`}
    />
  );
  return (
    <motion.button
      type="button"
      onClick={() => { say(lineClip(numberName(n), 'word')); }}
      whileTap={{ scale: 0.95 }}
      className="flex items-end gap-1.5 p-1 rounded-2xl"
      aria-label={`${rods} tens and ${ones} ones: ${numberName(n)}`}
    >
      {Array.from({ length: rods }, (_, r) => (
        <span key={`r${r}`} className="flex flex-col gap-[2px]">
          {Array.from({ length: 10 }, (_, i) => <Cube key={i} gold />)}
        </span>
      ))}
      {ones > 0 && (
        <span className="grid grid-cols-2 gap-[2px] ml-1 content-end" style={{ direction: 'rtl' }}>
          {Array.from({ length: ones }, (_, i) => <Cube key={i} />)}
        </span>
      )}
    </motion.button>
  );
}

/** Equal groups: one plate per group, each with the same number of things. */
function Groups({ emoji, groups, each, scale }: { emoji: string; groups: number; each: number; scale: Scale }) {
  const size = scale === 'lg' ? 'text-3xl' : scale === 'md' ? 'text-2xl' : 'text-xl';
  return (
    <div className="flex flex-wrap justify-center gap-2" aria-label={`${groups} groups of ${each} ${emoji}`}>
      {Array.from({ length: groups }, (_, g) => (
        <motion.div
          key={g}
          initial={{ scale: 0 }}
          animate={{ scale: 1 }}
          transition={{ delay: g * 0.08, type: 'spring', stiffness: 260 }}
          className="rounded-full bg-white dark:bg-slate-700 border-4 border-slate-200 dark:border-slate-500 shadow px-2.5 py-2 grid grid-cols-3 gap-0.5 place-items-center min-w-[3.5rem]"
        >
          {Array.from({ length: each }, (_, i) => <span key={i} className={`${size} leading-none`} aria-hidden>{emoji}</span>)}
        </motion.div>
      ))}
    </div>
  );
}

/** A balance scale with a number sentence on each pan. */
function BalanceScale({ left, right, scale, block }: { left: Term[]; right: Term[]; scale: Scale; block: number }) {
  const pan = (terms: Term[]) => (
    <div className="flex items-end gap-1 bg-amber-50 dark:bg-slate-700 border-4 border-amber-300 rounded-b-[2rem] rounded-t-lg px-3 pt-2 pb-3 shadow">
      {terms.map((t, i) => <TermView key={i} term={t} scale="sm" block={block} />)}
    </div>
  );
  return (
    <div className="flex flex-col items-center" aria-label="A balance scale">
      <div className="flex items-end gap-6 sm:gap-10">
        {pan(left)}
        {pan(right)}
      </div>
      <div className="w-full h-2.5 bg-slate-500 rounded-full -mt-1" />
      <div className={`${scale === 'sm' ? 'w-8 h-8' : 'w-12 h-12'} bg-slate-500 [clip-path:polygon(50%_0,100%_100%,0_100%)]`} />
    </div>
  );
}

/** A shekel coin: 10 is gold, the rest are silver. */
export function Coin({ v, scale = 'md' }: { v: number; scale?: Scale }) {
  const size = scale === 'lg' ? 'w-24 h-24 text-3xl' : scale === 'md' ? 'w-20 h-20 text-2xl' : 'w-14 h-14 text-lg';
  return (
    <motion.button
      type="button"
      onClick={() => { say(lineClip(numberName(v), 'word')); }}
      whileTap={{ scale: 0.9 }}
      className={`${size} rounded-full flex flex-col items-center justify-center font-black shadow-md border-4
        ${v === 10 ? 'bg-gradient-to-br from-yellow-200 to-amber-400 border-amber-500 text-amber-900' : 'bg-gradient-to-br from-slate-100 to-slate-300 border-slate-400 text-slate-700'}`}
      aria-label={`${v} shekel coin`}
    >
      <span className="leading-none">{v}</span>
      <span className="text-xs leading-none">₪</span>
    </motion.button>
  );
}

/** A clock face (or the time written out like 3:30). */
export function ClockFace({ h, m, digital = false, size = 120 }: { h: number; m: number; digital?: boolean; size?: number }) {
  if (digital) {
    return (
      <span className="font-black text-5xl tabular-nums bg-slate-900 text-lime-300 rounded-2xl px-4 py-2 shadow-md tracking-wider" aria-label={timeName(h, m)}>
        {h}:{m === 0 ? '00' : '30'}
      </span>
    );
  }
  const hourAngle = ((h % 12) + m / 60) * 30;
  const minuteAngle = m * 6;
  const hand = (angle: number, len: number, w: number, color: string) => {
    const rad = ((angle - 90) * Math.PI) / 180;
    return <line x1="50" y1="50" x2={50 + len * Math.cos(rad)} y2={50 + len * Math.sin(rad)} stroke={color} strokeWidth={w} strokeLinecap="round" />;
  };
  return (
    <svg width={size} height={size} viewBox="0 0 100 100" role="img" aria-label={timeName(h, m)}>
      <circle cx="50" cy="50" r="46" fill="white" stroke="#334155" strokeWidth="5" />
      {Array.from({ length: 12 }, (_, i) => {
        const rad = (((i + 1) * 30 - 90) * Math.PI) / 180;
        return <text key={i} x={50 + 35 * Math.cos(rad)} y={50 + 35 * Math.sin(rad) + 4} textAnchor="middle" fontSize="11" fontWeight="800" fill="#334155">{i + 1}</text>;
      })}
      {hand(hourAngle, 22, 6, '#e11d48')}
      {hand(minuteAngle, 33, 4, '#0284c7')}
      <circle cx="50" cy="50" r="4" fill="#334155" />
    </svg>
  );
}

const SHAPE_POINTS: Record<Exclude<ShapeName, 'circle'>, string> = {
  triangle: '50,8 94,88 6,88',
  square: '14,14 86,14 86,86 14,86',
  rectangle: '4,26 96,26 96,74 4,74',
  pentagon: '50,6 94,38 77,92 23,92 6,38',
  hexagon: '27,8 73,8 96,50 73,92 27,92 4,50',
  octagon: '32,4 68,4 96,32 96,68 68,96 32,96 4,68 4,32',
};
const SHAPE_FILL: Record<ShapeName, string> = {
  circle: '#f472b6', triangle: '#fb923c', square: '#38bdf8', rectangle: '#a78bfa', pentagon: '#4ade80', hexagon: '#facc15', octagon: '#f87171',
};

export function ShapeView({ name, size = 110 }: { name: ShapeName; size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 100 100" role="img" aria-label={`a ${name}, ${SHAPE_SIDES[name]} sides`}>
      {name === 'circle'
        ? <circle cx="50" cy="50" r="44" fill={SHAPE_FILL[name]} stroke="#334155" strokeWidth="4" />
        : <polygon points={SHAPE_POINTS[name]} fill={SHAPE_FILL[name]} stroke="#334155" strokeWidth="4" strokeLinejoin="round" />}
    </svg>
  );
}

/** A 3×3 window of the hundred chart: the centre, and a "?" next to it. */
function ChartWindow({ center, ask, reveal, scale }: { center: number; ask: number; reveal?: boolean; scale: Scale }) {
  const size = scale === 'lg' ? 'w-20 h-20 text-3xl' : scale === 'md' ? 'w-16 h-16 text-2xl' : 'w-11 h-11 text-lg';
  const offsets = [-11, -10, -9, -1, 0, 1, 9, 10, 11];
  return (
    <div className="grid grid-cols-3 gap-1.5 bg-slate-200 dark:bg-slate-700 p-2 rounded-2xl shadow-inner" aria-label={`Hundred chart around ${numberName(center)}`}>
      {offsets.map(o => {
        const n = center + o;
        const isAsk = o === ask;
        const shown = o === 0 || (isAsk && reveal);
        return (
          <motion.span key={o}
            animate={isAsk && !reveal ? { scale: [1, 1.08, 1] } : { scale: 1 }}
            transition={isAsk && !reveal ? { duration: 1.4, repeat: Infinity } : undefined}
            className={`${size} rounded-xl font-black flex items-center justify-center
              ${o === 0 ? 'bg-white dark:bg-slate-800 text-slate-800 dark:text-white border-4 border-sky-400'
                : isAsk ? (reveal ? 'bg-yellow-200 text-slate-800 ring-4 ring-yellow-400' : 'bg-violet-100 dark:bg-violet-900/40 border-4 border-dashed border-violet-400 text-violet-500')
                : 'bg-white/60 dark:bg-slate-800/50'}`}>
            {shown ? n : isAsk ? '?' : ''}
          </motion.span>
        );
      })}
    </div>
  );
}

/** A number pyramid: each brick is the two bricks under it added together. */
function Pyramid({ rows, glow, scale }: { rows: (number | null)[][]; glow?: number; scale: Scale }) {
  const size = scale === 'lg' ? 'w-24 h-16 text-3xl' : scale === 'md' ? 'w-20 h-14 text-2xl' : 'w-14 h-10 text-lg';
  let i = 0;
  return (
    <div className="flex flex-col items-center gap-1.5" aria-label="A number pyramid">
      {rows.map((row, r) => (
        <div key={r} className="flex gap-1.5">
          {row.map(v => {
            const idx = i++;
            return (
              <span key={idx} className={`${size} rounded-lg font-black flex items-center justify-center border-4 border-b-8 shadow
                ${v === null ? 'border-dashed border-violet-400 bg-violet-50 text-violet-500 dark:bg-violet-900/30' : glow === idx ? 'bg-yellow-200 border-yellow-400 text-slate-800' : 'bg-orange-100 border-orange-300 text-slate-800 dark:bg-orange-900/30 dark:text-white'}`}>
                {v === null ? '?' : v}
              </span>
            );
          })}
        </div>
      ))}
    </div>
  );
}

/** A magic triangle: corners and side middles, every side adds up to the same number. */
function MagicTriangle({ cells, sum, glow, scale }: { cells: (number | null)[]; sum: number; glow?: number; scale: Scale }) {
  const px = scale === 'lg' ? 300 : scale === 'md' ? 240 : 170;
  // A, AB, B, BC, C, CA around the triangle (A at the top, B bottom left, C bottom right).
  const spots = [[50, 10], [29, 48], [8, 86], [50, 86], [92, 86], [71, 48]];
  return (
    <svg width={px} height={px * 0.95} viewBox="-5 -2 110 100" role="img" aria-label={`A magic triangle, every side makes ${sum}`}>
      <polygon points="50,10 8,86 92,86" fill="#fef3c7" stroke="#f59e0b" strokeWidth="2.5" strokeLinejoin="round" />
      <text x="50" y="66" textAnchor="middle" fontSize="13" fontWeight="900" fill="#b45309">{sum}</text>
      {spots.map(([x, y], i) => {
        const v = cells[i];
        return (
          <g key={i}>
            <circle cx={x} cy={y} r="9.5" fill={v === null ? '#ede9fe' : glow === i ? '#fde047' : 'white'} stroke={v === null ? '#8b5cf6' : '#334155'} strokeWidth="2" strokeDasharray={v === null ? '3 2' : undefined} />
            <text x={x} y={y + 4.2} textAnchor="middle" fontSize="11" fontWeight="900" fill={v === null ? '#7c3aed' : '#1e293b'}>{v === null ? '?' : v}</text>
          </g>
        );
      })}
    </svg>
  );
}

/** One term, drawn. */
export function TermView({ term, scale, block }: { term: Term; scale: Scale; block: number }) {
  switch (term.t) {
    case 'buddy': return <TappableBuddy n={term.n} size={block} fx={term.fx} asleep={term.asleep} />;
    case 'num': return <NumeralTile n={term.n} scale={scale} glow={term.fx === 'glow'} />;
    case 'sign': return <SignTile s={term.s} scale={scale} glow={term.fx === 'glow'} />;
    case 'blank': return <Blank scale={scale} />;
    case 'items': return <Items emoji={term.emoji} n={term.n} faded={term.faded} scale={scale} />;
    case 'word': return <WordTerm text={term.text} scale={scale} />;
    case 'text': return /^\p{Extended_Pictographic}/u.test(term.text)
      ? <span className={scale === 'sm' ? 'text-4xl' : 'text-6xl'} aria-hidden>{term.text}</span>
      : <span className={`${LABEL_TEXT[scale]} font-black text-slate-500 dark:text-slate-300`}>{term.text}</span>;
    case 'clue': return <ClueCard term={term} scale={scale} />;
    case 'strip': return <Strip term={term} scale={scale} />;
    case 'tens': return <TensBlocks n={term.n} scale={scale} />;
    case 'groups': return <Groups emoji={term.emoji} groups={term.groups} each={term.each} scale={scale} />;
    case 'scale': return <BalanceScale left={term.left} right={term.right} scale={scale} block={block} />;
    case 'coin': return <Coin v={term.v} scale={scale} />;
    case 'clock': return (
      <button type="button" onClick={() => { say(lineClip(timeName(term.h, term.m), 'word')); }} aria-label={timeName(term.h, term.m)}>
        <ClockFace h={term.h} m={term.m} digital={term.digital} size={scale === 'lg' ? 150 : scale === 'md' ? 120 : 80} />
      </button>
    );
    case 'shape': return <ShapeView name={term.name} size={scale === 'lg' ? 150 : scale === 'md' ? 120 : 80} />;
    case 'chart': return <ChartWindow center={term.center} ask={term.ask} reveal={term.reveal} scale={scale} />;
    case 'pyramid': return <Pyramid rows={term.rows} glow={term.glow} scale={scale} />;
    case 'triangle': return <MagicTriangle cells={term.cells} sum={term.sum} glow={term.glow} scale={scale} />;
    case 'break': return null;
  }
}

const termKey = (t: Term, i: number): string => `${i}:${t.t}:${'n' in t ? t.n : 's' in t ? t.s : 'text' in t ? t.text : 'v' in t ? t.v : 'name' in t ? t.name : 'h' in t ? `${t.h}:${t.m}` : ''}`;

/** A row of terms: the picture of a problem, an equation, a riddle. Everything in it can be tapped. */
export function TermRow({ terms, scale = 'md' }: { terms: Term[]; scale?: Scale }) {
  const block = useMemo(() => blockSize(terms, scale), [terms, scale]);
  return (
    <div className="flex flex-wrap items-end justify-center gap-x-3 gap-y-4">
      {terms.map((t, i) => t.t === 'break' ? <div key={`br${i}`} className="basis-full h-0" aria-hidden /> : (
        <motion.div
          key={termKey(t, i)}
          initial={{ scale: 0.4, opacity: 0, y: 14 }}
          animate={{ scale: 1, opacity: 1, y: 0 }}
          transition={{ type: 'spring', stiffness: 260, damping: 18, delay: Math.min(i * 0.05, 0.3) }}
          className="flex items-end"
        >
          <TermView term={t} scale={scale} block={block} />
        </motion.div>
      ))}
    </div>
  );
}

// ---------- answer cards ----------

/** The face of an answer card. */
export function OptionFace({ option, block }: { option: Option; block: number }) {
  switch (option.t) {
    case 'num':
      return <span className={`text-7xl font-black leading-none ${numeralColor(option.n).split(' ')[0]}`}>{option.n}</span>;
    case 'buddy':
      return <NumberBuddy n={option.n} size={block} />;
    case 'sign':
      return (
        <span className={`text-8xl font-black leading-none ${SIGN_COLOR[option.s]}`}>
          {option.s}
        </span>
      );
    case 'word':
      return (
        <span className="flex flex-col items-center gap-1">
          <span className="text-5xl leading-none" aria-hidden>{option.icon}</span>
          <span className="text-3xl font-black text-slate-700 dark:text-slate-100">{option.text}</span>
        </span>
      );
    case 'clock':
      return <ClockFace h={option.h} m={option.m} digital={option.face === 'digital'} size={110} />;
    case 'shape':
      return <ShapeView name={option.name} size={100} />;
  }
}

export function optionLabel(o: Option): string {
  switch (o.t) {
    case 'num': return numberName(o.n);
    case 'buddy': return `Block Buddy ${o.n}`;
    case 'sign': return `The ${o.s} sign`;
    case 'word': return o.text;
    case 'clock': return timeName(o.h, o.m);
    case 'shape': return o.name;
  }
}

/** Blocks sized so the biggest buddy among the answer cards still fits. */
export function optionBlock(options: Option[]): number {
  const rows = Math.max(1, ...options.map(o => (o.t === 'buddy' ? buddyLayout(o.n).rows : 1)));
  return Math.max(9, Math.min(30, Math.floor(135 / rows) - 3));
}
