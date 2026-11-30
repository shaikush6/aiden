'use client';

import { useCallback, useEffect, useRef, useState } from 'react';
import dynamic from 'next/dynamic';
import { AnimatePresence, motion } from 'framer-motion';
import { stopAudio } from '@/lib/audio-player';
import { say } from '@/lib/reading-quest/audio';
import { sfx } from '@/lib/sfx';
import { ARCADE_LINES, MAX_TIER, SPEED_SECONDS, TIER_DOWN, TIER_UP, arcadeStep, speedScore, streakLine } from '@/lib/number-land/big/arcade';
import { recordArcade, setArcadeTier, type ArcadeMode, type NLProgress } from '@/lib/number-land/progress';
import type { ChooseStep } from '@/lib/number-land/steps';
import { optionKey } from '@/lib/number-land/terms';
import { BigButton, Guide, useSayOnMount, type StepResult } from '@/components/reading-quest/ui';
import { useJuice } from '@/components/reading-quest/Juice';
import SoundSwitches from '@/components/reading-quest/SoundSwitches';
import Choose from './steps/Choose';
import { OptionFace, TermRow, optionBlock, optionLabel } from './Terms';

const ReactConfetti = dynamic(() => import('react-confetti'), { ssr: false });

const GAMES: { mode: ArcadeMode; icon: string; title: string; blurb: string; color: string }[] = [
  { mode: 'mix', icon: '🎲', title: 'MIX IT UP', blurb: 'A bit of everything you learned. It gets harder as you win.', color: 'from-fuchsia-400 to-violet-500' },
  { mode: 'riddles', icon: '🕵️', title: 'RIDDLES', blurb: 'Mystery numbers and odd one out.', color: 'from-amber-400 to-orange-500' },
  { mode: 'puzzles', icon: '🧩', title: 'PUZZLES', blurb: 'Fruit codes, pyramids, magic triangles.', color: 'from-sky-400 to-indigo-500' },
  { mode: 'speed', icon: '⏱️', title: 'SPEED RUN', blurb: `${SPEED_SECONDS} seconds. How many can you get?`, color: 'from-emerald-400 to-teal-500' },
];

const INTRO: Record<ArcadeMode, string> = {
  mix: ARCADE_LINES.mix, riddles: ARCADE_LINES.riddles, puzzles: ARCADE_LINES.puzzles, speed: ARCADE_LINES.speed,
};

/** The Math Arcade: four games built from every big-number question. */
export default function Arcade({ progress, onBack }: { progress: NLProgress; onBack: () => void }) {
  const [mode, setMode] = useState<ArcadeMode | null>(null);
  const back = () => { stopAudio(); setMode(null); };

  if (mode === 'speed') return <SpeedRun best={progress.arcade.best.speed} onExit={back} />;
  if (mode) return <ArcadeRun mode={mode} startTier={mode === 'mix' ? progress.arcade.tier : 1} best={progress.arcade.best[mode]} onExit={back} />;
  return <ArcadeMenu progress={progress} onPick={setMode} onBack={() => { stopAudio(); onBack(); }} />;
}

function ArcadeMenu({ progress, onPick, onBack }: { progress: NLProgress; onPick: (m: ArcadeMode) => void; onBack: () => void }) {
  useSayOnMount(ARCADE_LINES.welcome);
  return (
    <div className="rounded-[2rem] bg-gradient-to-br from-slate-800 via-indigo-900 to-violet-900 p-4 sm:p-6 shadow-inner flex flex-col gap-5 min-h-[70vh]">
      <div className="flex items-center gap-3">
        <BackButton onClick={onBack} label="Back to the map" />
        <h2 className="flex-1 text-3xl sm:text-4xl font-black text-white tracking-wide">🕹️ MATH ARCADE</h2>
        <SoundSwitches compact />
      </div>
      <div className="[&_*]:text-white">
        <Guide text={ARCADE_LINES.welcome} onReplay={() => say(ARCADE_LINES.welcome)} />
      </div>
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
        {GAMES.map((g, i) => (
          <motion.button
            key={g.mode}
            type="button"
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ delay: i * 0.08 }}
            whileTap={{ scale: 0.95 }}
            whileHover={{ scale: 1.03 }}
            onClick={() => onPick(g.mode)}
            className={`rounded-3xl bg-gradient-to-br ${g.color} p-5 text-left shadow-xl border-b-8 border-black/20 flex items-center gap-4`}
          >
            <span className="text-6xl" aria-hidden>{g.icon}</span>
            <span className="flex-1">
              <span className="block font-black text-2xl text-white">{g.title}</span>
              <span className="block font-bold text-white/90 text-sm">{g.blurb}</span>
              <span className="block font-black text-white/90 text-sm mt-1">
                🏆 Best: {progress.arcade.best[g.mode]}
                {g.mode === 'mix' && ` · Level ${progress.arcade.tier} of ${MAX_TIER}`}
              </span>
            </span>
          </motion.button>
        ))}
      </div>
      <p className="text-center font-black text-white/70">⭐ {progress.arcade.solved} solved in the arcade so far</p>
    </div>
  );
}

