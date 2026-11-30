// Garden Grid rules, with no React in them: a size × size garden where every row, every column (and, on the
// top level, every 2 × 2 fenced bed) holds one of each veggie. Veggies are numbers 0..size-1; null is an
// empty plot. Cells are stored row by row: index = row * size + column.

export type Cell = number | null

export interface Shape {
  size: number
  /** 2 × 2 fenced beds must also hold one of each (only for size 4). */
  beds: boolean
}

export type UnitKind = 'row' | 'column' | 'bed'

export interface Unit {
  kind: UnitKind
  /** Which row, column or bed (0-based). */
  index: number
  cells: number[]
}

/** Every unit of a shape, built once per shape (there are only three shapes in the game). */
const UNIT_CACHE = new Map<string, Unit[]>()

export function unitsOf(shape: Shape): Unit[] {
  const key = `${shape.size}-${shape.beds}`
  const hit = UNIT_CACHE.get(key)
  if (hit) return hit
  const n = shape.size
  const out: Unit[] = []
  for (let r = 0; r < n; r++) out.push({ kind: 'row', index: r, cells: Array.from({ length: n }, (_, c) => r * n + c) })
  for (let c = 0; c < n; c++) out.push({ kind: 'column', index: c, cells: Array.from({ length: n }, (_, r) => r * n + c) })
  if (shape.beds && n === 4) {
    for (let b = 0; b < 4; b++) {
      const r0 = Math.floor(b / 2) * 2
      const c0 = (b % 2) * 2
      out.push({ kind: 'bed', index: b, cells: [r0 * n + c0, r0 * n + c0 + 1, (r0 + 1) * n + c0, (r0 + 1) * n + c0 + 1] })
    }
  }
  UNIT_CACHE.set(key, out)
  return out
}

/** The units a plot belongs to (its row, its column and, with beds, its bed). */
export function unitsAt(shape: Shape, i: number): Unit[] {
  return unitsOf(shape).filter(u => u.cells.includes(i))
}

export const rowOf = (shape: Shape, i: number) => Math.floor(i / shape.size)
export const colOf = (shape: Shape, i: number) => i % shape.size
export const bedOf = (shape: Shape, i: number) => Math.floor(rowOf(shape, i) / 2) * 2 + Math.floor(colOf(shape, i) / 2)

/** The veggies that can go in plot i without a clash (ignoring whatever is in plot i itself). */
export function candidates(shape: Shape, cells: Cell[], i: number): number[] {
  const used = new Set<number>()
  for (const u of unitsAt(shape, i)) for (const j of u.cells) if (j !== i && cells[j] !== null) used.add(cells[j] as number)
  const out: number[] = []
  for (let v = 0; v < shape.size; v++) if (!used.has(v)) out.push(v)
  return out
}

export interface Clash {
  kind: UnitKind
  unit: number
  /** The plots already holding the same veggie in that unit. */
  cells: number[]
}

/** Why veggie v cannot go in plot i: one entry per unit that already has a v (empty when it fits). */
export function clashes(shape: Shape, cells: Cell[], i: number, v: number): Clash[] {
  const out: Clash[] = []
  for (const u of unitsAt(shape, i)) {
    const same = u.cells.filter(j => j !== i && cells[j] === v)
    if (same.length) out.push({ kind: u.kind, unit: u.index, cells: same })
  }
  return out
}

export type DeadEnd =
  | { kind: 'plot'; cell: number }
  | { kind: UnitKind; unit: number; value: number; cells: number[] }

/**
 * A visible dead end: an empty plot where no veggie fits, or a row, column or bed that still needs a veggie
 * but has no empty plot left that can take it. Null when neither is true (the garden may still be wrong).
 */
export function deadEnd(shape: Shape, cells: Cell[]): DeadEnd | null {
  for (let i = 0; i < cells.length; i++) {
    if (cells[i] === null && candidates(shape, cells, i).length === 0) return { kind: 'plot', cell: i }
  }
  for (const u of unitsOf(shape)) {
    for (let v = 0; v < shape.size; v++) {
      if (u.cells.some(j => cells[j] === v)) continue
      const room = u.cells.some(j => cells[j] === null && candidates(shape, cells, j).includes(v))
      if (!room) return { kind: u.kind, unit: u.index, value: v, cells: u.cells }
    }
  }
  return null
}

/** True when every plot is planted and no unit repeats a veggie. */
export function isSolved(shape: Shape, cells: Cell[]): boolean {
  if (cells.length !== shape.size * shape.size || cells.some(c => c === null)) return false
  return unitsOf(shape).every(u => new Set(u.cells.map(j => cells[j])).size === shape.size)
}

/** True when the planted plots break no rule (empty plots are fine). */
export function isConsistent(shape: Shape, cells: Cell[]): boolean {
  return cells.every((v, i) => v === null || clashes(shape, cells, i, v).length === 0)
}
