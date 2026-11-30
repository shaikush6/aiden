'use client';

// Rocket Count: a number is spoken and shown on the launch pad; six space rocks drift by, and the ones that
// make that number (a numeral, dots, a sum, a difference or a times fact, by level) get blasted by the
// rocket's beam. Each cleared round adds fuel; eight rounds fill the tank and the rocket lifts off.
// Rock positions live in a ref and are written straight to each rock's transform; React only re-renders on
// taps and new rounds.
import { useCallback, useEffect, useLayoutEffect, useRef, useState } from 'react';
import { motion } from 'framer-motion';
import { lineClip, say } from '@/lib/reading-quest/audio';
import { numberName } from '@/lib/number-land/words';
import { sfx } from '@/lib/sfx';
import { LINES } from '@/lib/games/lines/rocket';
import {
  MIN_HEAT, ROCKS_PER_ROUND, ROUNDS_PER_GAME, explain, makeRound, nextHeat, starsFor, type RockFace, type Round,
} from '@/lib/games/rocket/rounds';
import { rockRadius, spawn, step, type Body } from '@/lib/games/rocket/physics';
import type { GameProps } from '@/lib/games/types';
import { useGameLoop, useIdleHint, useKeys, useReducedMotion, useStageSize } from '../hooks';
import { RocketArt, TenFrames } from './art';

/** Drift speed (px/s) by level; heat adds 20% per step. */
const BASE_SPEED = [0, 30, 32, 34, 36, 38];

interface Beam { id: number; x1: number; y1: number; x2: number; y2: number }
interface Wrong { i: number; tick: number }

/** Fixed starfield (computed once, so render stays pure). */
const STARS = Array.from({ length: 48 }, (_, i) => ({
  left: `${(i * 37 + 11) % 100}%`,
  top: `${(i * 53 + 7) % 100}%`,
  size: 2 + (i % 3),
  opacity: 0.25 + ((i * 17) % 50) / 100,
}));

