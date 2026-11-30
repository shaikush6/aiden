// The pizza itself: 24 spots on a sunflower spiral (so pieces never pile up), the pieces on it,
// and the pure check of a pizza against its order.
import type { Order } from './orders.ts'
import type { ToppingId } from './toppings.ts'

export const SLOT_COUNT = 24
/** How far out the spots go, as a share of the pizza's radius (the rest is crust). */
export const SLOT_REACH = 0.74

const GOLDEN_ANGLE = Math.PI * (3 - Math.sqrt(5))

/** Spot centres in pizza units: (0, 0) is the middle, 1 is the outer edge of the crust. */
export const SLOTS: { x: number; y: number }[] = Array.from({ length: SLOT_COUNT }, (_, i) => {
  const r = SLOT_REACH * Math.sqrt((i + 0.6) / SLOT_COUNT)
  const a = i * GOLDEN_ANGLE
  return { x: r * Math.cos(a), y: r * Math.sin(a) }
})

export interface Piece { id: number; topping: ToppingId; slot: number }

export const countOf = (pieces: Piece[], topping: ToppingId): number => pieces.reduce((n, p) => n + (p.topping === topping ? 1 : 0), 0)

export function freeSlots(pieces: Piece[]): number[] {
  const used = new Set(pieces.map(p => p.slot))
  return SLOTS.map((_, i) => i).filter(i => !used.has(i))
}

/** The free spot nearest to a point (pizza units), for a piece dropped by drag. */
export function nearestFreeSlot(pieces: Piece[], x: number, y: number): number | null {
  let best: number | null = null
  let bestD = Infinity
  for (const i of freeSlots(pieces)) {
    const d = Math.hypot(SLOTS[i].x - x, SLOTS[i].y - y)
    if (d < bestD) { bestD = d; best = i }
  }
  return best
}

/** The piece nearest to a point (pizza units), within maxD. Used for tap-to-remove. */
export function nearestPiece(pieces: Piece[], x: number, y: number, maxD: number): Piece | null {
  let best: Piece | null = null
  let bestD = maxD
  for (const p of pieces) {
    const d = Math.hypot(SLOTS[p.slot].x - x, SLOTS[p.slot].y - y)
    if (d < bestD) { bestD = d; best = p }
  }
  return best
}

/**
 * What is off about a pizza. under/over point at a ticket line (line = its index); extra is a topping
 * that is not on the ticket at all (line = -1).
 */
export interface Issue { kind: 'under' | 'over' | 'extra'; topping: ToppingId; have: number; want: number; line: number }

export function checkOrder(order: Order, pieces: Piece[]): { ok: boolean; issue: Issue | null } {
  for (let i = 0; i < order.lines.length; i++) {
    const { topping, n } = order.lines[i]
    const have = countOf(pieces, topping)
    if (have !== n) return { ok: false, issue: { kind: have < n ? 'under' : 'over', topping, have, want: n, line: i } }
  }
  const wanted = new Set(order.lines.map(l => l.topping))
  const stray = pieces.find(p => !wanted.has(p.topping))
  if (stray) return { ok: false, issue: { kind: 'extra', topping: stray.topping, have: countOf(pieces, stray.topping), want: 0, line: -1 } }
  return { ok: true, issue: null }
}

/** True once the child has fixed the thing a hint pointed at. */
export function issueResolved(issue: Issue, pieces: Piece[]): boolean {
  return countOf(pieces, issue.topping) === issue.want
}

export type FixStep = { type: 'add'; topping: ToppingId } | { type: 'remove'; id: number }

/** The moves that turn this pizza into the ordered one (used when the game shows the answer). */
export function fixSteps(order: Order, pieces: Piece[]): FixStep[] {
  const steps: FixStep[] = []
  const want = new Map(order.lines.map(l => [l.topping, l.n]))
  // Take off what does not belong first (newest first), then add what is missing.
  const byTopping = new Map<ToppingId, Piece[]>()
  for (const p of pieces) byTopping.set(p.topping, [...(byTopping.get(p.topping) ?? []), p])
  for (const [topping, list] of byTopping) {
    const extra = list.length - (want.get(topping) ?? 0)
    if (extra > 0) [...list].sort((a, b) => b.id - a.id).slice(0, extra).forEach(p => steps.push({ type: 'remove', id: p.id }))
  }
  for (const l of order.lines) {
    const missing = l.n - (byTopping.get(l.topping)?.length ?? 0)
    for (let i = 0; i < missing; i++) steps.push({ type: 'add', topping: l.topping })
  }
  return steps
}
