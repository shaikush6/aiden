'use client';

import { useEffect, useRef, useState, useSyncExternalStore } from 'react';
import dynamic from 'next/dynamic';
import { AnimatePresence, motion } from 'framer-motion';
import { stopAudio } from '@/lib/audio-player';
import { HEB_LEVELS, HEB_WORLDS, hebLevelIndex, type HLevelDef } from '@/lib/hebrew-quest/curriculum';
import { hebSay, prefetchHeb } from '@/lib/hebrew-quest/audio';
import { HEB_VOICE_HELLO, HL, SIGN_TIP } from '@/lib/hebrew-quest/lines';
import { SIGNS, type SignId } from '@/lib/hebrew-quest/nikud';
import { hWordsInStep, isHScored, planHebLevel, type HStep } from '@/lib/hebrew-quest/plan';
import {
  HEB_VOICES, getHeb, getServerHeb, markHebWorldCelebrated, recordHebLevel, setHebVoice, subscribeHeb, type HebProgress,
} from '@/lib/hebrew-quest/progress';
import { getProfileState, subscribeProfile } from '@/lib/profile/client';
import SkipButton from '@/components/admin/SkipButton';
import { useJuice } from '@/components/reading-quest/Juice';
import { HebStepView } from './steps';
import SoundCheck from './SoundCheck';
import { HEB_FONT, HebButton, HebGuide, HebText, useHebSayOnMount, type StepResult } from './ui';

const ReactConfetti = dynamic(() => import('react-confetti'), { ssr: false });

type View = { name: 'map' } | { name: 'level'; level: HLevelDef; steps: HStep[]; run: number } | { name: 'check' };

const isUnlocked = (p: HebProgress, index: number): boolean =>
  p.unlockAll || index === 0 || Boolean(p.levels[HEB_LEVELS[index - 1]?.id]);
const nextIndex = (p: HebProgress): number => {
  const i = HEB_LEVELS.findIndex(l => !p.levels[l.id]);
  return i === -1 ? HEB_LEVELS.length - 1 : i;
};

/** The Hebrew reading quest: learn every vowel sign, then read words, sentences and stories. */
export default function HebrewQuest() {
  const progress = useSyncExternalStore(subscribeHeb, getHeb, getServerHeb);
  const [view, setView] = useState<View>({ name: 'map' });
  useEffect(() => () => stopAudio(), []);

  const play = (level: HLevelDef) => {
    stopAudio();
    const steps = planHebLevel(level);
    warm(steps);
    setView(v => ({ name: 'level', level, steps, run: v.name === 'level' ? v.run + 1 : 0 }));
  };
  const toMap = () => { stopAudio(); setView({ name: 'map' }); };

  if (view.name === 'check') return <SoundCheck onBack={toMap} />;
  if (view.name === 'level') {
    const idx = hebLevelIndex(view.level.id);
    const next = HEB_LEVELS[idx + 1];
    return (
      <LevelPlayer
        key={`${view.level.id}-${view.run}`}
        level={view.level}
        steps={view.steps}
        onExit={toMap}
        onReplay={() => play(view.level)}
        onNext={next ? () => play(next) : null}
      />
    );
  }
  return <HebMap progress={progress} onPlay={play} onCheck={() => { stopAudio(); setView({ name: 'check' }); }} />;
}

/** Warm the audio caches in the background, so each clip is ready before it is needed. */
function warm(steps: HStep[]) {
  const lines = new Set<string>([HL.levelDone, HL.start]);
  const words = new Set<string>();
  for (const s of steps) {
    if (s.kind === 'meet') { lines.add(SIGN_TIP[s.sign]); s.examples.forEach(e => words.add(e)); }
    if (s.kind === 'hearPick') s.options.forEach(o => words.add(o));
    if (s.kind === 'blend') { words.add(s.word.he); s.syllables.forEach(x => words.add(x.text)); }
    if (s.kind === 'readPick') words.add(s.word.he);
    if (s.kind === 'sentence') lines.add(s.sentence.he);
    if (s.kind === 'story') s.story.pages.forEach(p => lines.add(p.he));
  }
  prefetchHeb([
    ...[...lines].map(text => ({ kind: 'line' as const, text })),
    ...[...words].map(text => ({ kind: 'word' as const, text })),
  ]).catch(() => {});
}

