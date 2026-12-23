'use client';

// 🧩 PUZZLES mode of the Patterns tab: picture analogies ("this turns into that, so this turns into ...?").
// No reading: the levels are picked by picture, the instructions are spoken, and a wrong pick just fades out.
// After two wrong picks the right answer starts to glow, so a puzzle never becomes a wall.
// Stars per level are kept on this device (3 = no wrong picks, 2 = up to two, 1 = finished).
import { useCallback, useEffect, useMemo, useState } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import dynamic from 'next/dynamic';
import { ANALOGY_LEVELS, PROMPT, itemKey, type AnalogyLevel, type AnalogyPuzzle, type Item } from '@/lib/analogy/data';
import { speakEncouragement, speakText } from '@/lib/speech';
import { sfx } from '@/lib/sfx';
import SkipButton from '@/components/admin/SkipButton';
import Picture from './Picture';

const ReactConfetti = dynamic(() => import('react-confetti'), { ssr: false });

const STARS_KEY = 'aiden-analogy-stars';

function loadStars(): Record<string, number> {
  try { return JSON.parse(localStorage.getItem(STARS_KEY) ?? '{}') as Record<string, number>; } catch { return {}; }
}
function saveStars(stars: Record<string, number>) {
  try { localStorage.setItem(STARS_KEY, JSON.stringify(stars)); } catch { /* private mode: keep going */ }
}

/** Same options order every time for a puzzle, but not with the answer always first. */
function stableShuffle<T>(items: T[], seedText: string): T[] {
  let seed = 0;
  for (const ch of seedText) seed = (Math.imul(seed, 31) + ch.charCodeAt(0)) >>> 0;
  let state = (seed * 2654435761) >>> 0 || 1;
  const rand = () => { state = (Math.imul(state, 1664525) + 1013904223) >>> 0; return state / 4294967296; };
  const out = items.slice();
  for (let i = out.length - 1; i > 0; i--) {
    const j = Math.floor(rand() * (i + 1));
    [out[i], out[j]] = [out[j], out[i]];
  }
  return out;
}

function Tile({ item, empty = false }: { item?: Item; empty?: boolean }) {
  return (
    <div className={`w-16 h-16 sm:w-20 sm:h-20 rounded-2xl shadow flex items-center justify-center p-1.5 shrink-0
      ${empty ? 'border-4 border-dashed border-purple-400 bg-purple-50 dark:bg-slate-800' : 'bg-white'}`}>
      {empty
        ? <motion.span className="text-3xl font-black text-purple-400" animate={{ scale: [1, 1.15, 1] }} transition={{ duration: 1.2, repeat: Infinity }}>?</motion.span>
        : item && <Picture item={item} />}
    </div>
  );
}

const Arrow = () => <span className="text-xl font-black text-purple-400 shrink-0">→</span>;

function Board({ puzzle }: { puzzle: AnalogyPuzzle }) {
  const g = puzzle.given;
  if (puzzle.form === 'pair') {
    return (
      <div className="flex items-center justify-center gap-1.5 sm:gap-2">
        <Tile item={g[0]} /><Arrow /><Tile item={g[1]} />
        <span className="text-2xl font-black text-purple-500 mx-0.5 shrink-0">:</span>
        <Tile item={g[2]} /><Arrow /><Tile empty />
      </div>
    );
  }
  return (
    <div className="flex flex-col items-center gap-3">
      <div className="flex items-center gap-1.5 sm:gap-2"><Tile item={g[0]} /><Arrow /><Tile item={g[1]} /><Arrow /><Tile item={g[2]} /></div>
      <div className="h-0.5 w-40 bg-purple-200 rounded" />
      <div className="flex items-center gap-1.5 sm:gap-2"><Tile item={g[3]} /><Arrow /><Tile item={g[4]} /><Arrow /><Tile empty /></div>
    </div>
  );
}

