'use client';

// 🍕 Pizza Pals: hungry friends hand over an order ticket (dots, numerals, words, then sums). He adds
// toppings by tapping or dragging from the bins, takes extras off by tapping them, and rings the bell.
// Right: the pizza is boxed, the friend munches and pays. Wrong: the friend points at the ticket line that
// is off; a second wrong bell shows the answer. Five friends per round.
import { useCallback, useEffect, useMemo, useReducer, useRef, useState, type PointerEvent as ReactPointerEvent } from 'react';
import { createPortal } from 'react-dom';
import { AnimatePresence, motion } from 'framer-motion';
import { say } from '@/lib/reading-quest/audio';
import { sfx } from '@/lib/sfx';
import { LINES } from '@/lib/games/lines/pizza';
import type { GameProps } from '@/lib/games/types';
import { CUSTOMERS_PER_ROUND, MAX_PIECES, levelSpec, orderTotal, randomSeed } from '@/lib/games/pizza/orders';
import { checkOrder, countOf, fixSteps, nearestFreeSlot, nearestPiece, type FixStep, type Issue } from '@/lib/games/pizza/pizza';
import { initPizza, pizzaReducer, ringOutcome, roundStars, type PizzaAction, type PizzaState } from '@/lib/games/pizza/game';
import { FRIENDS, TOPPING, type ToppingId } from '@/lib/games/pizza/toppings';
import { DRAG_LIFT, fitScale, useGameLoop, useIdleHint, useKeys, useReducedMotion, useStageSize } from '../hooks';
import { usePausableTimers } from './usePausableTimers';
import { REACTIONS, amountParts, greetingParts, hintParts, lineParts, numberClip, orderParts, type Part } from './speech';
import Pizza, { type ServeAnim } from './Pizza';
import Ticket from './Ticket';
import Customer, { type Mood } from './Customer';
import Bins, { type BinHandlers } from './Bins';

const LANDSCAPE = { w: 1000, h: 625 };
const PORTRAIT = { w: 600, h: 1030 };

/** The next useful thing, pulsed after 6 s idle. */
type HintTarget = { kind: 'bell' } | { kind: 'pieces' | 'bin'; topping: ToppingId } | { kind: 'line'; line: number };

/** The bell: two bright notes, like a shop counter bell. */
function ding() {
  sfx.noteAt(1760, 0, 0.6);
  sfx.noteAt(2637, 0.015, 0.45);
}

