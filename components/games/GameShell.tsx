'use client';

// The frame every game plays in: full screen, a 64 px HUD (exit, pips or time bar, stars, repeat, pause),
// a guide strip with Kit, and the shared title, pause and results screens. A game component only plays
// one round and calls onFinish; the shell saves it and shows the results.
import { useEffect, useMemo, useRef, useState, useSyncExternalStore, type ComponentType } from 'react';
import dynamic from 'next/dynamic';
import { AnimatePresence, motion } from 'framer-motion';
import { stopAudio } from '@/lib/audio-player';
import { say } from '@/lib/reading-quest/audio';
import { sfx } from '@/lib/sfx';
import { SHARED } from '@/lib/games/lines';
import { getGames, getServerGames, recordRound, statOf, subscribeGames, type RoundOutcome } from '@/lib/games/progress';
import type { GameDef, GameProps, RoundResult, ShellApi } from '@/lib/games/types';
import { Guide } from '@/components/reading-quest/ui';
import { useJuice } from '@/components/reading-quest/Juice';
import SoundSwitches from '@/components/reading-quest/SoundSwitches';
import Burst, { type BurstHandle } from './Burst';
import { useKeys, useReducedMotion } from './hooks';

const ReactConfetti = dynamic(() => import('react-confetti'), { ssr: false });

type Screen = 'title' | 'play' | 'results';

/** A chunky press-edge button (64 px+ tall). */
export function ShellButton({ onClick, children, color = 'bg-emerald-500 border-emerald-700', label, autoFocus }: {
  onClick: () => void; children: React.ReactNode; color?: string; label?: string; autoFocus?: boolean;
}) {
  return (
    <motion.button
      type="button"
      onClick={onClick}
      aria-label={label}
      autoFocus={autoFocus}
      whileTap={{ scale: 0.94, y: 4 }}
      whileHover={{ scale: 1.04 }}
      className={`${color} min-h-16 rounded-3xl border-b-8 px-8 py-3 font-black text-2xl text-white shadow-xl focus-visible:ring-4 focus-visible:ring-yellow-300 outline-none`}
    >
      {children}
    </motion.button>
  );
}

function HudButton({ onClick, children, label }: { onClick: () => void; children: React.ReactNode; label: string }) {
  return (
    <motion.button type="button" onClick={onClick} aria-label={label} whileTap={{ scale: 0.88 }}
      className="w-16 h-16 shrink-0 rounded-2xl bg-white/15 hover:bg-white/25 text-3xl flex items-center justify-center focus-visible:ring-4 focus-visible:ring-yellow-300 outline-none">
      {children}
    </motion.button>
  );
}