function PuzzlePlayer({ level, onDone, onBack }: {
  level: AnalogyLevel;
  onDone: (mistakes: number) => void;
  onBack: () => void;
}) {
  const [index, setIndex] = useState(0);
  const [mistakes, setMistakes] = useState(0);
  const [wrongPicks, setWrongPicks] = useState<string[]>([]);
  const [solved, setSolved] = useState(false);
  const puzzle = level.puzzles[index];
  const answerKey = itemKey(puzzle.answer);
  const options = useMemo(() => stableShuffle(puzzle.options, puzzle.id), [puzzle]);
  const glow = wrongPicks.length >= 2 && !solved;

  useEffect(() => { void speakText(level.intro); }, [level]);

  const next = useCallback((addMistakes: number) => {
    setWrongPicks([]);
    setSolved(false);
    if (index + 1 >= level.puzzles.length) onDone(mistakes + addMistakes);
    else setIndex(i => i + 1);
  }, [index, level, mistakes, onDone]);

  // Move on a moment after a right answer, so the green tile and the cheer can land.
  useEffect(() => {
    if (!solved) return;
    const t = setTimeout(() => next(0), 1700);
    return () => clearTimeout(t);
  }, [solved, next]);

  const pick = (opt: Item) => {
    if (solved) return;
    const key = itemKey(opt);
    if (wrongPicks.includes(key)) return;
    if (key === answerKey) {
      sfx.correct();
      void speakEncouragement(true);
      setSolved(true);
    } else {
      sfx.wrong();
      void speakEncouragement(false);
      setWrongPicks(w => [...w, key]);
      setMistakes(m => m + 1);
    }
  };

  return (
    <div className="flex flex-col items-center gap-5 w-full max-w-md">
      <div className="flex items-center justify-between w-full">
        <motion.button whileTap={{ scale: 0.9 }} onClick={onBack} aria-label="Back to the levels"
          className="w-12 h-12 rounded-2xl bg-white/90 dark:bg-slate-700 shadow text-2xl flex items-center justify-center">🗺️</motion.button>
        <div className="flex gap-1.5" aria-label={`Puzzle ${index + 1} of ${level.puzzles.length}`}>
          {level.puzzles.map((p, i) => (
            <div key={p.id} className={`w-3 h-3 rounded-full ${i < index ? 'bg-green-500' : i === index ? 'bg-purple-500 scale-125' : 'bg-white/80 dark:bg-slate-600'}`} />
          ))}
        </div>
        <motion.button whileTap={{ scale: 0.9 }} onClick={() => void speakText(PROMPT[puzzle.form])} aria-label="Say it again"
          className="w-12 h-12 rounded-2xl bg-white/90 dark:bg-slate-700 shadow text-2xl flex items-center justify-center">🔊</motion.button>
      </div>

      <AnimatePresence mode="wait">
        <motion.div key={puzzle.id} initial={{ opacity: 0, y: 12 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: -12 }}
          className="bg-white/70 dark:bg-slate-700/80 rounded-3xl shadow-xl p-4 w-full flex justify-center">
          <Board puzzle={puzzle} />
        </motion.div>
      </AnimatePresence>

      <div className="grid grid-cols-4 gap-2 sm:gap-3 w-full">
        {options.map(opt => {
          const key = itemKey(opt);
          const isWrong = wrongPicks.includes(key);
          const isRight = key === answerKey;
          return (
            <motion.button
              key={puzzle.id + key}
              whileTap={solved || isWrong ? {} : { scale: 0.9 }}
              animate={
                solved && isRight ? { scale: [1, 1.2, 1] }
                : isWrong ? { x: [0, -8, 8, -6, 6, 0], opacity: 0.3 }
                : glow && isRight ? { scale: [1, 1.08, 1] }
                : { opacity: 1 }
              }
              transition={glow && isRight && !solved ? { duration: 1, repeat: Infinity } : { duration: 0.45 }}
              onClick={() => pick(opt)}
              disabled={solved || isWrong}
              className={`aspect-square rounded-2xl shadow-lg flex items-center justify-center p-2 transition-colors
                ${solved && isRight ? 'bg-green-300 ring-4 ring-green-500'
                  : glow && isRight ? 'bg-yellow-100 ring-4 ring-yellow-400'
                  : 'bg-white'}`}
            >
              <Picture item={opt} emojiClass="text-5xl" />
            </motion.button>
          );
        })}
      </div>

      <SkipButton onSkip={() => next(0)} />
    </div>
  );
}

