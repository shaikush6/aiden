// One round of Pizza Pals as a pure state machine (a React reducer), so a whole round can be played
// and checked without a browser.
import {
  CUSTOMERS_PER_ROUND, MAX_PIECES, generateOrder, levelSpec, makeRng, pickBins, shuffle,
  type Heat, type Order,
} from './orders.ts'
import { FRIENDS, type ToppingId } from './toppings.ts'
import { SLOT_COUNT, checkOrder, issueResolved, type Issue, type Piece } from './pizza.ts'

export type Phase = 'cook' | 'reveal' | 'serve' | 'done'

export interface PizzaState {
  level: number
  /** Seed for the next random draw (kept in state so the reducer stays pure). */
  seed: number
  heat: Heat
  hitStreak: number
  missStreak: number
  /** After two misses in a row the next order is a guaranteed easy one. */
  easyNext: boolean
  bins: ToppingId[]
  /** Indexes into FRIENDS, one per customer this round. */
  friends: number[]
  /** Which customer (0-based) is at the counter. */
  idx: number
  order: Order
  pieces: Piece[]
  nextId: number
  /** The order spots are filled in, so pieces land at "random" but repeatable places. */
  slotOrder: number[]
  phase: Phase
  /** Wrong bell rings for this customer (1: a hint, 2: the game shows the answer). */
  misses: number
  /** What the friend is pointing at after a wrong bell. */
  hint: Issue | null
  coins: number
  /** Coins the last pizza earned. */
  lastGain: number
  firstTry: number
  served: number
  /** Picks which happy line a round uses. */
  flavor: number
}

export type PizzaAction =
  | { type: 'add'; topping: ToppingId; slot?: number | null; auto?: boolean }
  | { type: 'remove'; id?: number; auto?: boolean }
  | { type: 'ring'; patience?: boolean }
  | { type: 'revealDone' }
  | { type: 'next' }

const draw = (seed: number): { rng: () => number; done: (r: () => number) => number } => {
  const rng = makeRng(seed)
  return { rng, done: r => Math.floor(r() * 2 ** 31) }
}

export function initPizza(level: number, seed: number): PizzaState {
  const { rng, done } = draw(seed)
  const heat: Heat = level <= 1 ? 0 : 1
  const bins = pickBins(level, rng)
  const friends = shuffle(rng, FRIENDS.map((_, i) => i)).slice(0, CUSTOMERS_PER_ROUND)
  const order = generateOrder(level, heat, rng, bins, null)
  const slotOrder = shuffle(rng, Array.from({ length: SLOT_COUNT }, (_, i) => i))
  const flavor = Math.floor(rng() * 4)
  return {
    level, seed: done(rng), heat, hitStreak: 0, missStreak: 0, easyNext: false, bins, friends, idx: 0, order,
    pieces: [], nextId: 1, slotOrder, phase: 'cook', misses: 0, hint: null, coins: 0, lastGain: 0, firstTry: 0, served: 0, flavor,
  }
}

export type RingOutcome = 'empty' | 'ok' | 'miss' | 'reveal'

/** What ringing the bell now would do. An empty pizza is only a nudge, never a miss. */
export function ringOutcome(s: PizzaState): RingOutcome {
  if (!s.pieces.length) return 'empty'
  if (checkOrder(s.order, s.pieces).ok) return 'ok'
  return s.misses >= 1 ? 'reveal' : 'miss'
}

/** Coins for a pizza: 2 first time (+1 before the patience bar runs out on level 5), 1 after a fix. */
export function coinsFor(firstTry: boolean, patience: boolean): number {
  return firstTry ? 2 + (patience ? 1 : 0) : 1
}

/** 3 stars: every pizza right first time. 2 stars: at least 3 of 5. Finishing is always 1 star. */
export function roundStars(firstTry: number, total = CUSTOMERS_PER_ROUND): 1 | 2 | 3 {
  const f = total ? firstTry / total : 0
  return f >= 0.9 ? 3 : f >= 0.6 ? 2 : 1
}

function served(s: PizzaState, firstTry: boolean, gain: number): PizzaState {
  let { heat, hitStreak, missStreak, easyNext } = s
  if (firstTry) {
    hitStreak += 1
    missStreak = 0
    if (hitStreak >= 3) { heat = Math.min(2, heat + 1) as Heat; hitStreak = 0 }
  } else {
    missStreak += 1
    hitStreak = 0
    if (missStreak >= 2) { heat = Math.max(0, heat - 1) as Heat; missStreak = 0; easyNext = true }
  }
  return {
    ...s, phase: 'serve', hint: null, coins: s.coins + gain, lastGain: gain, firstTry: s.firstTry + (firstTry ? 1 : 0),
    served: s.served + 1, heat, hitStreak, missStreak, easyNext,
  }
}

function withPieces(s: PizzaState, pieces: Piece[], nextId = s.nextId): PizzaState {
  const hint = s.hint && issueResolved(s.hint, pieces) ? null : s.hint
  return { ...s, pieces, nextId, hint }
}

export function pizzaReducer(s: PizzaState, a: PizzaAction): PizzaState {
  switch (a.type) {
    case 'add': {
      if (!(s.phase === 'cook' || (a.auto && s.phase === 'reveal'))) return s
      if (s.pieces.length >= MAX_PIECES) return s
      const used = new Set(s.pieces.map(p => p.slot))
      const slot = a.slot != null && !used.has(a.slot) ? a.slot : s.slotOrder.find(i => !used.has(i))
      if (slot === undefined) return s
      return withPieces(s, [...s.pieces, { id: s.nextId, topping: a.topping, slot }], s.nextId + 1)
    }
    case 'remove': {
      if (!(s.phase === 'cook' || (a.auto && s.phase === 'reveal'))) return s
      if (!s.pieces.length) return s
      const id = a.id ?? Math.max(...s.pieces.map(p => p.id))
      if (!s.pieces.some(p => p.id === id)) return s
      return withPieces(s, s.pieces.filter(p => p.id !== id))
    }
    case 'ring': {
      if (s.phase !== 'cook') return s
      const out = ringOutcome(s)
      if (out === 'empty') return s
      if (out === 'ok') return served(s, s.misses === 0, coinsFor(s.misses === 0, !!a.patience && levelSpec(s.level).patience))
      const { issue } = checkOrder(s.order, s.pieces)
      return { ...s, misses: s.misses + 1, hint: issue, phase: out === 'reveal' ? 'reveal' : 'cook' }
    }
    case 'revealDone': {
      if (s.phase !== 'reveal' || !checkOrder(s.order, s.pieces).ok) return s
      return served(s, false, coinsFor(false, false))
    }
    case 'next': {
      if (s.phase !== 'serve') return s
      if (s.served >= CUSTOMERS_PER_ROUND) return { ...s, phase: 'done' }
      const { rng, done } = draw(s.seed)
      const heat: Heat = s.easyNext ? 0 : s.heat
      const order = generateOrder(s.level, heat, rng, s.bins, s.order)
      const slotOrder = shuffle(rng, s.slotOrder)
      return {
        ...s, seed: done(rng), idx: s.idx + 1, order, pieces: [], slotOrder, phase: 'cook', misses: 0, hint: null, easyNext: false,
      }
    }
  }
}
