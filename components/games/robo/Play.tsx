'use client';

// One Robo Route puzzle. Live mode (levels 1 and 2): each arrow moves the robot at once. Plan mode: build a
// row of tiles, press GO, and the robot runs it tile by tile; a bump or stopping short leaves the program
// in place with the tile to fix glowing amber. Two misses → "Watch this." and the answer plays itself.
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { say } from '@/lib/reading-quest/audio';
import { sfx } from '@/lib/sfx';
import { LINES } from '@/lib/games/lines/robo';
import {
  expand, hintFor, isArrow, moveOnce, runProgram, solve,
  type Frame, type RunResult, type RunState, type Tile,
} from '@/lib/games/robo/engine';
import type { RoboLevel } from '@/lib/games/robo/levels';
import type { PuzzleInfo, Solved } from '@/lib/games/robo/round';
import type { ShellApi } from '@/lib/games/types';
import { useIdleHint, useKeys, useStageSize, useTimers } from '../hooks';
import BoardView, { BOARD_INSET, cellKey, type BotView } from './Board';
import Controls, { type PadHint, type RunMark } from './Controls';
import type { RobotMood } from './Robot';

interface Run { frames: Frame[]; live: boolean; result: RunResult | null }
type Phase = 'edit' | 'run' | 'fail' | 'won';

/** Seconds per square: a little quicker in live mode so tapping feels snappy. */
const STEP_PLAN = 0.34;
const STEP_LIVE = 0.24;
const NO_FAIL = { tile: -1, slot: -1 };

function lineFor(r: RunResult): string {
  if (r.outcome === 'bump') return r.block === 'edge' ? LINES.edge : r.block === 'door' ? LINES.door : LINES.rock;
  if (r.outcome === 'nostar') return LINES.star;
  return LINES.short;
}