// ---------- the map ----------

function HebMap({ progress, onPlay, onCheck }: { progress: HebProgress; onPlay: (l: HLevelDef) => void; onCheck: () => void }) {
  const admin = useSyncExternalStore(subscribeProfile, () => getProfileState().admin, () => false);
  const nextIdx = nextIndex(progress);
  const firstVisit = Object.keys(progress.levels).length === 0;
  const greeting = firstVisit ? HL.welcome : HL.mapHint;
  const currentRef = useRef<HTMLButtonElement | null>(null);
  useHebSayOnMount(greeting);
  useEffect(() => { currentRef.current?.scrollIntoView({ block: 'center', behavior: 'smooth' }); }, []);

  const stars = Object.values(progress.levels).reduce((n, l) => n + l.stars, 0);
  const allSigns = Object.keys(SIGNS) as SignId[];

  return (
    <div className="flex flex-col gap-5" dir="rtl" lang="he" style={HEB_FONT}>
      <HebGuide text={greeting} onReplay={() => void hebSay(greeting)} />

      <div className="flex flex-wrap justify-center gap-3">
        <span className="bg-white/85 dark:bg-slate-800/85 rounded-2xl px-4 py-2 shadow font-black text-xl">⭐ {stars}</span>
        <span className="bg-white/85 dark:bg-slate-800/85 rounded-2xl px-4 py-2 shadow font-black text-xl">📖 {progress.wordsRead}</span>
        <div className="flex gap-1 bg-white/85 dark:bg-slate-800/85 rounded-2xl p-1 shadow" role="radiogroup" aria-label="קוֹל">
          {HEB_VOICES.map(v => (
            <button key={v.id} type="button" role="radio" aria-checked={progress.voice === v.id}
              onClick={() => { setHebVoice(v.id); void hebSay(HEB_VOICE_HELLO[v.id]); }}
              className={`rounded-xl px-3 py-1.5 font-black text-lg ${progress.voice === v.id ? 'bg-violet-500 text-white' : 'text-slate-600 dark:text-slate-300'}`}>
              {v.emoji} {v.label}
            </button>
          ))}
        </div>
        {admin && (
          <button type="button" onClick={onCheck} className="rounded-2xl px-4 py-2 bg-slate-800 text-white font-black text-sm shadow">
            🔍 {HL.checkTitle}
          </button>
        )}
      </div>

      {/* Every sign he has met, on a shelf: tap one to hear its lesson again. */}
      <div className="bg-white/85 dark:bg-slate-800/85 rounded-3xl shadow p-3">
        <p className="font-black text-slate-600 dark:text-slate-300 mb-2">הַנִּקּוּד שֶׁלִּי · {progress.signs.length} / {allSigns.length}</p>
        <div className="flex flex-wrap gap-2">
          {allSigns.map(id => {
            const have = progress.signs.includes(id);
            return (
              <button key={id} type="button" disabled={!have} onClick={() => void hebSay(SIGN_TIP[id])}
                className={`rounded-2xl border-2 px-3 py-1 ${have ? 'bg-amber-50 border-amber-300 dark:bg-slate-700' : 'opacity-30 border-slate-300'}`}
                aria-label={SIGNS[id].name}>
                <HebText text={SIGNS[id].show} size="sm" />
              </button>
            );
          })}
        </div>
      </div>

      {HEB_WORLDS.map((world, w) => {
        const levels = HEB_LEVELS.filter(l => l.world === w);
        const open = levels.some(l => isUnlocked(progress, hebLevelIndex(l.id)));
        return (
          <section key={world.id} className={`rounded-[2rem] bg-gradient-to-br ${world.theme} shadow-lg p-4 sm:p-6 ${open ? '' : 'opacity-60 grayscale-[40%]'}`}>
            <div className="flex items-center gap-3 mb-3">
              <span className="text-5xl" aria-hidden>{world.emoji}</span>
              <h2 className="text-3xl font-black text-slate-800 dark:text-white">{world.name}</h2>
            </div>
            <div className="flex flex-wrap justify-center gap-4">
              {levels.map(level => {
                const index = hebLevelIndex(level.id);
                const unlocked = isUnlocked(progress, index);
                const lp = progress.levels[level.id];
                const isNext = index === nextIdx && !lp;
                return (
                  <motion.button
                    key={level.id}
                    ref={isNext ? currentRef : undefined}
                    type="button"
                    whileTap={unlocked ? { scale: 0.92 } : undefined}
                    animate={isNext ? { scale: [1, 1.07, 1] } : { scale: 1 }}
                    transition={isNext ? { duration: 1.4, repeat: Infinity } : undefined}
                    onClick={() => (unlocked ? onPlay(level) : void hebSay(HL.locked))}
                    className={`w-36 rounded-3xl border-4 border-b-8 p-3 flex flex-col items-center gap-1 shadow-lg
                      ${lp ? 'bg-emerald-50 border-emerald-300 dark:bg-emerald-900/30' : unlocked ? 'bg-white border-amber-300 dark:bg-slate-800' : 'bg-slate-100 border-slate-300 dark:bg-slate-700'}
                      ${isNext ? 'ring-4 ring-yellow-300' : ''}`}
                  >
                    <span className="text-4xl" aria-hidden>{unlocked ? level.icon : '🔒'}</span>
                    <HebText text={level.title} size="sm" className="!text-lg text-center" />
                    <span className="text-lg" aria-hidden>{lp ? '⭐'.repeat(lp.stars) : level.boss ? '👑' : ''}</span>
                  </motion.button>
                );
              })}
            </div>
          </section>
        );
      })}
    </div>
  );
}