export default function Game({ level, paused, api, onFinish }: GameProps) {
  const [s, dispatch] = useReducer(pizzaReducer, level, lv => initPizza(lv, randomSeed()));
  const spec = levelSpec(level);
  const reduced = useReducedMotion();
  const timers = usePausableTimers(paused);
  const { ref: stageRef, width, height } = useStageSize<HTMLDivElement>();
  const portrait = height > width * 1.1;
  const box = portrait ? PORTRAIT : LANDSCAPE;
  const scale = fitScale(width, height, box.w, box.h);

  const [mood, setMood] = useState<Mood>(null);
  const [anim, setAnim] = useState<ServeAnim>('idle');
  const [deliver, setDeliver] = useState({ x: -560, y: 0 });
  const [coinDrops, setCoinDrops] = useState<number[]>([]);
  const [bellKey, setBellKey] = useState(0);
  const [tapKey, setTapKey] = useState(0);
  const [bump, setBump] = useState({ i: -1, n: 0 });
  const [touched, setTouched] = useState(false);
  const [kb, setKb] = useState(false);
  const [focus, setFocus] = useState(0);
  const [closed, setClosed] = useState(false);
  const [drag, setDrag] = useState<ToppingId | null>(null);
  const [dropHot, setDropHot] = useState(false);

  const sRef = useRef(s);
  const pausedRef = useRef(paused);
  const scaleRef = useRef(scale);
  const finished = useRef(false);
  const pizzaRef = useRef<HTMLDivElement | null>(null);
  const custRef = useRef<HTMLDivElement | null>(null);
  const patienceBar = useRef<HTMLDivElement | null>(null);
  const patienceLeft = useRef(1);
  const patienceTotal = useRef(20);
  const sleepy = useRef(false);
  const moodTimer = useRef<number | null>(null);
  const coinSeq = useRef(0);
  const dragRef = useRef<{ i: number; pointer: number; sx: number; sy: number; moved: boolean } | null>(null);
  const dragPos = useRef({ x: 0, y: 0 });
  const hotRef = useRef(false);
  const previewEl = useRef<HTMLDivElement | null>(null);
  useEffect(() => { sRef.current = s; });
  useEffect(() => { pausedRef.current = paused; }, [paused]);
  useEffect(() => { scaleRef.current = scale; }, [scale]);

  const { idle, poke } = useIdleHint(6000, paused || s.phase !== 'cook');

  // ---------- helpers ----------

  /** Speak, unless the game is paused (then stay quiet; nothing waits on it). */
  const speakNow = useCallback((...parts: Part[]) => (pausedRef.current ? Promise.resolve(false) : say(...parts)), []);
  /** Wait for speech to end, but never longer than ms (voice never blocks play). */
  const speakThen = useCallback((ms: number, ...parts: Part[]) => Promise.race([speakNow(...parts), timers.wait(ms)]), [speakNow, timers]);

  /** Apply an action now and remember the result at once, so quick taps never read a stale pizza. */
  const act = useCallback((a: PizzaAction) => {
    const next = pizzaReducer(sRef.current, a);
    sRef.current = next;
    dispatch(a);
    return next;
  }, []);

  const flash = useCallback((m: Mood, ms = 1000) => {
    setMood(m);
    if (moodTimer.current !== null) timers.cancel(moodTimer.current);
    moodTimer.current = timers.after(ms, () => { moodTimer.current = null; setMood(sleepy.current ? 'yawn' : null); });
  }, [timers]);

  const finish = (st: PizzaState) => {
    if (finished.current) return;
    finished.current = true;
    const stars = roundStars(st.firstTry);
    onFinish({ score: st.coins, stars, headline: stars === 3 ? 'PIZZA CHAMP!' : stars === 2 ? 'YUMMY WORK!' : 'ALL FED!' });
  };

  const dropCoin = () => {
    const id = ++coinSeq.current;
    setCoinDrops(list => [...list, id]);
    sfx.place();
    timers.after(700, () => setCoinDrops(list => list.filter(x => x !== id)));
  };

  // ---------- HUD ----------

  useEffect(() => {
    api.setScore(s.coins);
    api.setProgress(s.served, CUSTOMERS_PER_ROUND);
  }, [api, s.coins, s.served]);

  // ---------- a new friend walks in ----------

  const order = s.order;
  const idx = s.idx;
  const flavor = s.flavor;
  useEffect(() => {
    const repeat = () => void say(...orderParts(order, level), ...(spec.speakOrder ? [] : [LINES.tapTicket]));
    api.setInstruction(spec.speakOrder ? LINES.cook : LINES.readCook, repeat);
    const parts: Part[] = [...greetingParts(idx, flavor), ...orderParts(order, level)];
    if (idx === 0 && !spec.speakOrder) parts.push(LINES.tapTicket);
    if (idx === 0) parts.push(LINES.ringBell);
    patienceLeft.current = 1;
    patienceTotal.current = 10 + 2.5 * orderTotal(order);
    sleepy.current = false;
    poke();
    const id = timers.after(idx === 0 ? 450 : 650, () => void speakNow(...parts));
    return () => timers.cancel(id);
  }, [order, idx, flavor, level, spec, api, timers, speakNow, poke]);

  // Level 5: the patience bar drains while cooking (it only decides a bonus coin; nobody ever leaves).
  useGameLoop(dt => {
    if (patienceLeft.current <= 0) return;
    patienceLeft.current = Math.max(0, patienceLeft.current - dt / patienceTotal.current);
    const bar = patienceBar.current;
    if (bar) {
      bar.style.transform = `scaleX(${patienceLeft.current})`;
      bar.style.backgroundColor = patienceLeft.current < 0.25 ? '#fcd34d' : '#a3e635';
    }
    if (patienceLeft.current === 0) { sleepy.current = true; setMood('yawn'); }
  }, paused || !spec.patience || s.phase !== 'cook');

  // ---------- serving, hints and "watch this" ----------

  const serveFlow = async (firstTry: boolean, next: PizzaState) => {
    sfx.correct();
    api.celebrate(firstTry);
    const r = pizzaRef.current?.getBoundingClientRect();
    const c = custRef.current?.getBoundingClientRect();
    if (r) api.burst(r.left + r.width / 2, r.top + r.height / 2);
    if (r && c) {
      const k = scaleRef.current || 1;
      setDeliver({ x: (c.left + c.width / 2 - (r.left + r.width / 2)) / k, y: (c.top + c.height / 2 - (r.top + r.height / 2)) / k });
    }
    if (moodTimer.current !== null) { timers.cancel(moodTimer.current); moodTimer.current = null; }
    setMood('love');
    setAnim('box');
    await timers.wait(750);
    sfx.whoosh();
    setAnim('deliver');
    await timers.wait(520);
    setAnim('eat');
    setMood('nom');
    for (let k = 0; k < next.lastGain; k++) timers.after(120 + k * 220, dropCoin);
    if (next.served >= CUSTOMERS_PER_ROUND) {
      await timers.wait(1000);
      setClosed(true);
      await speakThen(3500, LINES.closed);
      await timers.wait(600);
      finish(next);
      return;
    }
    // A happy line every second friend (praise is never spoken every time).
    if (next.served % 2 === 1) await speakThen(2800, REACTIONS[(next.flavor + (next.served >> 1)) % REACTIONS.length]);
    else await timers.wait(1100);
    await timers.wait(250);
    setAnim('leave');
    await timers.wait(450);
    sleepy.current = false;
    setMood(null);
    act({ type: 'next' });
    setAnim('idle');
  };

  const missFlow = (issue: Issue) => {
    sfx.wrong();
    flash('think', 1800);
    const h = hintParts(issue);
    api.setInstruction(h.text, () => void say(...h.parts));
    timers.after(200, () => void speakNow(...h.parts));
  };

  const revealFlow = async (issue: Issue, steps: FixStep[]) => {
    sfx.wrong();
    flash('think', 1800);
    api.setInstruction(LINES.watch, () => void say(LINES.watch));
    await speakThen(1600, LINES.watch);
    await timers.wait(250);
    for (let i = 0; i < steps.length; i++) {
      const st = steps[i];
      if (st.type === 'add') { act({ type: 'add', topping: st.topping, auto: true }); sfx.count(Math.min(i, 9)); }
      else { act({ type: 'remove', id: st.id, auto: true }); sfx.pop(); }
      await timers.wait(450);
    }
    if (issue.kind !== 'extra') await speakThen(2400, ...amountParts(issue.topping, issue.want));
    else await timers.wait(300);
    const next = act({ type: 'revealDone' });
    if (next.phase === 'serve') void serveFlow(false, next);
  };

  // ---------- what he does ----------

  const add = (topping: ToppingId, slot?: number | null) => {
    const cur = sRef.current;
    if (cur.phase !== 'cook') return;
    poke();
    setTouched(true);
    if (cur.pieces.length >= MAX_PIECES) {
      sfx.thud();
      flash('eek');
      void speakNow(LINES.full);
      return;
    }
    const next = act({ type: 'add', topping, slot });
    const have = countOf(next.pieces, topping);
    sfx.count(Math.min(have - 1, 9));
    setBump(b => ({ i: cur.bins.indexOf(topping), n: b.n + 1 }));
    if (spec.countAloud) void speakNow(numberClip(have));
    flash(cur.order.lines.some(l => l.topping === topping) ? 'yum' : 'eek', 900);
  };

  const remove = (id?: number) => {
    const cur = sRef.current;
    if (cur.phase !== 'cook' || !cur.pieces.length) return;
    poke();
    act({ type: 'remove', id });
    sfx.pop();
  };

  const ring = () => {
    const cur = sRef.current;
    if (cur.phase !== 'cook') return;
    poke();
    setBellKey(k => k + 1);
    ding();
    const out = ringOutcome(cur);
    if (out === 'empty') {
      flash('think', 1200);
      void speakNow(LINES.notEnough);
      return;
    }
    const issue = checkOrder(cur.order, cur.pieces).issue;
    const steps = out === 'reveal' ? fixSteps(cur.order, cur.pieces) : [];
    const next = act({ type: 'ring', patience: patienceLeft.current > 0 });
    if (out === 'ok') void serveFlow(cur.misses === 0, next);
    else if (issue && out === 'miss') missFlow(issue);
    else if (issue) void revealFlow(issue, steps);
  };

  const hearLine = (i: number) => {
    const line = sRef.current.order.lines[i];
    if (!line) return;
    poke();
    sfx.pop();
    void speakNow(...lineParts(line));
  };

  const tapFriend = () => {
    if (sRef.current.phase !== 'cook') return;
    poke();
    setTapKey(k => k + 1);
    sfx.pop();
    void speakNow(...orderParts(sRef.current.order, level), ...(spec.speakOrder ? [] : [LINES.tapTicket]));
  };

  // Where a screen point falls on the pizza, in pizza units (null when it is off the pizza).
  const onPizza = (x: number, y: number, margin = 30) => {
    const r = pizzaRef.current?.getBoundingClientRect();
    if (!r) return null;
    const rad = r.width / 2;
    const cx = r.left + rad;
    const cy = r.top + rad;
    return Math.hypot(x - cx, y - cy) <= rad + margin ? { x: (x - cx) / rad, y: (y - cy) / rad } : null;
  };

  const tapPizza = (e: ReactPointerEvent<HTMLDivElement>) => {
    if (dragRef.current) return;
    const p = onPizza(e.clientX, e.clientY, 0);
    if (!p) return;
    const piece = nearestPiece(sRef.current.pieces, p.x, p.y, 0.3);
    if (piece) remove(piece.id);
  };

  // ---------- drag from a bin (a tap on a bin adds one piece) ----------

  const placePreview = useCallback(() => {
    const el = previewEl.current;
    if (el) el.style.transform = `translate(${dragPos.current.x}px, ${dragPos.current.y}px) translate(-50%, -50%)`;
  }, []);
  const previewRef = useCallback((el: HTMLDivElement | null) => { previewEl.current = el; placePreview(); }, [placePreview]);

  const endDrag = () => {
    dragRef.current = null;
    hotRef.current = false;
    setDrag(null);
    setDropHot(false);
  };

  const binHandlers: BinHandlers = {
    onPointerDown: i => e => {
      if (sRef.current.phase !== 'cook') return;
      e.currentTarget.setPointerCapture?.(e.pointerId);
      dragRef.current = { i, pointer: e.pointerId, sx: e.clientX, sy: e.clientY, moved: false };
    },
    onPointerMove: e => {
      const d = dragRef.current;
      if (!d || d.pointer !== e.pointerId) return;
      dragPos.current = { x: e.clientX, y: e.clientY - DRAG_LIFT };
      if (!d.moved && Math.hypot(e.clientX - d.sx, e.clientY - d.sy) > 12) {
        d.moved = true;
        setDrag(sRef.current.bins[d.i]);
      }
      if (!d.moved) return;
      placePreview();
      const hot = !!onPizza(dragPos.current.x, dragPos.current.y);
      if (hot !== hotRef.current) { hotRef.current = hot; setDropHot(hot); }
    },
    onPointerUp: e => {
      const d = dragRef.current;
      if (!d || d.pointer !== e.pointerId) return;
      endDrag();
      const topping = sRef.current.bins[d.i];
      if (!d.moved) { add(topping); return; }
      const p = onPizza(e.clientX, e.clientY - DRAG_LIFT);
      if (p) add(topping, nearestFreeSlot(sRef.current.pieces, p.x, p.y));
      else sfx.thud();
    },
    onPointerCancel: () => endDrag(),
  };

  // ---------- keyboard: 1-6 add, Backspace takes off, Enter rings, arrows + Space work the focus ----------

  const binCount = s.bins.length;
  const keyMap: Record<string, () => void> = {
    Enter: () => { setKb(true); ring(); },
    Backspace: () => { setKb(true); remove(); },
    Delete: () => { setKb(true); remove(); },
    ' ': () => { setKb(true); if (focus < binCount) add(s.bins[focus]); else ring(); },
    ArrowLeft: () => { setKb(true); setFocus(f => Math.max(0, Math.min(f, binCount) - 1)); },
    ArrowRight: () => { setKb(true); setFocus(f => Math.min(binCount, f + 1)); },
    ArrowUp: () => { setKb(true); setFocus(binCount); },
    ArrowDown: () => { setKb(true); setFocus(f => (f >= binCount ? 0 : f)); },
  };
  s.bins.forEach((t, i) => { keyMap[String(i + 1)] = () => { setKb(true); setFocus(i); add(t); }; });
  useKeys(keyMap, !paused);

  // ---------- idle hint (only after 6 s without a move) ----------

  const hintTarget = useMemo((): HintTarget | null => {
    if (!idle || s.phase !== 'cook') return null;
    const c = checkOrder(s.order, s.pieces);
    if (c.ok || !c.issue) return { kind: 'bell' };
    const is = c.issue;
    if (is.kind !== 'under') return { kind: 'pieces', topping: is.topping };
    // Picture tickets point at the bin; reading tickets point at the line to read (tap it to hear it).
    return level <= 2 ? { kind: 'bin', topping: is.topping } : { kind: 'line', line: is.line };
  }, [idle, s.phase, s.order, s.pieces, level]);

  // ---------- drawing ----------

  const friend = FRIENDS[s.friends[s.idx % s.friends.length]];
  const counts = s.order.lines.map(l => countOf(s.pieces, l.topping));
  const glow = s.hint && s.hint.kind !== 'under' ? s.hint.topping : null;
  const hintLine = s.hint && s.hint.line >= 0 ? s.hint.line : null;
  const binSize = portrait ? 132 : 128;
  const cols = portrait ? (binCount <= 4 ? binCount : 3) : undefined;
  const bellFocused = kb && focus >= binCount;
  const showGhost = !touched && s.idx === 0 && s.phase === 'cook';

  const customer = (
    <div ref={custRef} className="flex justify-center" style={{ width: portrait ? 210 : 170 }}>
      <Customer friend={friend} idx={s.idx} mood={mood} anim={anim} patience={spec.patience} patienceRef={patienceBar}
        tapKey={tapKey} reduced={reduced} onTap={tapFriend} />
    </div>
  );
  const ticket = (
    <div className="shrink-0 pl-2" style={{ width: portrait ? 340 : 330 }}>
      <AnimatePresence mode="wait">
        {anim !== 'leave' && (
          <motion.div key={s.idx} exit={{ opacity: 0, y: -30, transition: { duration: 0.2 } }}>
            <Ticket lines={s.order.lines} style={spec.ticket} counts={counts} chip={spec.chip} hintLine={hintLine} hintKey={s.misses}
              pulseLine={hintTarget?.kind === 'line' ? hintTarget.line : null} reduced={reduced} friend={friend.emoji} onLine={hearLine} />
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
  const pizza = (
    <Pizza boardRef={pizzaRef} idx={s.idx} pieces={s.pieces} anim={anim} deliver={deliver} hot={dropHot} glow={glow}
      pulse={hintTarget?.kind === 'pieces' ? hintTarget.topping : null} reduced={reduced} onPointerDown={tapPizza} />
  );
  const side = (
    <div className="flex flex-col items-center justify-between gap-6 shrink-0" style={{ width: 116 }}>
      <div className="relative flex flex-col items-center" aria-label={`${s.coins} coins`}>
        <AnimatePresence>
          {coinDrops.map(id => (
            <motion.span key={id} className="absolute -top-2 text-5xl pointer-events-none" aria-hidden
              initial={{ y: -110, opacity: 0, scale: 1.4 }} animate={{ y: 10, opacity: 1, scale: 1 }} exit={{ opacity: 0, scale: 0.5 }}
              transition={{ type: 'spring', stiffness: 260, damping: 16 }}>🪙</motion.span>
          ))}
        </AnimatePresence>
        <span className="text-7xl leading-none" aria-hidden>🫙</span>
        <motion.span key={s.coins} className="-mt-3 min-w-14 text-center rounded-2xl bg-yellow-300 text-yellow-950 border-b-4 border-yellow-500 px-3 text-3xl font-black"
          initial={reduced ? undefined : { scale: 1.4 }} animate={{ scale: 1 }}>{s.coins}</motion.span>
      </div>
      <motion.button type="button" onClick={ring} aria-label="Ring the bell"
        className={`w-28 h-28 rounded-full bg-yellow-300 border-4 border-b-8 border-yellow-500 shadow-xl flex items-center justify-center outline-none
          ${bellFocused ? 'ring-4 ring-yellow-200 ring-offset-4 ring-offset-amber-800' : ''}`}
        animate={hintTarget?.kind === 'bell' && !reduced ? { scale: [1, 1.12, 1] } : { scale: 1 }}
        transition={hintTarget?.kind === 'bell' ? { duration: 1, repeat: Infinity } : undefined}
        whileTap={{ scale: 0.9, y: 4 }}>
        <motion.span key={bellKey} className="text-6xl leading-none" aria-hidden
          animate={reduced || !bellKey ? undefined : { rotate: [0, -25, 22, -14, 8, 0] }} transition={{ duration: 0.5 }}>🛎️</motion.span>
      </motion.button>
    </div>
  );
  const bins = (
    <Bins bins={s.bins} size={binSize} cols={cols} focus={kb && focus < binCount ? focus : -1} showKeys={kb} ghost={showGhost}
      pulse={hintTarget?.kind === 'bin' ? hintTarget.topping : null} bumpKey={bump} reduced={reduced} handlers={binHandlers} />
  );

  return (
    <div ref={stageRef} className="relative h-full w-full overflow-hidden select-none" style={{ touchAction: 'none' }}
      onPointerDownCapture={() => { if (kb) setKb(false); }}>
      <div className="absolute left-1/2 top-1/2" style={{ width: box.w, height: box.h, transform: `translate(-50%, -50%) scale(${scale})` }}>
        {/* the shop */}
        <div className="absolute inset-0 rounded-[2rem] overflow-hidden bg-gradient-to-b from-amber-50 via-orange-100 to-orange-200 shadow-2xl"
          style={{ backgroundImage: 'repeating-linear-gradient(45deg, rgba(251,146,60,0.10) 0 22px, transparent 22px 44px)' }}>
          <div className="absolute inset-x-0 top-0 h-9 shadow-md"
            style={{ backgroundImage: 'repeating-linear-gradient(90deg, #fb923c 0 48px, #fff7ed 48px 96px)' }} />
          <div className="absolute inset-x-0 bottom-0 bg-gradient-to-b from-amber-700 to-amber-900 border-t-8 border-amber-500"
            style={{ height: portrait ? 316 : 196 }} />
        </div>
        <div className="absolute top-1 left-1/2 -translate-x-1/2 rounded-full bg-white px-5 py-0.5 text-2xl font-black text-orange-600 shadow whitespace-nowrap">🍕 PIZZA PALS</div>

        {portrait ? (
          <div className="absolute inset-0 flex flex-col items-center px-4 pt-14 pb-5">
            <div className="flex items-center justify-center gap-2" style={{ height: 310 }}>{customer}{ticket}</div>
            <div className="flex items-center justify-center gap-6" style={{ height: 368 }}>{pizza}{side}</div>
            <div className="flex-1 flex items-center justify-center">{bins}</div>
          </div>
        ) : (
          <div className="absolute inset-0 flex flex-col px-4 pt-11 pb-3">
            <div className="flex-1 flex items-center justify-between gap-2">{customer}{ticket}{pizza}{side}</div>
            <div className="flex items-center justify-center" style={{ height: 184 }}>{bins}</div>
          </div>
        )}

        <AnimatePresence>
          {closed && (
            <motion.div className="absolute inset-0 rounded-[2rem] bg-amber-950/30 flex items-center justify-center" initial={{ opacity: 0 }} animate={{ opacity: 1 }}>
              <motion.div className="bg-white border-8 border-amber-700 rounded-3xl px-12 py-6 text-center shadow-2xl"
                initial={reduced ? { opacity: 0 } : { y: -260, rotate: -25 }} animate={reduced ? { opacity: 1 } : { y: 0, rotate: [-25, 10, -5, 0] }}
                transition={{ duration: 0.9 }}>
                <div className="text-7xl" aria-hidden>🍕😴</div>
                <div className="text-5xl font-black text-amber-800 tracking-widest">CLOSED</div>
              </motion.div>
            </motion.div>
          )}
        </AnimatePresence>
      </div>

      {drag && typeof document !== 'undefined' && createPortal(
        <div ref={previewRef} className="fixed left-0 top-0 z-[90] pointer-events-none leading-none"
          style={{ fontSize: Math.max(48, 64 * scale), filter: 'drop-shadow(0 8px 6px rgba(0,0,0,0.35))' }} aria-hidden>
          {TOPPING[drag].emoji}
        </div>,
        document.body,
      )}
    </div>
  );
}
