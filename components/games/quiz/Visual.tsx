'use client';

// The picture of a Brain Quiz question: rows of big tiles (numbers, signs, pictures, a "?" gap) and groups
// of pictures, sized to fit whatever room the stage has. Counting pictures can be tapped to count them.
import { useState } from 'react';
import { motion } from 'framer-motion';
import { sfx } from '@/lib/sfx';
import type { Cluster, QuizOption, Tile, Visual } from '@/lib/games/quiz/data';
import { useStageSize } from '../hooks';

const SIGNS = new Set(['+', '−', '=', '×', '➡️', '↔️', 'or', 'and']);
const GAP = 0.18;
/** Font size in px, never under 16 (the smallest text allowed in a game). */
const fs = (px: number) => Math.max(16, px);

/** Width × height of a group of pictures, in tile units. */
function clusterBox(c: Cluster): { cols: number; rows: number; w: number; h: number } {
  if (c.small) return { cols: 1, rows: 1, w: 1, h: 1 };
  const n = c.n ?? 1;
  const cols = n <= 5 ? n : n <= 10 ? Math.ceil(n / 2) : Math.ceil(n / 3);
  const rows = Math.ceil(n / cols);
  return { cols, rows, w: Math.max(1, cols * 0.5 + 0.3), h: Math.max(1, rows * 0.5 + 0.3) };
}

function tileBox(t: Tile): { w: number; h: number } {
  if (typeof t !== 'string') return clusterBox(t);
  if (SIGNS.has(t)) return { w: 0.6, h: 1 };
  return { w: /^\d{2,}$/.test(t) ? 1.3 : 1, h: 1 };
}

function rowBox(row: Tile[]) {
  const boxes = row.map(tileBox);
  return { w: boxes.reduce((a, b) => a + b.w, 0) + GAP * Math.max(0, row.length - 1), h: Math.max(...boxes.map(b => b.h)) };
}

function OptionFace({ o, size }: { o: QuizOption; size: number }) {
  if (o.pic && !o.text) return <span style={{ fontSize: fs(size * 0.55) }}>{o.pic}</span>;
  return <span className="font-black" style={{ fontSize: fs(size * (o.text && o.text.length > 3 ? 0.3 : 0.55)) }}>{o.text}</span>;
}

function TileView({ t, s, solved }: { t: Tile; s: number; solved: QuizOption | null }) {
  const box = tileBox(t);
  const style = { width: box.w * s, height: box.h * s };
  if (typeof t === 'string') {
    if (SIGNS.has(t)) {
      const word = t === 'or' || t === 'and';
      return <span className="flex items-center justify-center font-black text-white/90" style={{ ...style, fontSize: fs(s * (word ? 0.32 : 0.55)) }}>{word ? t.toUpperCase() : t}</span>;
    }
    if (t === '?') {
      return solved ? (
        <motion.span initial={{ scale: 0.4 }} animate={{ scale: [0.4, 1.2, 1] }} transition={{ duration: 0.45 }}
          className="flex items-center justify-center rounded-3xl bg-emerald-400 text-emerald-950 border-4 border-emerald-200" style={style}>
          <OptionFace o={solved} size={s} />
        </motion.span>
      ) : (
        <span className="flex items-center justify-center rounded-3xl border-4 border-dashed border-yellow-300 bg-yellow-300/15 font-black text-yellow-300"
          style={{ ...style, fontSize: fs(s * 0.6) }}>?</span>
      );
    }
    const isNumber = /^\d+$/.test(t);
    return (
      <span className="flex items-center justify-center rounded-3xl bg-white/10 border-2 border-white/15 font-black leading-none"
        style={{ ...style, fontSize: fs(s * (isNumber ? (t.length > 1 ? 0.5 : 0.6) : 0.62)) }}>{t}</span>
    );
  }
  if (t.small) {
    return <span className="flex items-center justify-center rounded-3xl bg-white/10 border-2 border-white/15 leading-none" style={{ ...style, fontSize: fs(s * 0.3) }}>{t.e}</span>;
  }
  const c = clusterBox(t);
  const n = t.n ?? 1;
  const gone = t.gone ?? 0;
  return (
    <span className="grid place-content-center rounded-3xl bg-white/10 border-2 border-white/15" style={{ ...style, gridTemplateColumns: `repeat(${c.cols}, ${s * 0.5}px)` }}>
      {Array.from({ length: n }, (_, i) => {
        const away = i >= n - gone;
        return (
          <span key={i} className={`flex items-center justify-center leading-none ${away ? 'opacity-25 grayscale' : ''}`}
            style={{ height: s * 0.5, fontSize: fs(s * 0.4), transform: away ? `translateY(-${s * 0.08}px) rotate(-12deg)` : undefined }}>{t.e}</span>
        );
      })}
    </span>
  );
}

