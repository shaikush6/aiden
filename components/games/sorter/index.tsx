'use client';

// Planet Sorter: put 3 to 5 planets in order (size, distance from the Sun, moons, hot to cold). Everything
// the answer needs is drawn: true relative sizes, a solar-system map, moon dots with the count, thermometers.
// The planets sit in one row: drag one along (the others slide over) or tap two to swap; the rocket checks.
import { useCallback, useEffect, useMemo, useRef, useState, type PointerEvent as ReactPointerEvent } from 'react';
import { motion } from 'framer-motion';
import { onSpeechChange } from '@/lib/audio-player';
import { say } from '@/lib/reading-quest/audio';
import { emitQuestEvent } from '@/lib/reading-quest/events';
import { randomPraise, randomRetry } from '@/lib/reading-quest/lines';
import { sfx } from '@/lib/sfx';
import { SHARED } from '@/lib/games/lines';
import { LINES, planetNameLine } from '@/lib/games/lines/sorter';
import {
  PUZZLES_PER_ROUND, RULES, ascending, checkOrder, factFor, makePuzzle, moveAmongFree, neighbourFree, planetById,
  puzzlePoints, roundStars, swapSlots, type Criterion, type Puzzle,
} from '@/lib/games/sorter/logic';
import type { GameProps } from '@/lib/games/types';
import { DRAG_LIFT, fitScale, useIdleHint, useKeys, useReducedMotion, useStageSize, useTimers } from '../hooks';
import { DirectionBand, Evidence, RING, SolarMap, titleCase } from './art';

type Phase = 'play' | 'won' | 'reveal';
interface Rect { x: number; y: number; w: number; h: number }
interface Layout { W: number; H: number; portrait: boolean; band: Rect; slots: Rect[]; rocket: Rect; maxD: number }

/** The stage in logical units: a row of wells in landscape, a column on a phone held upright. */
function layoutFor(portrait: boolean, n: number): Layout {
  if (!portrait) {
    const W = 1000, H = 620, gap = 16;
    const w = Math.min(190, (920 - (n - 1) * gap) / n);
    const h = 320;
    const x0 = (W - (n * w + (n - 1) * gap)) / 2;
    return {
      W, H, portrait, band: { x: 40, y: 6, w: 920, h: 116 },
      slots: Array.from({ length: n }, (_, i) => ({ x: x0 + i * (w + gap), y: 136, w, h })),
      rocket: { x: 370, y: 476, w: 260, h: 124 },
      // The biggest planet's size; ringed Saturn (0.91 of it, rings 1.35 wide) must still fit the card.
      maxD: Math.min((w - 14) / (RING * 0.92), 168),
    };
  }
  const W = 640, H = 1000, gap = 14;
  const h = Math.min(190, (830 - (n - 1) * gap) / n);
  const y0 = 16 + (830 - (n * h + (n - 1) * gap)) / 2;
  return {
    W, H, portrait, band: { x: 8, y: 16, w: 124, h: 830 },
    slots: Array.from({ length: n }, (_, i) => ({ x: 146, y: y0 + i * (h + gap), w: 486, h })),
    rocket: { x: 190, y: 862, w: 260, h: 124 }, maxD: h - 18,
  };
}

const instructionOf = (p: Puzzle) => LINES[p.flipped ? RULES[p.criterion].lines.flipped : RULES[p.criterion].lines.first];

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

interface DragInfo { id: string; from: number; to: number }

