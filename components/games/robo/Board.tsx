'use client';

// The grid: floor, rocks, ice, the battery, the star, key and door, the dotted trail, the glowing
// help path, and the robot rolling square by square.
import { forwardRef } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import { STEP, type Board, type Dir } from '@/lib/games/robo/engine';
import Robot, { type RobotMood } from './Robot';

export interface BotView {
  x: number;
  y: number;
  dir: Dir;
  /** How it got here: rolled, slid on ice, bumped (stayed), or put back at the start. */
  kind: 'step' | 'slide' | 'bump' | 'reset';
  /** Changes on every move so the bump/hop animations restart. */
  n: number;
}

export const cellKey = (x: number, y: number) => `${x},${y}`;

/** Inner padding plus border of the board, in px (the robot and cells are placed inside it). */
export const BOARD_INSET = 12;

interface Props {
  board: Board;
  cell: number;
  bot: BotView;
  mood: RobotMood;
  stepSeconds: number;
  trail: string[];
  ghost: string[];
  gotStar: boolean;
  gotKey: boolean;
  won: boolean;
  reduced: boolean;
}

const BoardView = forwardRef<HTMLDivElement, Props>(function BoardView(
  { board, cell, bot, mood, stepSeconds, trail, ghost, gotStar, gotKey, won, reduced }, ref,
) {
  const w = board.w * cell;
  const h = board.h * cell;
  const emoji = Math.round(cell * 0.62);
  const trailSet = new Set(trail);
  const ghostSet = new Set(ghost);
  const batteryReady = !board.star || gotStar;
  const robotSize = cell * 0.9;
  const push = bot.kind === 'bump' ? STEP[bot.dir] : { dx: 0, dy: 0 };

  const cells = [];
  for (let y = 0; y < board.h; y++) {
    for (let x = 0; x < board.w; x++) {
      const c = board.grid[y][x];
      const dark = (x + y) % 2 === 0;
      cells.push(
        <div key={`c${x}-${y}`} className="absolute p-[3px]" style={{ left: x * cell, top: y * cell, width: cell, height: cell }}>
          {c === 'I' ? (
            <div className="relative w-full h-full rounded-xl bg-gradient-to-br from-cyan-100 via-cyan-300 to-sky-500 overflow-hidden shadow-inner">
              <div className="absolute -left-1/4 top-1/4 w-[150%] h-[18%] bg-white/50 -rotate-[30deg]" />
              <div className="absolute -left-1/4 top-[58%] w-[150%] h-[8%] bg-white/40 -rotate-[30deg]" />
            </div>
          ) : (
            <div className={`w-full h-full rounded-xl ${dark ? 'bg-indigo-900/70' : 'bg-indigo-800/60'}`} />
          )}
        </div>,
      );
    }
  }

  const items = [];
  for (let y = 0; y < board.h; y++) {
    for (let x = 0; x < board.w; x++) {
      const c = board.grid[y][x];
      const pos = { left: x * cell, top: y * cell, width: cell, height: cell, fontSize: emoji };
      if (c === '#') items.push(<div key={`i${x}-${y}`} className="absolute flex items-center justify-center leading-none" style={pos}>🪨</div>);
      if (c === 'D') {
        items.push(
          <motion.div key={`i${x}-${y}`} className="absolute flex items-center justify-center leading-none p-1" style={pos}
            animate={{ opacity: gotKey ? 0.35 : 1, scale: gotKey ? 0.85 : 1 }}>
            <div className={`w-full h-full rounded-xl flex items-center justify-center ${gotKey ? 'border-4 border-dashed border-lime-300' : 'bg-amber-900/60'}`}>🚪</div>
          </motion.div>,
        );
      }
      if (c === 'B') {
        items.push(
          <motion.div key={`i${x}-${y}`} className="absolute flex items-center justify-center leading-none" style={pos}
            animate={won && !reduced ? { scale: [1, 1.35, 1.15], rotate: [0, -8, 8, 0] } : { scale: 1 }}
            transition={{ duration: 0.6 }}>
            <div className={`absolute inset-[10%] rounded-full blur-md ${won ? 'bg-lime-300/80' : batteryReady ? 'bg-lime-400/35' : 'bg-white/10'}`} />
            <span className={`relative ${batteryReady ? '' : 'opacity-40 grayscale'}`}>🔋</span>
          </motion.div>,
        );
      }
    }
  }

  return (
    <div ref={ref} className="relative rounded-[2rem] bg-slate-950/70 border-4 border-white/15 shadow-2xl" style={{ padding: BOARD_INSET - 4 }}>
      <div className="relative" style={{ width: w, height: h }}>
        {cells}
        {/* trail dots where the robot has been */}
        {[...trailSet].map(k => {
          const [x, y] = k.split(',').map(Number);
          return (
            <div key={`t${k}`} className="absolute flex items-center justify-center pointer-events-none" style={{ left: x * cell, top: y * cell, width: cell, height: cell }}>
              <span className="rounded-full bg-white/45" style={{ width: cell * 0.16, height: cell * 0.16 }} />
            </div>
          );
        })}
        {/* the help path (only after two misses) */}
        {[...ghostSet].map(k => {
          const [x, y] = k.split(',').map(Number);
          return (
            <motion.div key={`g${k}`} className="absolute flex items-center justify-center pointer-events-none" style={{ left: x * cell, top: y * cell, width: cell, height: cell }}
              animate={reduced ? undefined : { scale: [1, 1.25, 1] }} transition={{ duration: 1.2, repeat: Infinity }}>
              <span className="rounded-full bg-yellow-300 shadow-[0_0_16px_rgba(253,224,71,0.9)]" style={{ width: cell * 0.26, height: cell * 0.26 }} />
            </motion.div>
          );
        })}
        {items}
        <AnimatePresence>
          {board.star && !gotStar && (
            <motion.div key="star" className="absolute flex items-center justify-center leading-none pointer-events-none"
              style={{ left: board.star.x * cell, top: board.star.y * cell, width: cell, height: cell, fontSize: emoji }}
              exit={{ scale: 1.8, opacity: 0, y: -cell * 0.4 }} transition={{ duration: 0.4 }}>⭐</motion.div>
          )}
          {board.key && !gotKey && (
            <motion.div key="key" className="absolute flex items-center justify-center leading-none pointer-events-none"
              style={{ left: board.key.x * cell, top: board.key.y * cell, width: cell, height: cell, fontSize: emoji }}
              exit={{ scale: 1.6, opacity: 0, y: -cell * 0.4 }} transition={{ duration: 0.4 }}>🔑</motion.div>
          )}
        </AnimatePresence>
        {/* the robot */}
        <motion.div className="absolute left-0 top-0 pointer-events-none" style={{ width: cell, height: cell }}
          initial={false}
          animate={{ x: bot.x * cell, y: bot.y * cell }}
          transition={bot.kind === 'slide' ? { duration: 0.16, ease: 'linear' } : bot.kind === 'reset' ? { duration: 0.35, ease: 'easeInOut' } : { duration: stepSeconds, ease: 'easeInOut' }}>
          <motion.div key={bot.n} className="absolute" style={{ width: robotSize, height: robotSize, left: (cell - robotSize) / 2, top: (cell - robotSize) / 2 }}
            initial={bot.kind === 'reset' && !reduced ? { scale: 0.6 } : false}
            animate={
              reduced ? { scale: 1 }
                : bot.kind === 'bump' ? { x: [0, push.dx * cell * 0.22, 0], y: [0, push.dy * cell * 0.22, 0], rotate: [0, -10, 10, -6, 0] }
                  : mood === 'happy' ? { y: [0, -cell * 0.3, 0, -cell * 0.18, 0], scale: 1 }
                    : { scale: 1 }
            }
            transition={{ duration: bot.kind === 'bump' ? 0.45 : mood === 'happy' ? 0.8 : 0.25 }}>
            <Robot dir={bot.dir} mood={mood} carryKey={gotKey} reduced={reduced} />
          </motion.div>
        </motion.div>
      </div>
    </div>
  );
});

export default BoardView;
