// Two solvers for Garden Grid. The logical one plants only plots that can be worked out by looking
// (no guessing), which is how the generator proves a garden is fair. The counting one tries everything
// and proves a garden has exactly one answer.
import { candidates, unitsOf, type Cell, type Shape } from './grid.ts'

/**
 * How a plot can be worked out:
 * - naked: only one veggie fits this plot (its row, column and bed already hold all the others);
 * - hidden: this is the only plot in a row, column or bed where a missing veggie can go.
 */
export type StepKind = 'naked' | 'hidden'
/** naked = only "one veggie fits" steps; singles = naked and hidden steps. */
export type SolveMode = 'naked' | 'singles'

export interface Step { cell: number; value: number; kind: StepKind }

/** The next plot that can be worked out by looking, preferring the easiest kind (null when none). */
export function nextStep(shape: Shape, cells: Cell[], mode: SolveMode = 'singles'): Step | null {
  for (let i = 0; i < cells.length; i++) {
    if (cells[i] !== null) continue
    const c = candidates(shape, cells, i)
    if (c.length === 1) return { cell: i, value: c[0], kind: 'naked' }
  }
  if (mode === 'naked') return null
  for (const u of unitsOf(shape)) {
    for (let v = 0; v < shape.size; v++) {
      if (u.cells.some(j => cells[j] === v)) continue
      const spots = u.cells.filter(j => cells[j] === null && candidates(shape, cells, j).includes(v))
      if (spots.length === 1) return { cell: spots[0], value: v, kind: 'hidden' }
    }
  }
  return null
}

/** Plant every plot that can be worked out by looking. Returns the grid reached (complete or stuck). */
export function solveLogically(shape: Shape, cells: Cell[], mode: SolveMode = 'singles'): Cell[] {
  const grid = cells.slice()
  for (let step = nextStep(shape, grid, mode); step; step = nextStep(shape, grid, mode)) grid[step.cell] = step.value
  return grid
}

/** How many complete gardens fit these plots, counting up to `limit` (so 2 means "more than one"). */
export function countSolutions(shape: Shape, cells: Cell[], limit = 2): number {
  const grid = cells.slice()
  let found = 0
  const walk = (): void => {
    if (found >= limit) return
    // Fill the empty plot with the fewest options first (keeps the search tiny).
    let best = -1
    let bestOpts: number[] = []
    for (let i = 0; i < grid.length; i++) {
      if (grid[i] !== null) continue
      const opts = candidates(shape, grid, i)
      if (best === -1 || opts.length < bestOpts.length) { best = i; bestOpts = opts }
      if (opts.length === 0) return
    }
    if (best === -1) { found++; return }
    for (const v of bestOpts) {
      grid[best] = v
      walk()
      grid[best] = null
      if (found >= limit) return
    }
  }
  walk()
  return found
}

/** A random complete garden (a Latin square, with beds when the shape has them). */
export function randomFill(shape: Shape, rand: () => number): number[] {
  const n = shape.size
  const grid: Cell[] = Array(n * n).fill(null)
  const fill = (i: number): boolean => {
    if (i === grid.length) return true
    const opts = candidates(shape, grid, i)
    for (let k = opts.length - 1; k > 0; k--) {
      const j = Math.floor(rand() * (k + 1))
      ;[opts[k], opts[j]] = [opts[j], opts[k]]
    }
    for (const v of opts) {
      grid[i] = v
      if (fill(i + 1)) return true
    }
    grid[i] = null
    return false
  }
  fill(0)
  return grid as number[]
}