export default function Game({ level, paused, api, onFinish }: GameProps) {
  const { ref: stageRef, width: W, height: H } = useStageSize<HTMLDivElement>();
  const reduced = useReducedMotion();
  const bottomH = H < 420 ? 100 : H < 520 ? 120 : 150;
  const fieldH = Math.max(0, H - bottomH);
  const size = 2 * rockRadius(W, fieldH);

  const [round, setRound] = useState<{ n: number; data: Round } | null>(null);
  const [hit, setHit] = useState<boolean[]>([]);
  const [wrong, setWrong] = useState<Wrong | null>(null);
  const [reveal, setReveal] = useState(false);
  const [fuel, setFuel] = useState(0);
  const [beams, setBeams] = useState<Beam[]>([]);
  const [launching, setLaunching] = useState(false);
  const [keyboard, setKeyboard] = useState(false);
  const [focus, setFocus] = useState(0);
  const { idle, poke } = useIdleHint(6000, paused);

  // Everything the loop and the handlers share, outside React state.
  const bodies = useRef<Body[]>([]);
  const rockEls = useRef<(HTMLDivElement | null)[]>([]);
  const queue = useRef<{ t: number; fn: () => void }[]>([]);
  const dims = useRef({ W: 0, fieldH: 0, H: 0, bottomH: 150, size: 88 });
  const game = useRef({
    started: false, finished: false, live: false, roundNo: 0, done: 0, score: 0,
    heat: 0, streak: 0, missStreak: 0, easyNext: false, misses: 0, hits: 0, prev: -1,
    hit: [] as boolean[], data: null as Round | null, beamId: 0, wrongTick: 0,
  });
  useEffect(() => { dims.current = { W, fieldH, H, bottomH, size }; }, [W, fieldH, H, bottomH, size]);

  /** A timeout that runs on the game clock: it freezes while paused and dies with the component. */
  const later = useCallback((seconds: number, fn: () => void) => { queue.current.push({ t: seconds, fn }); }, []);

  const speed = useCallback(() => {
    const g = game.current;
    return BASE_SPEED[Math.max(1, Math.min(5, level))] * (1 + 0.2 * g.heat) * (reduced ? 0.4 : 1);
  }, [level, reduced]);

  const speak = useCallback((d: Round) => {
    const line = d.prompt === 'find' ? LINES.find : LINES.makes;
    const sayIt = () => void say(line, lineClip(numberName(d.target), 'word'));
    api.setInstruction(line, sayIt);
    sayIt();
  }, [api]);

  const startRound = useCallback(() => {
    const g = game.current;
    const { W: w, fieldH: fh, size: s } = dims.current;
    const data = makeRound(level, g.heat, Math.random, g.prev, g.easyNext);
    g.easyNext = false;
    g.prev = data.target;
    g.misses = 0;
    g.hits = 0;
    g.live = true;
    g.roundNo += 1;
    g.data = data;
    g.hit = Array(ROCKS_PER_ROUND).fill(false);
    bodies.current = spawn(ROCKS_PER_ROUND, s / 2, w, fh, Math.random, speed());
    setRound({ n: g.roundNo, data });
    setHit(g.hit);
    setReveal(false);
    setWrong(null);
    setFocus(0);
    poke();
    speak(data);
  }, [level, speed, poke, speak]);

  const finish = useCallback(() => {
    const g = game.current;
    if (g.finished) return;
    g.finished = true;
    onFinish({ score: g.score, stars: starsFor(g.score), headline: 'LIFT OFF!' });
  }, [onFinish]);

  const launch = useCallback(() => {
    setLaunching(true);
    sfx.whoosh();
    sfx.fanfare();
    api.setInstruction(LINES.liftOff);
    void say(LINES.liftOff);
    later(3, finish);
  }, [api, later, finish]);

  const roundCleared = useCallback(() => {
    const g = game.current;
    g.live = false;
    if (g.misses === 0) {
      g.score += 1;
      g.streak += 1;
      g.heat = nextHeat(g.heat, g.streak);
      api.setScore(g.score);
    } else {
      g.streak = 0;
    }
    g.done += 1;
    setFuel(g.done);
    api.setProgress(g.done, ROUNDS_PER_GAME);
    if (g.done >= ROUNDS_PER_GAME) later(0.8, launch);
    else later(1.1, startRound);
  }, [api, later, launch, startRound]);

  // Blast or wobble one rock.
  const tap = useCallback((i: number) => {
    const g = game.current;
    const d = g.data;
    if (!g.live || !d || g.hit[i] || !bodies.current[i]) return;
    poke();
    const face = d.rocks[i];
    const b = bodies.current[i];
    if (face.value === d.target) {
      g.hit = g.hit.map((h, k) => h || k === i);
      setHit(g.hit);
      b.active = false;
      g.hits += 1;
      g.missStreak = 0;
      const { W: w, H: h, bottomH: bh } = dims.current;
      const id = ++g.beamId;
      setBeams(bs => [...bs, { id, x1: w / 2, y1: h - bh + 14, x2: b.x, y2: b.y }]);
      later(0.45, () => setBeams(bs => bs.filter(x => x.id !== id)));
      sfx.whoosh();
      sfx.correct();
      const rect = stageRef.current?.getBoundingClientRect();
      if (rect) api.burst(rect.left + b.x, rect.top + b.y, '#fde047');
      api.celebrate(g.misses === 0);
      if (g.hits >= d.matches) roundCleared();
      else setFocus(f => (f === i ? Math.max(0, g.hit.findIndex(x => !x)) : f));
    } else {
      g.misses += 1;
      g.missStreak += 1;
      sfx.wrong();
      const tick = ++g.wrongTick;
      setWrong({ i, tick });
      later(1.4, () => setWrong(w => (w?.tick === tick ? null : w)));
      // Second miss in a round: the answer rocks stop and glow until he blasts them.
      if (g.misses >= 2) {
        setReveal(true);
        bodies.current.forEach((body, k) => { if (d.rocks[k].value === d.target) body.moving = false; });
      }
      // Two misses in a row: a little easier, and the next round is a gentle one.
      if (g.missStreak >= 2) {
        g.heat = Math.max(MIN_HEAT, g.heat - 1);
        g.easyNext = true;
        g.missStreak = 0;
        g.streak = 0;
      }
    }
  }, [api, later, poke, roundCleared, stageRef]);

  // Start once the stage has a size.
  useEffect(() => {
    const g = game.current;
    if (g.started || W === 0 || fieldH === 0) return;
    g.started = true;
    api.setGuideVisible(false);
    api.setProgress(0, ROUNDS_PER_GAME);
    api.setScore(0);
    later(0.5, startRound);
  }, [W, fieldH, api, later, startRound]);

  // Put each rock where its body is before the browser paints (new round or resize).
  useLayoutEffect(() => {
    bodies.current.forEach((b, i) => {
      const el = rockEls.current[i];
      if (el) el.style.transform = `translate3d(${b.x - b.r}px, ${b.y - b.r}px, 0)`;
    });
  }, [round, W, H]);

  // A resize changes the rock size: keep the radius in step with the screen.
  useEffect(() => { bodies.current.forEach(b => { b.r = size / 2; }); }, [size]);

  useGameLoop(dt => {
    // Game-clock timers.
    if (queue.current.length) {
      const due: (() => void)[] = [];
      queue.current = queue.current.filter(q => {
        q.t -= dt;
        if (q.t <= 0) { due.push(q.fn); return false; }
        return true;
      });
      due.forEach(fn => fn());
    }
    const { W: w, fieldH: fh } = dims.current;
    if (!w || !fh || !bodies.current.length) return;
    step(bodies.current, dt, w, fh, speed());
    bodies.current.forEach((b, i) => {
      if (!b.active) return;
      const el = rockEls.current[i];
      if (el) el.style.transform = `translate3d(${b.x - b.r}px, ${b.y - b.r}px, 0)`;
    });
  }, paused);

  // Keyboard: 1 to 6 blast that rock; arrows move the yellow ring; Space or Enter blasts the ringed rock.
  const moveFocus = (dx: number, dy: number) => {
    setKeyboard(true);
    const g = game.current;
    const here = bodies.current[focus];
    if (!here) return;
    let best = -1;
    let bestScore = Infinity;
    bodies.current.forEach((b, k) => {
      if (k === focus || g.hit[k]) return;
      const vx = b.x - here.x;
      const vy = b.y - here.y;
      const along = vx * dx + vy * dy;
      if (along <= 0) return;
      const across = Math.abs(vx * dy - vy * dx);
      const score = along + across * 2;
      if (score < bestScore) { bestScore = score; best = k; }
    });
    if (best >= 0) setFocus(best);
  };
  const keyMap: Record<string, () => void> = {
    ArrowLeft: () => moveFocus(-1, 0),
    ArrowRight: () => moveFocus(1, 0),
    ArrowUp: () => moveFocus(0, -1),
    ArrowDown: () => moveFocus(0, 1),
    ' ': () => { setKeyboard(true); tap(focus); },
    Enter: () => { setKeyboard(true); tap(focus); },
  };
  for (let k = 1; k <= ROCKS_PER_ROUND; k++) keyMap[String(k)] = () => { setKeyboard(true); setFocus(k - 1); tap(k - 1); };
  useKeys(keyMap, !paused && !launching);

  const d = round?.data;
  const live = d ? hit.filter(Boolean).length < d.matches : false;
  const hintRock = d && idle && !reveal && live && !launching ? d.rocks.findIndex((f, k) => f.value === d.target && !hit[k]) : -1;

  return (
    <div ref={stageRef} className="relative h-full w-full overflow-hidden select-none"
      style={{ touchAction: 'none', WebkitUserSelect: 'none', WebkitTouchCallout: 'none' }}
      onPointerDown={() => setKeyboard(false)} onContextMenu={e => e.preventDefault()}>
      {/* Space */}
      <div className="absolute inset-0 pointer-events-none" aria-hidden>
        {STARS.map((s, i) => (
          <span key={i} className="absolute rounded-full bg-white" style={{ left: s.left, top: s.top, width: s.size, height: s.size, opacity: s.opacity }} />
        ))}
        <span className="absolute right-[6%] top-[8%] text-6xl opacity-40">🪐</span>
      </div>

      {/* Rocks */}
      {d && W > 0 && d.rocks.map((face, i) => (
        <Rock key={`${round.n}-${i}`} face={face} size={size} index={i}
          elRef={el => { rockEls.current[i] = el; }}
          hit={hit[i] ?? false}
          wrongTick={wrong?.i === i ? wrong.tick : 0}
          glow={(reveal && face.value === d.target && !hit[i]) || hintRock === i}
          focused={keyboard && focus === i && !hit[i]}
          showKey={keyboard}
          reduced={reduced}
          onTap={() => tap(i)} />
      ))}

      {/* Beams from the rocket's nose to each blasted rock */}
      <svg className="absolute inset-0 pointer-events-none" width={W} height={H} aria-hidden>
        {beams.map(b => (
          <motion.line key={b.id} x1={b.x1} y1={b.y1} x2={b.x2} y2={b.y2} stroke="#bef264" strokeWidth={10} strokeLinecap="round"
            initial={{ pathLength: 0, opacity: 1 }} animate={{ pathLength: 1, opacity: [1, 1, 0] }} transition={{ duration: 0.4 }} />
        ))}
      </svg>

      {/* Launch pad: target, rocket, fuel */}
      <div className="absolute inset-x-0 bottom-0 grid grid-cols-[1fr_auto_1fr] items-center gap-3 px-3" style={{ height: bottomH }}>
        <div className="flex justify-end">
          {d && (
            <motion.div key={round.n} initial={{ scale: 0.4, opacity: 0 }} animate={{ scale: 1, opacity: 1 }}
              className="flex items-center gap-2 rounded-3xl border-4 border-b-8 border-yellow-300 bg-slate-900/80 px-4 py-2 shadow-xl"
              aria-label={`Find ${d.target}`}>
              <span className="hidden sm:inline text-4xl" aria-hidden>🎯</span>
              <span className="font-black text-yellow-300 leading-none" style={{ fontSize: bottomH < 110 ? 48 : bottomH < 140 ? 56 : 72 }}>{d.target}</span>
            </motion.div>
          )}
        </div>
        <motion.div className="relative" style={{ height: bottomH - 16 }}
          animate={launching ? { y: -(H + 240) } : { y: 0 }}
          transition={launching ? { duration: 2.4, ease: [0.5, 0, 0.9, 0.6] } : { duration: 0.2 }}>
          <RocketArt height={bottomH - 16} flame={launching} reduced={reduced} />
        </motion.div>
        <div className="flex justify-start">
          <FuelGauge fuel={fuel} total={ROUNDS_PER_GAME} height={bottomH - 30} />
        </div>
      </div>
    </div>
  );
}