export default function GameShell({ game, onExit, daily = false }: { game: GameDef; onExit: () => void; daily?: boolean }) {
  const save = useSyncExternalStore(subscribeGames, getGames, getServerGames);
  const stat = statOf(save, game.id);
  const [screen, setScreen] = useState<Screen>('title');
  const [level, setLevel] = useState(Math.min(stat.level, game.levels));
  const [Comp, setComp] = useState<ComponentType<GameProps> | null>(null);
  const [round, setRound] = useState(0);
  const [paused, setPaused] = useState(false);
  const [confirmExit, setConfirmExit] = useState(false);
  const [progress, setProgressState] = useState<{ done: number; total: number } | null>(null);
  const [timeLeft, setTimeLeftState] = useState<number | null>(null);
  const [score, setScoreState] = useState(0);
  const [instruction, setInstructionState] = useState<string | null>(null);
  const [guideVisible, setGuideVisibleState] = useState(true);
  const [results, setResults] = useState<{ result: RoundResult; outcome: RoundOutcome } | null>(null);
  const speakInstruction = useRef<(() => void) | null>(null);
  const burstRef = useRef<BurstHandle | null>(null);
  const juice = useJuice();
  const reduced = useReducedMotion();
  const celebrateRef = useRef(juice.celebrate);
  useEffect(() => { celebrateRef.current = juice.celebrate; });

  // Load the game's code once.
  useEffect(() => {
    let alive = true;
    void game.load().then(m => { if (alive) setComp(() => m.default); });
    return () => { alive = false; };
  }, [game]);

  // Full screen: no page scrolling underneath, and no audio left playing when we leave.
  useEffect(() => {
    const prev = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    return () => { document.body.style.overflow = prev; stopAudio(); };
  }, []);

  // The title screen speaks the game's pitch.
  useEffect(() => {
    if (screen !== 'title') return;
    void say(game.pitch);
    return () => stopAudio();
  }, [screen, game.pitch]);

  // Pause by itself when the tab is hidden or the window loses focus.
  useEffect(() => {
    if (screen !== 'play') return;
    const hide = () => { if (document.hidden) setPaused(true); };
    const blur = () => setPaused(true);
    document.addEventListener('visibilitychange', hide);
    window.addEventListener('blur', blur);
    return () => { document.removeEventListener('visibilitychange', hide); window.removeEventListener('blur', blur); };
  }, [screen]);

  const api: ShellApi = useMemo(() => ({
    setProgress: (done, total) => setProgressState({ done, total }),
    setTimeLeft: f => setTimeLeftState(f === null ? null : Math.max(0, Math.min(1, f))),
    setScore: s => setScoreState(s),
    celebrate: firstTry => celebrateRef.current(firstTry),
    setInstruction: (text, speak) => { setInstructionState(text); speakInstruction.current = speak ?? (text ? () => void say(text) : null); },
    setGuideVisible: v => setGuideVisibleState(v),
    burst: (x, y, color) => burstRef.current?.burst(x, y, color),
  }), []);

  const start = (lv = level) => {
    stopAudio();
    setLevel(lv);
    setProgressState(null);
    setTimeLeftState(null);
    setScoreState(0);
    setInstructionState(null);
    setGuideVisibleState(true);
    setPaused(false);
    setResults(null);
    setRound(r => r + 1);
    setScreen('play');
  };

  const finish = (result: RoundResult) => {
    const stars = Math.max(1, Math.min(3, result.stars)) as 1 | 2 | 3;
    const outcome = recordRound(game, level, result.score, stars, daily);
    setResults({ result: { ...result, stars }, outcome });
    setScreen('results');
    sfx.fanfare();
    const lines: string[] = [stars === 3 ? SHARED.threeStars : stars === 2 ? SHARED.twoStars : SHARED.oneStar];
    if (outcome.newBest) lines.push(SHARED.newBest);
    if (outcome.newStickers.length) { lines.push(SHARED.sticker); sfx.sparkle(); }
    if (outcome.unlocked) lines.push(SHARED.levelUp);
    void say(...lines);
  };

  const exit = () => { stopAudio(); onExit(); };
  const askExit = () => {
    if (screen === 'play') { setPaused(true); setConfirmExit(true); void say(SHARED.stop); }
    else exit();
  };
  const repeat = () => { if (screen === 'title') void say(game.pitch); else speakInstruction.current?.(); };
  const togglePause = () => {
    if (screen !== 'play') return;
    setConfirmExit(false);
    setPaused(p => { if (!p) stopAudio(); return !p; });
  };

  useKeys({
    Escape: () => (confirmExit ? setConfirmExit(false) : screen === 'play' ? togglePause() : exit()),
    p: togglePause,
    r: repeat,
    Enter: () => { if (screen === 'title') start(); else if (screen === 'results') start(); },
    ' ': () => { if (screen === 'title') start(); },
  }, screen !== 'play' || paused);
  // While playing, only the pause and repeat keys belong to the shell (the game owns Space, Enter and arrows).
  useKeys({ Escape: togglePause, p: togglePause, r: repeat }, screen === 'play' && !paused);

  const unlocked = Math.min(game.levels, Math.max(1, stat.level));

  return (
    <div className="fixed inset-0 z-[70] h-[100dvh] flex flex-col bg-gradient-to-br from-slate-900 via-indigo-950 to-violet-950 text-white select-none"
      style={{ WebkitTouchCallout: 'none' }} onContextMenu={e => e.preventDefault()}>
      {/* HUD */}
      <div className="flex items-center gap-2 sm:gap-3 px-2 sm:px-4 pt-2 pb-1 shrink-0">
        <HudButton onClick={askExit} label="Leave the game">✖</HudButton>
        <span className="hidden sm:flex items-center gap-2 font-black text-2xl truncate min-w-0">
          <span aria-hidden>{game.emoji}</span><span className="truncate">{game.title.toUpperCase()}</span>
        </span>
        <div className="flex-1 flex items-center justify-center min-w-0">
          {screen === 'play' && timeLeft !== null && (
            <div className="w-full max-w-md h-5 bg-white/15 rounded-full overflow-hidden" aria-label="Time left">
              <motion.div className={`h-full rounded-full ${timeLeft < 0.2 ? 'bg-amber-300' : 'bg-lime-300'}`} animate={{ width: `${timeLeft * 100}%` }} transition={{ duration: 0.2 }} />
            </div>
          )}
          {screen === 'play' && timeLeft === null && progress && progress.total > 0 && (
            <div className="flex gap-1.5 sm:gap-2" aria-label={`${progress.done} of ${progress.total}`}>
              {Array.from({ length: Math.min(10, progress.total) }, (_, i) => (
                <span key={i} className={`w-3.5 h-3.5 sm:w-4 sm:h-4 rounded-full ${i < progress.done ? 'bg-lime-300' : 'bg-white/20'}`} />
              ))}
            </div>
          )}
        </div>
        {screen === 'play' && <span className="font-black text-2xl bg-white/15 rounded-2xl px-3 py-2 shrink-0" aria-label={`Score ${score}`}>⭐ {score}</span>}
        <HudButton onClick={repeat} label="Say it again">🔊</HudButton>
        {screen === 'play' && <HudButton onClick={togglePause} label={paused ? 'Play' : 'Pause'}>{paused ? '▶' : '⏸'}</HudButton>}
      </div>
      {juice.overlay}

      {/* Stage */}
      <div className="relative flex-1 min-h-0">
        <AnimatePresence mode="wait">
          {screen === 'title' && (
            <motion.div key="title" className="absolute inset-0 overflow-y-auto flex flex-col items-center justify-center gap-6 p-4"
              initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: -20 }}>
              <motion.span className="text-[9rem] leading-none" animate={reduced ? undefined : { y: [0, -12, 0], rotate: [0, -4, 4, 0] }} transition={{ duration: 2.4, repeat: Infinity }} aria-hidden>{game.emoji}</motion.span>
              <h2 className="text-4xl sm:text-5xl font-black text-center">{game.title.toUpperCase()}</h2>
              <p className="text-xl sm:text-2xl font-bold text-white/80 text-center max-w-2xl">{game.pitch}</p>
              {game.levels > 1 && (
                <div className="flex flex-wrap justify-center gap-3" role="radiogroup" aria-label="Level">
                  {Array.from({ length: game.levels }, (_, i) => i + 1).map(lv => {
                    const open = lv <= unlocked;
                    const st = stat.stars[lv] ?? 0;
                    return (
                      <motion.button key={lv} type="button" role="radio" aria-checked={level === lv} disabled={!open}
                        whileTap={open ? { scale: 0.92 } : undefined} onClick={() => setLevel(lv)}
                        className={`w-20 h-24 rounded-3xl border-4 border-b-8 flex flex-col items-center justify-center font-black outline-none focus-visible:ring-4 focus-visible:ring-yellow-300
                          ${level === lv ? 'bg-yellow-300 border-yellow-500 text-yellow-950' : open ? 'bg-white/15 border-white/25 text-white' : 'bg-white/5 border-white/10 text-white/40'}`}>
                        <span className="text-3xl">{open ? lv : '🔒'}</span>
                        <span className="text-base leading-none">{open ? `${'★'.repeat(st)}${'☆'.repeat(3 - st)}` : ''}</span>
                      </motion.button>
                    );
                  })}
                </div>
              )}
              <ShellButton onClick={() => start()} label="Play" autoFocus>▶ PLAY</ShellButton>
              {stat.best > 0 && <p className="font-black text-xl text-yellow-300">🏆 Best: {stat.best}</p>}
            </motion.div>
          )}

          {screen === 'play' && Comp && (
            <motion.div key={`play-${round}`} className="absolute inset-0" style={{ touchAction: 'none' }} initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}>
              <Comp level={level} paused={paused} api={api} onFinish={finish} />
            </motion.div>
          )}
          {screen === 'play' && !Comp && <div className="absolute inset-0 flex items-center justify-center text-6xl animate-pulse">{game.emoji}</div>}

          {screen === 'results' && results && (
            <motion.div key="results" className="absolute inset-0 overflow-y-auto flex flex-col items-center justify-center gap-5 p-4"
              initial={{ opacity: 0, scale: 0.9 }} animate={{ opacity: 1, scale: 1 }} exit={{ opacity: 0 }}>
              {(results.result.stars === 3 || results.outcome.newBest) && !reduced && <ReactConfetti recycle={false} numberOfPieces={250} />}
              <span className="text-8xl" aria-hidden>{game.emoji}</span>
              <div className="flex gap-3" aria-label={`${results.result.stars} stars`}>
                {[1, 2, 3].map(i => (
                  <motion.span key={i} className={`text-7xl ${i <= results.result.stars ? '' : 'opacity-25 grayscale'}`}
                    initial={{ scale: 0, rotate: -40 }} animate={{ scale: 1, rotate: 0 }} transition={{ delay: 0.25 + i * 0.3, type: 'spring' }}
                    onAnimationStart={() => { if (i <= results.result.stars) setTimeout(() => sfx.count(i + 2), 250 + i * 300); }}>⭐</motion.span>
                ))}
              </div>
              <h2 className="text-4xl sm:text-5xl font-black text-center text-yellow-300">{results.result.headline}</h2>
              <p className="text-2xl font-black">Score {results.result.score} <span className="text-yellow-300 ml-3">🏆 Best {Math.max(stat.best, results.result.score)}</span></p>
              {results.outcome.newBest && <p className="bg-yellow-300 text-yellow-950 font-black text-2xl rounded-2xl px-5 py-2">NEW BEST!</p>}
              {results.outcome.newStickers.length > 0 && (
                <motion.p className="font-black text-2xl" initial={{ scale: 0 }} animate={{ scale: [0, 1.3, 1] }} transition={{ delay: 1.4 }}>🎁 NEW STICKER {results.outcome.newStickers.join(' ')}</motion.p>
              )}
              {results.outcome.dailyBonus && <p className="font-black text-xl text-lime-300">☀️ Today&apos;s game done! Bonus star!</p>}
              <div className="flex flex-wrap justify-center gap-3 mt-2">
                <ShellButton onClick={() => start()} label="Play again" autoFocus>🔁 AGAIN</ShellButton>
                {results.outcome.unlocked && <ShellButton onClick={() => start(results.outcome.unlocked as number)} color="bg-sky-500 border-sky-700" label="Next level">➡ LEVEL {results.outcome.unlocked}</ShellButton>}
                <ShellButton onClick={exit} color="bg-slate-500 border-slate-700" label="Back to the games">🏠</ShellButton>
              </div>
            </motion.div>
          )}
        </AnimatePresence>

        {/* Pause sheet / exit question */}
        <AnimatePresence>
          {screen === 'play' && paused && (
            <motion.div className="absolute inset-0 z-20 bg-slate-950/80 backdrop-blur-sm flex flex-col items-center justify-center gap-6 p-4"
              initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}>
              {confirmExit ? (
                <>
                  <p className="text-4xl font-black">STOP PLAYING?</p>
                  <div className="flex gap-4">
                    <ShellButton onClick={exit} color="bg-slate-500 border-slate-700" label="Yes, leave">🏠</ShellButton>
                    <ShellButton onClick={() => { setConfirmExit(false); setPaused(false); }} label="No, keep playing" autoFocus>▶</ShellButton>
                  </div>
                </>
              ) : (
                <>
                  <p className="text-5xl font-black">⏸ PAUSED</p>
                  <ShellButton onClick={() => setPaused(false)} label="Keep playing" autoFocus>▶ PLAY</ShellButton>
                  <SoundSwitches />
                  <ShellButton onClick={exit} color="bg-slate-500 border-slate-700" label="Back to the games">🏠 GAMES</ShellButton>
                </>
              )}
            </motion.div>
          )}
        </AnimatePresence>
      </div>

      {/* Guide strip */}
      {screen === 'play' && guideVisible && instruction && (
        <div className="shrink-0 px-3 pb-3 pt-1 [&_p]:text-xl">
          <Guide text={instruction} onReplay={repeat} />
        </div>
      )}
      <Burst ref={burstRef} disabled={reduced} />
    </div>
  );
}
