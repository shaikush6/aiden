// Garden Grid levels and the garden maker. A garden starts as a random complete Latin square; plots are then
// dug up one by one, keeping each removal only while the garden can still be finished by looking alone
// (every step has a plot where just one veggie fits). That proves it is fair and has exactly one answer.
import type { Cell, Shape } from './grid.ts'
import { randomFill, solveLogically, type SolveMode } from './solver.ts'

export interface LevelDef extends Shape {
  level: number
  /** Pre-planted plots at normal heat. */
  givens: number
  /** Range the in-round heat may move the pre-planted count within. */
  minGivens: number
  maxGivens: number
  /** The basket greys out veggies that cannot go in the selected plot. */
  greying: boolean
  /** The steps a garden must be solvable with. */
  mode: SolveMode
}

export const GARDEN_LEVELS: LevelDef[] = [
  { level: 1, size: 3, beds: false, givens: 6, minGivens: 5, maxGivens: 7, greying: true, mode: 'naked' },
  { level: 2, size: 3, beds: false, givens: 4, minGivens: 3, maxGivens: 6, greying: true, mode: 'naked' },
  { level: 3, size: 4, beds: false, givens: 10, minGivens: 9, maxGivens: 12, greying: true, mode: 'naked' },
  { level: 4, size: 4, beds: false, givens: 8, minGivens: 7, maxGivens: 10, greying: false, mode: 'naked' },
  { level: 5, size: 4, beds: true, givens: 6, minGivens: 5, maxGivens: 8, greying: false, mode: 'naked' },
]

export const GARDENS_PER_ROUND = 3
/** Heat moves within this range: +1 = one plot fewer pre-planted, -2 = two more. */
export const HEAT_MIN = -2
export const HEAT_MAX = 1

export function levelDef(level: number): LevelDef {
  return GARDEN_LEVELS[Math.max(0, Math.min(GARDEN_LEVELS.length - 1, level - 1))]
}

/** How many plots start planted at this level and heat. */
export function givensFor(level: number, heat: number): number {
  const d = levelDef(level)
  return Math.max(d.minGivens, Math.min(d.maxGivens, d.givens - heat))
}

export interface Puzzle extends Shape {
  level: number
  seed: number
  /** Pre-planted plots (fixed, with a stone border); null = for the child to plant. */
  givens: Cell[]
  /** The one complete garden. */
  solution: number[]
}

/** A small, fast, seedable random number generator (mulberry32). */
export function rng(seed: number): () => number {
  let a = seed >>> 0
  return () => {
    a = (a + 0x6d2b79f5) >>> 0
    let t = a
    t = Math.imul(t ^ (t >>> 15), t | 1)
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61)
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296
  }
}

function shuffled<T>(arr: T[], rand: () => number): T[] {
  const out = arr.slice()
  for (let k = out.length - 1; k > 0; k--) {
    const j = Math.floor(rand() * (k + 1))
    ;[out[k], out[j]] = [out[j], out[k]]
  }
  return out
}

/** Dig plots out of a full garden, keeping it solvable by looking, until `target` plots are left. */
function dig(shape: Shape, solution: number[], target: number, mode: SolveMode, rand: () => number): Cell[] {
  const cells: Cell[] = solution.slice()
  let left = cells.length
  for (const i of shuffled([...cells.keys()], rand)) {
    if (left <= target) break
    const v = cells[i]
    cells[i] = null
    if (solveLogically(shape, cells, mode).some(c => c === null)) cells[i] = v
    else left--
  }
  return cells
}

const ATTEMPTS = 40

/** A uniquely solvable garden for this level (same seed and heat → same garden). */
export function generatePuzzle(level: number, seed: number, heat = 0): Puzzle {
  const def = levelDef(level)
  const shape: Shape = { size: def.size, beds: def.beds }
  const target = givensFor(level, heat)
  const rand = rng(seed)
  let best: { givens: Cell[]; solution: number[] } | null = null
  let bestCount = Infinity
  for (let a = 0; a < ATTEMPTS; a++) {
    const solution = randomFill(shape, rand)
    const givens = dig(shape, solution, target, def.mode, rand)
    const count = givens.filter(c => c !== null).length
    if (count < bestCount) { best = { givens, solution }; bestCount = count }
    if (count <= target) break
  }
  const { givens, solution } = best as { givens: Cell[]; solution: number[] }
  return { ...shape, level: def.level, seed, givens, solution }
}
