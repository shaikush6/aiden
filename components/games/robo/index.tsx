'use client';

// 🤖 Robo Route: a first-coding maze. Five puzzles per round; each one is played by <Play>. This file picks
// the puzzles (adapting to how it is going), keeps the score and the HUD, and speaks between moves.
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import { onSpeechChange } from '@/lib/audio-player';
import { say } from '@/lib/reading-quest/audio';
import { sfx } from '@/lib/sfx';
import { LINES } from '@/lib/games/lines/robo';
import { PUZZLES_PER_ROUND, roboLevel, type RoboLevel } from '@/lib/games/robo/levels';
import {
  analyseLevel, pickPuzzle, puzzleScore, roundStars, startHeat, updateHeat,
  type Heat, type PuzzleInfo, type Solved,
} from '@/lib/games/robo/round';
import type { GameProps } from '@/lib/games/types';
import { seededRandom, useReducedMotion } from '../hooks';
import Play from './Play';

interface RoundState {
  no: number;
  index: number;
  used: number[];
  heat: Heat;
  results: Solved[];
  score: number;
  finished: boolean;
}

/** The guide-strip line for a puzzle: the newest idea it uses. */
function instructionFor(lv: RoboLevel, info: PuzzleInfo): string {
  if (lv.live) return LINES.live;
  if (info.hasKey) return LINES.key;
  if (info.hasIce) return LINES.ice;
  if (info.hasStar) return LINES.star;
  if (lv.repeat) return LINES.repeat;
  return LINES.plan;
}

export default function Game({ level, paused, api, onFinish }: GameProps) {
  const lv = roboLevel(level);
  const infos = useMemo(() => analyseLevel(lv), [lv]);
  const reduced = useReducedMotion();
  // One random seed per round; each draw is seeded from it, so state updates stay pure.
  const [seed] = useState(() => Math.floor(Math.random() * 2 ** 31));
  const [round, setRound] = useState<RoundState>(() => {
    const heat = startHeat();
    const index = pickPuzzle(infos, [], heat, seededRandom(seed), PUZZLES_PER_ROUND);
    return { no: 0, index, used: [index], heat, results: [], score: 0, finished: false };
  });
  const info = infos[round.index];
  const last = round.no === PUZZLES_PER_ROUND - 1;

  // Is the guide talking? (Praise is skipped rather than queued.)
  const speaking = useRef(false);
  useEffect(() => {
    const off = onSpeechChange(v => { speaking.current = v; });
    return () => { off(); };
  }, []);

  // HUD.
  useEffect(() => { api.setProgress(round.results.length, PUZZLES_PER_ROUND); }, [api, round.results.length]);
  useEffect(() => { api.setScore(round.score); }, [api, round.score]);

  // The guide strip: what this puzzle is about. Spoken at the start and whenever a new idea appears.
  const instruction = instructionFor(lv, info);
  const spoken = useRef<string | null>(null);
  useEffect(() => {
    api.setInstruction(instruction);
    if (spoken.current === null) void say(LINES.intro, instruction);
    else if (spoken.current !== instruction) void say(instruction);
    spoken.current = instruction;
  }, [api, instruction, round.no]);

  // The round ends once: results go to the shell.
  const finishedOnce = useRef(false);
  useEffect(() => {
    if (!round.finished || finishedOnce.current) return;
    finishedOnce.current = true;
    onFinish({ score: round.score, stars: roundStars(round.results), headline: 'ALL CHARGED UP!' });
  }, [round.finished, round.score, round.results, onFinish]);

  const wins = useRef(0);
  const onWin = useCallback((s: Solved) => {
    sfx.correct();
    api.celebrate(s.firstRun);
    wins.current += 1;
    if (last) void say(LINES.done);
    else if (wins.current % 2 === 1 && !speaking.current) void say(wins.current % 4 === 1 ? LINES.found : LINES.greatPlan);
    setRound(r => ({ ...r, results: [...r.results, s], score: r.score + puzzleScore(s) }));
  }, [api, last]);

  const onSolved = useCallback(() => {
    setRound(r => {
      if (r.results.length >= PUZZLES_PER_ROUND) return { ...r, finished: true };
      const lastResult = r.results[r.results.length - 1];
      const heat = updateHeat(r.heat, !!lastResult?.firstRun);
      const index = pickPuzzle(infos, r.used, heat, seededRandom(seed + (r.no + 1) * 7919), PUZZLES_PER_ROUND);
      return { ...r, no: r.no + 1, index, used: [...r.used, index], heat };
    });
  }, [infos, seed]);

  return (
    <div className="h-full w-full overflow-hidden select-none" style={{ touchAction: 'none' }}>
      <AnimatePresence mode="wait" initial={false}>
        <motion.div key={round.no} className="h-full w-full"
          initial={reduced ? { opacity: 0 } : { opacity: 0, x: 40 }} animate={{ opacity: 1, x: 0 }}
          exit={reduced ? { opacity: 0 } : { opacity: 0, x: -40 }} transition={{ duration: 0.25 }}>
          <Play lv={lv} info={info} paused={paused} api={api} reduced={reduced}
            solveDelay={last ? 2400 : 1700} onWin={onWin} onSolved={onSolved} />
        </motion.div>
      </AnimatePresence>
    </div>
  );
}
