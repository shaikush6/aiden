// Generated Brain Quiz questions for the number categories, so the quiz never runs out and difficulty can
// follow the level. Every sentence comes from the quiz lines; numbers are shown as tiles and number answers
// are spoken with the allowlisted number words.
import { numberName } from '../../number-land/words.ts'
import { LINES } from '../lines/quiz.ts'
import type { QuizOption, QuizQuestion, Tile } from './data.ts'
import { COUNT_THINGS, PATTERN_POOLS, STORY_THINGS, storyAllLine, storyLeftLine, storyNowLine, type CatId } from './things.ts'

export type Rng = () => number
export type Tier = 1 | 2 | 3

/** Whole number from lo to hi (both included). */
export const int = (rng: Rng, lo: number, hi: number) => lo + Math.floor(rng() * (hi - lo + 1))
export const pickOne = <T>(rng: Rng, list: readonly T[]): T => list[Math.floor(rng() * list.length)]

export function shuffle<T>(rng: Rng, list: readonly T[]): T[] {
  const a = [...list]
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(rng() * (i + 1))
    ;[a[i], a[j]] = [a[j], a[i]]
  }
  return a
}

const num = (x: number): QuizOption => ({ text: String(x), num: x, say: numberName(x) })

/** The right number and two close wrong ones (one step or two away), never below 0 or above 100. */
function numberOptions(rng: Rng, right: number, step = 1): QuizOption[] {
  const near = [right - 2 * step, right - step, right + step, right + 2 * step, right - 1, right + 1]
  const wrong = shuffle(rng, [...new Set(near)].filter(x => x >= 0 && x <= 100 && x !== right)).slice(0, 2)
  return [num(right), ...wrong.map(num)]
}

function make(cat: CatId, tier: Tier, say: string, rows: Tile[][], options: QuizOption[], extra: Partial<QuizQuestion['visual']> = {}): QuizQuestion {
  const key = rows.map(r => r.map(t => (typeof t === 'string' ? t : `${t.e}${t.n ?? 1}-${t.gone ?? 0}`)).join('')).join('|')
  return { id: `g:${cat}:${tier}:${key}`, cat, tier, say, visual: { rows, ...extra }, options, answer: 0 }
}

const s = (x: number) => String(x)

// ---------- 🔍 mystery numbers: a sum with a gap ----------
function mystery(rng: Rng, tier: Tier): QuizQuestion {
  if (tier === 1) {
    const total = int(rng, 4, 10), a = int(rng, 1, total - 1)
    return make('mystery', tier, LINES.missing, [[s(a), '+', '?', '=', s(total)]], numberOptions(rng, total - a))
  }
  const kind = tier === 2 ? int(rng, 0, 2) : int(rng, 2, 5)
  if (kind === 0) { // a + ? = total
    const total = int(rng, 11, 20), a = int(rng, 2, total - 2)
    return make('mystery', tier, LINES.missing, [[s(a), '+', '?', '=', s(total)]], numberOptions(rng, total - a))
  }
  if (kind === 1) { // total − ? = d
    const total = int(rng, 8, 20), d = int(rng, 1, total - 2)
    return make('mystery', tier, LINES.missing, [[s(total), '−', '?', '=', s(d)]], numberOptions(rng, total - d))
  }
  if (kind === 2) { // ? − b = d
    const b = int(rng, 2, 9), d = int(rng, 2, 11)
    return make('mystery', tier, LINES.missing, [['?', '−', s(b), '=', s(d)]], numberOptions(rng, b + d))
  }
  if (kind === 3) { // ? + b = total
    const total = int(rng, 11, 20), b = int(rng, 2, total - 2)
    return make('mystery', tier, LINES.missing, [['?', '+', s(b), '=', s(total)]], numberOptions(rng, total - b))
  }
  // A picture hides a number: ⭐ + ⭐ = 12, or ⭐ + ⭐ + ⭐ = 15.
  const e = pickOne(rng, ['⭐', '🍕', '🐸', '🍎'])
  if (kind === 4) {
    const x = int(rng, 3, 10)
    return make('mystery', tier, LINES.secret, [[e, '+', e, '=', s(2 * x)]], numberOptions(rng, x), { unknown: e })
  }
  const x = int(rng, 2, 6)
  return make('mystery', tier, LINES.secret, [[e, '+', e, '+', e, '=', s(3 * x)]], numberOptions(rng, x), { unknown: e })
}

// ---------- 🔢 numbers: what comes next, biggest or smallest, how many ----------
function sequence(rng: Rng, tier: Tier, cat: CatId): QuizQuestion {
  let step: number, start: number
  const len = int(rng, 3, 4)
  if (tier === 1) { step = 1; start = int(rng, 1, 16) }
  else if (tier === 2) {
    step = pickOne(rng, [1, -1, 2])
    start = step === 2 ? 2 * int(rng, 1, 8) : step === -1 ? int(rng, 8, 30) : int(rng, 11, 40)
  } else {
    step = pickOne(rng, [5, 10, -2, 2])
    start = step === 10 ? 10 * int(rng, 1, 5) : step === 5 ? 5 * int(rng, 1, 10) : step === -2 ? int(rng, 12, 30) : int(rng, 10, 40)
  }
  const shown = Array.from({ length: len }, (_, i) => start + i * step)
  const next = start + len * step
  return make(cat, tier, LINES.next, [[...shown.map(s), '?']], numberOptions(rng, next, Math.abs(step) >= 5 ? Math.abs(step) : 1))
}