export default function Game({ level, paused, api, onFinish }: GameProps) {
  const { ref: stageRef, width, height } = useStageSize<HTMLDivElement>();
  const reduced = useReducedMotion();
  const later = usePausableTimers(paused);

  const [puzzle, setPuzzle] = useState<Puzzle>(() => makePuzzle({ level, heat: 0, previous: null }, Math.random));
  const [order, setOrder] = useState<string[]>(() => puzzle.start);
  const [locked, setLocked] = useState<boolean[]>(() => puzzle.start.map(() => false));
  const [phase, setPhase] = useState<Phase>('play');
  const [pick, setPick] = useState<string | null>(null);
  const [wrong, setWrong] = useState<{ ids: string[]; tick: number }>({ ids: [], tick: 0 });
  const [focus, setFocus] = useState(0);
  const [keyboard, setKeyboard] = useState(false);
  const [drag, setDrag] = useState<DragInfo | null>(null);
  const [done, setDone] = useState(0);

  // Round bookkeeping that never needs a re-render.
  const round = useRef({ index: 0, misses: 0, firstTry: 0, score: 0, heat: 0, streak: 0, easyNext: false, successes: 0, finished: false });
  const speaking = useRef(false);
  // True from a check until the next puzzle: a double tap on the rocket must not count twice.
  const busy = useRef(false);
  const floatRef = useRef<HTMLDivElement | null>(null);
  const dragRef = useRef<{ id: string; from: number; pointerId: number; startX: number; startY: number; lastX: number; lastY: number; moved: boolean; to: number } | null>(null);

  const n = order.length;
  const portrait = height > width * 1.05;
  const L = useMemo(() => layoutFor(portrait, n), [portrait, n]);
  const scale = fitScale(width, height, L.W, L.H);
  const offX = (width - L.W * scale) / 2;
  const offY = (height - L.H * scale) / 2;
  const rule = RULES[puzzle.criterion];
  const up = ascending(puzzle.criterion, puzzle.flipped);
  const { idle, poke } = useIdleHint(6000, paused || phase !== 'play' || drag !== null);

  useEffect(() => {
    const off = onSpeechChange(v => { speaking.current = v; });
    return () => { off(); };
  }, []);

  // Each puzzle: show and say the task.
  useEffect(() => {
    const line = instructionOf(puzzle);
    api.setInstruction(line);
    api.setProgress(round.current.index, PUZZLES_PER_ROUND);
    void say(line);
  }, [puzzle, api]);

  const previewOrder = drag ? moveAmongFree(order, locked, drag.from, drag.to) : order;

  // Idle help: pulse the rocket when the order is right, otherwise the planet that belongs in the first wrong well.
  const hint: { kind: 'rocket' } | { kind: 'planet'; id: string; slot: number } | null = useMemo(() => {
    if (!idle || phase !== 'play') return null;
    const slot = order.findIndex((id, i) => id !== puzzle.answer[i]);
    if (slot < 0) return { kind: 'rocket' };
    return { kind: 'planet', id: puzzle.answer[slot], slot };
  }, [idle, phase, order, puzzle.answer]);

  useEffect(() => {
    if (!hint) return;
    void say(hint.kind === 'rocket' ? LINES.pressRocket : LINES[rule.look]);
  }, [hint, rule.look]);

  /** Logical stage point → screen point (for the sparkle burst). */
  const toClient = useCallback((x: number, y: number) => {
    const r = stageRef.current?.getBoundingClientRect();
    return { x: (r?.left ?? 0) + offX + x * scale, y: (r?.top ?? 0) + offY + y * scale };
  }, [stageRef, offX, offY, scale]);

  const nextPuzzle = useCallback(() => {
    const r = round.current;
    r.index += 1;
    setDone(r.index);
    if (r.index >= PUZZLES_PER_ROUND) {
      api.setProgress(r.index, PUZZLES_PER_ROUND);
      if (!r.finished) {
        r.finished = true;
        onFinish({ score: r.score, stars: roundStars(r.firstTry, PUZZLES_PER_ROUND), headline: 'PLANETS SORTED!' });
      }
      return;
    }
    const pz = makePuzzle({ level, heat: r.heat, previous: puzzle.criterion, easy: r.easyNext }, Math.random);
    r.easyNext = false;
    r.misses = 0;
    busy.current = false;
    setPuzzle(pz);
    setOrder(pz.start);
    setLocked(pz.start.map(() => false));
    setPick(null);
    setWrong({ ids: [], tick: 0 });
    setFocus(0);
    setPhase('play');
    poke();
  }, [api, level, onFinish, poke, puzzle.criterion]);

  /** Book a finished puzzle: score, streaks and the hidden difficulty. */
  const settle = useCallback((misses: number) => {
    const r = round.current;
    r.score += puzzlePoints(misses);
    api.setScore(r.score);
    if (misses === 0) {
      r.firstTry += 1;
      r.streak += 1;
      if (r.streak >= 3) { r.heat = Math.min(1, r.heat + 1); r.streak = 0; }
    } else {
      r.streak = 0;
      if (misses >= 2) { r.heat = Math.max(-1, r.heat - 1); r.easyNext = true; }
    }
  }, [api]);

  const check = useCallback(() => {
    if (phase !== 'play' || busy.current) return;
    poke();
    setPick(null);
    const ok = checkOrder(order, puzzle.answer);
    const r = round.current;
    const mid = toClient(L.W / 2, L.slots[0].y + L.slots[0].h / 2);
    if (ok.every(Boolean)) {
      setLocked(order.map(() => true));
      setPhase('won');
      sfx.correct();
      emitQuestEvent('right');
      api.celebrate(r.misses === 0);
      api.burst(mid.x, mid.y);
      busy.current = true;
      settle(r.misses);
      r.successes += 1;
      // Speak at most every second time, and never over other speech: a fact about a planet, or praise.
      if (r.successes % 2 === 1 && !speaking.current) {
        const fact = factFor(puzzle, Math.random);
        void say(fact ? LINES[fact] : randomPraise());
      }
      later(2200, nextPuzzle);
      return;
    }
    r.misses += 1;
    const wrongIds = order.filter((_, i) => !ok[i]);
    setLocked(prev => prev.map((l, i) => l || ok[i]));
    setWrong(w => ({ ids: wrongIds, tick: w.tick + 1 }));
    sfx.wrong();
    emitQuestEvent('wrong');
    if (ok.some((v, i) => v && !locked[i])) later(250, () => sfx.place());
    later(900, () => setWrong(w => ({ ids: [], tick: w.tick })));
    if (r.misses < 2) {
      // Let the wobble finish before the rocket counts again (a double tap is not a second miss).
      busy.current = true;
      later(900, () => { busy.current = false; });
      void say(randomRetry());
      return;
    }
    // Second miss: show the answer, then move on without the first-try star.
    busy.current = true;
    setPhase('reveal');
    void say(SHARED.watch);
    settle(r.misses);
    later(900, () => {
      setOrder(puzzle.answer);
      setLocked(puzzle.answer.map(() => true));
      sfx.place();
    });
    later(3000, nextPuzzle);
  }, [phase, poke, order, puzzle, toClient, L, api, settle, later, nextPuzzle, locked]);

  // ---------- picking, swapping, dragging ----------

  const tapCard = useCallback((id: string) => {
    if (phase !== 'play') return;
    poke();
    const slot = order.indexOf(id);
    if (locked[slot]) return;
    setFocus(slot);
    if (pick === null) {
      setPick(id);
      sfx.pop();
      void say(planetNameLine(planetById(id).name));
      return;
    }
    if (pick === id) { setPick(null); return; }
    setOrder(o => swapSlots(o, locked, o.indexOf(pick), slot));
    setPick(null);
    sfx.place();
  }, [phase, poke, order, locked, pick]);

  const toLogical = useCallback((clientX: number, clientY: number) => {
    const r = stageRef.current?.getBoundingClientRect();
    return { x: (clientX - (r?.left ?? 0) - offX) / scale, y: (clientY - (r?.top ?? 0) - offY) / scale };
  }, [stageRef, offX, offY, scale]);

  const placeFloat = useCallback((clientX: number, clientY: number, from: number) => {
    const el = floatRef.current;
    if (!el) return;
    const p = toLogical(clientX, clientY);
    const s = L.slots[from];
    el.style.transform = `translate(${p.x - s.w / 2}px, ${p.y - DRAG_LIFT / scale - s.h / 2}px)`;
  }, [toLogical, L, scale]);

  /** The free well nearest to the lifted card along the row. */
  const targetSlot = useCallback((clientX: number, clientY: number) => {
    const p = toLogical(clientX, clientY);
    const along = L.portrait ? p.y - DRAG_LIFT / scale : p.x;
    let best = -1;
    let bestD = Infinity;
    L.slots.forEach((s, i) => {
      if (locked[i]) return;
      const c = L.portrait ? s.y + s.h / 2 : s.x + s.w / 2;
      const d = Math.abs(c - along);
      if (d < bestD) { bestD = d; best = i; }
    });
    return best;
  }, [toLogical, L, scale, locked]);

  const onDown = (id: string) => (e: ReactPointerEvent<HTMLDivElement>) => {
    setKeyboard(false);
    if (phase !== 'play') return;
    const from = order.indexOf(id);
    if (locked[from]) return;
    e.currentTarget.setPointerCapture?.(e.pointerId);
    dragRef.current = { id, from, pointerId: e.pointerId, startX: e.clientX, startY: e.clientY, lastX: e.clientX, lastY: e.clientY, moved: false, to: from };
  };

  const onMove = (e: ReactPointerEvent<HTMLDivElement>) => {
    const d = dragRef.current;
    if (!d || d.pointerId !== e.pointerId) return;
    if (!d.moved) {
      if (Math.hypot(e.clientX - d.startX, e.clientY - d.startY) < 10) return;
      d.moved = true;
      poke();
      setPick(null);
      setDrag({ id: d.id, from: d.from, to: d.from });
      sfx.pop();
    }
    d.lastX = e.clientX;
    d.lastY = e.clientY;
    placeFloat(e.clientX, e.clientY, d.from);
    const to = targetSlot(e.clientX, e.clientY);
    if (to >= 0 && to !== d.to) {
      d.to = to;
      setDrag({ id: d.id, from: d.from, to });
      sfx.tick();
    }
  };

  const onUp = (e: ReactPointerEvent<HTMLDivElement>) => {
    const d = dragRef.current;
    if (!d || d.pointerId !== e.pointerId) return;
    dragRef.current = null;
    if (!d.moved) { tapCard(d.id); return; }
    setDrag(null);
    if (d.to !== d.from) {
      setOrder(o => moveAmongFree(o, locked, d.from, d.to));
      setFocus(d.to);
      sfx.place();
    }
    poke();
  };

  const onCancel = () => { dragRef.current = null; setDrag(null); };

  // Mount the floating card where the finger is (later moves write the transform directly, no re-render).
  const floatMount = useCallback((el: HTMLDivElement | null) => {
    floatRef.current = el;
    const d = dragRef.current;
    if (el && d) placeFloat(d.lastX, d.lastY, d.from);
  }, [placeFloat]);

  // ---------- keyboard ----------

  const moveFocus = (dir: -1 | 1) => {
    setKeyboard(true);
    poke();
    if (phase !== 'play') return;
    if (pick !== null) {
      const from = order.indexOf(pick);
      const to = neighbourFree(locked, from, dir);
      if (to !== from) { setOrder(o => moveAmongFree(o, locked, from, to)); setFocus(to); sfx.tick(); }
      return;
    }
    setFocus(f => Math.max(0, Math.min(n - 1, f + dir)));
  };
  const space = () => {
    setKeyboard(true);
    if (phase !== 'play') return;
    const id = order[focus];
    if (pick !== null && pick === id) { setPick(null); sfx.place(); poke(); return; }
    tapCard(id);
  };
  const digit = (k: number) => () => { setKeyboard(true); if (k < n) { setFocus(k); tapCard(order[k]); } };
  useKeys({
    ArrowLeft: () => moveFocus(-1), ArrowUp: () => moveFocus(-1),
    ArrowRight: () => moveFocus(1), ArrowDown: () => moveFocus(1),
    ' ': space,
    Enter: () => { setKeyboard(true); check(); },
    '1': digit(0), '2': digit(1), '3': digit(2), '4': digit(3), '5': digit(4),
  }, !paused);

  // ---------- drawing ----------

  const card = (id: string, ghost = false) => {
    const p = planetById(id);
    const slot = order.indexOf(id);
    const isLocked = locked[slot] && !ghost;
    const isPick = pick === id;
    const isWrong = wrong.ids.includes(id);
    const isHint = hint?.kind === 'planet' && hint.id === id;
    const isFocus = keyboard && order[focus] === id && phase === 'play';
    const ring = isWrong ? 'border-amber-300 bg-amber-300/20'
      : isLocked ? 'border-emerald-300 bg-emerald-400/20'
        : isPick ? 'border-yellow-300 bg-yellow-300/20'
          : 'border-white/25 bg-white/10';
    return (
      <div className={`relative w-full h-full rounded-[2rem] border-4 border-b-8 ${ring} flex items-center justify-center gap-2 ${L.portrait ? 'flex-row px-3' : 'flex-col py-2'} ${isFocus ? 'outline outline-[6px] outline-yellow-300 outline-offset-2' : ''} ${isLocked || phase !== 'play' ? '' : 'cursor-grab'}`}>
        <div className="flex-1 min-h-0 flex items-center justify-center">
          <Evidence planet={p} criterion={puzzle.criterion} maxD={L.maxD} portrait={L.portrait} />
        </div>
        <span className={`font-black text-2xl leading-none text-white text-center ${L.portrait ? 'w-40 shrink-0' : 'pb-1'}`}>{titleCase(p.name)}</span>
        {isLocked && <span className="absolute top-2 right-3 text-2xl text-emerald-300 font-black" aria-hidden>✔</span>}
        {isHint && !reduced && (
          <motion.span className="absolute inset-0 rounded-[2rem] border-4 border-dashed border-yellow-300 pointer-events-none"
            animate={{ scale: [1, 1.05, 1], opacity: [0.6, 1, 0.6] }} transition={{ duration: 1.1, repeat: Infinity }} aria-hidden />
        )}
        {isHint && reduced && <span className="absolute inset-0 rounded-[2rem] border-4 border-dashed border-yellow-300 pointer-events-none" aria-hidden />}
      </div>
    );
  };

  const draggingPlanet = drag?.id ?? null;

  return (
    <div ref={stageRef} className="relative h-full w-full overflow-hidden select-none" style={{ touchAction: 'none' }}
      onPointerDown={e => { if (e.target === e.currentTarget) { setPick(null); setKeyboard(false); } }}>
      {width > 0 && <div className="absolute left-0 top-0" style={{ width: L.W, height: L.H, transform: `translate(${offX}px, ${offY}px) scale(${scale})`, transformOrigin: '0 0' }}
        onPointerDown={e => { if (e.target === e.currentTarget) { setPick(null); setKeyboard(false); } }}>
        {/* The task as a picture, or the map for distance */}
        <div className="absolute" style={{ left: L.band.x, top: L.band.y, width: L.band.w, height: L.band.h }}>
          {puzzle.criterion === 'distance'
            ? <SolarMap ids={puzzle.answer} sunAtStart={up} vertical={L.portrait} length={L.portrait ? L.band.h : L.band.w} picked={pick ?? draggingPlanet} />
            : <DirectionBand criterion={puzzle.criterion as Exclude<Criterion, 'distance'>} ascending={up} vertical={L.portrait} />}
        </div>

        {/* Empty wells (the hint lights the one the pulsing planet belongs in) */}
        {L.slots.map((s, i) => (
          <div key={i} className={`absolute rounded-[2rem] border-4 border-dashed ${hint?.kind === 'planet' && hint.slot === i ? 'border-yellow-300/70' : 'border-white/10'}`}
            style={{ left: s.x, top: s.y, width: s.w, height: s.h }} aria-hidden />
        ))}

        {/* The planets */}
        {order.map(id => {
          const slot = previewOrder.indexOf(id);
          const s = L.slots[slot];
          const isDragged = draggingPlanet === id;
          const isWrong = wrong.ids.includes(id);
          return (
            <motion.div key={id} role="button" tabIndex={-1} aria-label={titleCase(planetById(id).name)}
              className="absolute left-0 top-0"
              style={{ width: s.w, height: s.h, opacity: isDragged ? 0.3 : 1, zIndex: pick === id ? 5 : 1 }}
              initial={false}
              animate={{ x: s.x, y: s.y - (pick === id && !reduced ? 14 : 0), scale: phase === 'won' && !reduced ? [1, 1.06, 1] : 1 }}
              transition={{ type: 'spring', stiffness: 420, damping: 32 }}
              onPointerDown={onDown(id)} onPointerMove={onMove} onPointerUp={onUp} onPointerCancel={onCancel}>
              <motion.div key={`${id}-${isWrong ? wrong.tick : 0}`} className="w-full h-full"
                animate={isWrong && !reduced ? { x: [0, -10, 10, -10, 10, 0] } : { x: 0 }} transition={{ duration: 0.4 }}>
                {card(id)}
              </motion.div>
            </motion.div>
          );
        })}

        {/* The card being dragged, drawn above the finger */}
        {drag && (
          <div ref={floatMount} className="absolute left-0 top-0 pointer-events-none" style={{ width: L.slots[drag.from].w, height: L.slots[drag.from].h, zIndex: 20 }}>
            <div className="w-full h-full scale-105 drop-shadow-2xl">{card(drag.id, true)}</div>
          </div>
        )}

        {/* The rocket checks the order */}
        <motion.button type="button" aria-label="Check the order" disabled={phase !== 'play'}
          className={`absolute rounded-[2rem] border-4 border-b-8 font-black text-white flex items-center justify-center gap-3 outline-none
            ${phase === 'play' ? 'bg-emerald-500 border-emerald-700' : 'bg-emerald-500/50 border-emerald-700/50'}`}
          style={{ left: L.rocket.x, top: L.rocket.y, width: L.rocket.w, height: L.rocket.h }}
          whileTap={phase === 'play' ? { scale: 0.94, y: 4 } : undefined}
          animate={hint?.kind === 'rocket' && !reduced ? { scale: [1, 1.08, 1] } : { scale: 1 }}
          transition={hint?.kind === 'rocket' ? { duration: 1, repeat: Infinity } : { duration: 0.2 }}
          onPointerDown={() => setKeyboard(false)}
          onClick={e => { e.currentTarget.blur(); check(); }}>
          <motion.span className="text-[64px] leading-none" aria-hidden
            animate={phase === 'won' && !reduced ? { y: [0, -30, 0], rotate: [0, -10, 0] } : { y: 0 }} transition={{ duration: 0.8 }}>🚀</motion.span>
          <span className="text-[56px] leading-none" aria-hidden>✔</span>
        </motion.button>

        {/* Step counter for grown-ups watching: the HUD pips already show it to him */}
        <span className="sr-only">{`Puzzle ${Math.min(done + 1, PUZZLES_PER_ROUND)} of ${PUZZLES_PER_ROUND}`}</span>
      </div>}
    </div>
  );
}
