'use client';

// 🦫 Beaver Bridge: fill the river gap with numbered logs (number bonds to 20) so each animal can walk home.
// Drag a log into the gap or just tap it; tap a laid log (or Backspace) to take it back. Number keys pick a
// log by its length (0 = ten), arrows + Space/Enter work too. Six rivers per round.
import { useCallback, useEffect, useRef, useState, type PointerEvent as ReactPointerEvent } from 'react';
import { AnimatePresence, animate, motion, type AnimationPlaybackControls } from 'framer-motion';
import { lineClip, say } from '@/lib/reading-quest/audio';
import { onSpeechChange } from '@/lib/audio-player';
import { numberName } from '@/lib/number-land/words';
import { sfx } from '@/lib/sfx';
import { LINES, PRAISE } from '@/lib/games/lines/bridge';
import {
  ANIMALS, HEAT_START, ROUND_RIVERS, adapt, bridgePoints, finish, generateRiver, judge, leftToFill, levelDef, shuffle,
  slotsLeft, starsFor, stockOf, type Heat, type River, type Stock,
} from '@/lib/games/bridge/logic';
import { LOG_H, ROW_H, TRAY_LOG_H, frameFor, gapBox, layoutTray, type Frame } from '@/lib/games/bridge/layout';
import type { GameProps } from '@/lib/games/types';
import { DRAG_LIFT, fitScale, seededRandom, useDrag, useIdleHint, useKeys, useReducedMotion, useStageSize } from '../hooks';
import { LogArt } from './Log';
import Scene from './Scene';
import { usePausableTimers } from './usePausableTimers';

type Phase = 'intro' | 'play' | 'busy' | 'cross' | 'done';
interface Placed { key: string; len: number; trayId: string }
interface Reject { key: string; len: number; at: number }

interface GameState {
  idx: number;
  river: River | null;
  animal: string;
  placed: Placed[];
  counts: Record<string, number | null>;
  phase: Phase;
  reject: Reject | null;
  /** The finished bridge as a sum, shown and spoken. */
  eq: number[] | null;
  home: string[];
  /** A tray log glowing while the answer is being shown. */
  glow: string | null;
  crossed: boolean;
  party: boolean;
}

interface Stats {
  rng: () => number;
  animals: string[];
  heat: Heat;
  misses: number;
  revealed: boolean;
  built: number;
  firstTry: number;
  score: number;
  lastGap: number;
  seq: number;
  finished: boolean;
}

const START: GameState = {
  idx: 0, river: null, animal: '', placed: [], counts: {}, phase: 'intro', reject: null, eq: null, home: [], glow: null, crossed: false, party: false,
};

type SayPart = Parameters<typeof say>[number];
const num = (n: number) => lineClip(numberName(n), 'word');
/** Speak without ever blocking or throwing (voice must never hold up play). */
const speak = (...parts: SayPart[]) => { say(...parts).catch(() => false); };
const total = (a: readonly number[]) => a.reduce((s, n) => s + n, 0);
const countsOf = (river: River) => Object.fromEntries(river.tray.map(t => [t.id, t.count]));
const stockNow = (g: GameState): Stock => stockOf((g.river?.tray ?? []).map(t => ({ len: t.len, count: g.counts[t.id] ?? 0 })));

/** Where things stand on the logical stage for a river. */
function spots(frame: Frame, river: River) {
  const gb = gapBox(frame, river.gap);
  const logTop = frame.deckY - 10;
  return {
    gb,
    logTop,
    animalX: Math.max(36, gb.left - 56),
    beaverX: Math.max(32, gb.left - 42),
    endX: gb.right + (frame.w - gb.right) / 2 - 20,
    houseX: frame.w - 50,
  };
}

