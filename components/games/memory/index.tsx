'use client';

// Space Memory: flip two cards, find the pairs. Each card says its name as it turns; a pair glows and flies
// to the shelf. Levels change the pairs: pictures, picture and word, number and dots or sum and answer,
// then a mix. Two misses in a row earn a gentle hint (the partner of the next card glows).
import { useCallback, useEffect, useRef, useState } from 'react';
import { motion } from 'framer-motion';
import { lineClip, say } from '@/lib/reading-quest/audio';
import { emitQuestEvent } from '@/lib/reading-quest/events';
import { numberName } from '@/lib/number-land/words';
import { sfx } from '@/lib/sfx';
import { LINES } from '@/lib/games/lines/memory';
import { PAIR_POINTS, STREAK_BONUS, deal, levelDef, nameLine, starsFor, type Card } from '@/lib/games/memory/deck';
import type { GameProps } from '@/lib/games/types';
import { useIdleHint, useKeys, useReducedMotion, useStageSize } from '../hooks';
import { CardBack, FaceView, ShelfView } from './art';
import { usePausableTimers } from './timers';

const PRAISE = [LINES.pair1, LINES.pair2, LINES.pair3];
const PAD = 12;

interface Fly { dx: number; dy: number; s: number }

/** The card that stands for a pair on the shelf: the picture if there is one, else the numeral. */
function shelfCard(cards: Card[], pair: string): Card {
  const both = cards.filter(c => c.pair === pair);
  return both.find(c => c.face.kind === 'picture') ?? both.find(c => c.face.kind === 'number') ?? both[0];
}

/** What a card says when it turns over: its picture's name, or its number. Sums stay quiet. */
function nameClip(card: Card) {
  const line = nameLine(card);
  if (line) return line;
  if (card.face.kind === 'number' || card.face.kind === 'dots') return lineClip(numberName(card.face.n), 'word');
  return null;
}