function BackButton({ onClick, label }: { onClick: () => void; label: string }) {
  return (
    <motion.button
      type="button"
      whileTap={{ scale: 0.85 }}
      onClick={onClick}
      className="w-12 h-12 rounded-2xl bg-white/80 dark:bg-slate-700 shadow text-2xl flex items-center justify-center shrink-0"
      aria-label={label}
    >
      ✖
    </motion.button>
  );
}

function Intro({ mode, onStart }: { mode: ArcadeMode; onStart: () => void }) {
  useSayOnMount(INTRO[mode]);
  const game = GAMES.find(g => g.mode === mode);
  return (
    <div className="flex flex-col items-center gap-6 py-10">
      <motion.span className="text-8xl" animate={{ rotate: [0, -8, 8, 0] }} transition={{ duration: 1.4, repeat: Infinity }} aria-hidden>{game?.icon}</motion.span>
      <p className="font-black text-2xl text-center text-white max-w-md">{INTRO[mode]}</p>
      <BigButton onClick={onStart}>▶ GO!</BigButton>
    </div>
  );
}

/** Mix It Up, Riddles and Puzzles: one question after another, for as long as he likes. */
function ArcadeRun({ mode, startTier, best, onExit }: { mode: ArcadeMode; startTier: number; best: number; onExit: () => void }) {
  // Questions already asked this session, so they do not repeat (kept for the life of the screen).
  const [used] = useState(() => new Set<string>());
  const [started, setStarted] = useState(false);
  const [tier, setTier] = useState(startTier);
  const [step, setStep] = useState<ChooseStep>(() => arcadeStep(mode, startTier, Math.random, used));
  const [count, setCount] = useState(0);
  const [score, setScore] = useState(0);
  const [banner, setBanner] = useState<string | null>(null);
  const run = useRef({ up: 0, down: 0, streak: 0, score: 0, solved: 0, saved: false });
  const juice = useJuice();
  const bannerTimer = useRef<ReturnType<typeof setTimeout> | null>(null);

  // Save the score once, whether he taps ✖ or leaves the tab.
  const save = useCallback(() => {
    const r = run.current;
    if (r.saved || r.solved === 0) return;
    r.saved = true;
    recordArcade(mode, r.score, r.solved);
  }, [mode]);
  useEffect(() => () => {
    save();
    if (bannerTimer.current) clearTimeout(bannerTimer.current);
  }, [save]);

  const flash = (text: string) => {
    setBanner(text);
    if (bannerTimer.current) clearTimeout(bannerTimer.current);
    bannerTimer.current = setTimeout(() => setBanner(null), 2200);
  };

  const done = ({ firstTry }: StepResult) => {
    const r = run.current;
    juice.celebrate(firstTry);
    r.solved++;
    let next = tier;
    if (firstTry) {
      r.score++; r.streak++; r.up++; r.down = 0;
      setScore(r.score);
      if (r.streak % 5 === 0) flash(`🔥 ${streakLine(r.streak)}`);
      if (mode === 'mix' && r.up >= TIER_UP && tier < MAX_TIER) {
        next = tier + 1; r.up = 0;
        sfx.fanfare();
        flash(`⬆️ ${ARCADE_LINES.levelUp}`);
      }
    } else {
      r.streak = 0; r.up = 0; r.down++;
      if (mode === 'mix' && r.down >= TIER_DOWN && tier > 1) {
        next = tier - 1; r.down = 0;
        flash(`⬇️ ${ARCADE_LINES.levelDown}`);
      }
    }
    if (next !== tier) { setTier(next); setArcadeTier(next); }
    setStep(arcadeStep(mode, next, Math.random, used));
    setCount(c => c + 1);
  };

  const game = GAMES.find(g => g.mode === mode);
  const exit = () => { save(); stopAudio(); onExit(); };

  return (
    <div className="rounded-[2rem] bg-gradient-to-br from-slate-800 via-indigo-900 to-violet-900 p-4 sm:p-6 shadow-inner min-h-[70vh]">
      <div className="flex items-center gap-3 mb-4">
        <BackButton onClick={exit} label="Back to the arcade" />
        <span className="font-black text-white text-xl flex-1">{game?.icon} {game?.title}</span>
        <span className="font-black text-white text-lg bg-white/15 rounded-2xl px-3 py-1" aria-label={`Score ${score}`}>⭐ {score}</span>
        {mode === 'mix' && (
          <span className="flex gap-1" aria-label={`Level ${tier} of ${MAX_TIER}`}>
            {Array.from({ length: MAX_TIER }, (_, i) => (
              <span key={i} className={`w-3 h-6 rounded-full ${i < tier ? 'bg-lime-300' : 'bg-white/20'}`} />
            ))}
          </span>
        )}
        <SoundSwitches compact />
      </div>
      {best > 0 && <p className="text-white/60 font-bold text-sm -mt-2 mb-2">🏆 Best: {best}</p>}

      <AnimatePresence>
        {banner && (
          <motion.div
            initial={{ opacity: 0, y: -20, scale: 0.9 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0 }}
            className="mx-auto mb-3 w-fit rounded-2xl bg-yellow-300 px-5 py-2 font-black text-yellow-950 text-xl shadow-lg"
          >
            {banner}
          </motion.div>
        )}
      </AnimatePresence>
      {juice.overlay}

      {!started ? (
        <Intro mode={mode} onStart={() => setStarted(true)} />
      ) : (
        <AnimatePresence mode="wait">
          <motion.div key={count} initial={{ opacity: 0, x: 40 }} animate={{ opacity: 1, x: 0 }} exit={{ opacity: 0, x: -40 }} transition={{ duration: 0.25 }}>
            <Choose step={step} onDone={done} />
          </motion.div>
        </AnimatePresence>
      )}
    </div>
  );
}