export default function Game({ level, paused, api, onFinish }: GameProps) {
  const def = levelDef(level);
  const reduced = useReducedMotion();
  const { ref: rootRef, width, height } = useStageSize<HTMLDivElement>();
  const { after } = usePausableTimers(paused);
  const { idle, poke } = useIdleHint(6000, paused);

  const [g, setG] = useState<GameState>(START);
  const gRef = useRef<GameState>(START);
  const set = useCallback((fn: (s: GameState) => GameState) => { const next = fn(gRef.current); gRef.current = next; setG(next); }, []);
  const stats = useRef<Stats | null>(null);
  const pausedRef = useRef(paused);
  const speakingRef = useRef(false);
  const animBox = useRef<{ list: AnimationPlaybackControls[] }>({ list: [] });
  const animalRef = useRef<HTMLDivElement | null>(null);
  const hopRef = useRef<HTMLDivElement | null>(null);
  const bridgeRef = useRef<HTMLDivElement | null>(null);
  const beaverRef = useRef<HTMLDivElement | null>(null);
  const [focus, setFocus] = useState(0);
  const [kbd, setKbd] = useState(false);
  const [hot, setHot] = useState(false);

  const frame = frameFor(width, height);
  const scale = fitScale(width, height, frame.w, frame.h);
  const offX = (width - frame.w * scale) / 2;
  const offY = (height - frame.h * scale) / 2;

  // ---------- geometry for event handlers (read live, the stage may have been resized) ----------
  const geo = () => {
    const el = rootRef.current;
    if (!el) return null;
    const r = el.getBoundingClientRect();
    const f = frameFor(r.width, r.height);
    const sc = fitScale(r.width, r.height, f.w, f.h);
    return { f, sc, x0: r.left + (r.width - f.w * sc) / 2, y0: r.top + (r.height - f.h * sc) / 2 };
  };
  const toClient = (lx: number, ly: number) => {
    const q = geo();
    return q ? { x: q.x0 + lx * q.sc, y: q.y0 + ly * q.sc } : null;
  };
  /** Is a screen point over the river (where a dragged log may be dropped)? */
  const inRiver = (cx: number, cy: number) => {
    const q = geo();
    const river = gRef.current.river;
    if (!q || !river) return false;
    const lx = (cx - q.x0) / q.sc;
    const ly = (cy - q.y0) / q.sc;
    const gb = gapBox(q.f, river.gap);
    return lx >= gb.left - 70 && lx <= gb.right + 70 && ly >= q.f.deckY - 170 && ly <= q.f.riverBottom + 10;
  };
  const splash = (atUnits: number, len: number) => {
    const q = geo();
    const river = gRef.current.river;
    if (!q || !river) return;
    const gb = gapBox(q.f, river.gap);
    const c = toClient(gb.left + (atUnits + len / 2) * gb.unit, q.f.deckY + 6);
    if (c) api.burst(c.x, c.y, '#7dd3fc');
  };

  // ---------- speech ----------
  const instructionFor = (river: River, first: boolean): { text: string; full: () => void; auto: () => void } => {
    let text: string = first ? LINES.start : LINES.fill;
    if (def.pre) text = LINES.missing;
    else if (river.logs === 2) text = LINES.two;
    else if (river.logs === 3) text = LINES.three;
    const full = () => speak(text, LINES.gapIs, num(river.gap));
    const repeatsEveryTime = text !== LINES.fill;
    return { text, full, auto: repeatsEveryTime ? full : () => speak(LINES.gapIs, num(river.gap)) };
  };

  const eqClips = (eq: number[]): SayPart[] => {
    const parts: SayPart[] = [];
    eq.forEach((n, i) => { if (i) parts.push(LINES.and); parts.push(num(n)); });
    parts.push(LINES.make, num(total(eq)));
    return parts;
  };

  // ---------- the round ----------
  const startRiver = (idx: number) => {
    const S = stats.current;
    if (!S) return;
    const river = generateRiver(level, S.heat.heat, S.rng, { easy: S.heat.easyNext, avoid: S.lastGap });
    S.heat = { ...S.heat, easyNext: false };
    S.lastGap = river.gap;
    S.misses = 0;
    S.revealed = false;
    set(s => ({ ...s, idx, river, animal: S.animals[idx % S.animals.length], placed: [], counts: countsOf(river), phase: 'play', reject: null, eq: null, glow: null, crossed: false }));
    api.setProgress(idx, ROUND_RIVERS);
    const ins = instructionFor(river, idx === 0);
    api.setInstruction(ins.text, ins.full);
    after(450, ins.auto);
    setFocus(0);
    poke();
  };
  const startRef = useRef(startRiver);
  useEffect(() => { startRef.current = startRiver; });

  /** Lay a log at the end of the bridge (no checks). */
  const lay = (trayId: string, len: number) => {
    const S = stats.current;
    const s0 = gRef.current;
    if (!S || !s0.river) return;
    const at = total(s0.river.pre) + total(s0.placed.map(p => p.len));
    const key = `p${++S.seq}`;
    set(s => ({ ...s, placed: [...s.placed, { key, len, trayId }], counts: { ...s.counts, [trayId]: s.counts[trayId] === null ? null : (s.counts[trayId] ?? 1) - 1 } }));
    sfx.place();
    splash(at, len);
  };

  const endRound = () => {
    const S = stats.current;
    if (!S) return;
    set(s => ({ ...s, phase: 'done', party: true, eq: null }));
    api.setProgress(ROUND_RIVERS, ROUND_RIVERS);
    api.setInstruction(LINES.allHome);
    sfx.fanfare();
    speak(LINES.allHome);
    after(2800, () => {
      if (S.finished) return;
      S.finished = true;
      const stars = starsFor(S.firstTry);
      onFinish({ score: S.score, stars, headline: stars === 3 ? 'MASTER BUILDER!' : stars === 2 ? 'BRIDGE BUILT!' : 'ALL ANIMALS HOME!' });
    });
  };

  const arrive = () => {
    const S = stats.current;
    if (!S) return;
    animBox.current.list = [];
    sfx.pop();
    set(s => ({ ...s, home: [...s.home, s.animal], crossed: true }));
    api.setProgress(S.built, ROUND_RIVERS);
    if (S.built >= ROUND_RIVERS) after(500, endRound);
    else after(650, () => startRef.current(gRef.current.idx + 1));
  };

  const cross = () => {
    const s0 = gRef.current;
    const q = geo();
    const el = animalRef.current;
    const hop = hopRef.current;
    if (!s0.river || !q || !el || !hop) { arrive(); return; }
    const p = spots(q.f, s0.river);
    const dx = p.endX - p.animalX;
    const dur = 1.5 + s0.river.gap * 0.06;
    const list: AnimationPlaybackControls[] = [animate(el, { x: [0, dx] }, { duration: dur, ease: 'linear' })];
    if (!reduced) {
      const hops = Math.max(3, Math.round(dur / 0.3));
      list.push(animate(hop, { y: [0, -16, 0] }, { duration: dur / hops, repeat: hops - 1, ease: 'easeOut' }));
    }
    if (pausedRef.current) list.forEach(a => a.pause());
    animBox.current.list = list;
    // A rising note as the animal steps onto each log.
    let off = 0;
    (s0.eq ?? []).forEach((len, i) => {
      const lx = p.gb.left + (off + 0.3) * p.gb.unit;
      off += len;
      after(Math.max(0, ((lx - p.animalX) / dx) * dur * 1000), () => sfx.count(i + 1));
    });
    after(dur * 1000 + 60, arrive);
  };

  const built = () => {
    const S = stats.current;
    const s0 = gRef.current;
    if (!S || !s0.river) return;
    const firstTry = S.misses === 0;
    S.built += 1;
    if (firstTry) S.firstTry += 1;
    S.score += bridgePoints(firstTry);
    S.heat = adapt(S.heat, firstTry ? 'first' : S.revealed ? 'shown' : 'helped');
    api.setScore(S.score);
    api.celebrate(firstTry);
    const eq = [...s0.river.pre, ...s0.placed.map(p => p.len)];
    set(s => ({ ...s, phase: 'cross', eq, glow: null, reject: null }));
    const river = s0.river;
    after(220, () => {
      sfx.thud();
      if (bridgeRef.current) animate(bridgeRef.current, { y: [0, 8, -2, 0] }, { duration: 0.35 });
    });
    after(420, () => {
      sfx.correct();
      const q = geo();
      if (q) {
        const p = spots(q.f, river);
        const c = toClient((p.gb.left + p.gb.right) / 2, q.f.deckY - 20);
        if (c) api.burst(c.x, c.y);
        const b = toClient(p.beaverX, q.f.deckY + 70);
        if (b) api.burst(b.x, b.y, '#7dd3fc');
      }
      sfx.bounce();
      after(170, () => sfx.bounce());
      if (beaverRef.current) animate(beaverRef.current, { rotate: [0, -22, 18, -10, 0], y: [0, -14, 0, -5, 0] }, { duration: 0.65 });
    });
    const parts: SayPart[] = [];
    if (S.built % 2 === 1 && !speakingRef.current) parts.push(PRAISE[Math.floor(S.built / 2) % PRAISE.length]);
    if (eq.length >= 2) parts.push(...eqClips(eq));
    else parts.push(LINES.ready);
    after(450, () => speak(...parts));
    after(1150, cross);
  };

  /** Second miss: show the answer, one log at a time, then carry on (no first-try point). */
  const reveal = () => {
    const S = stats.current;
    const s0 = gRef.current;
    const river = s0.river;
    if (!S || !river) return;
    S.revealed = true;
    const lens = s0.placed.map(p => p.len);
    let sol = finish(leftToFill(river, lens), slotsLeft(river, lens), stockNow(s0));
    if (!sol) {
      // Never expected (a log that leads nowhere is never accepted), but never get stuck: start the bridge again.
      set(s => ({ ...s, placed: [], counts: countsOf(river) }));
      sol = river.solution;
    }
    set(s => ({ ...s, phase: 'busy', reject: null }));
    sol.forEach((len, i) => {
      const id = river.tray.find(t => t.len === len)?.id;
      if (!id) return;
      after(i * 950, () => set(s => ({ ...s, glow: id })));
      after(i * 950 + 560, () => { lay(id, len); set(s => ({ ...s, glow: null })); });
    });
    after(sol.length * 950 + 250, built);
  };

  const place = (trayId: string) => {
    const S = stats.current;
    const s0 = gRef.current;
    const river = s0.river;
    if (!S || !river || pausedRef.current || s0.phase !== 'play') return;
    const t = river.tray.find(x => x.id === trayId);
    if (!t || s0.counts[trayId] === 0) return;
    poke();
    const lens = s0.placed.map(p => p.len);
    const v = judge(river, lens, stockNow(s0), t.len);
    if (v.kind === 'fits' || v.kind === 'partial') {
      lay(trayId, t.len);
      if (v.kind === 'fits') built();
      else if (def.sayLeft) speak(LINES.stillNeed, num(leftToFill(river, [...lens, t.len])));
      return;
    }
    // A miss: the log is laid where it would go, wobbles, and slides back to the dock.
    S.misses += 1;
    sfx.wrong();
    after(120, () => sfx.bounce());
    const at = total(river.pre) + total(lens);
    set(s => ({ ...s, phase: 'busy', reject: { key: `r${++S.seq}`, len: t.len, at } }));
    const line = v.kind === 'tooLong' ? LINES.tooLong
      : v.kind === 'tooShort' ? LINES.tooShort
        : v.kind === 'tooFew' ? (river.logs === 3 ? LINES.three : LINES.two)
          : LINES.stuck;
    if (S.misses >= 2) {
      speak(line, LINES.watch);
      after(1300, () => { set(s => ({ ...s, reject: null })); after(500, reveal); });
    } else {
      speak(line);
      after(1150, () => set(s => ({ ...s, reject: null, phase: s.phase === 'busy' ? 'play' : s.phase })));
    }
  };

  const remove = (key?: string) => {
    const s0 = gRef.current;
    if (pausedRef.current || s0.phase !== 'play' || !s0.placed.length) return;
    const p = key ? s0.placed.find(x => x.key === key) : s0.placed[s0.placed.length - 1];
    if (!p) return;
    poke();
    sfx.pop();
    set(s => ({ ...s, placed: s.placed.filter(x => x.key !== p.key), counts: { ...s.counts, [p.trayId]: s.counts[p.trayId] === null ? null : (s.counts[p.trayId] ?? 0) + 1 } }));
  };

  // ---------- lifecycle ----------
  useEffect(() => {
    const rng = seededRandom(Date.now());
    stats.current = {
      rng, animals: shuffle(ANIMALS, rng), heat: { heat: HEAT_START, streak: 0, easyNext: false },
      misses: 0, revealed: false, built: 0, firstTry: 0, score: 0, lastGap: 0, seq: 0, finished: false,
    };
    after(350, () => {
      api.setScore(0);
      api.setProgress(0, ROUND_RIVERS);
      startRef.current(0);
    });
  }, [after, api]);

  useEffect(() => {
    pausedRef.current = paused;
    animBox.current.list.forEach(a => (paused ? a.pause() : a.play()));
  }, [paused]);

  useEffect(() => {
    const box = animBox.current;
    const off = onSpeechChange(v => { speakingRef.current = v; });
    return () => { off(); box.list.forEach(a => a.stop()); box.list = []; };
  }, []);

  // ---------- input ----------
  const { drag, handlers } = useDrag((id, x, y, moved) => {
    setHot(false);
    if (!moved || inRiver(x, y)) place(id);
  });

  const trayHandlers = (id: string) => {
    const h = handlers(id);
    return {
      ...h,
      onPointerDown: (e: ReactPointerEvent<Element>) => {
        if (gRef.current.phase !== 'play' || pausedRef.current) return;
        poke();
        sfx.pop();
        h.onPointerDown(e);
      },
      onPointerMove: (e: ReactPointerEvent<Element>) => {
        h.onPointerMove(e);
        if (drag) setHot(inRiver(e.clientX, e.clientY - DRAG_LIFT));
      },
    };
  };

  const tray = g.river?.tray ?? [];
  const moveFocus = (d: number) => {
    if (!tray.length) return;
    setKbd(true);
    poke();
    const n = tray.length;
    let i = Math.min(focus, n - 1);
    for (let k = 0; k < n; k++) {
      i = (i + d + n) % n;
      if (g.counts[tray[i].id] !== 0) break;
    }
    setFocus(i);
  };
  const activate = () => {
    const t = tray[Math.min(focus, tray.length - 1)];
    if (!t) return;
    if (!kbd) { setKbd(true); poke(); return; }
    place(t.id);
  };
  const byLength = (len: number) => {
    const i = tray.findIndex(t => t.len === len && g.counts[t.id] !== 0);
    if (i < 0) { sfx.bounce(); return; }
    setFocus(i);
    place(tray[i].id);
  };
  const keyMap: Record<string, () => void> = {
    ArrowLeft: () => moveFocus(-1), ArrowUp: () => moveFocus(-1), ArrowRight: () => moveFocus(1), ArrowDown: () => moveFocus(1),
    ' ': activate, Enter: activate, Backspace: () => remove(),
  };
  for (let n = 0; n <= 9; n++) keyMap[String(n)] = () => byLength(n === 0 ? 10 : n);
  useKeys(keyMap, !paused);

  // ---------- render ----------
  const river = g.river;
  const pos = river ? spots(frame, river) : null;
  const trayLayout = river ? layoutTray(frame, river.tray, gapBox(frame, river.gap).unit) : null;
  const placedLens = g.placed.map(p => p.len);
  const rem = river ? leftToFill(river, placedLens) : 0;
  const filled = river ? river.gap - rem : 0;
  const hintLen = idle && g.phase === 'play' && river ? finish(rem, slotsLeft(river, placedLens), stockNow(g))?.[0] ?? null : null;
  const dragLog = drag?.moved && river ? river.tray.find(t => t.id === drag.id) ?? null : null;

  return (
    <div ref={rootRef} className="relative h-full w-full overflow-hidden select-none" style={{ touchAction: 'none' }}
      onPointerDown={() => setKbd(false)}>
      {river && pos && trayLayout && width > 0 && (
        <div className="absolute" style={{ left: offX, top: offY, width: frame.w, height: frame.h, transform: `scale(${scale})`, transformOrigin: '0 0' }}>
          <Scene frame={frame} gapLeft={pos.gb.left} gapRight={pos.gb.right} reduced={reduced} />

          {/* home and the animals that made it */}
          <span className="absolute leading-none pointer-events-none" style={{ left: pos.houseX - 36, top: frame.deckY - 74, fontSize: 68 }} aria-hidden>🏠</span>
          {g.home.map((a, i) => (
            <motion.span key={`${a}-${i}`} className="absolute leading-none pointer-events-none" aria-hidden
              style={{ left: frame.w - 142 - i * 50, top: frame.deckY - 108, fontSize: 44 }}
              initial={{ scale: 0, y: 20 }}
              animate={g.party && !reduced ? { scale: 1, y: [0, -26, 0] } : { scale: 1, y: 0 }}
              transition={g.party ? { duration: 0.5, repeat: 3, delay: i * 0.08 } : { type: 'spring', stiffness: 400, damping: 14 }}>
              <span className="inline-block" style={{ transform: 'scaleX(-1)' }}>{a}</span>
            </motion.span>
          ))}

          {/* the gap's number on a sign in the water, with one peg per log when the count matters */}
          <div className="absolute flex flex-col items-center pointer-events-none" style={{ left: (pos.gb.left + pos.gb.right) / 2 - 60, width: 120, top: frame.deckY + 52 }}>
            <div className="rounded-2xl border-4 px-4 pt-0.5 pb-1 flex flex-col items-center shadow-lg" style={{ background: '#fde68a', borderColor: '#92400e' }}>
              <span className="font-black leading-none" style={{ fontSize: 56, color: '#78350f' }}>{river.gap}</span>
              {river.logs !== null && (
                <span className="flex gap-1.5 pb-1" aria-label={`${river.logs} logs`}>
                  {Array.from({ length: river.logs }, (_, i) => (
                    <span key={i} className="w-5 h-3 rounded-full border-2" style={{ borderColor: '#92400e', background: i < g.placed.length ? '#b45309' : 'transparent' }} />
                  ))}
                </span>
              )}
            </div>
          </div>

          {/* the beaver, ready to slap its tail */}
          <div ref={beaverRef} className="absolute leading-none pointer-events-none" style={{ left: pos.beaverX - 32, top: frame.deckY + 40, fontSize: 60 }} aria-hidden>🦫</div>

          {/* ruler cells */}
          {def.cells && Array.from({ length: river.gap }, (_, i) => (
            <div key={`c${g.idx}-${i}`} className="absolute rounded-lg border-[3px] border-dashed pointer-events-none"
              style={{ left: pos.gb.left + i * pos.gb.unit + 2, top: pos.logTop + 2, width: pos.gb.unit - 4, height: LOG_H - 4, borderColor: 'rgba(255,255,255,0.75)', background: 'rgba(255,255,255,0.12)' }} />
          ))}
          {!def.cells && (
            <div className="absolute rounded-xl border-[3px] border-dashed pointer-events-none"
              style={{ left: pos.gb.left + 2, top: pos.logTop + 2, width: pos.gb.right - pos.gb.left - 4, height: LOG_H - 4, borderColor: 'rgba(255,255,255,0.75)', background: 'rgba(255,255,255,0.12)' }} />
          )}

          {/* drop highlight and ghost while dragging */}
          {dragLog && (
            <div className="absolute rounded-xl pointer-events-none" style={{ left: pos.gb.left - 6, top: pos.logTop - 8, width: pos.gb.right - pos.gb.left + 12, height: LOG_H + 16, boxShadow: hot ? '0 0 0 5px #fde047' : '0 0 0 4px rgba(255,255,255,0.6)' }} />
          )}
          {dragLog && hot && (
            <div className="absolute rounded-[14px] border-4 border-dashed pointer-events-none"
              style={{ left: pos.gb.left + filled * pos.gb.unit, top: pos.logTop, width: dragLog.len * pos.gb.unit, height: LOG_H, borderColor: '#fef9c3', background: 'rgba(254,249,195,0.35)' }} />
          )}

          {/* the bridge */}
          <div ref={bridgeRef} className="absolute inset-0 pointer-events-none">
            {river.pre.map((len, i) => (
              <div key={`pre${g.idx}-${i}`} className="absolute" style={{ left: pos.gb.left + total(river.pre.slice(0, i)) * pos.gb.unit, top: pos.logTop }}>
                <LogArt len={len} width={len * pos.gb.unit} height={LOG_H} notches={def.cells} pinned />
              </div>
            ))}
            <AnimatePresence>
              {g.placed.map((p, i) => {
                const x = pos.gb.left + (total(river.pre) + total(placedLens.slice(0, i))) * pos.gb.unit;
                return (
                  <motion.button key={p.key} type="button" tabIndex={-1} aria-label={`Take back log ${p.len}`}
                    className="absolute pointer-events-auto outline-none"
                    style={{ left: 0, top: pos.logTop - 8, paddingTop: 8, paddingBottom: 8 }}
                    initial={{ x, y: -70, opacity: 0 }}
                    animate={{ x, y: 0, opacity: 1 }}
                    exit={{ y: -60, opacity: 0, transition: { duration: 0.25 } }}
                    transition={{ type: 'spring', stiffness: 520, damping: 26 }}
                    onClick={() => remove(p.key)}>
                    <LogArt len={p.len} width={p.len * pos.gb.unit} height={LOG_H} notches={def.cells} />
                  </motion.button>
                );
              })}
              {g.reject && (
                <motion.div key={g.reject.key} className="absolute pointer-events-none rounded-[14px]"
                  style={{ left: pos.gb.left + g.reject.at * pos.gb.unit, top: pos.logTop, boxShadow: '0 0 0 5px #fcd34d, 0 0 24px 6px rgba(252,211,77,0.8)' }}
                  initial={{ y: -70, opacity: 0 }}
                  animate={{ y: 0, opacity: 1, x: [0, -10, 10, -8, 8, 0] }}
                  exit={{ y: 160, opacity: 0, transition: { duration: 0.45 } }}
                  transition={{ duration: 0.5 }}>
                  <LogArt len={g.reject.len} width={g.reject.len * pos.gb.unit} height={LOG_H} notches={def.cells} />
                </motion.div>
              )}
            </AnimatePresence>
          </div>

          {/* what is still open */}
          <AnimatePresence>
            {rem > 0 && (g.phase === 'play' || g.phase === 'busy') && (
              <motion.div key={`left${g.idx}-${rem}`} className="absolute flex flex-col items-center pointer-events-none"
                style={{ left: pos.gb.left + (filled + rem / 2) * pos.gb.unit - 40, width: 80, top: pos.logTop - 74 }}
                initial={{ scale: 0.4, opacity: 0 }} animate={{ scale: 1, opacity: 1 }} exit={{ scale: 0.4, opacity: 0, transition: { duration: 0.15 } }}
                transition={{ type: 'spring', stiffness: 500, damping: 18 }}>
                <span className="rounded-2xl px-3 font-black leading-tight shadow-lg border-4"
                  style={{ fontSize: 40, background: g.reject ? '#fde68a' : '#ffffff', borderColor: g.reject ? '#f59e0b' : '#e2e8f0', color: '#1e293b' }}>
                  {def.showLeft ? rem : '?'}
                </span>
                <span className="w-0 h-0 border-x-[10px] border-x-transparent border-t-[12px]" style={{ borderTopColor: g.reject ? '#f59e0b' : '#e2e8f0' }} />
              </motion.div>
            )}
          </AnimatePresence>

          {/* the finished sum */}
          <AnimatePresence>
            {g.eq && (
              <motion.div key={`eq${g.idx}`} className="absolute flex justify-center pointer-events-none" style={{ left: 0, right: 0, top: 16 }}
                initial={{ scale: 0.3, opacity: 0, y: 30 }} animate={{ scale: 1, opacity: 1, y: 0 }} exit={{ opacity: 0, y: -20 }}
                transition={{ type: 'spring', stiffness: 420, damping: 16 }}>
                <span className="rounded-3xl bg-white/95 border-4 border-emerald-400 shadow-xl px-6 py-1 font-black text-slate-800 leading-tight" style={{ fontSize: 50 }}>
                  {g.eq.join(' + ')} = <span className="text-emerald-600">{total(g.eq)}</span>
                </span>
              </motion.div>
            )}
          </AnimatePresence>

          {/* the animal waiting to cross */}
          {!g.crossed && g.animal && (
            <div key={`animal${g.idx}`} ref={animalRef} className="absolute pointer-events-none" style={{ left: pos.animalX - 34, top: pos.logTop + 6 - 68 }} aria-hidden>
              <motion.div initial={{ scale: 0, y: -40 }} animate={{ scale: 1, y: 0 }} transition={{ type: 'spring', stiffness: 380, damping: 14 }}>
                <div ref={hopRef} className="leading-none" style={{ fontSize: 64 }}>
                  <span className="inline-block" style={{ transform: 'scaleX(-1)' }}>{g.animal}</span>
                </div>
              </motion.div>
            </div>
          )}

          {/* the log tray */}
          {trayLayout.spots.map((s, i) => {
            const gone = g.counts[s.id] === 0;
            const lifted = drag?.moved && drag.id === s.id;
            const glowing = g.glow === s.id;
            const hinted = hintLen === s.len && !gone;
            const focused = kbd && focus === i;
            return (
              <motion.button key={`${g.idx}-${s.id}`} type="button" tabIndex={-1} aria-label={`Log ${s.len}`} disabled={gone}
                className="absolute flex items-center justify-center rounded-2xl outline-none"
                style={{
                  left: s.x, top: s.y, width: s.hit, height: ROW_H - 8, touchAction: 'none', cursor: gone ? 'default' : 'grab',
                  boxShadow: focused ? '0 0 0 5px #fde047' : glowing ? '0 0 0 5px #34d399, 0 0 26px 8px rgba(52,211,153,0.7)' : undefined,
                  background: focused || glowing ? 'rgba(255,255,255,0.25)' : undefined,
                }}
                initial={{ y: 30, opacity: 0 }}
                animate={hinted && !reduced ? { y: 0, opacity: 1, scale: [1, 1.1, 1] } : { y: 0, opacity: 1, scale: glowing ? 1.12 : 1 }}
                transition={hinted && !reduced ? { scale: { duration: 1.1, repeat: Infinity }, default: { delay: i * 0.04 } } : { delay: g.phase === 'play' ? 0 : i * 0.04, type: 'spring', stiffness: 400, damping: 20 }}
                whileTap={gone ? undefined : { scale: 0.94, y: 4 }}
                {...(gone ? {} : trayHandlers(s.id))}>
                {gone ? (
                  <div className="rounded-[14px] border-4 border-dashed" style={{ width: s.vis, height: TRAY_LOG_H, borderColor: 'rgba(120,53,15,0.35)' }} />
                ) : (
                  <div style={{ opacity: lifted ? 0.3 : 1 }}>
                    <LogArt len={s.len} width={s.vis} height={TRAY_LOG_H} notches={def.cells} />
                  </div>
                )}
              </motion.button>
            );
          })}
        </div>
      )}

      {/* the log being dragged, 40 px above the finger */}
      {dragLog && pos && (
        <div className="fixed pointer-events-none z-[90]" style={{
          left: (drag?.x ?? 0) - (dragLog.len * pos.gb.unit * scale) / 2,
          top: (drag?.y ?? 0) - DRAG_LIFT - (LOG_H * scale) / 2,
          filter: 'drop-shadow(0 10px 10px rgba(0,0,0,0.35))',
        }}>
          <LogArt len={dragLog.len} width={dragLog.len * pos.gb.unit * scale} height={LOG_H * scale} notches={def.cells} />
        </div>
      )}
    </div>
  );
}
