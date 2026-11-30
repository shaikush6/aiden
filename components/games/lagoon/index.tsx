'use client';

// 🎣 Letter Lagoon: a pictured word with empty letter boxes sits on top; fish carrying letters swim below.
// He hooks the fish with the next letter (tap or click a fish, or type the letter) and it flies into its box.
// Canvas for the water and fish (positions live in the engine, never in React state); DOM for the word boxes.
import { useCallback, useEffect, useRef, useState, type PointerEvent as ReactPointerEvent } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import { phonemeClips, say, wordClip } from '@/lib/reading-quest/audio';
import { sfx } from '@/lib/sfx';
import { LINES } from '@/lib/games/lines/lagoon';
import type { GameProps } from '@/lib/games/types';
import {
  H, PANEL_H, PANEL_TOP, PIC_W, SURFACE, TAP_R, W, aimFish, createLagoon, dropAt, dropStraight, fishAt, headline,
  levelCfg, moveBoat, panelLayout, roundStars, startAssist, startWord, step, typeLetter, wordScore,
  type LagoonEvent, type LagoonState,
} from '@/lib/games/lagoon/engine';
import { pickRound, type LagoonWord } from '@/lib/games/lagoon/words';
import { seededRandom } from '@/lib/games/lagoon/random';
import { fitScale, useGameLoop, useHeldKeys, useIdleHint, useReducedMotion, useStageSize, useTimers } from '../hooks';
import { createPainter, type PaintOptions } from './draw';

const ROUND_WORDS = 5;
/** Seconds the finished word is celebrated before the next one (longer if the voice is still talking). */
const CELEBRATE = 2.4;

interface Flyer { id: number; label: string; fx: number; fy: number; tx: number; ty: number }

interface Tally {
  slotMisses: number; streak: number; missRun: number; wrong: number; wordWrong: number; score: number;
  words: number; praise: number; celebT: number; celebrating: boolean; voiceDone: boolean; finished: boolean;
  hintSpoken: boolean; flyerId: number;
}

const labelsOf = (w: LagoonWord) => w.units.map(u => u.label);