function LevelDone({ stars, onMap, onNext }: { stars: number; onMap: () => void; onNext?: () => void }) {
  useEffect(() => { sfx.fanfare(); void speakText('You did it! Amazing thinking!'); }, []);
  return (
    <div className="flex flex-col items-center gap-6 py-6">
      <ReactConfetti recycle={false} numberOfPieces={220} style={{ position: 'fixed', inset: 0, zIndex: 9999, pointerEvents: 'none' }} />
      <motion.div initial={{ scale: 0 }} animate={{ scale: 1, rotate: [0, -8, 8, 0] }} className="text-8xl">🏆</motion.div>
      <div className="flex gap-2 text-5xl" aria-label={`${stars} stars`}>
        {[1, 2, 3].map(n => (
          <motion.span key={n} initial={{ scale: 0 }} animate={{ scale: 1 }} transition={{ delay: 0.3 + n * 0.25 }}
            className={n <= stars ? '' : 'opacity-25 grayscale'}>⭐</motion.span>
        ))}
      </div>
      <div className="flex gap-4">
        <motion.button whileTap={{ scale: 0.9 }} onClick={onMap} aria-label="Back to the levels"
          className="w-20 h-20 rounded-3xl bg-white/90 dark:bg-slate-700 shadow-lg text-4xl flex items-center justify-center">🗺️</motion.button>
        {onNext && (
          <motion.button whileTap={{ scale: 0.9 }} onClick={onNext} aria-label="Next level"
            animate={{ scale: [1, 1.08, 1] }} transition={{ duration: 1.2, repeat: Infinity }}
            className="w-20 h-20 rounded-3xl bg-purple-500 shadow-lg text-4xl flex items-center justify-center">➡️</motion.button>
        )}
      </div>
    </div>
  );
}

export default function AnalogyMode() {
  // This tab only renders in the browser (after the sign-in check), so saved stars can be read straight away.
  const [stars, setStars] = useState<Record<string, number>>(loadStars);
  const [playing, setPlaying] = useState<number | null>(null);
  const [finished, setFinished] = useState<{ level: number; stars: number } | null>(null);

  const finish = useCallback((levelIndex: number, mistakes: number) => {
    const earned = mistakes === 0 ? 3 : mistakes <= 2 ? 2 : 1;
    const id = ANALOGY_LEVELS[levelIndex].id;
    setStars(prev => {
      const nextStars = { ...prev, [id]: Math.max(prev[id] ?? 0, earned) };
      saveStars(nextStars);
      return nextStars;
    });
    setPlaying(null);
    setFinished({ level: levelIndex, stars: earned });
  }, []);

  if (finished) {
    const nextLevel = finished.level + 1 < ANALOGY_LEVELS.length ? finished.level + 1 : null;
    return (
      <LevelDone
        stars={finished.stars}
        onMap={() => setFinished(null)}
        onNext={nextLevel === null ? undefined : () => { setFinished(null); setPlaying(nextLevel); }}
      />
    );
  }

  if (playing !== null) {
    const level = ANALOGY_LEVELS[playing];
    return <PuzzlePlayer key={level.id} level={level} onDone={m => finish(playing, m)} onBack={() => setPlaying(null)} />;
  }

  return (
    <div className="grid grid-cols-3 gap-3 w-full max-w-md">
      {ANALOGY_LEVELS.map((level, i) => {
        const got = stars[level.id] ?? 0;
        return (
          <motion.button
            key={level.id}
            whileTap={{ scale: 0.92 }}
            initial={{ opacity: 0, y: 10 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ delay: i * 0.04 }}
            onClick={() => setPlaying(i)}
            title={level.name}
            aria-label={`Level ${i + 1}: ${level.name}`}
            className={`relative aspect-square rounded-3xl shadow-lg flex flex-col items-center justify-center gap-1
              ${got > 0 ? 'bg-gradient-to-br from-yellow-100 to-amber-200' : 'bg-white/90 dark:bg-slate-700'}`}
          >
            <span className="absolute top-1.5 left-2.5 text-sm font-black text-purple-400">{i + 1}</span>
            <span className="text-5xl leading-none">{level.icon}</span>
            <span className="text-sm leading-none" aria-hidden="true">
              {[1, 2, 3].map(n => <span key={n} className={n <= got ? '' : 'opacity-20 grayscale'}>⭐</span>)}
            </span>
          </motion.button>
        );
      })}
    </div>
  );
}
