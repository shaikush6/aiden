'use client';

// Day and Night: spin the Earth under the fixed Sun. The night shadow never moves (it is always on the side away
// from the Sun); the land and the places turn underneath it. A window shows what the chosen place sees right now.
// Each challenge ("Make it morning at the farm!") is solved by keeping the place in its zone while a ring fills.
// The science and the challenges live in lib/games/daynight; the drawing in ./draw.ts.
import { useCallback, useEffect, useRef, useState, type PointerEvent as ReactPointerEvent } from 'react';
import { motion } from 'framer-motion';
import { onSpeechChange } from '@/lib/audio-player';
import { say } from '@/lib/reading-quest/audio';
import { sfx } from '@/lib/sfx';
import { SHARED } from '@/lib/games/lines';
import { LINES, PRAISE, type PlaceId, type TargetId } from '@/lib/games/lines/daynight';
import { bestSpin, challengeMet, norm180, placeById, sunOffset, turnNeeded, type Challenge } from '@/lib/games/daynight/model';
import { HOLD_SECONDS, ROUND_LENGTH, isTwo, nextChallenge } from '@/lib/games/daynight/challenges';
import { seededRandom } from '@/lib/games/daynight/random';
import type { GameProps } from '@/lib/games/types';
import { useGameLoop, useHeldKeys, useKeys, useReducedMotion, useStageSize, useTimers } from '../hooks';
import { drawEarth, drawWindow, earthGeo, fitCanvas, placePoint, type EarthGeo } from './draw';

const pick = <T,>(arr: readonly T[]) => arr[Math.floor(Math.random() * arr.length)];
/** One press of an arrow (key or button) turns this far; holding it turns smoothly. */
const STEP = 15;
const HOLD_SPEED = 120; // degrees per second
const HOLD_DELAY = 0.3;
/** Help ladder: show the target zone after this long, then "Watch this." and solve it. */
const HINT_AFTER = 12;
const DEMO_AFTER = 24;
/** Level 1 starts with a free spin: turn this far, then the challenges begin. */
const WARMUP_TURN = 200;

const HINT: Record<TargetId, string> = {
  day: LINES.hintDay, night: LINES.hintNight, morning: LINES.hintMorning,
  lunchtime: LINES.hintLunch, sunset: LINES.hintSunset, bedtime: LINES.hintBedtime,
};
const hintLine = (c: Challenge) => (isTwo(c) ? LINES.hintTwo : HINT[c.goals[0].target]);
const startLine = (level: number) => (level <= 1 ? LINES.teachDay : level === 2 ? LINES.teachTimes : LINES.teachTwo);

function SpinButton({ dir, pulse, onDown, onUp }: { dir: -1 | 1; pulse: boolean; onDown: () => void; onUp: () => void }) {
  return (
    <motion.button type="button" aria-label={dir < 0 ? 'Spin left' : 'Spin right'}
      onPointerDown={e => { (e.currentTarget as Element).setPointerCapture?.(e.pointerId); onDown(); }}
      onPointerUp={onUp} onPointerCancel={onUp} onLostPointerCapture={onUp}
      whileTap={{ scale: 0.92, y: 4 }}
      animate={pulse ? { scale: [1, 1.12, 1] } : { scale: 1 }}
      transition={pulse ? { repeat: Infinity, duration: 1.1 } : { duration: 0.15 }}
      className="w-20 h-20 shrink-0 rounded-3xl border-4 border-b-8 bg-sky-500 border-sky-700 text-4xl font-black text-white shadow-xl outline-none focus-visible:ring-4 focus-visible:ring-yellow-300">
      {dir < 0 ? '◀' : '▶'}
    </motion.button>
  );
}