// ---------- one level ----------

interface Tally { scored: number; firstTry: number; words: number }

function LevelPlayer({ level, steps, onExit, onReplay, onNext }: { level: HLevelDef; steps: HStep[]; onExit: () => void; onReplay: () => void; onNext: (() => void) | null }) {
  const world = HEB_WORLDS[HEB_LEVELS[hebLevelIndex(level.id)].world];
  const [phase, setPhase] = useState<'intro' | 'play' | 'done'>('intro');
  const [index, setIndex] = useState(0);
  const [result, setResult] = useState({ stars: 0, words: 0 });
  const tally = useRef<Tally>({ scored: 0, firstTry: 0, words: 0 });
  const juice = useJuice();
  const top = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    const t = setTimeout(() => top.current?.scrollIntoView({ block: 'start', behavior: 'smooth' }), 350);
    return () => clearTimeout(t);
  }, [index, phase]);

  const finish = (r: StepResult) => {
    const step = steps[index];
    const t = tally.current;
    if (isHScored(step)) {
      juice.celebrate(r.firstTry);
      t.scored++;
      if (r.firstTry) t.firstTry++;
    }
    t.words += hWordsInStep(step);
    if (index + 1 < steps.length) { setIndex(index + 1); return; }
    const ratio = t.scored ? t.firstTry / t.scored : 1;
    const s = ratio >= 0.9 ? 3 : ratio >= 0.7 ? 2 : 1;
    recordHebLevel(level.id, s, t.words, level.teach);
    const worldLevels = HEB_LEVELS.filter(l => l.world === HEB_LEVELS[hebLevelIndex(level.id)].world);
    if (worldLevels[worldLevels.length - 1].id === level.id) markHebWorldCelebrated(world.id);
    setResult({ stars: s, words: t.words });
    setPhase('done');
  };

  const exit = () => { stopAudio(); onExit(); };

  return (
    <div ref={top} dir="rtl" lang="he" style={HEB_FONT} className={`min-h-[70vh] scroll-mt-2 rounded-[2rem] bg-gradient-to-br ${world.theme} p-4 sm:p-6 shadow-inner`}>
      <div className="flex items-center gap-3 mb-5">
        <motion.button type="button" whileTap={{ scale: 0.85 }} onClick={exit}
          className="w-12 h-12 rounded-2xl bg-white/80 dark:bg-slate-700 shadow text-2xl flex items-center justify-center shrink-0" aria-label="חֲזָרָה לַמַּפָּה">✖</motion.button>
        <div className="flex-1 h-6 bg-white/60 dark:bg-slate-700/60 rounded-full overflow-hidden shadow-inner">
          <motion.div className="h-full bg-gradient-to-l from-emerald-400 to-lime-400 rounded-full mr-0 ml-auto"
            animate={{ width: `${phase === 'done' ? 100 : phase === 'intro' ? 0 : (index / steps.length) * 100}%` }}
            transition={{ type: 'spring', stiffness: 80, damping: 15 }} />
        </div>
        <span className="text-3xl shrink-0" aria-hidden>{world.emoji}</span>
      </div>

      {phase === 'play' && <div dir="ltr">{juice.bar}</div>}
      {juice.overlay}

      <AnimatePresence mode="wait">
        {phase === 'intro' && (
          <motion.div key="intro" exit={{ opacity: 0, scale: 0.9 }}>
            <Intro level={level} worldIntro={hebLevelIndex(level.id) === HEB_LEVELS.findIndex(l => l.world === HEB_LEVELS[hebLevelIndex(level.id)].world) ? world.intro : null} onStart={() => setPhase('play')} />
          </motion.div>
        )}
        {phase === 'play' && (
          <motion.div key={index} initial={{ opacity: 0, x: -40 }} animate={{ opacity: 1, x: 0 }} exit={{ opacity: 0, x: 40 }} transition={{ duration: 0.25 }}>
            <HebStepView step={steps[index]} onDone={finish} />
            <SkipButton onSkip={() => finish({ firstTry: true })} />
          </motion.div>
        )}
        {phase === 'done' && (
          <motion.div key="done" initial={{ opacity: 0 }} animate={{ opacity: 1 }}>
            <Complete level={level} stars={result.stars} words={result.words} onExit={exit} onReplay={onReplay} onNext={onNext} />
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}

function Intro({ level, worldIntro, onStart }: { level: HLevelDef; worldIntro: string | null; onStart: () => void }) {
  const lines = worldIntro ? [worldIntro, level.title] : [level.title, HL.start];
  useHebSayOnMount(...lines);
  return (
    <div className="flex flex-col items-center gap-6 py-8">
      <motion.span className="text-8xl" animate={{ rotate: [0, -8, 8, 0] }} transition={{ duration: 1.6, repeat: Infinity }} aria-hidden>{level.icon}</motion.span>
      <HebText text={level.title} size="lg" />
      {worldIntro && <p className="text-xl font-bold text-slate-700 dark:text-slate-200 max-w-xl text-center">{worldIntro}</p>}
      <HebButton onClick={onStart}>▶ {HL.start}</HebButton>
    </div>
  );
}

function Complete({ level, stars, words, onExit, onReplay, onNext }: { level: HLevelDef; stars: number; words: number; onExit: () => void; onReplay: () => void; onNext: (() => void) | null }) {
  useHebSayOnMount(HL.levelDone);
  return (
    <div className="flex flex-col items-center gap-5 py-8">
      <ReactConfetti recycle={false} numberOfPieces={300} />
      <span className="text-8xl" aria-hidden>{level.boss ? '👑' : '🎉'}</span>
      <p className="text-3xl font-black text-slate-800 dark:text-white">{HL.levelDone}</p>
      <p className="text-6xl" aria-label={`${stars} כּוֹכָבִים`}>{'⭐'.repeat(stars)}</p>
      <p className="font-black text-xl text-slate-600 dark:text-slate-300">📖 {words}</p>
      <div className="flex flex-wrap justify-center gap-3">
        {onNext && <HebButton onClick={onNext}>הַשָּׁלָב הַבָּא ←</HebButton>}
        <HebButton onClick={onReplay} color="bg-sky-500 border-sky-700">🔁 שׁוּב</HebButton>
        <HebButton onClick={onExit} color="bg-slate-500 border-slate-700">🗺️ מַפָּה</HebButton>
      </div>
    </div>
  );
}
