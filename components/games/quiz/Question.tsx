'use client';

// One Brain Quiz question: the picture on top, three big answer cards below, each with a 🔊 button that
// reads it. The question is spoken when it appears (word answers are then read one by one, each card
// lighting up as it is read). Right → praise; first miss → try again; second miss → the answer is shown.
import { useCallback, useEffect, useRef, useState } from 'react';
import { motion } from 'framer-motion';
import { lineClip, say } from '@/lib/reading-quest/audio';
import { numberName } from '@/lib/number-land/words';
import { POINTS, type Asked, type Outcome } from '@/lib/games/quiz/round';
import type { QuizOption } from '@/lib/games/quiz/data';
import type { ShellApi } from '@/lib/games/types';
import { ChoiceCard, useAlive, useAnswer } from '@/components/reading-quest/ui';
import { useIdleHint, useKeys, useReducedMotion } from '../hooks';
import VisualView from './Visual';

/** What an answer sounds like: numbers use the allowlisted number words, everything else is a quiz line. */
function optionSpeech(o: QuizOption) {
  return o.num !== undefined ? lineClip(numberName(o.num), 'word') : o.say;
}

/** A miss is amber, never red: this recolours the shared card's miss state. */
const MISS = '[&>button]:bg-amber-100 [&>button]:border-amber-400 dark:[&>button]:bg-amber-900/50';

function OptionFace({ o, compact }: { o: QuizOption; compact: boolean }) {
  if (o.pic && !o.text) {
    const many = [...o.pic].length > 2;
    return <span className={`${many ? (compact ? 'text-3xl' : 'text-4xl') : compact ? 'text-5xl' : 'text-7xl'} leading-none`} role="img" aria-hidden>{o.pic}</span>;
  }
  const isNum = o.num !== undefined;
  const long = (o.text?.length ?? 0) > 9;
  return (
    <span className="flex flex-col items-center gap-1 text-slate-800 dark:text-white">
      {o.pic && <span className={`${compact ? 'text-4xl' : 'text-5xl'} leading-none`} aria-hidden>{o.pic}</span>}
      <span className={`font-black leading-tight text-center ${isNum ? (compact ? 'text-5xl' : 'text-6xl') : long ? 'text-xl' : 'text-2xl sm:text-3xl'}`}>{o.text}</span>
    </span>
  );
}