export default function Game({ level, paused, api, onFinish }: GameProps) {
  const { ref: rootRef, width: W, height: H } = useStageSize<HTMLDivElement>();
  const earthRef = useRef<HTMLCanvasElement | null>(null);
  const windowRefs = useRef<(HTMLCanvasElement | null)[]>([null, null]);
  const reduced = useReducedMotion();
  const heldKeys = useHeldKeys(!paused);
  const { after, cancel } = useTimers();
  const landscape = W >= H * 1.15;

  const [rand] = useState(() => seededRandom(Math.floor(Math.random() * 1e9)));
  const [phase, setPhase] = useState<'warmup' | 'play' | 'done'>(level <= 1 ? 'warmup' : 'play');
  const [challenge, setChallenge] = useState<Challenge | null>(() => (level <= 1 ? null : nextChallenge(level, 0, 0, 0, rand, null)));
  const [hint, setHint] = useState<{ on: boolean; dir: number }>({ on: false, dir: 0 });
  const [idlePulse, setIdlePulse] = useState(false);

  // Everything that changes every frame lives here, not in React state.
  const live = useRef({
    spin: 0, dirty: true, hold: 0, chTime: 0, idle: 0, warmTurn: 0, solving: false, helped: false, hinted: false, demoUsed: false,
    demo: null as null | { from: number; to: number; t: number },
    drag: null as null | { id: number; last: number },
    keyTime: { ArrowLeft: 0, ArrowRight: 0 } as Record<string, number>,
    btn: 0, btnTime: 0, time: 0, idlePulse: false, font: 'sans-serif',
    geo: null as EarthGeo | null, challenge: null as Challenge | null, phase: 'play' as string,
  });
  const stats = useRef({ score: 0, firstTry: 0, done: 0, streak: 0, missStreak: 0, heat: 0, easy: false, rights: 0, twoDone: false });
  const speaking = useRef(false);
  useEffect(() => onSpeechChange(v => { speaking.current = v; }), []);
  useEffect(() => { live.current.challenge = challenge; live.current.phase = phase; live.current.dirty = true; }, [challenge, phase]);
  useEffect(() => { live.current.dirty = true; }, [W, H, hint]);

  const windowPlaces: PlaceId[] = challenge ? challenge.goals.map(g => g.place) : ['home'];

  // Round start.
  useEffect(() => {
    live.current.font = getComputedStyle(document.body).fontFamily || 'sans-serif';
    api.setProgress(0, ROUND_LENGTH);
    api.setScore(0);
    if (level <= 1) {
      api.setInstruction(LINES.spin);
      void say(LINES.spin);
    } else if (challenge) {
      api.setInstruction(challenge.line);
      void say(startLine(level), challenge.line);
    }
    // Runs once per round (the component is remounted for each round).
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  /** Begin challenge number `index` (0-based). */
  const begin = useCallback((index: number, first: boolean) => {
    const L = live.current;
    const s = stats.current;
    const c = nextChallenge(level, s.heat, index, L.spin, rand, L.challenge, s.easy);
    s.easy = false;
    Object.assign(L, { challenge: c, hold: 0, chTime: 0, solving: false, helped: false, hinted: false, demoUsed: false, demo: null, dirty: true });
    setChallenge(c);
    setHint({ on: false, dir: 0 });
    api.setInstruction(c.line);
    if (first) void say(startLine(level), c.line);
    else void say(c.line);
  }, [api, level, rand]);

  const finishRound = useCallback(() => {
    live.current.phase = 'done';
    setPhase('done');
    setHint({ on: false, dir: 0 });
    sfx.fanfare();
    void say(LINES.win);
  }, []);

  // The round ends a moment after the last challenge (the countdown waits while paused).
  useEffect(() => {
    if (phase !== 'done' || paused) return;
    const id = after(1800, () => {
      const s = stats.current;
      const f = s.firstTry / ROUND_LENGTH;
      onFinish({ score: s.score, stars: f >= 0.9 ? 3 : f >= 0.6 ? 2 : 1, headline: 'SPACE SCIENTIST!' });
    });
    return () => cancel(id);
  }, [phase, paused, after, cancel, onFinish]);

  const solve = useCallback(() => {
    const L = live.current;
    const c = L.challenge;
    if (!c) return;
    const s = stats.current;
    L.solving = true;
    L.demo = null;
    const firstTry = !L.helped;
    s.score += firstTry ? 10 : L.demoUsed ? 3 : 6;
    if (firstTry) s.firstTry++;
    s.done++;
    api.setScore(s.score);
    api.setProgress(s.done, ROUND_LENGTH);
    sfx.correct();
    api.celebrate(firstTry);
    const r = earthRef.current?.getBoundingClientRect();
    if (r && L.geo) for (const g of c.goals) {
      const p = placePoint(L.geo, placeById(g.place), L.spin);
      api.burst(r.left + p.x, r.top + p.y, '#fde047');
    }
    // Adapt: three first tries in a row → a bit harder; two helped ones in a row → easier, and an easy one next.
    if (firstTry) {
      s.streak++; s.missStreak = 0;
      if (s.streak % 3 === 0 && s.heat < 2) s.heat++;
    } else {
      s.streak = 0; s.missStreak++;
      if (s.missStreak >= 2) { s.missStreak = 0; s.easy = true; if (s.heat > -1) s.heat--; }
    }
    s.rights++;
    if (isTwo(c) && !s.twoDone) { s.twoDone = true; void say(LINES.always); }
    else if (s.rights % 2 === 0 && !speaking.current) void say(pick(PRAISE));
    setHint({ on: false, dir: 0 });
    after(1100, () => {
      if (s.done >= ROUND_LENGTH) finishRound();
      else begin(s.done, false);
    });
  }, [api, after, begin, finishRound]);

  /** Turn the Earth (degrees, clockwise on screen). */
  const turn = useCallback((delta: number) => {
    const L = live.current;
    if (L.demo || L.phase === 'done') return;
    L.spin += delta;
    L.dirty = true;
    L.idle = 0;
    if (L.phase === 'warmup') L.warmTurn += Math.abs(delta);
    if (L.idlePulse) { L.idlePulse = false; setIdlePulse(false); }
  }, []);

  const showHint = useCallback(() => {
    const L = live.current;
    const c = L.challenge;
    if (!c) return;
    L.hinted = true;
    L.helped = true;
    const t = turnNeeded(c, L.spin) ?? 0;
    setHint({ on: true, dir: Math.sign(t) });
    void say(hintLine(c));
  }, []);

  const startDemo = useCallback(() => {
    const L = live.current;
    const c = L.challenge;
    if (!c) return;
    L.helped = true;
    L.demoUsed = true;
    L.drag = null;
    L.demo = { from: L.spin, to: bestSpin(c, L.spin), t: 0 };
    void say(SHARED.watch);
  }, []);

  // Paint the Earth and the window(s) from the live state.
  const paint = () => {
    const L = live.current;
    const c = L.challenge;
    const e = earthRef.current && fitCanvas(earthRef.current);
    if (e) {
      const geo = earthGeo(e.w, e.h);
      L.geo = geo;
      const need = HOLD_SECONDS[stats.current.heat + 1] ?? 0.8;
      drawEarth(e.ctx, geo, {
        spin: L.spin, goals: c?.goals ?? [], hold: L.solving ? 1 : Math.min(1, L.hold / need),
        hint: hint.on && !L.solving, time: reduced ? 0 : L.time, font: L.font,
      });
    }
    const places = c ? c.goals.map(g => g.place) : (['home'] as PlaceId[]);
    places.forEach((id, i) => {
      const cv = windowRefs.current[i];
      const f = cv && fitCanvas(cv);
      if (f) drawWindow(f.ctx, f.w, f.h, placeById(id), sunOffset(placeById(id), L.spin), L.font);
    });
  };

  // The loop: smooth turning while a key or button is held, the demo, the hold ring, the help ladder, painting.
  useGameLoop(dt => {
    const L = live.current;
    L.time += dt;
    // Held arrows / buttons: after a short delay the Earth turns smoothly.
    for (const k of ['ArrowLeft', 'ArrowRight']) {
      if (heldKeys.current.has(k)) {
        L.keyTime[k] += dt;
        if (L.keyTime[k] > HOLD_DELAY) turn((k === 'ArrowLeft' ? -1 : 1) * HOLD_SPEED * dt);
      } else L.keyTime[k] = 0;
    }
    if (L.btn) { L.btnTime += dt; if (L.btnTime > HOLD_DELAY) turn(L.btn * HOLD_SPEED * dt); }

    if (L.demo) {
      L.demo.t = Math.min(1, L.demo.t + dt / 1.4);
      const e = L.demo.t < 0.5 ? 2 * L.demo.t * L.demo.t : 1 - (-2 * L.demo.t + 2) ** 2 / 2;
      L.spin = L.demo.from + (L.demo.to - L.demo.from) * e;
      L.dirty = true;
    }

    if (L.phase === 'warmup' && L.warmTurn >= WARMUP_TURN) {
      L.phase = 'play';
      setPhase('play');
      begin(0, true);
    }

    const c = L.challenge;
    if (L.phase === 'play' && c && !L.solving) {
      L.chTime += dt;
      const need = HOLD_SECONDS[stats.current.heat + 1] ?? 0.8;
      const before = L.hold;
      L.hold = challengeMet(c, L.spin) ? L.hold + dt : Math.max(0, L.hold - dt * 3);
      if (L.hold !== before) L.dirty = true;
      if (L.hold >= need) solve();
      else if (!L.hinted && L.chTime >= HINT_AFTER) showHint();
      else if (!L.demo && L.chTime >= DEMO_AFTER) startDemo();
    }

    L.idle += dt;
    if (!L.idlePulse && L.idle >= 6 && L.phase !== 'done' && !L.demo) { L.idlePulse = true; setIdlePulse(true); }

    if (hint.on) L.dirty = true;
    if (!L.dirty) return;
    L.dirty = false;
    paint();
  }, paused);

  // Rotational drag: the angle of the finger around the Earth's centre turns it by the same angle.
  const angleAt = (e: ReactPointerEvent<HTMLCanvasElement>) => {
    const g = live.current.geo;
    const r = e.currentTarget.getBoundingClientRect();
    if (!g) return null;
    const x = e.clientX - r.left - g.ex;
    const y = e.clientY - r.top - g.ey;
    return { deg: (Math.atan2(y, x) * 180) / Math.PI, dist: Math.hypot(x, y), R: g.R };
  };
  const onDown = (e: ReactPointerEvent<HTMLCanvasElement>) => {
    const a = angleAt(e);
    if (!a || a.dist > a.R * 1.35 || live.current.demo) return;
    e.currentTarget.setPointerCapture?.(e.pointerId);
    live.current.drag = { id: e.pointerId, last: a.deg };
    live.current.idle = 0;
  };
  const onMove = (e: ReactPointerEvent<HTMLCanvasElement>) => {
    const d = live.current.drag;
    if (!d || d.id !== e.pointerId) return;
    const a = angleAt(e);
    if (!a) return;
    if (a.dist > a.R * 0.15) turn(norm180(a.deg - d.last));
    d.last = a.deg;
  };
  const onUp = () => { live.current.drag = null; };

  // Keys: ← / → turn 15 degrees per press (held = smooth, in the loop above).
  useKeys({
    ArrowLeft: e => { if (!e.repeat) turn(-STEP); },
    ArrowRight: e => { if (!e.repeat) turn(STEP); },
  }, !paused);

  const btnDown = (dir: -1 | 1) => { turn(dir * STEP); live.current.btn = dir; live.current.btnTime = 0; };
  const btnUp = () => { live.current.btn = 0; };

  const pulseLeft = phase !== 'done' && ((idlePulse && !hint.on) || (hint.on && hint.dir < 0));
  const pulseRight = phase !== 'done' && ((idlePulse && !hint.on) || (hint.on && hint.dir > 0));

  return (
    <div ref={rootRef} className={`h-full w-full flex ${landscape ? 'flex-row' : 'flex-col'} gap-3 p-2 sm:p-3 overflow-hidden select-none`}
      style={{ touchAction: 'none' }}>
      <div className="relative flex-1 min-w-0 min-h-0">
        <canvas ref={earthRef} className="absolute inset-0 w-full h-full cursor-grab active:cursor-grabbing"
          onPointerDown={onDown} onPointerMove={onMove} onPointerUp={onUp} onPointerCancel={onUp}
          aria-label="The Earth. Drag around it to spin it." role="img" />
      </div>
      <div className={`shrink-0 flex ${landscape ? 'flex-col w-[30%] min-w-[220px] max-w-[360px]' : 'flex-row h-[38%] min-h-[180px]'} gap-3`}>
        <div className={`flex-1 min-h-0 min-w-0 flex ${landscape ? 'flex-col' : 'flex-row'} justify-center gap-3`}>
          {windowPlaces.map((id, i) => (
            <div key={`${id}-${i}`} className={`flex-1 min-h-0 min-w-0 ${landscape ? 'max-h-[320px]' : ''} flex flex-col rounded-3xl border-4 border-amber-200/70 bg-slate-900 overflow-hidden shadow-xl`}>
              <div className="shrink-0 px-3 py-1 bg-amber-200/90 text-amber-950 font-black text-xl flex items-center gap-2">
                <span aria-hidden>🪟</span><span>{placeById(id).emoji} {placeById(id).name}</span>
              </div>
              <canvas ref={el => { windowRefs.current[i] = el; }} className="flex-1 min-h-0 w-full" role="img"
                aria-label={`The view from ${placeById(id).name.toLowerCase()}`} />
            </div>
          ))}
        </div>
        <div className={`shrink-0 flex ${landscape ? 'flex-row' : 'flex-col'} items-center justify-center gap-3`}>
          <SpinButton dir={-1} pulse={pulseLeft && !reduced} onDown={() => btnDown(-1)} onUp={btnUp} />
          <SpinButton dir={1} pulse={pulseRight && !reduced} onDown={() => btnDown(1)} onUp={btnUp} />
        </div>
      </div>
    </div>
  );
}