function extreme(rng: Rng, tier: Tier): QuizQuestion {
  const max = tier === 1 ? 10 : tier === 2 ? 30 : 100
  const base = tier === 3 ? int(rng, 10, 85) : 0
  const spread = tier === 3 ? 15 : max
  const picked = new Set<number>()
  while (picked.size < 3) picked.add(Math.min(max, base + int(rng, tier === 3 ? 0 : 1, spread)))
  const nums = [...picked]
  const biggest = rng() < 0.6
  const right = biggest ? Math.max(...nums) : Math.min(...nums)
  const options = [num(right), ...nums.filter(x => x !== right).map(num)]
  return make('numbers', tier, biggest ? LINES.biggest : LINES.smallest, [], options)
}

function howMany(rng: Rng, tier: Tier): QuizQuestion {
  const count = tier === 1 ? int(rng, 3, 8) : tier === 2 ? int(rng, 6, 12) : int(rng, 10, 15)
  const e = pickOne(rng, COUNT_THINGS)
  return make('numbers', tier, LINES.howMany, [[{ e, n: count }]], numberOptions(rng, count), { count: true })
}

function numbers(rng: Rng, tier: Tier): QuizQuestion {
  const kind = int(rng, 0, 2)
  if (kind === 0) return sequence(rng, tier, 'numbers')
  if (kind === 1) return extreme(rng, tier)
  return howMany(rng, tier)
}

// ---------- 🔷 patterns: pictures that repeat ----------
const UNITS: Record<Tier, number[][]> = {
  1: [[0, 1], [0, 0, 1], [0, 1, 1]],
  2: [[0, 1, 2], [0, 0, 1, 1], [0, 1, 1], [0, 0, 1]],
  3: [[0, 1, 2], [0, 0, 1, 1], [0, 1, 1, 2], [0, 1, 2, 2], [0, 0, 1, 2]],
}

function patterns(rng: Rng, tier: Tier): QuizQuestion {
  // Higher tiers sometimes count by twos, fives or tens instead.
  if (tier > 1 && rng() < 0.3) return sequence(rng, tier === 2 ? 2 : 3, 'patterns')
  const unit = pickOne(rng, UNITS[tier])
  const pool = shuffle(rng, pickOne(rng, PATTERN_POOLS))
  const size = unit.length
  // At least two full repeats, at most eight pictures before the gap.
  const len = Math.min(8, int(rng, 2 * size, 2 * size + size - 1))
  const shown = Array.from({ length: len }, (_, i) => pool[unit[i % size]])
  const right = pool[unit[len % size]]
  const wrong = shuffle(rng, pool.filter(pic => pic !== right)).slice(0, 2)
  const options = [right, ...wrong].map(pic => ({ pic: pic.e, say: pic.name }))
  return make('patterns', tier, LINES.next, [[...shown.map(pic => pic.e), '?']], options)
}

// ---------- 🧮 story sums: pictures that come and go ----------
function stories(rng: Rng, tier: Tier): QuizQuestion {
  const t = pickOne(rng, STORY_THINGS)
  const max = tier === 1 ? 10 : 15
  const kind = tier === 3 ? int(rng, 0, 2) : int(rng, 0, 1)
  if (kind === 0) { // some, then more come
    const a = int(rng, 2, max - 3), b = int(rng, 1, Math.min(max - a, tier === 1 ? 4 : 6))
    return make('stories', tier, storyAllLine(t), [[{ e: t.e, n: a }, '+', { e: t.e, n: b }, '=', '?']], numberOptions(rng, a + b))
  }
  if (kind === 1) { // some, then some go away
    const a = int(rng, 4, max), gone = int(rng, 1, a - 1)
    return make('stories', tier, storyLeftLine(t), [[{ e: t.e, n: a, gone }, '=', '?']], numberOptions(rng, a - gone))
  }
  // some, some go away, then more come
  const a = int(rng, 5, 10), gone = int(rng, 1, a - 2), more = int(rng, 1, 5)
  return make('stories', tier, storyNowLine(t), [[{ e: t.e, n: a, gone }, '+', { e: t.e, n: more }, '=', '?']], numberOptions(rng, a - gone + more))
}

const GENERATORS: Partial<Record<CatId, (rng: Rng, tier: Tier) => QuizQuestion>> = { mystery, numbers, patterns, stories }

/** Categories that can make new questions (the language ones keep their hand-written questions). */
export const hasGenerator = (cat: CatId) => cat in GENERATORS

export function generate(cat: CatId, tier: Tier, rng: Rng): QuizQuestion | null {
  const g = GENERATORS[cat]
  return g ? g(rng, tier) : null
}
