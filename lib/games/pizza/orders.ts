// Order tickets for Pizza Pals: what each level's ticket looks like and how orders are generated.
// The ticket is the difficulty lever: dots, then numerals, then words, then sums.
import { numberName } from '../../number-land/words.ts'
import { TOPPING, TOPPINGS, type ToppingId } from './toppings.ts'

export type TicketStyle = 'dots' | 'numeral' | 'word' | 'wordOnly' | 'sum'

/** Inside a level a hidden "heat" (0 easy, 1 normal, 2 hard) moves with how he is doing. */
export type Heat = 0 | 1 | 2

export interface LevelSpec {
  ticket: TicketStyle
  /** Ticket lines, by heat. */
  lines: [number, number, number]
  /** Smallest and largest amount on a line (for sums: each part), by heat. */
  minN: [number, number, number]
  maxN: [number, number, number]
  /** How many topping bins are on the counter. */
  bins: number
  /** Only short sound-it-out words on the ticket. */
  decodable: boolean
  /** The "2 / 3" counter beside each ticket line. */
  chip: boolean
  /** The friend speaks the whole order (otherwise he reads the ticket). */
  speakOrder: boolean
  /** Each new piece counts itself out loud ("one, two, three"). */
  countAloud: boolean
  /** A patience bar that only affects a bonus coin. */
  patience: boolean
}

export const PIZZA_LEVELS: LevelSpec[] = [
  // 1: one topping, pictures and dots, counts itself out loud.
  { ticket: 'dots', lines: [1, 1, 1], minN: [1, 2, 3], maxN: [3, 4, 5], bins: 3, decodable: false, chip: true, speakOrder: true, countAloud: true, patience: false },
  // 2: numerals and pictures, two lines.
  { ticket: 'numeral', lines: [1, 2, 2], minN: [1, 1, 2], maxN: [3, 4, 5], bins: 4, decodable: false, chip: true, speakOrder: true, countAloud: true, patience: false },
  // 3: numerals and words (small picture); he reads it.
  { ticket: 'word', lines: [1, 2, 2], minN: [1, 1, 2], maxN: [3, 4, 5], bins: 6, decodable: true, chip: true, speakOrder: false, countAloud: false, patience: false },
  // 4: words only, three lines, no counter.
  { ticket: 'wordOnly', lines: [2, 3, 3], minN: [1, 1, 2], maxN: [3, 4, 5], bins: 6, decodable: true, chip: false, speakOrder: false, countAloud: false, patience: false },
  // 5: sums, and a patience bar for a bonus coin.
  { ticket: 'sum', lines: [1, 1, 2], minN: [1, 1, 1], maxN: [2, 3, 5], bins: 5, decodable: false, chip: false, speakOrder: false, countAloud: false, patience: true },
]

export const CUSTOMERS_PER_ROUND = 5
/** The most pieces a pizza holds (there are 24 spots; the cap leaves room to move things). */
export const MAX_PIECES = 20
/** The biggest order (all lines together), so an order always fits with room to spare. */
export const MAX_ORDER_TOTAL = 16

export function levelSpec(level: number): LevelSpec {
  return PIZZA_LEVELS[Math.max(1, Math.min(PIZZA_LEVELS.length, Math.round(level))) - 1]
}

export interface OrderLine { topping: ToppingId; n: number; a?: number; b?: number }
export interface Order { lines: OrderLine[] }

export const orderTotal = (o: Order): number => o.lines.reduce((t, l) => t + l.n, 0)

// ---------- randomness (seeded, so rounds can be tested) ----------

export function makeRng(seed: number): () => number {
  let a = seed >>> 0
  return () => {
    a = (a + 0x6d2b79f5) >>> 0
    let t = a
    t = Math.imul(t ^ (t >>> 15), t | 1)
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61)
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296
  }
}

export const randomSeed = (): number => Math.floor(Math.random() * 2 ** 31)

const randInt = (rng: () => number, lo: number, hi: number): number => lo + Math.floor(rng() * (hi - lo + 1))

export function shuffle<T>(rng: () => number, items: readonly T[]): T[] {
  const a = [...items]
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(rng() * (i + 1))
    ;[a[i], a[j]] = [a[j], a[i]]
  }
  return a
}

// ---------- the counter and the tickets ----------

/** The bins on the counter for a round (fixed all round so he learns where things are). */
export function pickBins(level: number, rng: () => number): ToppingId[] {
  const spec = levelSpec(level)
  if (spec.decodable) {
    // Every word the ticket can show, plus a picture-only one so the bins are not a giveaway.
    const words = TOPPINGS.filter(t => t.decodable).map(t => t.id)
    const others = shuffle(rng, TOPPINGS.filter(t => !t.decodable).map(t => t.id))
    return shuffle(rng, [...words, ...others].slice(0, spec.bins))
  }
  return shuffle(rng, TOPPINGS.map(t => t.id)).slice(0, spec.bins)
}

const sameOrder = (a: Order, b: Order): boolean =>
  a.lines.length === b.lines.length && a.lines.every((l, i) => l.topping === b.lines[i].topping && l.n === b.lines[i].n)

/** One friend's order for this level and heat, from the bins on the counter. */
export function generateOrder(level: number, heat: Heat, rng: () => number, bins: ToppingId[], prev?: Order | null): Order {
  const spec = levelSpec(level)
  const pool = bins.filter(t => !spec.decodable || TOPPING[t].decodable)
  const count = Math.min(spec.lines[heat], pool.length)
  let best: Order | null = null
  for (let attempt = 0; attempt < 40; attempt++) {
    const toppings = shuffle(rng, pool).slice(0, count)
    const lines: OrderLine[] = toppings.map(topping => {
      if (spec.ticket === 'sum') {
        const a = randInt(rng, spec.minN[heat], spec.maxN[heat])
        const b = randInt(rng, spec.minN[heat], spec.maxN[heat])
        return { topping, n: a + b, a, b }
      }
      return { topping, n: randInt(rng, spec.minN[heat], spec.maxN[heat]) }
    })
    const order = { lines }
    if (orderTotal(order) > MAX_ORDER_TOTAL) continue
    best = order
    if (!prev) break
    if (sameOrder(order, prev)) continue
    // A new friend usually wants something different first.
    if (attempt < 20 && order.lines[0].topping === prev.lines[0].topping && pool.length > 1) continue
    break
  }
  // The loop always finds one in practice; this keeps the function total.
  return best ?? { lines: [{ topping: pool[0], n: spec.minN[heat] }] }
}

// ---------- spoken order phrases (a finite list, allowlisted in EXTRA) ----------

/** The biggest amount a single spoken phrase names ("five tomatoes"). */
export const PHRASE_MAX = 5

/** "three mushrooms", "one egg" (only for 1..PHRASE_MAX). */
export function orderPhrase(topping: ToppingId, n: number): string {
  const t = TOPPING[topping]
  return `${numberName(n)} ${n === 1 ? t.word : t.plural}`
}

/** Every order phrase the game can say. */
export function allOrderPhrases(): string[] {
  const out: string[] = []
  for (const t of TOPPINGS) for (let n = 1; n <= PHRASE_MAX; n++) out.push(orderPhrase(t.id, n))
  return out
}
