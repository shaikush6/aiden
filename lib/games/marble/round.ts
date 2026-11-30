// One Marble Meadow round: which holes, how they score, and the hidden "heat" that makes the next
// hole a little easier or harder (design §1.7).
import { HOLES, HOLES_PER_ROUND, LEVEL_RULES } from './holes.ts'
import type { Hole, LevelRules } from './types.ts'

export const LEVELS = HOLES.length

/** Five of the level's six holes, in their authored order (easier first). */
export function pickHoles(level: number, rand: () => number): Hole[] {
  const pool = HOLES[Math.max(0, Math.min(LEVELS - 1, level - 1))]
  const skip = Math.floor(rand() * pool.length)
  return pool.filter((_, i) => i !== skip).slice(0, HOLES_PER_ROUND)
}

/** -1 = easier (bigger burrow, earlier magnet, longer preview), 0 = as authored, 1 = a little harder. */
export type Heat = -1 | 0 | 1

export function rulesFor(level: number, heat: Heat): LevelRules {
  const base = LEVEL_RULES[Math.max(0, Math.min(LEVELS - 1, level - 1))]
  if (heat < 0) {
    return {
      ...base,
      cupR: base.cupR + 4,
      magnetAfter: Math.max(3, base.magnetAfter - 2),
      previewBounces: Number.isFinite(base.previewBounces) ? base.previewBounces + 1 : base.previewBounces,
    }
  }
  if (heat > 0) return { ...base, cupR: base.cupR - 2, previewTail: Math.round(base.previewTail * 0.7) }
  return base
}

/** Points for one hole: 3 at or under target, 2 for one or two over, 1 otherwise (never 0). */
export function holePoints(strokes: number, target: number): 1 | 2 | 3 {
  if (strokes <= target) return 3
  if (strokes <= target + 2) return 2
  return 1
}

/** Round stars from points: 90% of the best → 3, 60% → 2, finishing → 1. */
export function roundStars(points: number[]): 1 | 2 | 3 {
  const max = points.length * 3
  const got = points.reduce((a, b) => a + b, 0)
  if (max && got >= max * 0.9) return 3
  if (max && got >= max * 0.6) return 2
  return 1
}

/** Heat after a hole: two holes in a row at target → harder; two over target → easier. */
export function nextHeat(heat: Heat, streak: { good: number; bad: number }, strokes: number, target: number): Heat {
  if (strokes <= target) { streak.good++; streak.bad = 0 } else { streak.bad++; streak.good = 0 }
  if (streak.good >= 2) { streak.good = 0; return Math.min(1, heat + 1) as Heat }
  if (streak.bad >= 2) { streak.bad = 0; return Math.max(-1, heat - 1) as Heat }
  return heat
}

/** After this many shots on one hole the marble is helped all the way in, so every hole ends. */
export const ASSIST_AFTER = 8