export default function Question({
  asked, intro, paused, api, baseScore, compact, chips, kbd, onDone,
}: {
  asked: Asked;
  /** Said before the first question of a round (the category's name). */
  intro?: string;
  paused: boolean;
  api: ShellApi;
  baseScore: number;
  compact: boolean;
  /** Room for the 🔊 button under each answer (very short screens skip it; the guide's 🔊 still reads them). */
  chips: boolean;
  /** The keyboard was the last input: show the yellow focus ring. */
  kbd: boolean;
  onDone: (outcome: Outcome) => void;
}) {
  const { q, options, answer: right } = asked;
  const alive = useAlive();
  const misses = useRef(0);
  const outcome = useRef<Outcome>('first');
  const tapLock = useRef(false);
  const introDone = useRef(false);
  const onDoneRef = useRef(onDone);
  useEffect(() => { onDoneRef.current = onDone; });
  const answer = useAnswer(useCallback(() => onDoneRef.current(outcome.current), []));
  const statusRef = useRef(answer.status);
  useEffect(() => { statusRef.current = answer.status; });
  const [reading, setReading] = useState<number | null>(null);
  const [focus, setFocus] = useState(0);
  const cards = useRef<(HTMLDivElement | null)[]>([]);
  // After a while with no tap, the 🔊 buttons pulse gently: "you can hear the answers".
  const { idle, poke } = useIdleHint(8000, paused);
  const reduced = useReducedMotion();
  const hint = idle && !reduced && answer.status === 'asking';
  // Word answers are read out after the question; numbers and pictures he can see for himself.
  const readOut = options.some(o => o.num === undefined && !!o.text);

  // The latest speak function, so the effects below never need to restart when it changes.
  const speakRef = useRef<() => Promise<void>>(async () => {});
  useEffect(() => {
    const readOptions = async () => {
      for (let i = 0; i < options.length; i++) {
        if (!alive.current || statusRef.current !== 'asking') break;
        setReading(i);
        const ok = await say(optionSpeech(options[i]));
        if (!ok) break;
      }
      if (alive.current) setReading(null);
    };
    speakRef.current = async () => {
      const parts = intro && !introDone.current ? [intro, q.say] : [q.say];
      const ok = await say(...parts);
      if (ok) introDone.current = true;
      if (ok && alive.current && readOut) await readOptions();
    };
  });

  // The guide strip shows the question; 🔊 and R say it again.
  useEffect(() => { api.setInstruction(q.say, () => void speakRef.current()); }, [api, q.say]);

  // Speak when the question appears, and again when play resumes after a pause.
  useEffect(() => {
    if (paused || statusRef.current !== 'asking') return;
    void speakRef.current();
  }, [paused]);

  // Let taps through again once a first miss has wobbled and "try again" is done.
  useEffect(() => { if (!answer.busy) tapLock.current = false; }, [answer.busy]);

  const choose = (i: number) => {
    if (paused || tapLock.current || answer.busy) return;
    tapLock.current = true;
    poke();
    setReading(null);
    if (i === right) {
      outcome.current = misses.current === 0 ? 'first' : 'retry';
      api.celebrate(misses.current === 0);
      api.setScore(baseScore + POINTS[outcome.current]);
      const box = cards.current[i]?.getBoundingClientRect();
      if (box) api.burst(box.left + box.width / 2, box.top + box.height / 2);
      void answer.right();
      return;
    }
    misses.current += 1;
    if (misses.current >= 2) { outcome.current = 'shown'; api.celebrate(false); }
    void answer.wrong(String(i), () => say(optionSpeech(options[right])));
  };

  const hear = (i: number) => { poke(); setReading(null); void say(optionSpeech(options[i])); };

  const keys: Record<string, () => void> = {
    ArrowLeft: () => setFocus(f => (f + options.length - 1) % options.length),
    ArrowRight: () => setFocus(f => (f + 1) % options.length),
    // With the ring hidden, the first Enter only shows which card it would pick.
    Enter: () => { if (kbd) choose(focus); },
    ' ': () => { if (kbd) choose(focus); },
  };
  keys.ArrowUp = keys.ArrowLeft;
  keys.ArrowDown = keys.ArrowRight;
  options.forEach((_, i) => { keys[String(i + 1)] = () => choose(i); });
  useKeys(keys, !paused);

  const solved = answer.status === 'asking' ? null : options[right];
  const cardH = compact ? '[&>button]:min-h-[96px]' : '[&>button]:min-h-[140px]';

  return (
    <div className="h-full w-full flex flex-col items-center gap-2 sm:gap-3 px-3 pt-1 pb-2 overflow-hidden">
      <div className="flex-1 min-h-0 w-full max-w-5xl">
        <VisualView visual={q.visual} solved={solved} fallback="🧠" />
      </div>
      <div className="w-full max-w-4xl grid gap-3 sm:gap-5 shrink-0" style={{ gridTemplateColumns: `repeat(${options.length}, minmax(0, 1fr))` }}>
        {options.map((o, i) => {
          const state = answer.stateFor(String(i), String(right));
          return (
          <motion.div key={i} className="flex flex-col items-center gap-2 min-w-0"
            initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0, scale: reading === i ? 1.05 : 1 }} transition={{ delay: i * 0.06, duration: 0.25 }}>
            <div ref={el => { cards.current[i] = el; }}
              className={`w-full rounded-3xl [&>button]:w-full [&>button]:min-w-0 ${cardH} ${state === 'wrong' ? MISS : ''}
                ${reading === i ? 'ring-4 ring-sky-300' : ''} ${kbd && focus === i ? 'ring-4 ring-yellow-300 ring-offset-4 ring-offset-indigo-950' : ''}`}>
              <ChoiceCard state={state} onClick={() => choose(i)} disabled={answer.busy} label={o.say}>
                <OptionFace o={o} compact={compact} />
              </ChoiceCard>
            </div>
            {chips && <motion.button type="button" onClick={() => hear(i)} whileTap={{ scale: 0.85 }} aria-label={`Hear ${o.say}`}
              animate={hint ? { scale: [1, 1.15, 1] } : { scale: 1 }}
              transition={hint ? { duration: 1.2, repeat: Infinity, delay: i * 0.2 } : { duration: 0.2 }}
              className="w-16 h-16 shrink-0 rounded-full bg-sky-500 border-b-4 border-sky-700 text-white text-2xl shadow-lg flex items-center justify-center">
              🔊
            </motion.button>}
          </motion.div>
          );
        })}
      </div>
    </div>
  );
}
