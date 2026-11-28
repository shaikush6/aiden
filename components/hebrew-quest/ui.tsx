'use client';

import { useCallback, useEffect, useRef, useState, type ReactNode } from 'react';
import { motion } from 'framer-motion';
import { stopAudio } from '@/lib/audio-player';
import { sfx } from '@/lib/sfx';
import { emitQuestEvent } from '@/lib/reading-quest/events';
import { hebClip, hebSay, hebWord } from '@/lib/hebrew-quest/audio';
import { HEB_PRAISE, HEB_RETRY, HL, pickLine } from '@/lib/hebrew-quest/lines';
import { Guide, useAlive, type StepResult } from '@/components/reading-quest/ui';

export type { StepResult };

/** A font stack that draws nikud cleanly on iPad, Mac, Windows and Android. */
export const HEB_FONT = { fontFamily: "'Arial Hebrew', 'SF Hebrew', 'Noto Sans Hebrew', 'Segoe UI', 'David', sans-serif" } as const;

const SIZE = { sm: 'text-3xl', md: 'text-5xl', lg: 'text-7xl', xl: 'text-8xl' } as const;

/** Hebrew with nikud, big and right-to-left. Tap it to hear it (slowly, as a word). */
export function HebText({ text, size = 'lg', onTap, className = '' }: { text: string; size?: keyof typeof SIZE; onTap?: () => void; className?: string }) {
  const inner = (
    <span dir="rtl" lang="he" style={HEB_FONT} className={`${SIZE[size]} font-bold leading-[1.35] text-slate-800 dark:text-slate-100 ${className}`}>
      {text}
    </span>
  );
  if (onTap === undefined) return inner;
  return (
    <motion.button type="button" whileTap={{ scale: 0.94 }} onClick={onTap} aria-label={text} className="rounded-2xl px-1">
      {inner}
    </motion.button>
  );
}

/** Read a word aloud, slowly and clearly. */
export const tapWord = (text: string) => () => { void hebWord(text); };

/** The guide (Kit) speaking Hebrew. */
export function HebGuide({ text, onReplay }: { text: string; onReplay: () => void }) {
  return (
    <div dir="rtl" lang="he" style={HEB_FONT}>
      <Guide text={text} onReplay={onReplay} />
    </div>
  );
}

/** Say teacher lines (and clips) when the step appears; stop when it goes. */
export function useHebSayOnMount(...parts: Parameters<typeof hebSay>) {
  const ref = useRef(parts);
  useEffect(() => {
    void hebSay(...ref.current);
    return () => stopAudio();
  }, []);
}

const wait = (ms: number) => new Promise(r => setTimeout(r, ms));

/**
 * The answer flow, in Hebrew: right → praise → done. First miss → try again. Second miss → show the answer → done.
 * Same rules as the English quest, so the two feel the same.
 */
export function useHebAnswer(onDone: (r: StepResult) => void) {
  const alive = useAlive();
  const [busy, setBusy] = useState(false);
  const [wrongPick, setWrongPick] = useState<string | null>(null);
  const [status, setStatus] = useState<'asking' | 'right' | 'reveal'>('asking');
  const locked = useRef(false);
  const misses = useRef(0);

  const right = useCallback(async (after?: () => Promise<unknown>) => {
    if (locked.current) return;
    locked.current = true;
    setBusy(true);
    setStatus('right');
    sfx.correct();
    emitQuestEvent('right');
    try { if (after) await after(); } catch { /* carry on */ }
    if (!alive.current) return;
    await Promise.all([hebSay(pickLine(HEB_PRAISE)).catch(() => false), wait(700)]);
    if (alive.current) onDone({ firstTry: misses.current === 0 });
  }, [onDone, alive]);

  const wrong = useCallback(async (key: string, reveal?: () => Promise<unknown>) => {
    if (locked.current) return;
    locked.current = true;
    setBusy(true);
    const n = ++misses.current;
    sfx.wrong();
    emitQuestEvent('wrong');
    setWrongPick(key);
    if (n < 2) {
      await Promise.all([hebSay(pickLine(HEB_RETRY)).catch(() => false), wait(900)]);
      if (!alive.current) return;
      setWrongPick(null);
      setBusy(false);
      locked.current = false;
      return;
    }
    setStatus('reveal');
    await Promise.all([hebSay(HL.reveal).catch(() => false), wait(600)]);
    if (!alive.current) return;
    try { if (reveal) await reveal(); } catch { /* carry on */ }
    await wait(1200);
    if (alive.current) onDone({ firstTry: false });
  }, [onDone, alive]);

  const stateFor = (key: string, correct: string): 'idle' | 'right' | 'wrong' | 'reveal' => {
    if (status !== 'asking' && key === correct) return status === 'right' ? 'right' : 'reveal';
    if (wrongPick === key) return 'wrong';
    return 'idle';
  };

  return { right, wrong, busy, stateFor, status };
}

/** A big round "hear it" button. */
export function EarButton({ onClick, label = 'שְׁמַע שׁוּב' }: { onClick: () => void; label?: string }) {
  return (
    <motion.button
      type="button"
      onClick={onClick}
      whileTap={{ scale: 0.9 }}
      animate={{ scale: [1, 1.06, 1] }}
      transition={{ duration: 1.6, repeat: Infinity }}
      className="w-28 h-28 rounded-full bg-sky-500 border-b-8 border-sky-700 shadow-xl text-6xl flex items-center justify-center"
      aria-label={label}
    >
      👂
    </motion.button>
  );
}

export function HebButton({ onClick, children, color = 'bg-emerald-500 border-emerald-700' }: { onClick: () => void; children: ReactNode; color?: string }) {
  return (
    <motion.button
      type="button"
      whileTap={{ scale: 0.92 }}
      whileHover={{ scale: 1.04 }}
      onClick={onClick}
      dir="rtl"
      style={HEB_FONT}
      className={`${color} border-b-8 rounded-3xl px-8 py-4 font-black text-3xl text-white shadow-xl`}
    >
      {children}
    </motion.button>
  );
}

/** A line as a clip, for the times a word or syllable is said in the middle of a sentence. */
export const wordClip = (text: string) => hebClip(text, 'word');
