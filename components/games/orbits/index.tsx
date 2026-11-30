'use client';

// Orbit Builder: the Sun is a big half-disc on the edge and the eight orbits are wide curved lanes. Pick a planet
// (tap it, or drag it) and put it on its lane. Lanes are contiguous bands around the Sun, at least 64 px wide on
// iPad and laptop, so a tap always lands on exactly one lane. Pure rules and geometry: lib/games/orbits/model.ts.
import { useCallback, useEffect, useMemo, useRef, useState, type PointerEvent as ReactPointerEvent } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import { onSpeechChange } from '@/lib/audio-player';
import { say } from '@/lib/reading-quest/audio';
import { sfx } from '@/lib/sfx';
import { SHARED } from '@/lib/games/lines';
import { LINES, NAME_LINE, PRAISE, RETRY } from '@/lib/games/lines/orbits';
import {
  attempt, badgePoint, clueFor, correctLane, emptyBoard, isDone, laneAt, laneLayout, lanePath, laneSize, levelDef,
  nextAsk, planetById, pointsFor, slotPoint, starsFor, type Board, type PlanetId,
} from '@/lib/games/orbits/model';
import { seededRandom } from '@/lib/games/orbits/random';
import type { GameProps } from '@/lib/games/types';
import { DRAG_LIFT, useDrag, useIdleHint, useKeys, useReducedMotion, useStageSize, useTimers } from '../hooks';

const pick = <T,>(arr: readonly T[]) => arr[Math.floor(Math.random() * arr.length)];
/** How long the win orbit dance plays before the results. */
const WIN_MS = 4200;
const ORBIT_SECONDS = [4, 6, 8, 11, 15, 19, 24, 30];

/** A planet drawn with CSS: a shaded ball, Saturn with its ring. */
function Ball({ id, size }: { id: PlanetId; size: number }) {
  const p = planetById(id);
  return (
    <span className="relative inline-block shrink-0" style={{ width: size, height: size }} aria-hidden>
      <span className="absolute inset-0 rounded-full"
        style={{ background: `radial-gradient(circle at 35% 30%, #ffffffcc 0%, ${p.color} 28%, ${p.shade} 100%)`, boxShadow: `0 0 ${size / 4}px ${p.color}88` }} />
      {id === 'earth' && <span className="absolute rounded-full bg-emerald-600/80" style={{ width: size * 0.38, height: size * 0.26, left: size * 0.18, top: size * 0.3 }} />}
      {id === 'jupiter' && <span className="absolute left-[8%] right-[8%] rounded-full bg-orange-800/40" style={{ top: size * 0.55, height: size * 0.1 }} />}
      {p.ring && <span className="absolute rounded-[50%] border-yellow-200/90"
        style={{ left: -size * 0.32, right: -size * 0.32, top: size * 0.38, height: size * 0.24, borderWidth: Math.max(3, size * 0.07), transform: 'rotate(-14deg)' }} />}
    </span>
  );
}