export default function Game({ level, paused, api, onFinish }: GameProps) {
  const def = levelDef(level);
  const { ref: stageRef, width: W, height: H } = useStageSize<HTMLDivElement>();
  const reduced = useReducedMotion();
  const timers = usePausableTimers(paused);
  const [cards] = useState(() => deal(level, Math.random));
  const [peek, setPeek] = useState(def.peekMs > 0);
  const [open, setOpen] = useState<number[]>([]);
  const [matched, setMatched] = useState<number[]>([]);
  const [gone, setGone] = useState<number[]>([]);
  const [shelf, setShelf] = useState<string[]>([]);
  const [fly, setFly] = useState<Record<number, Fly>>({});
  const [wrongPair, setWrongPair] = useState<number[]>([]);
  const [helpId, setHelpId] = useState<number | null>(null);
  const [focus, setFocus] = useState(0);
  const [keyboard, setKeyboard] = useState(false);
  const { idle, poke } = useIdleHint(6000, paused || peek);

  const cardEls = useRef<(HTMLDivElement | null)[]>([]);
  const slotEls = useRef<(HTMLDivElement | null)[]>([]);
  const g = useRef({
    locked: def.peekMs > 0, open: [] as number[], turns: 0, score: 0, found: 0, shelved: 0,
    missStreak: 0, firstStreak: 0, missSinceMatch: false, helpNext: false, hold: def.holdMs, praise: 0, finished: false,
    matched: new Set<number>(),
  });

  // Layout: the grid fills the stage, the shelf sits at the side (landscape) or on top (portrait).
  const landscape = W >= H;
  const cols = landscape ? def.cols : def.rows;
  const rows = landscape ? def.rows : def.cols;
  const gap = W < 500 ? 8 : 12;
  const shelfLen = Math.max(0, (landscape ? H : W) - PAD * 2);
  const slot = Math.max(36, Math.min(64, (shelfLen - 6 * (def.pairs - 1)) / def.pairs));
  const perLine = Math.max(1, Math.floor((shelfLen + 6) / (slot + 6)));
  const shelfThick = Math.ceil(def.pairs / perLine) * (slot + 6) + 10;
  const gridW = W - PAD * 2 - (landscape ? shelfThick + PAD : 0);
  const gridH = H - PAD * 2 - (landscape ? 0 : shelfThick + PAD);
  const size = Math.max(40, Math.floor(Math.min((gridW - gap * (cols - 1)) / cols, (gridH - gap * (rows - 1)) / rows, 190)));

  const instruct = useCallback(() => {
    api.setInstruction(def.line);
    void say(def.line);
  }, [api, def.line]);

  // Start: level 1 peeks at every card for a moment first.
  useEffect(() => {
    api.setProgress(0, def.pairs);
    api.setScore(0);
    api.setGuideVisible(true);
    if (!def.peekMs) {
      g.current.locked = false;
      instruct();
      return undefined;
    }
    api.setInstruction(LINES.look);
    void say(LINES.look);
    const id = timers.after(def.peekMs, () => {
      setPeek(false);
      g.current.locked = false;
      instruct();
    });
    return () => timers.cancel(id);
  }, [api, def.pairs, def.peekMs, instruct, timers]);

  const finish = useCallback(() => {
    const st = g.current;
    if (st.finished) return;
    st.finished = true;
    onFinish({ score: st.score, stars: starsFor(st.turns, def.pairs), headline: 'ALL PAIRS FOUND!' });
  }, [def.pairs, onFinish]);

  // A found pair flies to its slot on the shelf.
  const flyToShelf = useCallback((a: number, b: number, pair: string) => {
    const st = g.current;
    const index = st.shelved++;
    const target = slotEls.current[index]?.getBoundingClientRect();
    const next: Record<number, Fly> = {};
    for (const id of [a, b]) {
      const r = cardEls.current[id]?.getBoundingClientRect();
      if (!r || !target) continue;
      next[id] = {
        dx: target.left + target.width / 2 - (r.left + r.width / 2),
        dy: target.top + target.height / 2 - (r.top + r.height / 2),
        s: target.width / r.width,
      };
    }
    setFly(f => ({ ...f, ...next }));
    timers.after(reduced ? 50 : 480, () => {
      setGone(x => [...x, a, b]);
      setShelf(s => [...s, pair]);
      sfx.place();
      api.setProgress(index + 1, def.pairs);
      if (index + 1 >= def.pairs) timers.after(700, finish);
    });
  }, [api, def.pairs, finish, reduced, timers]);

  const flip = useCallback((id: number) => {
    const st = g.current;
    if (st.locked || st.finished || st.open.includes(id) || st.open.length >= 2) return;
    if (st.matched.has(id)) return;
    poke();
    const card = cards[id];
    sfx.pop();
    st.open = [...st.open, id];
    setOpen(st.open);
    const name = nameClip(card);

    if (st.open.length === 1) {
      if (st.helpNext) {
        // Gentle help: the partner of this card glows for a moment.
        st.helpNext = false;
        const partner = cards.find(c => c.pair === card.pair && c.id !== id)!;
        setHelpId(partner.id);
        timers.after(1800, () => setHelpId(h => (h === partner.id ? null : h)));
        void (name ? say(name, LINES.help) : say(LINES.help));
      } else if (name) {
        void say(name);
      }
      return;
    }

    const [a, b] = st.open;
    st.turns += 1;
    setHelpId(null);
    if (cards[a].pair === cards[b].pair) {
      const firstTry = !st.missSinceMatch;
      st.open = [];
      st.found += 1;
      st.score += PAIR_POINTS + (firstTry ? STREAK_BONUS : 0);
      st.missSinceMatch = false;
      st.missStreak = 0;
      st.firstStreak = firstTry ? st.firstStreak + 1 : 0;
      // On a roll: mismatches flip back a little sooner.
      if (st.firstStreak >= 3) st.hold = Math.max(700, st.hold - 150);
      st.matched.add(a);
      st.matched.add(b);
      setMatched(m => [...m, a, b]);
      setOpen([]);
      sfx.correct();
      emitQuestEvent('right');
      api.setScore(st.score);
      api.celebrate(firstTry);
      const r = cardEls.current[b]?.getBoundingClientRect();
      if (r) api.burst(r.left + r.width / 2, r.top + r.height / 2, '#6ee7b7');
      // Praise at most every second pair; never wait for the voice.
      const praise = st.found % 2 === 0 ? PRAISE[st.praise++ % PRAISE.length] : null;
      if (name && praise) void say(name, praise);
      else if (praise) void say(praise);
      else if (name) void say(name);
      const pair = cards[a].pair;
      timers.after(550, () => flyToShelf(a, b, pair));
      return;
    }

    // Not a pair: wobble, stay open for a moment, then turn back.
    st.locked = true;
    st.missSinceMatch = true;
    st.firstStreak = 0;
    st.missStreak += 1;
    if (st.missStreak >= 2) {
      st.helpNext = true;
      st.missStreak = 0;
      st.hold = Math.min(def.holdMs + 400, st.hold + 200);
    }
    if (name) void say(name);
    timers.after(320, () => { sfx.wrong(); emitQuestEvent('wrong'); setWrongPair([a, b]); });
    timers.after(st.hold, () => {
      st.open = [];
      st.locked = false;
      setOpen([]);
      setWrongPair([]);
    });
  }, [api, cards, def.holdMs, flyToShelf, poke, timers]);

  // Keyboard: arrows move the yellow ring over the cards still in play, Space or Enter turns one over.
  const move = (dc: number, dr: number) => {
    setKeyboard(true);
    let r = Math.floor(focus / cols);
    let c = focus % cols;
    for (let step = 0; step < cols * rows; step++) {
      c += dc;
      r += dr;
      if (c < 0 || c >= cols || r < 0 || r >= rows) return;
      const i = r * cols + c;
      if (i < cards.length && !matched.includes(i)) { setFocus(i); return; }
    }
  };
  useKeys({
    ArrowLeft: () => move(-1, 0),
    ArrowRight: () => move(1, 0),
    ArrowUp: () => move(0, -1),
    ArrowDown: () => move(0, 1),
    ' ': () => { setKeyboard(true); flip(focus); },
    Enter: () => { setKeyboard(true); flip(focus); },
  }, !paused);

  // Idle hint: the partner of an open card, or else the first card still face down.
  const hint = !idle || peek ? null
    : open.length === 1 ? cards.find(c => c.pair === cards[open[0]].pair && c.id !== open[0])?.id ?? null
      : open.length === 0 ? cards.find(c => !matched.includes(c.id))?.id ?? null : null;

  return (
    <div ref={stageRef} className="relative h-full w-full overflow-hidden select-none"
      style={{ touchAction: 'none', WebkitUserSelect: 'none', WebkitTouchCallout: 'none' }}
      onPointerDown={() => setKeyboard(false)} onContextMenu={e => e.preventDefault()}>
      {W > 0 && (
        <div className={`absolute inset-0 flex ${landscape ? 'flex-row-reverse' : 'flex-col'} items-center justify-center`} style={{ padding: PAD, gap: PAD }}>
          {/* Shelf: one slot per pair; found pairs land here */}
          <div className={`flex flex-wrap ${landscape ? 'flex-col h-full' : 'w-full'} items-center justify-center gap-1.5 rounded-3xl bg-white/5 p-1`}
            style={landscape ? { width: shelfThick } : { height: shelfThick }} aria-label={`${shelf.length} of ${def.pairs} pairs found`}>
            {Array.from({ length: def.pairs }, (_, i) => (
              <div key={i} ref={el => { slotEls.current[i] = el; }}
                className={`flex items-center justify-center rounded-2xl ${shelf[i] ? 'bg-emerald-400/25' : 'border-2 border-dashed border-white/20'}`}
                style={{ width: slot, height: slot }}>
                {shelf[i] && (
                  <motion.span initial={{ scale: 0 }} animate={{ scale: [0, 1.3, 1] }} transition={{ duration: 0.35 }}>
                    <ShelfView face={shelfCard(cards, shelf[i]).face} size={slot} />
                  </motion.span>
                )}
              </div>
            ))}
          </div>

          {/* Board */}
          <div className="grid" style={{ gridTemplateColumns: `repeat(${cols}, ${size}px)`, gap }}>
            {cards.map(card => {
              const id = card.id;
              const faceUp = peek || open.includes(id) || matched.includes(id);
              const f = fly[id];
              const wrong = wrongPair.includes(id);
              const isMatched = matched.includes(id);
              const glow = helpId === id || hint === id;
              return (
                <div key={id} ref={el => { cardEls.current[id] = el; }} style={{ width: size, height: size, perspective: 900, visibility: gone.includes(id) ? 'hidden' : 'visible' }}>
                  <motion.div className="relative h-full w-full"
                    animate={f ? { x: f.dx, y: f.dy, scale: f.s, opacity: 0.3 } : wrong ? { x: [0, -10, 10, -6, 6, 0] } : { x: 0, y: 0, scale: 1, opacity: 1 }}
                    transition={f ? { duration: 0.45, ease: 'easeInOut' } : { duration: 0.4 }}>
                    <motion.div role="button" aria-label={faceUp ? labelFor(card) : 'Card face down'}
                      className="relative h-full w-full cursor-pointer"
                      style={{ transformStyle: 'preserve-3d' }}
                      animate={{ rotateY: faceUp ? 180 : 0 }}
                      transition={{ duration: reduced ? 0 : 0.3, ease: 'easeInOut' }}
                      whileTap={faceUp ? undefined : { scale: 0.94 }}
                      onPointerDown={e => { e.preventDefault(); flip(id); }}>
                      {/* back */}
                      <motion.div className={`absolute inset-0 overflow-hidden rounded-3xl border-4 border-b-8 border-white/25 shadow-xl
                          ${glow ? 'ring-8 ring-yellow-300' : keyboard && focus === id ? 'ring-4 ring-yellow-300' : ''}`}
                        style={{ backfaceVisibility: 'hidden', WebkitBackfaceVisibility: 'hidden' }}
                        animate={hint === id && !helpId && !reduced ? { scale: [1, 1.06, 1] } : { scale: 1 }}
                        transition={hint === id ? { duration: 1.1, repeat: Infinity } : { duration: 0.2 }}>
                        <CardBack level={level} />
                      </motion.div>
                      {/* front */}
                      <motion.div className={`absolute inset-0 flex items-center justify-center rounded-3xl border-4 border-b-8 shadow-xl
                          ${isMatched ? 'bg-emerald-50 border-emerald-400 ring-4 ring-emerald-300' : wrong ? 'bg-amber-50 border-amber-300 ring-4 ring-amber-300' : 'bg-slate-50 border-violet-300'}
                          ${!isMatched && !wrong && keyboard && focus === id ? 'ring-4 ring-yellow-300' : ''}`}
                        style={{ backfaceVisibility: 'hidden', WebkitBackfaceVisibility: 'hidden', rotateY: 180 }}
                        animate={isMatched && !f ? { scale: [1, 1.15, 1] } : { scale: 1 }}
                        transition={{ duration: 0.35 }}>
                        <FaceView face={card.face} size={size} />
                      </motion.div>
                    </motion.div>
                  </motion.div>
                </div>
              );
            })}
          </div>
        </div>
      )}
    </div>
  );
}

function labelFor(card: Card): string {
  const f = card.face;
  switch (f.kind) {
    case 'picture': return card.picture ?? 'picture';
    case 'word': return f.text;
    case 'number': return String(f.n);
    case 'dots': return `${f.n} dots`;
    case 'sum': return `${f.a} plus ${f.b}`;
  }
}
