'use client';

// 🥕 Garden Grid: plant veggies so every row and every column (and on the top level every little fenced bed)
// has one of each. Three gardens per round. Pick a plot then a veggie, a veggie then a plot, or drag a veggie
// onto a plot; keyboard: arrows, 1 to 4, Enter, Backspace. All the rules live in lib/games/garden.
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { onSpeechChange } from '@/lib/audio-player';
import { say } from '@/lib/reading-quest/audio';
import { randomPraise, randomRetry } from '@/lib/reading-quest/lines';
import { sfx } from '@/lib/sfx';
import { LINES } from '@/lib/games/lines/garden';
import { candidates, clashes as findClashes, type Cell, type Clash, type DeadEnd } from '@/lib/games/garden/grid';
import { GARDENS_PER_ROUND, HEAT_MAX, HEAT_MIN, generatePuzzle, levelDef, type Puzzle } from '@/lib/games/garden/generate';
import { gardenScore, hint, nextHeat, plant, roundStars, wrongPlants } from '@/lib/games/garden/round';
import type { GameProps } from '@/lib/games/types';
import { DRAG_LIFT, fitScale, nearestSlot, useDrag, useIdleHint, useKeys, useReducedMotion, useStageSize, useTimers } from '../hooks';
import Basket from './Basket';
import Bed, { type Mark } from './Bed';
import { LAYOUT, VEGGIES, basketDepth, basketLength, bedSide, cellSize } from './veggies';

type Phase = 'play' | 'bloom' | 'done';

const NO_WOBBLE = { cells: [] as number[], n: 0 };

function newSeed(): number {
  return Math.floor(Math.random() * 2 ** 31);
}

/** The line that explains a clash (row first, then column, then little bed). */
function clashLine(found: Clash[]): string {
  if (found.some(c => c.kind === 'row')) return LINES.inRow;
  if (found.some(c => c.kind === 'column')) return LINES.inColumn;
  return LINES.inBed;
}

