// One Robo Route round, with no React: which puzzle comes next (adaptive), and how it is scored.
import { parseBoard, solve, turns, type Board, type Tile } from './engine.ts'
import type { RoboLevel } from './levels.ts'

export interface PuzzleInfo {
  /** Index in the level's puzzle list. */
  index: number
  board: Board
  /** Shortest program (live mode: shortest list of arrows). */
  best: Tile[]
  /** Tile budget (0 in live mode). */
  tiles: number
  hasIce: boolean
  hasKey: boolean
  hasStar: boolean
  difficulty: number
}

export function analyseLevel(lv: RoboLevel): PuzzleInfo[] {
  return lv.puzzles.map((p, index) => {
    const board = parseBoard(p)
    const best = solve(board, { repeat: lv.repeat }) ?? []
    const text = p.rows.join('')
    const hasKey = text.includes('K')
    return {
      index, board, best, tiles: p.tiles,
      hasIce: text.includes('I'), hasKey, hasStar: text.includes('S'),
      difficulty: best.length + turns(best) * 0.5 + (hasKey ? 1.5 : 0) + (p.rows.join('').split('#').length - 1) * 0.1,
    }
  })
}

/** Hidden "heat" 0..2 inside a round: 3 first-try in a row → harder, 2 helped/missed in a row → easier. */
export interface Heat { heat: number; streak: number; misses: number; easyNext: boolean }

export const startHeat = (): Heat => ({ heat: 0, streak: 0, misses: 0, easyNext: false })

export function updateHeat(h: Heat, firstTry: boolean): Heat {
  if (firstTry) {
    const streak = h.streak + 1
    return streak >= 3 ? { heat: Math.min(2, h.heat + 1), streak: 0, misses: 0, easyNext: false } : { ...h, streak, misses: 0, easyNext: false }
  }
  const misses = h.misses + 1
  return misses >= 2 ? { heat: Math.max(0, h.heat - 1), streak: 0, misses: 0, easyNext: true } : { ...h, streak: 0, misses }
}

/**
 * The next puzzle: a random unused one from the heat's band of the level (easiest third, middle, hardest),
 * or the easiest unused one when the child needs a break. A level with keys and doors always shows one
 * before the round ends (the easiest one), whatever the heat.
 */
export function pickPuzzle(infos: PuzzleInfo[], used: number[], h: Heat, rand: () => number, roundSize = 5): number {
  const order = [...infos].sort((a, b) => a.difficulty - b.difficulty || a.index - b.index).map(p => p.index)
  const free = order.filter(i => !used.includes(i))
  if (!free.length) return order[0]
  const keyFree = free.filter(i => infos[i].hasKey)
  const keySeen = used.some(i => infos[i]?.hasKey)
  if (keyFree.length && !keySeen && roundSize - used.length <= 2) return keyFree[0]
  if (h.easyNext) return free[0]
  const band = Math.ceil(order.length / 3)
  const lo = h.heat * band
  const inBand = order.slice(lo, lo + band).filter(i => !used.includes(i))
  if (inBand.length) return inBand[Math.floor(rand() * inBand.length)]
  // Nearest unused puzzle to the band.
  const centre = lo + band / 2
  return [...free].sort((a, b) => Math.abs(order.indexOf(a) - centre) - Math.abs(order.indexOf(b) - centre))[0]
}

export interface Solved {
  /** Runs (GO presses; live mode: 1 + bumps) it took. */
  runs: number
  /** Solved on the very first run, without help. */
  firstRun: boolean
  /** The answer was shown. */
  helped: boolean
  /** The program (or the moves) was as short as the shortest one. */
  shortest: boolean
}

/** 2 points for a first-run solve, 1 otherwise, +1 for matching the shortest solution. */
export function puzzleScore(s: Solved): number {
  if (s.helped) return 1
  return (s.firstRun ? 2 : 1) + (s.shortest ? 1 : 0)
}

/** 3 stars if every puzzle was solved within 2 runs, 2 stars within 4, else 1. */
export function roundStars(all: Solved[]): 1 | 2 | 3 {
  const worst = Math.max(0, ...all.map(s => s.runs))
  return worst <= 2 ? 3 : worst <= 4 ? 2 : 1
}
