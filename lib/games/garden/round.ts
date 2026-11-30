// What happens when the child plants a veggie, as a pure function the component just renders.
import { candidates, clashes, deadEnd, isSolved, type Cell, type Clash, type DeadEnd } from './grid.ts'
import { nextStep } from './solver.ts'
import type { Puzzle } from './generate.ts'

export type PlantOutcome =
  /** It breaks a rule: the plot stays as it was. */
  | { type: 'clash'; clashes: Clash[] }
  /** It fits, and the garden can go on. */
  | { type: 'planted'; cells: Cell[] }
  /**
   * It fits, but now something cannot fit anywhere (so an earlier or this plant was in the wrong plot):
   * `cells` shows the plant for a moment, then `dig` lists the child's plants that disagree with the answer.
   */
  | { type: 'stuck'; cells: Cell[]; dead: DeadEnd; dig: number[] }
  /** The last plot: the garden is complete. */
  | { type: 'done'; cells: Cell[] }

/** Plant veggie v in plot i (an empty plot or one of the child's own plants). */
export function plant(p: Puzzle, cells: Cell[], i: number, v: number): PlantOutcome {
  const found = clashes(p, cells, i, v)
  if (found.length) return { type: 'clash', clashes: found }
  const next = cells.slice()
  next[i] = v
  if (isSolved(p, next)) return { type: 'done', cells: next }
  const dead = deadEnd(p, next)
  if (dead) {
    const dig = next.flatMap((c, j) => (c !== null && p.givens[j] === null && c !== p.solution[j] ? [j] : []))
    if (dig.length) return { type: 'stuck', cells: next, dead, dig }
  }
  return { type: 'planted', cells: next }
}

/**
 * The plot to glow as a hint, and its veggie: a plot where only one veggie fits (the selected one if it
 * is such a plot), otherwise any empty plot with its answer. Null when nothing is empty.
 */
export function hint(p: Puzzle, cells: Cell[], selected: number | null = null): { cell: number; value: number } | null {
  if (selected !== null && cells[selected] === null) {
    const c = candidates(p, cells, selected)
    if (c.length === 1 && c[0] === p.solution[selected]) return { cell: selected, value: c[0] }
  }
  const step = nextStep(p, cells, 'singles')
  if (step && step.value === p.solution[step.cell]) return { cell: step.cell, value: step.value }
  const empty = cells.findIndex(c => c === null)
  return empty === -1 ? null : { cell: empty, value: p.solution[empty] }
}

/** The child's plants that disagree with the answer (dug up before a hint is planted). */
export function wrongPlants(p: Puzzle, cells: Cell[]): number[] {
  return cells.flatMap((c, j) => (c !== null && p.givens[j] === null && c !== p.solution[j] ? [j] : []))
}

/** 3 points per garden minus clashes, never below 1. */
export const gardenScore = (clashCount: number) => Math.max(1, 3 - clashCount)

/** 3 stars for at most one clash in the round, 2 for at most three, otherwise 1. */
export const roundStars = (clashCount: number): 1 | 2 | 3 => (clashCount <= 1 ? 3 : clashCount <= 3 ? 2 : 1)

/** Heat for the next garden: a clean garden makes the next one a little harder, a bumpy one easier. */
export function nextHeat(heat: number, gardenClashes: number, min: number, max: number): number {
  const h = gardenClashes === 0 ? heat + 1 : gardenClashes >= 2 ? heat - 1 : heat
  return Math.max(min, Math.min(max, h))
}