export default function Game({ level, paused, api, onFinish }: GameProps) {
  const def = levelDef(level);
  const reduced = useReducedMotion();
  const { after } = useTimers();
  const { ref: stageRef, width: stageW, height: stageH } = useStageSize<HTMLDivElement>();

  // ----- round state -----
  const [puzzle, setPuzzle] = useState<Puzzle>(() => generatePuzzle(level, newSeed(), 0));
  const [cells, setCells] = useState<Cell[]>(() => puzzle.givens.slice());
  const [garden, setGarden] = useState(0);
  const [phase, setPhase] = useState<Phase>('play');
  const [selected, setSelected] = useState<number | null>(null);
  const [held, setHeld] = useState<number | null>(null);
  const [helped, setHelped] = useState<number[]>([]);
  const [fresh, setFresh] = useState<number | null>(null);
  const [wobble, setWobble] = useState(NO_WOBBLE);
  const [basketWobble, setBasketWobble] = useState<{ value: number; n: number } | null>(null);
  const [marks, setMarks] = useState<Mark[]>([]);
  const [deadCell, setDeadCell] = useState<number | null>(null);
  const [usedKeys, setUsedKeys] = useState(false);

  // Mirrors for timer callbacks, plus counters that never need a re-render.
  const cellsRef = useRef(cells);
  const puzzleRef = useRef(puzzle);
  const busy = useRef(false);
  const misses = useRef(0);
  const gardenClashes = useRef(0);
  const totalClashes = useRef(0);
  const heat = useRef(0);
  const score = useRef(0);
  const successes = useRef(0);
  const own = useRef<number[]>([]);
  const wobbleN = useRef(0);
  const finished = useRef(false);
  const speaking = useRef(false);
  const alive = useRef(true);
  const saidMissing = useRef(false);
  const plotEls = useRef<(HTMLButtonElement | null)[]>([]);
  const selectedRef = useRef<number | null>(null);
  const lastInput = useRef<'pointer' | 'keys'>('pointer');
  useEffect(() => { selectedRef.current = selected; }, [selected]);

  const commitCells = useCallback((next: Cell[]) => { cellsRef.current = next; setCells(next); }, []);

  useEffect(() => {
    alive.current = true;
    const off = onSpeechChange(v => { speaking.current = v; });
    return () => { alive.current = false; off(); };
  }, []);

  // Timers that wait while the game is paused: a callback due during a pause runs when play resumes.
  const pausedRef = useRef(paused);
  const waiting = useRef<(() => void)[]>([]);
  useEffect(() => {
    pausedRef.current = paused;
    if (!paused && waiting.current.length) {
      const due = waiting.current;
      waiting.current = [];
      due.forEach(fn => fn());
    }
  }, [paused]);
  const later = useCallback((ms: number, fn: () => void) => {
    after(ms, () => { if (pausedRef.current) waiting.current.push(fn); else fn(); });
  }, [after]);

  /** Speak only from fixed lines, never over something already being said (praise is skippable). */
  const speak = useCallback((...lines: string[]) => { if (alive.current) void say(...lines); }, []);

  const ruleLine = def.beds ? LINES.ruleBeds : LINES.rule;

  // ----- garden start -----
  const introduce = useCallback((index: number) => {
    api.setProgress(index, GARDENS_PER_ROUND);
    api.setInstruction(ruleLine, () => void say(ruleLine));
    if (index > 0) return;
    if (level === 1) speak(LINES.plant, ruleLine, LINES.howTo);
    else if (level === 3) speak(LINES.fourVeggies, ruleLine);
    else speak(LINES.plant, ruleLine);
  }, [api, level, ruleLine, speak]);

  useEffect(() => {
    api.setScore(0);
    introduce(0);
  }, [api, introduce]);

  const { idle, poke } = useIdleHint(6000, paused || phase !== 'play');

  // ----- helpers -----
  const burstAt = useCallback((i: number) => {
    const r = plotEls.current[i]?.getBoundingClientRect();
    if (r) api.burst(r.left + r.width / 2, r.top + r.height / 2);
  }, [api]);

  const showWobble = useCallback((list: number[]) => {
    wobbleN.current += 1;
    setWobble({ cells: list, n: wobbleN.current });
  }, []);

  /** A short wobble that clears itself (a tap on a plot that is already growing). */
  const flashWobble = useCallback((list: number[]) => {
    wobbleN.current += 1;
    const n = wobbleN.current;
    setWobble({ cells: list, n });
    after(600, () => setWobble(w => (w.n === n ? NO_WOBBLE : w)));
  }, [after]);

  const clearFeedback = useCallback(() => {
    setWobble(NO_WOBBLE);
    setMarks([]);
    setDeadCell(null);
  }, []);

  const finishRound = useCallback(() => {
    if (finished.current) return;
    finished.current = true;
    const stars = roundStars(totalClashes.current);
    onFinish({ score: score.current, stars, headline: stars === 3 ? 'WHAT A GARDEN!' : 'GARDEN GROWN!' });
  }, [onFinish]);

  const startGarden = useCallback((index: number) => {
    const next = generatePuzzle(level, newSeed(), heat.current);
    puzzleRef.current = next;
    setPuzzle(next);
    commitCells(next.givens.slice());
    setGarden(index);
    setHelped([]);
    setFresh(null);
    setSelected(null);
    setHeld(null);
    clearFeedback();
    own.current = [];
    misses.current = 0;
    gardenClashes.current = 0;
    saidMissing.current = false;
    busy.current = false;
    setPhase('play');
    introduce(index);
    poke();
  }, [level, commitCells, clearFeedback, introduce, poke]);

  /** The garden is full: bloom, rabbit, score, then the next garden or the results. */
  const bloom = useCallback(() => {
    busy.current = true;
    setPhase('bloom');
    setSelected(null);
    setHeld(null);
    clearFeedback();
    const last = garden + 1 >= GARDENS_PER_ROUND;
    score.current += gardenScore(gardenClashes.current);
    api.setScore(score.current);
    api.setProgress(garden + 1, GARDENS_PER_ROUND);
    later(350, () => { sfx.combo(); sfx.sparkle(); });
    speak(last ? LINES.beautiful : LINES.growing);
    heat.current = nextHeat(heat.current, gardenClashes.current, HEAT_MIN, HEAT_MAX);
    later(3200, () => {
      if (last) { setPhase('done'); finishRound(); }
      else startGarden(garden + 1);
    });
  }, [garden, api, later, speak, clearFeedback, finishRound, startGarden]);

  /** Two misses in a row: "Watch this." and the game plants one plot that can be worked out. */
  const help = useCallback(() => {
    busy.current = true;
    speak(LINES.watch);
    const p = puzzleRef.current;
    const wrong = wrongPlants(p, cellsRef.current);
    if (wrong.length) {
      const dug = cellsRef.current.slice();
      wrong.forEach(j => { dug[j] = null; });
      own.current = own.current.filter(j => !wrong.includes(j));
      commitCells(dug);
    }
    later(900, () => {
      const h = hint(p, cellsRef.current, selectedRef.current);
      clearFeedback();
      misses.current = 0;
      if (!h) { busy.current = false; return; }
      const next = cellsRef.current.slice();
      next[h.cell] = h.value;
      commitCells(next);
      setHelped(list => [...list, h.cell]);
      setFresh(h.cell);
      setSelected(null);
      setHeld(null);
      sfx.place();
      burstAt(h.cell);
      api.celebrate(false);
      if (next.every(c => c !== null)) { later(500, bloom); return; }
      busy.current = false;
      poke();
    });
  }, [speak, commitCells, later, clearFeedback, burstAt, api, bloom, poke]);

  /** A miss (a clash or a dead end): count it, and after two in a row, help. */
  const miss = useCallback(() => {
    misses.current += 1;
    gardenClashes.current += 1;
    totalClashes.current += 1;
    api.celebrate(false);
    if (misses.current >= 2) later(1300, help);
    else later(1100, () => { clearFeedback(); busy.current = false; });
  }, [api, later, help, clearFeedback]);

  /** Show why veggie v cannot go there: the clashing veggies wobble and their row / column / bed lights up. */
  const explainClash = useCallback((found: Clash[], counted: boolean) => {
    busy.current = true;
    sfx.wrong();
    showWobble(found.flatMap(c => c.cells));
    setMarks(found.map(c => ({ kind: c.kind, index: c.unit, tone: 'oops' as const })));
    if (counted && misses.current === 0) speak(clashLine(found), randomRetry());
    else speak(clashLine(found));
    if (counted) miss();
    else later(1100, () => { clearFeedback(); busy.current = false; });
  }, [showWobble, speak, miss, later, clearFeedback]);

  const succeed = useCallback((i: number, next: Cell[]) => {
    const firstTry = misses.current === 0;
    misses.current = 0;
    sfx.place();
    later(90, () => sfx.correct());
    api.celebrate(firstTry);
    burstAt(i);
    clearFeedback();
    successes.current += 1;
    setHeld(null);
    if (lastInput.current === 'pointer') setSelected(null);
    if (next.every(c => c !== null)) { later(450, bloom); return; }
    if (successes.current % 2 === 0 && !speaking.current) speak(randomPraise());
    busy.current = false;
  }, [later, api, burstAt, clearFeedback, bloom, speak]);

  const showDeadEnd = useCallback((dead: DeadEnd, dig: number[]) => {
    sfx.wrong();
    showWobble(dig);
    if (dead.kind === 'plot') { setDeadCell(dead.cell); speak(LINES.nothingFits); }
    else { setMarks([{ kind: dead.kind, index: dead.unit, tone: 'oops' }]); speak(LINES.noRoom); }
    later(1100, () => {
      const next = cellsRef.current.slice();
      dig.forEach(j => { next[j] = null; });
      own.current = own.current.filter(j => !dig.includes(j));
      commitCells(next);
      sfx.thud();
      miss();
    });
  }, [showWobble, speak, later, commitCells, miss]);

  /** Try to plant veggie v in plot i. */
  const attempt = useCallback((i: number, v: number) => {
    if (busy.current || phase !== 'play') return;
    const p = puzzleRef.current;
    const now = cellsRef.current;
    if (p.givens[i] !== null || helped.includes(i)) return;
    if (now[i] === v) { setHeld(null); return; }
    // With the greying help on, a greyed veggie only shows why (it does not count as a clash).
    if (def.greying && !candidates(p, now, i).includes(v)) {
      wobbleN.current += 1;
      const n = wobbleN.current;
      setBasketWobble({ value: v, n });
      after(600, () => setBasketWobble(w => (w?.n === n ? null : w)));
      explainClash(findClashes(p, now, i, v), false);
      return;
    }
    const out = plant(p, now, i, v);
    if (out.type === 'clash') { explainClash(out.clashes, true); return; }
    commitCells(out.cells);
    setFresh(i);
    own.current = [...own.current.filter(j => j !== i), i];
    if (out.type === 'stuck') {
      busy.current = true;
      sfx.place();
      setHeld(null);
      setSelected(null);
      later(650, () => showDeadEnd(out.dead, out.dig));
      return;
    }
    succeed(i, out.cells);
  }, [phase, helped, def.greying, after, explainClash, commitCells, later, showDeadEnd, succeed]);

  const isOpen = useCallback((i: number) => puzzle.givens[i] === null && !helped.includes(i), [puzzle, helped]);

  const dig = useCallback((i: number | null) => {
    if (busy.current || phase !== 'play') return;
    const target = i !== null && cellsRef.current[i] !== null && isOpen(i) ? i : own.current[own.current.length - 1];
    if (target === undefined || cellsRef.current[target] === null) return;
    const next = cellsRef.current.slice();
    next[target] = null;
    own.current = own.current.filter(j => j !== target);
    commitCells(next);
    sfx.thud();
    poke();
  }, [phase, isOpen, commitCells, poke]);

  // ----- input -----
  const choosePlot = useCallback((i: number) => {
    if (busy.current || phase !== 'play') return;
    poke();
    if (!isOpen(i)) {
      sfx.thud();
      flashWobble([i]);
      if (!speaking.current) speak(LINES.fixed);
      setSelected(null);
      return;
    }
    if (held !== null) { setSelected(i); attempt(i, held); return; }
    sfx.pop();
    setSelected(s => (s === i && lastInput.current === 'pointer' ? null : i));
  }, [phase, poke, isOpen, held, attempt, flashWobble, speak]);

  const chooseVeggie = useCallback((v: number) => {
    if (busy.current || phase !== 'play' || v >= def.size) return;
    poke();
    if (selected !== null && isOpen(selected)) { attempt(selected, v); return; }
    if (selected !== null && lastInput.current === 'keys') {
      sfx.thud();
      flashWobble([selected]);
      if (!speaking.current) speak(LINES.fixed);
      return;
    }
    sfx.pop();
    setHeld(h => (h === v ? null : v));
  }, [phase, def.size, poke, selected, isOpen, attempt, flashWobble, speak]);

  const { drag, handlers } = useDrag((id, x, y, moved) => {
    lastInput.current = 'pointer';
    const v = Number(id.slice(1));
    if (!moved) { chooseVeggie(v); return; }
    const slot = nearestSlot(plotEls.current.map((el, i) => ({ el, i })), x, y, 48);
    if (slot && isOpen(slot.i)) { setSelected(slot.i); attempt(slot.i, v); }
    else sfx.thud();
  });

  const moveCursor = (dr: number, dc: number) => {
    if (phase !== 'play') return;
    lastInput.current = 'keys';
    setUsedKeys(true);
    poke();
    const n = def.size;
    if (selected === null) {
      const first = cellsRef.current.findIndex((c, i) => c === null && isOpen(i));
      setSelected(first === -1 ? 0 : first);
      return;
    }
    const r = (Math.floor(selected / n) + dr + n) % n;
    const c = ((selected % n) + dc + n) % n;
    sfx.tick();
    setSelected(r * n + c);
  };
  const keyVeggie = (k: number) => { lastInput.current = 'keys'; setUsedKeys(true); chooseVeggie(k); };

  useKeys({
    ArrowUp: () => moveCursor(-1, 0),
    ArrowDown: () => moveCursor(1, 0),
    ArrowLeft: () => moveCursor(0, -1),
    ArrowRight: () => moveCursor(0, 1),
    '1': () => keyVeggie(0), '2': () => keyVeggie(1), '3': () => keyVeggie(2), '4': () => keyVeggie(3),
    Enter: () => { if (selected !== null && held !== null) attempt(selected, held); else if (selected === null) moveCursor(0, 0); },
    ' ': () => { if (selected !== null && held !== null) attempt(selected, held); else if (selected === null) moveCursor(0, 0); },
    Backspace: () => { lastInput.current = 'keys'; dig(selected); },
    Delete: () => { lastInput.current = 'keys'; dig(selected); },
  }, !paused);

  // ----- idle hint: a plot where only one veggie fits glows (and once per garden, Kit asks) -----
  const hintCell = useMemo(() => (idle && phase === 'play' ? hint(puzzle, cells, selected)?.cell ?? null : null), [idle, phase, puzzle, cells, selected]);
  useEffect(() => {
    if (hintCell === null || saidMissing.current || speaking.current) return;
    saidMissing.current = true;
    speak(LINES.missing);
  }, [hintCell, speak]);

  // ----- what to show -----
  const greyed = useMemo(() => {
    const out = new Set<number>();
    if (!def.greying || selected === null || !isOpen(selected)) return out;
    const fits = candidates(puzzle, cells, selected);
    for (let v = 0; v < def.size; v++) if (!fits.includes(v)) out.add(v);
    return out;
  }, [def.greying, def.size, selected, isOpen, puzzle, cells]);

  const allMarks = useMemo<Mark[]>(() => {
    if (marks.length || selected === null || phase !== 'play') return marks;
    const n = def.size;
    return [{ kind: 'row', index: Math.floor(selected / n), tone: 'soft' }, { kind: 'column', index: selected % n, tone: 'soft' }];
  }, [marks, selected, phase, def.size]);

  const canDig = phase === 'play' && (selected !== null
    ? cells[selected] !== null && isOpen(selected)
    : cells.some((c, i) => c !== null && isOpen(i)));

  // Layout: bed + basket side by side (landscape) or stacked (portrait), whichever fits bigger.
  const side = bedSide(def.size, def.beds);
  const bLen = basketLength(def.size);
  const bDepth = basketDepth();
  const M = LAYOUT.margin;
  const wideW = side + LAYOUT.between + bDepth + 2 * M;
  const wideH = Math.max(side, bLen) + 2 * M;
  const tallW = Math.max(side, bLen) + 2 * M;
  const tallH = side + LAYOUT.between + bDepth + 2 * M;
  const wideScale = fitScale(stageW, stageH, wideW, wideH);
  const tallScale = fitScale(stageW, stageH, tallW, tallH);
  const vertical = wideScale >= tallScale;
  const scale = Math.min(1.4, vertical ? wideScale : tallScale);
  const boxW = vertical ? wideW : tallW;
  const boxH = vertical ? wideH : tallH;
  const ghostSize = cellSize(def.size) * 0.62 * scale;

  return (
    <div
      ref={stageRef}
      className="relative h-full w-full overflow-hidden select-none"
      style={{ touchAction: 'none', background: 'linear-gradient(180deg, #7dd3fc 0%, #bae6fd 45%, #bef264 70%, #84cc16 100%)' }}
      onPointerDown={() => { lastInput.current = 'pointer'; setUsedKeys(false); }}
    >
      {/* scenery */}
      <span aria-hidden className="absolute top-3 right-6 text-6xl pointer-events-none">☀️</span>
      <span aria-hidden className="absolute top-6 left-8 text-5xl opacity-90 pointer-events-none">☁️</span>
      <span aria-hidden className="absolute top-16 left-1/3 text-4xl opacity-80 pointer-events-none">☁️</span>
      <span aria-hidden className="absolute bottom-2 left-4 text-4xl pointer-events-none">🌿</span>
      <span aria-hidden className="absolute bottom-2 right-4 text-4xl pointer-events-none">🌿</span>
      <span aria-hidden className="absolute bottom-3 left-[55%] text-3xl pointer-events-none">🌱</span>

      {stageW > 0 && (
        <div className="absolute" style={{ left: (stageW - boxW * scale) / 2, top: (stageH - boxH * scale) / 2, width: boxW * scale, height: boxH * scale }}>
          <div
            className="flex items-center justify-center"
            style={{
              width: boxW, height: boxH, padding: M, gap: LAYOUT.between,
              flexDirection: vertical ? 'row' : 'column',
              transform: `scale(${scale})`, transformOrigin: 'top left',
            }}
          >
            <Bed
              key={garden}
              size={def.size}
              beds={def.beds}
              givens={puzzle.givens}
              cells={cells}
              helped={helped}
              fresh={fresh}
              selected={phase === 'play' ? selected : null}
              hintCell={hintCell}
              wobble={wobble}
              deadCell={deadCell}
              marks={allMarks}
              bloom={phase !== 'play'}
              reduced={reduced}
              plotRef={(i, el) => { plotEls.current[i] = el; }}
              onPlot={i => { lastInput.current = 'pointer'; choosePlot(i); }}
            />
            <Basket
              count={def.size}
              vertical={vertical}
              held={held}
              greyed={greyed}
              dragging={drag && drag.moved ? Number(drag.id.slice(1)) : null}
              canDig={canDig}
              wobble={basketWobble}
              showKeys={usedKeys}
              handlers={handlers}
              onDig={() => dig(selected)}
            />
          </div>
        </div>
      )}

      {/* The veggie being dragged, drawn above the finger */}
      {drag && drag.moved && (
        <span aria-hidden className="fixed z-50 pointer-events-none leading-none drop-shadow-[0_8px_6px_rgba(0,0,0,0.35)]"
          style={{ left: drag.x, top: drag.y - DRAG_LIFT, fontSize: ghostSize, transform: 'translate(-50%, -50%) scale(1.1)' }}>
          {VEGGIES[Number(drag.id.slice(1))].emoji}
        </span>
      )}
    </div>
  );
}
