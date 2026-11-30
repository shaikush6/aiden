'use client';

// Star Connect: join numbered stars in counting order to draw a picture in the sky. Tap the stars one by one,
// or draw: a glowing line follows the finger from the last star and snaps onto the right one. No star pulses
// until he has been stuck for 6 seconds. A round is three pictures; each one turns into its emoji when done.
import { useCallback, useEffect, useMemo, useRef, useState, type PointerEvent as ReactPointerEvent } from 'react';
import { motion } from 'framer-motion';
import { lineClip, say } from '@/lib/reading-quest/audio';
import { emitQuestEvent } from '@/lib/reading-quest/events';
import { numberName } from '@/lib/number-land/words';
import { sfx } from '@/lib/sfx';
import { LINES } from '@/lib/games/lines/stars';
import {
  HIT, MODE_LINE, PICTURES_PER_ROUND, centre, middleStar, modeFor, nextFocus, pickPicture, roundStars, segments,
  sequenceFor, starAt, starPoints, tabOrder, type CountMode, type Pt,
} from '@/lib/games/stars/logic';
import { BOX, type Picture } from '@/lib/games/stars/pictures';
import type { GameProps } from '@/lib/games/types';
import { seededRandom, useIdleHint, useKeys, useReducedMotion, useStageSize, useTimers } from '../hooks';

/** Pictures seen lately in this session, so the next rounds show new ones (at most 9 kept). */
const recent: string[] = [];
const remember = (id: string) => {
  const k = recent.indexOf(id);
  if (k >= 0) recent.splice(k, 1);
  recent.push(id);
  if (recent.length > 9) recent.splice(0, recent.length - 9);
};

const num = (n: number) => lineClip(numberName(n), 'word');

/** Faint background stars (fixed, decorative, never moving). */
const SKY = (() => {
  const r = seededRandom(7);
  return Array.from({ length: 70 }, () => ({ x: r(), y: r(), s: 1 + r() * 2.2, o: 0.15 + r() * 0.35 }));
})();

/** Timers that hold still while the game is paused: a callback due during the pause runs on resume. */
function usePausableTimers(paused: boolean) {
  const { after } = useTimers();
  const pausedRef = useRef(paused);
  const queued = useRef<(() => void)[]>([]);
  useEffect(() => {
    pausedRef.current = paused;
    if (!paused && queued.current.length) {
      const q = queued.current;
      queued.current = [];
      q.forEach(fn => fn());
    }
  }, [paused]);
  useEffect(() => () => { queued.current = []; }, []);
  return useCallback((ms: number, fn: () => void) => {
    after(ms, () => { if (pausedRef.current) queued.current.push(fn); else fn(); });
  }, [after]);
}

interface Sheet { pic: Picture; mode: CountMode; seq: number[] }

function newSheet(level: number, index: number, heat: number, offset: number): Sheet {
  const pic = pickPicture(heat, recent, Math.random);
  remember(pic.id);
  const mode = modeFor(level, index, offset);
  return { pic, mode, seq: sequenceFor(mode, pic.stars.length, heat, Math.random) };
}