export default function Game({ level, paused, api, onFinish }: GameProps) {
  const def = levelDef(level);
  const n = def.planets.length;
  const { ref: boxRef, width: bw, height: bh } = useStageSize<HTMLDivElement>();
  const L = useMemo(() => laneLayout(bw || 800, bh || 400, n), [bw, bh, n]);
  const reduced = useReducedMotion();
  const { after, cancel } = useTimers();

  const [rand] = useState(() => seededRandom(Math.floor(Math.random() * 1e9)));
  const [tray] = useState<PlanetId[]>(() => {
    const r = seededRandom(Math.floor(Math.random() * 1e9));
    const list = [...def.planets];
    for (let i = list.length - 1; i > 0; i--) { const j = Math.floor(r() * (i + 1)); [list[i], list[j]] = [list[j], list[i]]; }
    return list;
  });
  const [board, setBoard] = useState<Board>(emptyBoard);
  const [held, setHeld] = useState<PlanetId | null>(null);
  const [ask, setAsk] = useState<number | null>(() => (def.ask ? nextAsk(def, emptyBoard(), rand, true) : null));
  const [oops, setOops] = useState<{ lane: number | null; planet: PlanetId | null } | null>(null);
  const [glow, setGlow] = useState<number | null>(null);
  const [busy, setBusy] = useState(false);
  const [demo, setDemo] = useState(-1);
  const [showMeUsed, setShowMeUsed] = useState(false);
  const [tried, setTried] = useState(false);
  const [win, setWin] = useState(false);
  const [focusLane, setFocusLane] = useState(0);
  const [kbd, setKbd] = useState(false);
  const [heat, setHeat] = useState(0);

  // Live values for handlers and timers (they can run between renders).
  const boardRef = useRef(board);
  const stats = useRef({ score: 0, firstTry: 0, streak: 0, missStreak: 0, rights: 0, heat: 0, easy: false });
  const speaking = useRef(false);
  useEffect(() => onSpeechChange(v => { speaking.current = v; }), []);
  const { idle, poke } = useIdleHint(6000, paused || busy || win);

  const unplaced = tray.filter(p => board.placed[p] === undefined);
  const instruction = def.ask ? LINES.which : level === 1 ? LINES.match : LINES.order;

  // Round start: the instruction and the HUD.
  useEffect(() => {
    api.setInstruction(instruction);
    void say(instruction);
    api.setProgress(0, n);
    api.setScore(0);
    // Runs once per round (the component is remounted for each round).
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // The win dance plays, then the round ends (the countdown waits while paused).
  useEffect(() => {
    if (!win || paused) return;
    const id = after(WIN_MS, () => {
      const s = stats.current;
      onFinish({ score: s.score, stars: starsFor(s.firstTry, n), headline: n === 4 ? 'INNER PLANETS BUILT!' : 'SOLAR SYSTEM BUILT!' });
    });
    return () => cancel(id);
  }, [win, paused, after, cancel, onFinish, n]);

  /** The screen point of a lane's planet spot (for sparkles). */
  const screenPoint = useCallback((lane: number) => {
    const r = boxRef.current?.getBoundingClientRect();
    const p = slotPoint(L, lane);
    return r ? { x: r.left + p.x, y: r.top + p.y } : { x: 0, y: 0 };
  }, [L, boxRef]);

  const commit = useCallback((next: Board) => {
    boardRef.current = next;
    setBoard(next);
    const done = def.planets.filter(p => next.placed[p] !== undefined).length;
    api.setProgress(done, n);
    if (isDone(next, def)) {
      setHeld(null);
      setAsk(null);
      setBusy(true);
      setWin(true);
      sfx.fanfare();
      void say(n === 4 ? LINES.winInner : LINES.win);
      return true;
    }
    return false;
  }, [api, def, n]);

  /** After a placement in ask mode, the next lane to ask about. */
  const askNext = useCallback((b: Board) => {
    if (!def.ask) return;
    const s = stats.current;
    setAsk(nextAsk(def, b, rand, s.easy));
    s.easy = false;
  }, [def, rand]);

  const adapt = useCallback((firstTry: boolean) => {
    const s = stats.current;
    if (firstTry) {
      s.streak++; s.missStreak = 0;
      if (s.streak % 3 === 0 && s.heat < 2) { s.heat++; setHeat(s.heat); }
    } else {
      s.streak = 0; s.missStreak++;
      if (s.missStreak >= 2) { s.missStreak = 0; s.easy = true; if (s.heat > -1) { s.heat--; setHeat(s.heat); } }
    }
  }, []);

  /** Try a planet in a lane (in ask mode the lane is the asked one). */
  const tryPlace = useCallback((planet: PlanetId, lane: number) => {
    if (busy || win) return;
    setTried(true);
    const key = def.ask ? `lane:${lane}` : planet;
    const before = boardRef.current.misses[key] ?? 0;
    const res = attempt(boardRef.current, planet, lane, key);
    const s = stats.current;
    if (res.result === 'right') {
      s.score += pointsFor(before, 'right');
      if (before === 0) s.firstTry++;
      api.setScore(s.score);
      sfx.place();
      sfx.correct();
      api.celebrate(before === 0);
      const pt = screenPoint(lane);
      api.burst(pt.x, pt.y, planetById(planet).color);
      adapt(before === 0);
      setHeld(null);
      setOops(null);
      if (!commit(res.board)) {
        s.rights++;
        if (s.rights % 2 === 0 && !speaking.current) void say(pick(PRAISE));
        askNext(res.board);
      }
      return;
    }
    if (res.result === 'wrong') {
      sfx.wrong();
      setOops({ lane: def.ask ? null : lane, planet });
      after(500, () => setOops(null));
      void say(pick(RETRY));
      boardRef.current = res.board;
      setBoard(res.board);
      return;
    }
    // Second miss: show the answer, then move on without a first-try star.
    sfx.wrong();
    adapt(false);
    setBusy(true);
    setOops(null);
    const answerLane = correctLane(res.placedPlanet);
    setGlow(answerLane);
    setHeld(res.placedPlanet);
    void say(SHARED.watch, clueFor(res.placedPlanet));
    after(1600, () => {
      s.score += pointsFor(before, 'reveal');
      api.setScore(s.score);
      sfx.place();
      const pt = screenPoint(answerLane);
      api.burst(pt.x, pt.y, planetById(res.placedPlanet).color);
      setGlow(null);
      setHeld(null);
      setBusy(false);
      if (!commit(res.board)) askNext(res.board);
    });
  }, [busy, win, def.ask, api, screenPoint, adapt, commit, askNext, after]);

  /** Pick a planet up (in ask mode, picking IS the answer). */
  const choose = useCallback((planet: PlanetId, fromKeys = false) => {
    if (busy || win) return;
    poke();
    if (def.ask) {
      if (ask === null) return;
      if (fromKeys) { setHeld(planet); sfx.pop(); void say(NAME_LINE[planet]); return; }
      tryPlace(planet, ask);
      return;
    }
    if (held === planet && !fromKeys) { setHeld(null); return; }
    setHeld(planet);
    sfx.pop();
    const h = stats.current.heat;
    const clue = (def.clueOnPick && h < 2) || (level === 3 && h < 0);
    void say(clue ? clueFor(planet) : NAME_LINE[planet]);
  }, [busy, win, poke, def.ask, def.clueOnPick, ask, held, level, tryPlace]);

  // Dragging a planet from the tray (drawn 40 px above the finger). A tap without moving picks it up.
  const { drag, handlers } = useDrag((id, x, y, moved) => {
    const planet = id as PlanetId;
    if (!moved) { choose(planet); return; }
    if (busy || win) return;
    const r = boxRef.current?.getBoundingClientRect();
    const lane = r && x >= r.left - 48 && x <= r.right + 48 && y >= r.top - 48 && y <= r.bottom + 48 ? laneAt(L, x - r.left, y - r.top) : null;
    if (lane === null) { if (!def.ask) setHeld(planet); return; } // glides home, still in his hand
    if (def.ask) { if (ask !== null) tryPlace(planet, ask); return; }
    setHeld(planet);
    tryPlace(planet, lane);
  });

  const onTrayDown = (id: PlanetId) => (e: ReactPointerEvent<HTMLButtonElement>) => {
    setKbd(false);
    poke();
    if (busy || win) return;
    handlers(id).onPointerDown(e);
  };

  // Tapping a lane places the planet in hand. The lane is found by distance from the Sun (one band per lane).
  const onLanesDown = (e: ReactPointerEvent<HTMLDivElement>) => {
    setKbd(false);
    poke();
    if (busy || win || def.ask || !held) return;
    const r = e.currentTarget.getBoundingClientRect();
    const lane = laneAt(L, e.clientX - r.left, e.clientY - r.top);
    if (lane !== null) tryPlace(held, lane);
  };

  // "Show me": the planets glide to their lanes one by one, then go back to the tray.
  const showMe = () => {
    if (busy || win || tried) return;
    setShowMeUsed(true);
    setBusy(true);
    setHeld(null);
    void say(LINES.showMe);
    for (let i = 0; i <= n; i++) after(400 + i * 550, () => { setDemo(i); if (i < n) sfx.count(i); });
    after(400 + n * 550 + 1600, () => { setDemo(-1); setBusy(false); poke(); });
  };

  // Keyboard: ←/→ change the planet in hand, ↑/↓ choose a lane, Space/Enter place, 1..8 place in that lane.
  const cycle = (dir: number) => {
    setKbd(true);
    if (!unplaced.length) return;
    const i = held ? unplaced.indexOf(held) : -1;
    const next = i < 0 ? unplaced[0] : unplaced[(i + dir + unplaced.length) % unplaced.length];
    choose(next, true);
  };
  const keyPlace = (lane: number) => {
    setKbd(true);
    poke();
    if (def.ask) { if (held && ask !== null && unplaced.includes(held)) tryPlace(held, ask); return; }
    if (held && lane >= 0 && lane < n) tryPlace(held, lane);
  };
  const numberKeys: Record<string, () => void> = {};
  for (let k = 1; k <= 8; k++) {
    numberKeys[String(k)] = () => {
      setKbd(true);
      if (def.ask) { const p = unplaced[k - 1]; if (p && ask !== null) { poke(); tryPlace(p, ask); } return; }
      keyPlace(k - 1);
    };
  }
  useKeys({
    ArrowLeft: () => cycle(-1),
    ArrowRight: () => cycle(1),
    ArrowUp: () => { setKbd(true); setFocusLane(f => Math.max(0, f - 1)); },
    ArrowDown: () => { setKbd(true); setFocusLane(f => Math.min(n - 1, f + 1)); },
    Enter: () => keyPlace(focusLane),
    ' ': () => keyPlace(focusLane),
    ...numberKeys,
  }, !paused && !win);

  const dragging = drag?.moved ? (drag.id as PlanetId) : null;
  const placedEntries = Object.entries(board.placed) as [PlanetId, number][];
  const showMeVisible = def.showMe && !tried && !showMeUsed && !win;
  const ghostOpacity = heat >= 2 ? 0.18 : 0.45;
  const cx = (bw || 800) / 2;
  const cy = (bh || 400) / 2;
  const maxR = Math.min(cx, cy) - 16;

  return (
    <div className="relative h-full w-full flex flex-col overflow-hidden select-none" style={{ touchAction: 'none' }}>
      {/* The lanes */}
      <div ref={boxRef} className="relative flex-1 min-h-0" onPointerDown={onLanesDown}
        style={{ backgroundImage: 'radial-gradient(1.5px 1.5px at 20% 30%, #fff8, transparent), radial-gradient(1.5px 1.5px at 70% 20%, #fff6, transparent), radial-gradient(1.5px 1.5px at 85% 70%, #fff7, transparent), radial-gradient(1.5px 1.5px at 45% 80%, #fff5, transparent), radial-gradient(1.5px 1.5px at 60% 50%, #fff4, transparent)' }}>
        {bw > 0 && (
          <svg className="absolute inset-0 pointer-events-none" width={bw} height={bh} aria-hidden>
            <defs>
              <radialGradient id="ob-sun">
                <stop offset="0%" stopColor="#fff7c2" />
                <stop offset="55%" stopColor="#fbbf24" />
                <stop offset="100%" stopColor="#f97316" />
              </radialGradient>
            </defs>
            {!win && Array.from({ length: n }, (_, i) => {
              const isOops = oops?.lane === i;
              const isGlow = glow === i;
              const isAsk = ask === i;
              const isFocus = kbd && !def.ask && focusLane === i;
              const band = isOops ? 'rgba(252,211,77,0.45)' : isGlow ? 'rgba(52,211,153,0.5)' : isAsk ? 'rgba(125,211,252,0.35)'
                : idle && held ? 'rgba(255,255,255,0.16)' : i % 2 ? 'rgba(255,255,255,0.05)' : 'rgba(255,255,255,0.09)';
              return (
                <g key={i}>
                  <path d={lanePath(L, i)} fill="none" stroke={band} strokeWidth={L.band - 6} strokeLinecap="round"
                    style={{ transition: 'stroke 0.2s' }} />
                  <path d={lanePath(L, i)} fill="none" stroke={isFocus ? '#fde047' : 'rgba(255,255,255,0.3)'}
                    strokeWidth={isFocus ? 6 : 2} strokeDasharray={isFocus ? undefined : '6 10'} />
                  {isAsk && <path d={lanePath(L, i)} fill="none" stroke="#7dd3fc" strokeWidth={6} />}
                </g>
              );
            })}
            <circle cx={L.sun.x} cy={L.sun.y} r={L.sun.r * 1.12} fill="#fbbf24" opacity={0.18} />
            <circle cx={L.sun.x} cy={L.sun.y} r={L.sun.r} fill="url(#ob-sun)" />
            {def.numbers && !win && Array.from({ length: n }, (_, i) => {
              const p = badgePoint(L, i);
              return (
                <g key={`b${i}`}>
                  <circle cx={p.x} cy={p.y} r={20} fill="#1e1b4b" stroke="#a5b4fc" strokeWidth={3} />
                  <text x={p.x} y={p.y + 8} textAnchor="middle" fontSize={22} fontWeight={900} fill="#fff">{i + 1}</text>
                </g>
              );
            })}
            {def.ghosts && !win && def.planets.map(id => {
              const lane = correctLane(id);
              if (board.placed[id] !== undefined) return null;
              const p = slotPoint(L, lane);
              const r = laneSize(L, id) / 2;
              return <circle key={`g${id}`} cx={p.x} cy={p.y} r={r} fill={planetById(id).color} opacity={ghostOpacity}
                stroke="#fff" strokeWidth={2} strokeDasharray="5 6" />;
            })}
          </svg>
        )}

        {/* Planets on their lanes (and the "Show me" demo) */}
        {!win && bw > 0 && placedEntries.map(([id, lane]) => {
          const p = slotPoint(L, lane);
          const s = laneSize(L, id);
          return (
            <motion.div key={id} className="absolute pointer-events-none" style={{ left: p.x - s / 2, top: p.y - s / 2 }}
              initial={{ scale: 0.3, opacity: 0 }} animate={{ scale: 1, opacity: 1 }} transition={{ type: 'spring', stiffness: 400, damping: 18 }}>
              <Ball id={id} size={s} />
            </motion.div>
          );
        })}
        {demo >= 0 && bw > 0 && def.planets.slice(0, demo).map(id => {
          const p = slotPoint(L, correctLane(id));
          const s = laneSize(L, id);
          return (
            <motion.div key={`d${id}`} className="absolute pointer-events-none flex flex-col items-center" style={{ left: p.x - s / 2, top: p.y - s / 2, width: s }}
              initial={{ scale: 0, opacity: 0 }} animate={{ scale: 1, opacity: 0.95 }}>
              <Ball id={id} size={s} />
              <span className="mt-1 font-black text-base bg-slate-900/80 rounded-lg px-1.5 whitespace-nowrap">{planetById(id).name}</span>
            </motion.div>
          );
        })}

        {showMeVisible && (
          <motion.button type="button" onPointerDown={e => e.stopPropagation()} onClick={showMe} whileTap={{ scale: 0.94, y: 4 }}
            className="absolute right-3 top-3 min-h-16 rounded-3xl border-b-8 bg-sky-500 border-sky-700 px-5 font-black text-2xl text-white shadow-xl outline-none focus-visible:ring-4 focus-visible:ring-yellow-300">
            🔭 SHOW ME
          </motion.button>
        )}

        {/* The win: every planet circles the Sun at its own speed. */}
        <AnimatePresence>
          {win && bw > 0 && (
            <motion.div className="absolute inset-0 pointer-events-none" initial={{ opacity: 0 }} animate={{ opacity: 1 }}>
              {def.planets.map((id, i) => {
                const r = maxR * (0.28 + (0.72 * (i + 1)) / n);
                return <div key={`o${id}`} className="absolute rounded-full border-2 border-white/20" style={{ left: cx - r, top: cy - r, width: r * 2, height: r * 2 }} />;
              })}
              <div className="absolute rounded-full" style={{ left: cx - maxR * 0.2, top: cy - maxR * 0.2, width: maxR * 0.4, height: maxR * 0.4, background: 'radial-gradient(circle, #fff7c2, #fbbf24 55%, #f97316)', boxShadow: '0 0 40px #fbbf24' }} />
              {def.planets.map((id, i) => {
                const r = maxR * (0.28 + (0.72 * (i + 1)) / n);
                const s = Math.min(planetById(id).size * 0.55, (maxR * 0.72) / n);
                return (
                  <motion.div key={`p${id}`} className="absolute" style={{ left: cx - r, top: cy - r, width: r * 2, height: r * 2 }}
                    initial={{ rotate: i * 47 }} animate={reduced ? undefined : { rotate: i * 47 + 360 }}
                    transition={{ duration: ORBIT_SECONDS[i] / 2, repeat: Infinity, ease: 'linear' }}>
                    <div className="absolute" style={{ left: r - s / 2, top: -s / 2 }}><Ball id={id} size={s} /></div>
                  </motion.div>
                );
              })}
            </motion.div>
          )}
        </AnimatePresence>
      </div>

      {/* The tray */}
      <div className="shrink-0 flex flex-wrap justify-center gap-3 px-2 pt-1 pb-2 min-h-[104px]">
        <AnimatePresence>
          {unplaced.map((id, i) => {
            const p = planetById(id);
            const isHeld = held === id;
            const wobble = oops?.planet === id;
            const hint = idle && !held && i === 0;
            return (
              <motion.button key={id} type="button" layout
                onPointerDown={onTrayDown(id)} onPointerMove={handlers(id).onPointerMove} onPointerUp={handlers(id).onPointerUp}
                onPointerCancel={handlers(id).onPointerCancel}
                onClick={e => { if (e.detail === 0) choose(id); }}
                aria-label={p.name} aria-pressed={isHeld}
                initial={{ opacity: 0, y: 20 }}
                animate={{ opacity: dragging === id ? 0.3 : 1, y: isHeld ? -10 : 0, scale: isHeld ? 1.08 : hint && !reduced ? [1, 1.08, 1] : 1, x: wobble ? [0, -10, 10, -8, 8, 0] : 0 }}
                exit={{ opacity: 0, scale: 0.4 }}
                transition={hint ? { scale: { repeat: Infinity, duration: 1.2 } } : { duration: 0.25 }}
                className={`min-w-20 min-h-24 px-2 py-1 rounded-3xl border-4 border-b-8 flex flex-col items-center justify-end gap-1 font-black outline-none
                  ${isHeld ? 'bg-yellow-300/25 border-yellow-300' : wobble ? 'bg-amber-300/25 border-amber-300' : 'bg-white/10 border-white/20'}
                  ${kbd && isHeld ? 'ring-4 ring-yellow-300' : ''}`}>
                <span className="flex-1 flex items-center justify-center"><Ball id={id} size={Math.min(p.size, 64)} /></span>
                <span className="text-lg leading-none">{p.name}</span>
              </motion.button>
            );
          })}
        </AnimatePresence>
      </div>

      {/* The planet being dragged, 40 px above the finger (client coordinates; no ancestor is transformed) */}
      {dragging && drag && (
        <div className="fixed pointer-events-none z-10" style={{
          left: drag.x - planetById(dragging).size / 2,
          top: drag.y - DRAG_LIFT - planetById(dragging).size / 2,
        }}>
          <Ball id={dragging} size={planetById(dragging).size} />
        </div>
      )}
    </div>
  );
}