export default function Game({ level, paused, api, onFinish }: GameProps) {
  const cfg = levelCfg(level);
  const [setup] = useState(() => {
    const seed = Math.floor(Math.random() * 1e9);
    return { seed, words: pickRound(cfg.tier, ROUND_WORDS, seededRandom(seed)) };
  });
  const words = setup.words;
  const [wordIdx, setWordIdx] = useState(0);
  const [filled, setFilled] = useState(0);
  const [shown, setShown] = useState(0);
  const [flyers, setFlyers] = useState<Flyer[]>([]);
  const [wobble, setWobble] = useState({ n: 0, slot: -1 });
  const [reveal, setReveal] = useState(false);
  const [done, setDone] = useState(false);

  const engRef = useRef<LagoonState | null>(null);
  const tally = useRef<Tally>({
    slotMisses: 0, streak: 0, missRun: 0, wrong: 0, wordWrong: 0, score: 0, words: 0, praise: 0, celebT: 0,
    celebrating: false, voiceDone: false, finished: false, hintSpoken: false, flyerId: 0,
  });
  const wordIdxRef = useRef(0);
  const keyboardRef = useRef(false);
  const aliveRef = useRef(true);
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const boxRef = useRef<HTMLDivElement | null>(null);
  const paintRef = useRef<((s: LagoonState, o: PaintOptions) => void) | null>(null);
  const fontRef = useRef('sans-serif');

  const { ref: stageRef, width: stageW, height: stageH } = useStageSize<HTMLDivElement>();
  const scale = fitScale(stageW, stageH, W, H);
  const reduced = useReducedMotion();
  const held = useHeldKeys(!paused);
  const { after } = useTimers();
  const { idle, poke } = useIdleHint(6000, paused || done);

  const word = words[wordIdx];
  const units = labelsOf(word);
  const layout = panelLayout(units);

  const speakWord = useCallback((w: LagoonWord) => () => void say(LINES.spell, wordClip(w.word)), []);

  // Mount: build the lagoon, start the first word, and hide Kit's strip (the boxes say what to do).
  useEffect(() => {
    aliveRef.current = true;
    const s = createLagoon(cfg, seededRandom(setup.seed + 1));
    engRef.current = s;
    startWord(s, labelsOf(setup.words[0]));
    api.setGuideVisible(false);
    api.setProgress(0, setup.words.length);
    api.setScore(0);
    api.setInstruction(LINES.spell, speakWord(setup.words[0]));
    const intro = level <= 1 ? [LINES.howTo] : cfg.hidePicture ? [LINES.listen] : [];
    void say(...intro, LINES.spell, wordClip(setup.words[0].word));
    return () => { aliveRef.current = false; engRef.current = null; };
  }, [api, cfg, level, setup, speakWord]);

  // Canvas size follows the stage (sharp on retina, device-pixel-ratio capped at 2).
  useEffect(() => {
    const c = canvasRef.current;
    if (!c || !scale) return;
    fontRef.current = getComputedStyle(c).fontFamily || 'sans-serif';
    const dpr = Math.min(2, window.devicePixelRatio || 1);
    c.width = Math.round(W * scale * dpr);
    c.height = Math.round(H * scale * dpr);
    const ctx = c.getContext('2d');
    if (!ctx) return;
    ctx.setTransform(scale * dpr, 0, 0, scale * dpr, 0, 0);
    paintRef.current = createPainter(ctx);
    const s = engRef.current;
    if (s) paintRef.current(s, { font: fontRef.current, reduced, keyboard: keyboardRef.current });
  }, [scale, reduced, stageW, stageH]);

  // Idle hint: after 6 s the next fish glows (and once per box, "What comes next?").
  useEffect(() => {
    const s = engRef.current;
    if (!s) return;
    s.hint = idle && s.wordActive;
    const t = tally.current;
    if (idle && s.wordActive && !s.assist && !t.hintSpoken) { t.hintSpoken = true; void say(LINES.whatNext); }
  }, [idle]);

  /** Screen point (for the shell's sparkle burst) of a logical point. */
  const toScreen = (x: number, y: number) => {
    const r = boxRef.current?.getBoundingClientRect();
    return r ? { x: r.left + x * scale, y: r.top + y * scale } : { x: 0, y: 0 };
  };

  const nextWord = () => {
    const t = tally.current;
    if (t.words >= words.length) {
      if (t.finished) return;
      t.finished = true;
      const stars = roundStars(t.wrong);
      onFinish({ score: t.score, stars, headline: headline(stars) });
      return;
    }
    const s = engRef.current;
    if (!s) return;
    const i = wordIdxRef.current + 1;
    wordIdxRef.current = i;
    const w = words[i];
    t.wordWrong = 0;
    t.slotMisses = 0;
    t.hintSpoken = false;
    startWord(s, labelsOf(w));
    setWordIdx(i);
    setFilled(0);
    setShown(0);
    setReveal(false);
    setDone(false);
    setWobble({ n: 0, slot: -1 });
    poke();
    api.setInstruction(LINES.spell, speakWord(w));
    void say(LINES.spell, wordClip(w.word));
  };

  const onEvent = (ev: LagoonEvent, s: LagoonState) => {
    const t = tally.current;
    const w = words[wordIdxRef.current];
    switch (ev.type) {
      case 'drop': sfx.whoosh(); break;
      case 'catch': sfx.pop(); break;
      case 'miss': {
        sfx.wrong();
        t.wrong++;
        t.wordWrong++;
        t.slotMisses++;
        t.streak = 0;
        t.missRun++;
        if (t.missRun >= 2) { s.heat = Math.max(-2, s.heat - 1); s.slowT = 8; t.missRun = 0; }
        const missSlot = s.filled;
        setWobble(k => ({ n: k.n + 1, slot: missSlot }));
        if (t.slotMisses === 1) void say(LINES.notNext);
        else {
          // Second miss on this box: show the answer (the hook catches the right fish by itself).
          void say(LINES.watch);
          startAssist(s);
          setReveal(true);
        }
        break;
      }
      case 'land': {
        const firstTry = t.slotMisses === 0;
        api.celebrate(firstTry);
        sfx.correct();
        if (firstTry) {
          t.streak++;
          t.missRun = 0;
          if (t.streak >= 3) { s.heat = Math.min(2, s.heat + 1); t.streak = 0; }
        }
        t.slotMisses = 0;
        t.hintSpoken = false;
        poke();
        setFilled(ev.index + 1);
        const slot = panelLayout(labelsOf(w)).slots[ev.index];
        const id = ++t.flyerId;
        const tx = slot.x + slot.w / 2;
        const ty = PANEL_TOP + PANEL_H / 2;
        setFlyers(f => [...f, { id, label: ev.label, fx: ev.x, fy: ev.y, tx, ty }]);
        after(460, () => {
          setFlyers(f => f.filter(x => x.id !== id));
          setShown(n => Math.max(n, ev.index + 1));
          sfx.place();
          const p = toScreen(tx, ty);
          api.burst(p.x, p.y);
        });
        // The letter's sound (for the last letter it starts the "You spelled ..." line below).
        if (ev.index < w.units.length - 1) void say(phonemeClips(w.units[ev.index].phoneme));
        break;
      }
      case 'word': {
        t.words++;
        t.score += wordScore(t.wordWrong);
        api.setScore(t.score);
        api.setProgress(t.words, words.length);
        t.celebrating = true;
        t.celebT = CELEBRATE;
        t.voiceDone = false;
        t.praise++;
        setDone(true);
        setReveal(true);
        after(500, () => sfx.sparkle());
        const last = w.units[w.units.length - 1];
        const praise = t.praise % 2 === 0 ? [LINES.greatCatch] : [];
        void say(phonemeClips(last.phoneme), LINES.youSpelled, wordClip(w.word), ...praise).then(() => {
          if (aliveRef.current) tally.current.voiceDone = true;
        });
        break;
      }
      default: break;
    }
  };

  useGameLoop(dt => {
    const s = engRef.current;
    if (!s) return;
    step(s, dt, { left: held.current.has('ArrowLeft'), right: held.current.has('ArrowRight') });
    for (let i = 0; i < s.events.length; i++) onEvent(s.events[i], s);
    const t = tally.current;
    if (t.celebrating) {
      t.celebT -= dt;
      if (t.celebT <= 0 && (t.voiceDone || t.celebT < -3)) { t.celebrating = false; nextWord(); }
    }
    paintRef.current?.(s, { font: fontRef.current, reduced, keyboard: keyboardRef.current });
  }, paused);

  // Keyboard: ←/→ move the boat, Space/↓/Enter drop the hook, a letter sends the hook to that fish.
  // Letters are this game's input, so they are kept from the shell (whose P and R would pause or repeat).
  useEffect(() => {
    if (paused) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.metaKey || e.ctrlKey || e.altKey) return;
      const target = e.target as HTMLElement | null;
      if (target && (target.tagName === 'INPUT' || target.tagName === 'TEXTAREA' || target.isContentEditable)) return;
      const s = engRef.current;
      const k = e.key.length === 1 ? e.key.toLowerCase() : e.key;
      if (/^[a-z]$/.test(k)) {
        e.preventDefault();
        e.stopPropagation();
        if (e.repeat || !s) return;
        keyboardRef.current = true;
        poke();
        if (typeLetter(s, k) < 0 && s.wordActive && !s.assist) sfx.tick();
        return;
      }
      if (k === 'ArrowLeft' || k === 'ArrowRight') { keyboardRef.current = true; poke(); return; }
      if (k === 'ArrowDown' || k === ' ' || k === 'Enter') {
        // A focused shell button keeps its own Space/Enter.
        if (target?.closest('button')) return;
        e.preventDefault();
        keyboardRef.current = true;
        poke();
        if (!e.repeat && s) dropStraight(s);
      }
    };
    window.addEventListener('keydown', onKey, true);
    return () => window.removeEventListener('keydown', onKey, true);
  }, [paused, poke]);

  // Tap or click: a fish → hook it; open water → drop the hook there; sky → move the boat.
  const onPointerDown = (e: ReactPointerEvent<HTMLDivElement>) => {
    const s = engRef.current;
    const box = boxRef.current;
    if (!s || !box || paused) return;
    if (document.activeElement instanceof HTMLElement) document.activeElement.blur();
    keyboardRef.current = false;
    poke();
    const r = box.getBoundingClientRect();
    const x = (e.clientX - r.left) / scale;
    const y = (e.clientY - r.top) / scale;
    const f = fishAt(s, x, y, Math.max(TAP_R, 40 / scale));
    if (f) aimFish(s, f.id);
    else if (y > SURFACE) dropAt(s, x, y);
    else moveBoat(s, x);
  };

  const hearWord = (e: React.MouseEvent) => {
    e.stopPropagation();
    poke();
    void say(wordClip(word.word));
  };

  const showPicture = !cfg.hidePicture || reveal;
  const left = Math.max(0, (stageW - W * scale) / 2);
  const top = Math.max(0, (stageH - H * scale) / 2);

  return (
    <div ref={stageRef} className="relative h-full w-full overflow-hidden select-none" style={{ touchAction: 'none' }}
      onContextMenu={e => e.preventDefault()}>
      {scale > 0 && stageW > 0 && (
        <div ref={boxRef} onPointerDown={onPointerDown}
          className="absolute rounded-[2rem] overflow-hidden shadow-2xl ring-4 ring-white/10"
          style={{ width: W, height: H, left, top, transform: `scale(${scale})`, transformOrigin: 'top left' }}>
          <canvas ref={canvasRef} className="absolute inset-0" style={{ width: W, height: H }}
            role="img" aria-label="A lagoon with fish carrying letters" />

          {/* Picture card: tap to hear the word again. */}
          <motion.button type="button" tabIndex={-1} onPointerDown={e => e.stopPropagation()} onClick={hearWord}
            aria-label="Hear the word"
            className="absolute rounded-3xl bg-white border-4 border-b-8 border-sky-300 shadow-xl flex items-center justify-center outline-none"
            style={{ left: layout.picX, top: PANEL_TOP, width: PIC_W, height: PANEL_H }}
            animate={done && !reduced ? { rotate: [0, -12, 12, -8, 8, 0], scale: [1, 1.18, 1.1, 1.18, 1] } : { rotate: 0, scale: 1 }}
            transition={{ duration: 0.9 }} whileTap={{ scale: 0.94, y: 4 }}>
            <AnimatePresence mode="wait" initial={false}>
              <motion.span key={showPicture ? `pic-${wordIdx}` : `ear-${wordIdx}`} className="text-7xl leading-none" aria-hidden
                initial={{ scale: 0.4, opacity: 0 }} animate={{ scale: 1, opacity: 1 }} exit={{ scale: 0.4, opacity: 0 }}>
                {showPicture ? word.emoji : '🔊'}
              </motion.span>
            </AnimatePresence>
          </motion.button>

          {/* Letter boxes. */}
          {layout.slots.map((slot, i) => {
            const isShown = i < shown;
            const current = !done && i === filled;
            return (
              <motion.div key={`${wordIdx}-${i}`} aria-label={isShown ? units[i] : 'empty box'}
                className={`absolute pointer-events-none rounded-3xl border-4 border-b-8 flex items-center justify-center font-black text-6xl leading-none
                  ${isShown ? 'bg-white border-emerald-300 text-slate-900' : current ? 'bg-white/30 border-yellow-300 text-white/45' : 'bg-white/20 border-white/40 text-white/45'}`}
                style={{ left: slot.x, top: PANEL_TOP, width: slot.w, height: PANEL_H }}
                initial={{ y: -20, opacity: 0 }}
                animate={isShown
                  ? { y: 0, opacity: 1, scale: reduced ? 1 : [1, 1.18, 1] }
                  : current && idle && !reduced
                    ? { y: 0, opacity: 1, scale: [1, 1.08, 1] }
                    : { y: 0, opacity: 1, scale: 1 }}
                transition={current && idle ? { duration: 1, repeat: Infinity } : { duration: 0.3, delay: isShown ? 0 : i * 0.06 }}>
                {isShown ? units[i] : cfg.ghost ? units[i] : ''}
                {current && wobble.slot === i && wobble.n > 0 && (
                  <motion.span key={wobble.n} className="absolute inset-0 rounded-[1.25rem] bg-amber-300/80"
                    initial={{ opacity: 1, x: 0 }} animate={{ opacity: 0, x: [0, -10, 10, -6, 6, 0] }} transition={{ duration: 0.5 }} />
                )}
              </motion.div>
            );
          })}

          {/* Letters flying from the hook into their boxes. */}
          {flyers.map(f => (
            <motion.div key={f.id} className="absolute pointer-events-none w-20 h-20 -ml-10 -mt-10 rounded-full bg-white border-4 border-emerald-300 shadow-xl flex items-center justify-center font-black text-5xl text-slate-900"
              initial={{ left: f.fx, top: f.fy, scale: 0.7 }} animate={{ left: f.tx, top: f.ty, scale: 1.1 }} transition={{ duration: 0.45, ease: 'easeOut' }}>
              {f.label}
            </motion.div>
          ))}
        </div>
      )}
    </div>
  );
}