function Rock({ face, size, index, elRef, hit, wrongTick, glow, focused, showKey, reduced, onTap }: {
  face: RockFace; size: number; index: number; elRef: (el: HTMLDivElement | null) => void; hit: boolean; wrongTick: number;
  glow: boolean; focused: boolean; showKey: boolean; reduced: boolean; onTap: () => void;
}) {
  const len = face.text.length;
  const fontSize = size * (len <= 2 ? 0.42 : len === 3 ? 0.34 : len === 4 ? 0.28 : 0.25);
  const ring = wrongTick ? 'ring-8 ring-amber-300' : glow ? 'ring-8 ring-emerald-300 shadow-[0_0_40px_rgba(110,231,183,0.8)]' : focused ? 'ring-4 ring-yellow-300' : '';
  const showWhy = wrongTick > 0 && !/^\d+$/.test(face.text);
  return (
    <div ref={elRef} className="absolute left-0 top-0" style={{ width: size, height: size, pointerEvents: hit ? 'none' : 'auto', willChange: 'transform' }}
      role="button" aria-label={face.dots !== undefined ? `${face.dots} dots` : face.text}
      onPointerDown={e => { e.preventDefault(); onTap(); }}>
      <motion.div className="relative h-full w-full"
        initial={{ scale: 0, rotate: -30 }}
        animate={hit ? { scale: 1.6, opacity: 0 } : { scale: 1, rotate: 0, opacity: 1 }}
        transition={hit ? { duration: 0.45 } : { type: 'spring', stiffness: 260, damping: 18, delay: index * 0.06 }}>
        <motion.div key={wrongTick || 'still'} className={`relative h-full w-full rounded-full border-4 border-b-8 border-stone-500/70 flex items-center justify-center shadow-xl ${ring}`}
          style={{ background: 'radial-gradient(circle at 32% 28%, #a8a29e, #57534e 58%, #292524)' }}
          animate={wrongTick ? { x: [0, -10, 10, -6, 6, 0] } : glow && !reduced ? { scale: [1, 1.08, 1] } : { x: 0, scale: 1 }}
          transition={wrongTick ? { duration: 0.4 } : glow ? { duration: 1, repeat: Infinity } : { duration: 0.2 }}>
          <span className="absolute rounded-full bg-stone-800/40" style={{ width: size * 0.16, height: size * 0.16, left: '18%', top: '58%' }} aria-hidden />
          <span className="absolute rounded-full bg-stone-800/40" style={{ width: size * 0.11, height: size * 0.11, right: '20%', top: '20%' }} aria-hidden />
          {face.dots !== undefined
            ? <TenFrames n={face.dots} width={size * 0.72} />
            : <span className="relative font-black text-white leading-none" style={{ fontSize, textShadow: '0 3px 0 rgba(0,0,0,0.45)' }}>{face.text}</span>}
        </motion.div>
        {hit && <span className="absolute inset-0 flex items-center justify-center" style={{ fontSize: size * 0.6 }} aria-hidden>💥</span>}
        {showKey && !hit && (
          <span className="absolute -left-1 -top-1 w-9 h-9 rounded-full bg-yellow-300 text-yellow-950 font-black text-xl flex items-center justify-center shadow" aria-hidden>{index + 1}</span>
        )}
      </motion.div>
      {showWhy && (
        <motion.span initial={{ y: 8, opacity: 0 }} animate={{ y: 0, opacity: 1 }}
          className="absolute bottom-full left-1/2 -translate-x-1/2 mb-2 whitespace-nowrap rounded-2xl bg-amber-300 px-3 py-1 text-2xl font-black text-amber-950 shadow-lg">
          {explain(face)}
        </motion.span>
      )}
    </div>
  );
}

function FuelGauge({ fuel, total, height }: { fuel: number; total: number; height: number }) {
  const cell = Math.max(8, (height - 36 - (total - 1) * 4) / total);
  return (
    <div className="flex flex-col items-center gap-1" aria-label={`Fuel ${fuel} of ${total}`}>
      <div className="flex flex-col-reverse gap-1 rounded-2xl border-4 border-white/25 bg-slate-900/70 p-1.5">
        {Array.from({ length: total }, (_, i) => (
          <motion.span key={i} className={`block w-9 rounded-md ${i < fuel ? 'bg-lime-300' : 'bg-white/10'}`} style={{ height: cell }}
            animate={i === fuel - 1 ? { scale: [1, 1.25, 1] } : { scale: 1 }} transition={{ duration: 0.4 }} />
        ))}
      </div>
      <span className="text-2xl leading-none" aria-hidden>⛽</span>
    </div>
  );
}