/** Speed Run: silent quick questions against the clock. */
function SpeedRun({ best, onExit }: { best: number; onExit: () => void }) {
  const [used] = useState(() => new Set<string>());
  const [phase, setPhase] = useState<'ready' | 'go' | 'done'>('ready');
  const [step, setStep] = useState<ChooseStep>(() => arcadeStep('speed', 1, Math.random, used));
  const [left, setLeft] = useState(SPEED_SECONDS);
  const [score, setScore] = useState(0);
  const [miss, setMiss] = useState<string | null>(null);
  const [newBest, setNewBest] = useState(false);
  const scoreRef = useRef(0);
  const missTimer = useRef<ReturnType<typeof setTimeout> | null>(null);

  useSayOnMount(ARCADE_LINES.speed);

  // The countdown: one interval while the run is on, always cleared.
  useEffect(() => {
    if (phase !== 'go') return;
    const deadline = Date.now() + SPEED_SECONDS * 1000;
    const timer = setInterval(() => {
      const s = Math.max(0, Math.ceil((deadline - Date.now()) / 1000));
      setLeft(s);
      if (s === 0) {
        clearInterval(timer);
        const final = scoreRef.current;
        const isBest = recordArcade('speed', final, final);
        setNewBest(isBest && final > 0);
        if (isBest && final > 0) sfx.fanfare();
        setPhase('done');
        void say(ARCADE_LINES.timeUp, speedScore(final), ...(isBest && final > 0 ? [ARCADE_LINES.newBest] : []));
      }
    }, 200);
    return () => clearInterval(timer);
  }, [phase]);
  useEffect(() => () => { if (missTimer.current) clearTimeout(missTimer.current); }, []);

  const next = () => { setMiss(null); setStep(arcadeStep('speed', 1, Math.random, used)); };

  const answer = (key: string) => {
    if (phase !== 'go' || miss) return;
    if (key === optionKey(step.options[step.answer])) {
      sfx.correct();
      scoreRef.current++;
      setScore(scoreRef.current);
      next();
    } else {
      sfx.wrong();
      setMiss(key);
      missTimer.current = setTimeout(next, 700);
    }
  };

  const start = () => {
    stopAudio();
    scoreRef.current = 0;
    setScore(0);
    setLeft(SPEED_SECONDS);
    setNewBest(false);
    next();
    setPhase('go');
  };

  const block = optionBlock(step.options);
  const right = optionKey(step.options[step.answer]);

  return (
    <div className="rounded-[2rem] bg-gradient-to-br from-emerald-700 via-teal-800 to-slate-900 p-4 sm:p-6 shadow-inner min-h-[70vh] flex flex-col gap-4">
      {newBest && phase === 'done' && <ReactConfetti recycle={false} numberOfPieces={400} />}
      <div className="flex items-center gap-3">
        <BackButton onClick={() => { stopAudio(); onExit(); }} label="Back to the arcade" />
        <span className="font-black text-white text-xl flex-1">⏱️ SPEED RUN</span>
        <span className="font-black text-white text-lg bg-white/15 rounded-2xl px-3 py-1">⭐ {score}</span>
        <SoundSwitches compact />
      </div>

      {phase === 'ready' && (
        <div className="flex flex-col items-center gap-6 py-10">
          <span className="text-8xl" aria-hidden>⏱️</span>
          <p className="font-black text-2xl text-white text-center max-w-md">{ARCADE_LINES.speed}</p>
          {best > 0 && <p className="font-black text-white/80 text-xl">🏆 Best: {best}</p>}
          <BigButton onClick={start}>▶ GO!</BigButton>
        </div>
      )}

      {phase === 'go' && (
        <>
          <div className="h-5 bg-white/20 rounded-full overflow-hidden">
            <motion.div
              className={`h-full rounded-full ${left <= 10 ? 'bg-rose-400' : 'bg-lime-300'}`}
              animate={{ width: `${(left / SPEED_SECONDS) * 100}%` }}
              transition={{ duration: 0.2 }}
            />
          </div>
          <p className="text-center font-black text-4xl text-white tabular-nums">{left}</p>
          <div className="bg-white/90 dark:bg-slate-800/90 rounded-[2rem] shadow-xl px-4 py-5 w-full max-w-3xl mx-auto">
            <TermRow terms={miss ? step.solved : step.prompt} scale="md" />
          </div>
          <div className="flex flex-wrap justify-center gap-3">
            {step.options.map(o => {
              const key = optionKey(o);
              const state = miss && key === right ? 'bg-emerald-200 border-emerald-500' : miss === key ? 'bg-rose-200 border-rose-500' : 'bg-white border-slate-300';
              return (
                <motion.button
                  key={key}
                  type="button"
                  whileTap={{ scale: 0.9 }}
                  onClick={() => answer(key)}
                  className={`min-w-[6.5rem] min-h-[6.5rem] rounded-3xl border-4 border-b-8 shadow-lg flex items-center justify-center p-2 ${state}`}
                  aria-label={optionLabel(o)}
                >
                  <OptionFace option={o} block={block} />
                </motion.button>
              );
            })}
          </div>
        </>
      )}

      {phase === 'done' && (
        <div className="flex flex-col items-center gap-5 py-8">
          <span className="text-8xl" aria-hidden>{newBest ? '🏆' : '🎉'}</span>
          <p className="font-black text-4xl text-white">{speedScore(score)}</p>
          {newBest ? <p className="font-black text-2xl text-yellow-300">{ARCADE_LINES.newBest}</p> : best > 0 && <p className="font-black text-xl text-white/80">🏆 Best: {Math.max(best, score)}</p>}
          <div className="flex flex-wrap justify-center gap-3">
            <BigButton onClick={start}>🔁 AGAIN</BigButton>
            <BigButton onClick={() => { stopAudio(); onExit(); }} color="bg-slate-500 border-slate-700">🕹️ ARCADE</BigButton>
          </div>
        </div>
      )}
    </div>
  );
}