export default function Game({ level, paused, api, onFinish }: GameProps) {
  const { ref: stageRef, width, height } = useStageSize<HTMLDivElement>();
  const reduced = useReducedMotion();
  const later = usePausableTimers(paused);

  const [offset] = useState(() => Math.floor(Math.random() * 2));
  const [sheet, setSheet] = useState<Sheet>(() => newSheet(level, 0, 0, offset));
  const [done, setDone] = useState(0);
  const [phase, setPhase] = useState<'play' | 'complete'>('play');
  const [wrong, setWrong] = useState<{ i: number; tick: number }>({ i: -1, tick: 0 });
  const [reveal, setReveal] = useState(false);
  const [focus, setFocus] = useState(() => middleStar(sheet.pic.stars));
  const [keyboard, setKeyboard] = useState(false);

  const round = useRef({ index: 0, score: 0, firstTry: 0, total: 0, starMisses: 0, picMisses: 0, heat: 0, easyNext: false, finished: false });
  const svgRef = useRef<SVGSVGElement | null>(null);
  const bandRef = useRef<SVGLineElement | null>(null);
  const pointer = useRef<{ id: number; down: number; active: boolean } | null>(null);
  // The joined count and phase as of this instant: two pointer events can arrive before React re-renders.
  const live = useRef({ done: 0, complete: false });

  const { pic, seq } = sheet;
  const stars = pic.stars;
  const portrait = height > width * 1.05;
  const W = portrait ? 640 : 1000;
  const H = portrait ? 900 : 625;
  const ox = (W - BOX.w) / 2;
  const oy = (H - BOX.h) / 2;
  const { idle, poke } = useIdleHint(6000, paused || phase !== 'play');
  const hinting = phase === 'play' && (idle || reveal);
  const next = done < stars.length ? done : -1;

  // Each picture: say how to count and where to start.
  const sayTask = useCallback(() => void say(LINES[MODE_LINE[sheet.mode]], LINES.startAt, num(sheet.seq[0])), [sheet]);
  useEffect(() => {
    api.setInstruction(LINES[MODE_LINE[sheet.mode]], sayTask);
    api.setProgress(round.current.index, PICTURES_PER_ROUND);
    sayTask();
  }, [sheet, api, sayTask]);

  // Stuck for 6 seconds: the next star pulses and its number is said once.
  useEffect(() => {
    if (idle && phase === 'play' && next >= 0) void say(LINES.nowFind, num(seq[next]));
  }, [idle, phase, next, seq]);

  const toClient = useCallback((p: Pt) => {
    const ctm = svgRef.current?.getScreenCTM();
    if (!ctm) return { x: 0, y: 0 };
    const q = new DOMPoint(p.x + ox, p.y + oy).matrixTransform(ctm);
    return { x: q.x, y: q.y };
  }, [ox, oy]);

  /** Screen point → picture-box point. */
  const toBox = useCallback((clientX: number, clientY: number): Pt | null => {
    const ctm = svgRef.current?.getScreenCTM();
    if (!ctm) return null;
    const q = new DOMPoint(clientX, clientY).matrixTransform(ctm.inverse());
    return { x: q.x - ox, y: q.y - oy };
  }, [ox, oy]);

  const hideBand = () => { bandRef.current?.setAttribute('opacity', '0'); };
  const moveBand = (p: Pt) => {
    const el = bandRef.current;
    if (!el || live.current.done === 0 || live.current.complete) return;
    el.setAttribute('x2', String(p.x));
    el.setAttribute('y2', String(p.y));
    el.setAttribute('opacity', '1');
  };

  const nextPicture = useCallback(() => {
    const r = round.current;
    r.index += 1;
    if (r.index >= PICTURES_PER_ROUND) {
      api.setProgress(r.index, PICTURES_PER_ROUND);
      if (!r.finished) {
        r.finished = true;
        onFinish({ score: r.score, stars: roundStars(r.firstTry, r.total), headline: 'SKY DRAWN!' });
      }
      return;
    }
    // Adapt: a clean picture → a harder start or more stars; a picture where he got stuck → an easy one.
    if (r.easyNext) r.heat = -1;
    else if (r.picMisses === 0) r.heat = Math.min(1, r.heat + 1);
    r.easyNext = false;
    r.picMisses = 0;
    r.starMisses = 0;
    const s = newSheet(level, r.index, r.heat, offset);
    live.current = { done: 0, complete: false };
    setSheet(s);
    setDone(0);
    setReveal(false);
    setWrong({ i: -1, tick: 0 });
    setFocus(middleStar(s.pic.stars));
    setPhase('play');
    poke();
  }, [api, level, offset, onFinish, poke]);

  const accept = useCallback((i: number) => {
    const r = round.current;
    const misses = r.starMisses;
    r.score += starPoints(misses);
    r.total += 1;
    if (misses === 0) r.firstTry += 1;
    r.starMisses = 0;
    api.setScore(r.score);
    api.celebrate(misses === 0);
    const c = toClient(stars[i]);
    api.burst(c.x, c.y);
    emitQuestEvent('right');
    sfx.count(i);
    setReveal(false);
    setWrong(w => ({ i: -1, tick: w.tick }));
    const nowDone = i + 1;
    live.current.done = nowDone;
    setDone(nowDone);
    poke();
    if (nowDone < stars.length) {
      void say(num(seq[i]));
      return;
    }
    // The picture is finished: close the outline, turn it into its emoji and name it.
    live.current.complete = true;
    setPhase('complete');
    hideBand();
    later(350, () => {
      sfx.combo();
      const m = toClient(centre(pic));
      api.burst(m.x, m.y, '#fde047');
      void say(pic.made);
    });
    later(3200, nextPicture);
  }, [api, toClient, stars, seq, pic, poke, later, nextPicture]);

  const miss = useCallback((i: number) => {
    const r = round.current;
    r.starMisses += 1;
    r.picMisses += 1;
    sfx.wrong();
    emitQuestEvent('wrong');
    setWrong(w => ({ i, tick: w.tick + 1 }));
    later(600, () => setWrong(w => (w.i === i ? { i: -1, tick: w.tick } : w)));
    if (r.starMisses >= 2) {
      // Second miss: the right star lights up and stays lit until he takes it.
      r.easyNext = true;
      setReveal(true);
      void say(LINES.hereItIs, num(seq[live.current.done]));
    } else {
      void say(LINES.nowFind, num(seq[live.current.done]));
    }
    poke();
  }, [later, seq, poke]);

  /** Touching a star: the next one is right, an already joined one is ignored, any other is a miss. */
  const touch = useCallback((i: number) => {
    const { done: d, complete } = live.current;
    if (complete || i < 0 || i < d) return;
    if (i === d) accept(i);
    else miss(i);
  }, [accept, miss]);

  // ---------- pointer: tap or draw ----------

  const onDown = (e: ReactPointerEvent<SVGSVGElement>) => {
    setKeyboard(false);
    poke();
    if (phase !== 'play') return;
    const p = toBox(e.clientX, e.clientY);
    if (!p) return;
    e.currentTarget.setPointerCapture?.(e.pointerId);
    const i = starAt(stars, p);
    pointer.current = { id: e.pointerId, down: i, active: true };
    moveBand(p);
    touch(i);
  };

  const onMove = (e: ReactPointerEvent<SVGSVGElement>) => {
    const pt = pointer.current;
    const drawing = pt?.active && pt.id === e.pointerId;
    if (!drawing && e.pointerType !== 'mouse') return;
    const p = toBox(e.clientX, e.clientY);
    if (!p) return;
    moveBand(p);
    if (!drawing || phase !== 'play') return;
    // While drawing, passing over the right star joins it; passing over others is fine.
    const i = starAt(stars, p, HIT - 6);
    if (pt && i >= 0 && i === live.current.done && !live.current.complete) { pt.down = i; accept(i); }
  };

  const onUp = (e: ReactPointerEvent<SVGSVGElement>) => {
    const pt = pointer.current;
    if (!pt || pt.id !== e.pointerId) return;
    pointer.current = null;
    if (e.pointerType !== 'mouse') hideBand();
    const p = toBox(e.clientX, e.clientY);
    if (!p || phase !== 'play') return;
    // Releasing a drawn line on another star counts like tapping it.
    const i = starAt(stars, p, HIT - 6);
    if (i >= 0 && i !== pt.down) touch(i);
  };

  const onCancel = () => { pointer.current = null; hideBand(); };

  // ---------- keyboard ----------

  const order = useMemo(() => tabOrder(stars), [stars]);
  const arrow = (dx: number, dy: number) => () => { setKeyboard(true); poke(); setFocus(f => nextFocus(stars, f, dx, dy)); };
  const tab = (e: KeyboardEvent) => {
    setKeyboard(true);
    poke();
    setFocus(f => {
      const k = order.indexOf(f);
      return order[(k + (e.shiftKey ? order.length - 1 : 1)) % order.length];
    });
  };
  const pickFocused = () => { setKeyboard(true); touch(focus); };
  const digit = (d: number) => () => {
    setKeyboard(true);
    const i = seq.findIndex((v, k) => v === d && k >= live.current.done);
    if (i >= 0) { setFocus(i); touch(i); }
  };
  useKeys({
    ArrowLeft: arrow(-1, 0), ArrowRight: arrow(1, 0), ArrowUp: arrow(0, -1), ArrowDown: arrow(0, 1),
    Tab: tab, ' ': pickFocused, Enter: pickFocused,
    ...Object.fromEntries(Array.from({ length: 9 }, (_, k) => [String(k + 1), digit(k + 1)])),
  }, !paused);

  // ---------- drawing ----------

  const segs = segments(pic);
  const joined = segs.filter(([a, b], k) => (k < stars.length - 1 ? b < done : phase === 'complete' && a < done));
  const outline = `M ${stars.map(s => `${s.x} ${s.y}`).join(' L ')}${pic.closeTo !== undefined ? ' Z' : ''}`;
  const mid = centre(pic);
  const last = done > 0 ? stars[done - 1] : null;

  return (
    <div ref={stageRef} className="relative h-full w-full overflow-hidden select-none" style={{ touchAction: 'none' }}>
      {width > 0 && (
        <svg ref={svgRef} className="absolute inset-0 h-full w-full" viewBox={`0 0 ${W} ${H}`} preserveAspectRatio="xMidYMid meet"
          onPointerDown={onDown} onPointerMove={onMove} onPointerUp={onUp} onPointerCancel={onCancel}
          onPointerLeave={e => { if (e.pointerType === 'mouse' && !pointer.current) hideBand(); }}
          role="application" aria-label="Star sky">
          <defs>
            <filter id="star-glow" x="-50%" y="-50%" width="200%" height="200%">
              <feGaussianBlur stdDeviation="6" result="b" />
              <feMerge><feMergeNode in="b" /><feMergeNode in="SourceGraphic" /></feMerge>
            </filter>
          </defs>
          <rect x={0} y={0} width={W} height={H} rx={36} fill="#0b1026" opacity={0.55} />
          {SKY.map((s, k) => <circle key={k} cx={s.x * W} cy={s.y * H} r={s.s} fill="#fff" opacity={s.o} />)}

          <g transform={`translate(${ox} ${oy})`}>
            {/* The finished picture fills in */}
            {phase === 'complete' && (
              <motion.path d={outline} fill="#fde047" stroke="none" initial={{ opacity: 0 }} animate={{ opacity: 0.22 }} transition={{ duration: 0.6 }} />
            )}

            {/* Joined lines */}
            {joined.map(([a, b]) => (
              <motion.line key={`${pic.id}-${a}-${b}`} x1={stars[a].x} y1={stars[a].y} x2={stars[b].x} y2={stars[b].y}
                stroke="#fde047" strokeWidth={9} strokeLinecap="round" filter="url(#star-glow)"
                initial={reduced ? false : { pathLength: 0 }} animate={{ pathLength: 1 }} transition={{ duration: 0.25 }} />
            ))}

            {/* The rubber band from the last star to the finger (moved directly, no re-render) */}
            <line ref={el => { bandRef.current = el; if (el && !pointer.current) el.setAttribute('opacity', '0'); }}
              x1={last?.x ?? 0} y1={last?.y ?? 0} stroke="#fef08a" strokeWidth={6} strokeLinecap="round" strokeDasharray="4 14" pointerEvents="none" />

            {/* The stars */}
            {stars.map((s, i) => {
              const isDone = i < done;
              const isHint = hinting && i === next;
              const isWrong = wrong.i === i;
              const isFocus = keyboard && focus === i && phase === 'play';
              const label = String(seq[i]);
              return (
                <g key={`${pic.id}-${i}`} transform={`translate(${s.x} ${s.y})`}>
                  <motion.g key={isWrong ? `w${wrong.tick}` : 'still'}
                    animate={isWrong && !reduced ? { x: [0, -10, 10, -10, 10, 0] } : isHint && !reduced ? { scale: [1, 1.22, 1] } : { x: 0, scale: 1 }}
                    transition={isHint && !isWrong ? { duration: 1.1, repeat: Infinity } : { duration: 0.4 }}
                    opacity={phase === 'complete' ? 0.55 : 1}>
                    {/* A 100-unit invisible target */}
                    <circle r={HIT} fill="transparent" />
                    {/* Sparkle rays */}
                    <path d="M0 -48 L9 -9 L48 0 L9 9 L0 48 L-9 9 L-48 0 L-9 -9 Z"
                      fill={isDone ? '#fde047' : '#fef9c3'} opacity={isDone ? 0.9 : 0.35} filter={isDone ? 'url(#star-glow)' : undefined} />
                    <circle r={33} fill={isDone ? '#facc15' : '#fefce8'}
                      stroke={isWrong ? '#fcd34d' : isHint ? '#fde047' : isDone ? '#fef08a' : '#c7d2fe'} strokeWidth={isWrong || isHint ? 7 : 3} />
                    <text textAnchor="middle" dominantBaseline="central" fontWeight={900} fontSize={label.length > 2 ? 25 : 32}
                      fill="#1e1b4b" style={{ fontFamily: 'inherit' }}>{label}</text>
                    {isFocus && <circle r={52} fill="none" stroke="#fde047" strokeWidth={6} />}
                  </motion.g>
                </g>
              );
            })}

            {/* The emoji the picture becomes */}
            {phase === 'complete' && (
              <motion.text x={mid.x} y={mid.y} textAnchor="middle" dominantBaseline="central" fontSize={170}
                initial={{ scale: 0, opacity: 0 }} animate={{ scale: reduced ? 1 : [0, 1.25, 1], opacity: 1 }} transition={{ duration: 0.7, delay: 0.3 }}
                style={{ transformBox: 'fill-box', transformOrigin: 'center' }} aria-hidden>
                {pic.emoji}
              </motion.text>
            )}
          </g>
        </svg>
      )}
    </div>
  );
}