export default function Play({ lv, info, paused, api, reduced, solveDelay, onWin, onSolved }: {
  lv: RoboLevel;
  info: PuzzleInfo;
  paused: boolean;
  api: ShellApi;
  reduced: boolean;
  /** How long the celebration lasts before the next puzzle. */
  solveDelay: number;
  onWin: (s: Solved) => void;
  onSolved: () => void;
}) {
  const board = info.board;
  const { after, cancel } = useTimers();
  const { ref: areaRef, width, height } = useStageSize<HTMLDivElement>();
  const boardRef = useRef<HTMLDivElement | null>(null);
  const startKey = cellKey(board.start.x, board.start.y);

  const [program, setProgram] = useState<Tile[]>([]);
  const [phase, setPhase] = useState<Phase>('edit');
  const [bot, setBot] = useState<BotView>({ x: board.start.x, y: board.start.y, dir: 'R', kind: 'reset', n: 0 });
  const [mood, setMood] = useState<RobotMood>('idle');
  const [trail, setTrail] = useState<string[]>(lv.live ? [startKey] : []);
  const [got, setGot] = useState({ star: false, key: false });
  const [active, setActive] = useState<RunMark | null>(null);
  const [fail, setFail] = useState(NO_FAIL);
  const [run, setRun] = useState<Run | null>(null);
  const [frameIdx, setFrameIdx] = useState(0);
  const [help, setHelp] = useState(false);
  const [rowWobble, setRowWobble] = useState(0);
  const [padWobble, setPadWobble] = useState(0);
  // One pausable "do this in a moment" (the reset after a miss, the next puzzle after a win).
  const [pending, setPending] = useState<{ ms: number; fn: () => void } | null>(null);

  const runs = useRef(0);
  const misses = useRef(0);
  const steps = useRef(0);
  const counted = useRef(0);
  const saidFull = useRef(false);
  const { idle, poke } = useIdleHint(6000, paused || phase !== 'edit');

  const later = useCallback((ms: number, fn: () => void) => setPending({ ms, fn }), []);
  useEffect(() => {
    if (!pending || paused) return;
    const t = after(pending.ms, () => { setPending(null); pending.fn(); });
    return () => cancel(t);
  }, [pending, paused, after, cancel]);

  const cell = width && height
    ? Math.max(24, Math.min(120, Math.floor(Math.min((width - BOARD_INSET * 2) / board.w, (height - BOARD_INSET * 2) / board.h))))
    : 0;

  const resetBot = () => {
    setBot(b => ({ x: board.start.x, y: board.start.y, dir: 'R', kind: 'reset', n: b.n + 1 }));
    setTrail([]);
    setGot({ star: false, key: false });
    setActive(null);
    setMood('idle');
  };

  const startRun = (prog: Tile[]) => {
    runs.current += 1;
    counted.current = 0;
    const result = runProgram(board, prog);
    setFail(NO_FAIL);
    setGot({ star: false, key: false });
    setTrail([startKey]);
    setBot(b => ({ x: board.start.x, y: board.start.y, dir: 'R', kind: 'reset', n: b.n + 1 }));
    setMood('idle');
    setPhase('run');
    setFrameIdx(0);
    setRun({ frames: result.frames, live: false, result });
    sfx.whoosh();
  };

  const win = () => {
    setPhase('won');
    setMood('happy');
    setActive(null);
    const firstRun = lv.live ? misses.current === 0 : runs.current === 1;
    const solved: Solved = {
      runs: lv.live ? 1 + misses.current : runs.current,
      firstRun: firstRun && !help,
      helped: help,
      shortest: lv.live ? steps.current <= info.best.length : program.length <= info.best.length,
    };
    onWin(solved);
    const r = boardRef.current?.getBoundingClientRect();
    if (r && cell) api.burst(r.left + BOARD_INSET + (board.battery.x + 0.5) * cell, r.top + BOARD_INSET + (board.battery.y + 0.5) * cell, '#bef264');
    later(solveDelay, onSolved);
  };

  const applyFrame = (f: Frame, prev: Frame | null, live: boolean) => {
    setBot(b => ({ x: f.x, y: f.y, dir: f.dir, kind: f.kind, n: b.n + 1 }));
    if (f.kind === 'bump') {
      sfx.bounce();
      setMood('bump');
    } else {
      setMood('roll');
      setTrail(t => [...t, cellKey(f.x, f.y)]);
      if (f.kind === 'step') sfx.count(counted.current++);
      else if (prev?.kind !== 'slide') sfx.whoosh();
    }
    if (f.got === 'star') { sfx.sparkle(); setGot(g => ({ ...g, star: true })); }
    if (f.got === 'key') { sfx.place(); setGot(g => ({ ...g, key: true })); }
    if (!live) setActive({ tile: f.tile, rep: f.rep, turn: f.turn });
  };

  const finishLive = (r: Run) => {
    const last = r.frames[r.frames.length - 1];
    if (last?.kind === 'bump') {
      misses.current += 1;
      sfx.wrong();
      setMood('shrug');
      if (misses.current === 2) { setHelp(true); void say(LINES.follow); }
      else if (misses.current === 1) void say(LINES.bonk);
      setPhase('edit');
      return;
    }
    steps.current += 1;
    if (last?.win) { win(); return; }
    setMood('idle');
    setPhase('edit');
  };

  const finishPlan = (result: RunResult) => {
    if (result.outcome === 'win') { win(); return; }
    misses.current += 1;
    sfx.wrong();
    setMood('shrug');
    setPhase('fail');
    setActive(null);
    setFail({ tile: result.outcome === 'bump' ? result.failTile : -1, slot: result.outcome === 'bump' ? -1 : program.length });
    if (misses.current < 2) {
      void say(lineFor(result));
      later(1500, () => { resetBot(); setPhase('edit'); });
      return;
    }
    // Second miss: show the answer and let it play.
    setHelp(true);
    void say(LINES.watch);
    later(1500, () => {
      resetBot();
      setFail(NO_FAIL);
      setProgram(info.best);
      sfx.place();
      later(1100, () => startRun(info.best));
    });
  };

  const finish = (r: Run) => {
    setRun(null);
    if (r.live) finishLive(r);
    else if (r.result) finishPlan(r.result);
  };

  // Play a run frame by frame (pausable: the pending step is cancelled on pause and rescheduled after).
  const handlers = useRef({ applyFrame, finish });
  useEffect(() => { handlers.current = { applyFrame, finish }; });
  useEffect(() => {
    if (!run || paused) return;
    const prev = frameIdx > 0 ? run.frames[frameIdx - 1] : null;
    const stepMs = (run.live ? STEP_LIVE : STEP_PLAN) * 1000 + 40;
    const wait = !prev ? (run.live ? 0 : 450) : prev.kind === 'slide' ? 170 : prev.kind === 'bump' ? 480 : stepMs;
    const t = after(wait, () => {
      if (frameIdx >= run.frames.length) handlers.current.finish(run);
      else { handlers.current.applyFrame(run.frames[frameIdx], prev, run.live); setFrameIdx(frameIdx + 1); }
    });
    return () => cancel(t);
  }, [run, frameIdx, paused, after, cancel]);

  const liveFrom = (): RunState => ({ x: bot.x, y: bot.y, star: got.star, key: got.key, pending: 1 });

  const add = (t: Tile) => {
    if (phase !== 'edit' || paused) return;
    poke();
    if (lv.live) {
      if (!isArrow(t)) return;
      const s = liveFrom();
      const frames = moveOnce(board, s, t);
      setPhase('run');
      setFrameIdx(0);
      setRun({ frames, live: true, result: null });
      return;
    }
    if (!isArrow(t) && !lv.repeat) return;
    setFail(NO_FAIL);
    const last = program[program.length - 1];
    if (!isArrow(t) && last !== undefined && !isArrow(last)) {
      setProgram([...program.slice(0, -1), t]);
      sfx.place();
      return;
    }
    if (program.length >= info.tiles) {
      sfx.wrong();
      setRowWobble(w => w + 1);
      if (!saidFull.current) { saidFull.current = true; void say(LINES.full); }
      return;
    }
    setProgram([...program, t]);
    sfx.place();
  };

  const remove = (i: number) => {
    if (phase !== 'edit' || paused || i < 0 || i >= program.length) return;
    poke();
    setProgram(program.filter((_, k) => k !== i));
    setFail(NO_FAIL);
    sfx.pop();
  };

  const clear = () => {
    if (phase !== 'edit' || paused || !program.length) return;
    poke();
    setProgram([]);
    setFail(NO_FAIL);
    sfx.whoosh();
  };

  const go = () => {
    if (phase !== 'edit' || paused || lv.live) return;
    poke();
    if (!program.length) { sfx.wrong(); setPadWobble(w => w + 1); return; }
    startRun(program);
  };

  useKeys({
    ArrowUp: () => add('U'),
    ArrowDown: () => add('D'),
    ArrowLeft: () => add('L'),
    ArrowRight: () => add('R'),
    Backspace: () => remove(program.length - 1),
    Delete: clear,
    Enter: go,
    ' ': go,
    '2': () => add('x2'),
    '3': () => add('x3'),
  }, !paused);

  // Live help after two bumps: a glowing path from where the robot is now.
  const ghost = useMemo(() => {
    if (!lv.live || !help || phase === 'won') return [];
    const from: RunState = { x: bot.x, y: bot.y, star: got.star, key: got.key, pending: 1 };
    const sol = solve(board, { repeat: false, from });
    if (!sol) return [];
    const cells: string[] = [];
    for (const d of expand(sol)) for (const f of moveOnce(board, from, d)) cells.push(cellKey(f.x, f.y));
    return cells;
  }, [lv.live, help, phase, bot.x, bot.y, got.star, got.key, board]);

  // The idle hint (6 s without a tap), or always-on in live help: what would help next.
  const hint: PadHint = useMemo(() => {
    if (phase !== 'edit') return null;
    if (lv.live) {
      if (!idle && !help) return null;
      const sol = solve(board, { repeat: false, from: { x: bot.x, y: bot.y, star: got.star, key: got.key, pending: 1 } });
      return sol && sol.length ? { kind: 'add', tile: sol[0] } : null;
    }
    return idle ? hintFor(board, program, info.tiles, lv.repeat) : null;
  }, [phase, lv.live, lv.repeat, idle, help, board, bot.x, bot.y, got.star, got.key, program, info.tiles]);

  return (
    <div className="h-full w-full flex flex-col landscape:flex-row items-center justify-center gap-3 sm:gap-6 p-2 sm:p-4 overflow-hidden">
      <div ref={areaRef} className="flex-1 min-h-0 min-w-0 self-stretch flex items-center justify-center">
        {cell > 0 && (
          <BoardView ref={boardRef} board={board} cell={cell} bot={bot} mood={mood}
            stepSeconds={lv.live ? STEP_LIVE : STEP_PLAN} trail={trail} ghost={ghost}
            gotStar={got.star} gotKey={got.key} won={phase === 'won'} reduced={reduced} />
        )}
      </div>
      <div className="shrink-0">
        <Controls live={lv.live} repeat={lv.repeat} program={program} budget={info.tiles}
          running={lv.live ? phase === 'won' : phase !== 'edit'} active={active} failTile={fail.tile} failSlot={fail.slot}
          hint={hint} rowWobble={rowWobble} padWobble={padWobble}
          onAdd={add} onRemove={remove} onGo={go} onClear={clear} />
      </div>
    </div>
  );
}