/** Pictures to count: big enough to tap, each tap counts one with a rising note. */
function CountView({ c, width, height }: { c: Cluster; width: number; height: number }) {
  const n = c.n ?? 1;
  const [counted, setCounted] = useState<number[]>([]);
  const cols = n <= 5 ? n : n <= 10 ? Math.ceil(n / 2) : Math.ceil(n / 3);
  const rows = Math.ceil(n / cols);
  const cell = Math.max(48, Math.min(110, (width - 16) / cols, (height - 16) / rows));
  const tap = (i: number) => {
    if (counted.includes(i)) return;
    sfx.count(counted.length);
    setCounted([...counted, i]);
  };
  return (
    <div className="grid gap-1" style={{ gridTemplateColumns: `repeat(${cols}, ${cell}px)` }}>
      {Array.from({ length: n }, (_, i) => {
        const k = counted.indexOf(i);
        return (
          <motion.button key={i} type="button" aria-label={k >= 0 ? `counted ${k + 1}` : 'count me'}
            onPointerDown={() => tap(i)} animate={k >= 0 ? { scale: [1, 1.25, 1] } : { scale: 1 }}
            className="relative flex items-center justify-center rounded-3xl bg-white/10 leading-none"
            style={{ width: cell, height: cell, fontSize: cell * 0.62 }}>
            {c.e}
            {k >= 0 && (
              <span className="absolute -top-1 -right-1 min-w-8 h-8 px-1 rounded-full bg-yellow-300 text-yellow-950 font-black text-xl flex items-center justify-center">{k + 1}</span>
            )}
          </motion.button>
        );
      })}
    </div>
  );
}

export default function VisualView({ visual, solved, fallback }: { visual?: Visual; solved: QuizOption | null; fallback: string }) {
  const { ref, width, height } = useStageSize<HTMLDivElement>();
  const rows = visual?.rows.filter(r => r.length) ?? [];
  const blanks = rows.flat().filter(t => t === '?').length;
  const fill = blanks === 1 ? solved : null;

  let body: React.ReactNode = null;
  if (width && height) {
    if (!rows.length) {
      body = <span className="leading-none opacity-90" style={{ fontSize: Math.min(height * 0.7, 140) }} aria-hidden>{fallback}</span>;
    } else if (visual?.count && typeof rows[0][0] !== 'string') {
      body = <CountView c={rows[0][0]} width={width} height={height} />;
    } else {
      const boxes = rows.map(rowBox);
      const totalH = boxes.reduce((a, b) => a + b.h, 0) + GAP * 2 * (rows.length - 1);
      const maxW = Math.max(...boxes.map(b => b.w));
      // One line per row if the tiles stay big enough; on a narrow screen a long row wraps onto two lines.
      const one = Math.min(130, (width - 16) / maxW, (height - 8) / totalH);
      const two = Math.min(130, (width - 16) / (maxW * 0.55), (height - 8) / (totalH * 2 + GAP * 2));
      const wrap = one < 40 && two > one;
      const s = Math.max(24, wrap ? two : one);
      body = (
        <div className="flex flex-col items-center w-full" style={{ gap: s * GAP * 2 }}>
          {rows.map((r, i) => (
            <div key={i} className={`flex items-center justify-center ${wrap ? 'flex-wrap' : ''}`} style={{ gap: s * GAP }}>
              {r.map((t, j) => <TileView key={j} t={t} s={s} solved={fill} />)}
            </div>
          ))}
        </div>
      );
    }
  }
  return <div ref={ref} className="h-full w-full flex items-center justify-center overflow-hidden">{body}</div>;
}
