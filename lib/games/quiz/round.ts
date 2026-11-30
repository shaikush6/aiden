// One Brain Quiz round, as plain functions (no React), so it can be tested headlessly:
// pick a question for the category and the current difficulty, shuffle its answers, and move the hidden
// difficulty ("heat") up after three first-try answers in a row and down after two missed questions in a row.
import { QUESTIONS, type QuizOption, type QuizQuestion } from './data.ts'
import { generate, hasGenerator, pickOne, shuffle, type Rng, type Tier } from './gen.ts'
import { REAL_CATS, type CatId, type PickId } from './things.ts'

export const ROUND_LENGTH = 5

/** A question as it is asked: options in a random order and the right one's new position. */
export interface Asked {
  q: QuizQuestion
  options: QuizOption[]
  answer: number
  /** Unique key for React (the same question can come back in a later round). */
  key: string
}

export interface RoundState {
  level: number
  pick: PickId
  /** Hidden difficulty offset added to the level's tier. */
  heat: number
  streak: number
  missStreak: number
  /** After two missed questions the next one is a guaranteed easy one. */
  easyNext: boolean
  used: string[]
  lastCat: CatId | null
  done: number
  firstTries: number
  score: number
}

/** The level's base tier, and how far the heat may move it: level 1 can rise to tier 2, level 3 can drop to tier 2. */
const HEAT_RANGE: Record<number, [number, number]> = { 1: [0, 1], 2: [-1, 1], 3: [-1, 0] }

export function newRound(level: number, pick: PickId): RoundState {
  return { level, pick, heat: 0, streak: 0, missStreak: 0, easyNext: false, used: [], lastCat: null, done: 0, firstTries: 0, score: 0 }
}

export function currentTier(st: RoundState): Tier {
  if (st.easyNext) return 1
  return Math.max(1, Math.min(3, st.level + st.heat)) as Tier
}

/** Shuffle a question's options and remap the right answer. */
export function ask(q: QuizQuestion, rng: Rng, n: number): Asked {
  const order = shuffle(rng, q.options.map((_, i) => i))
  return { q, options: order.map(i => q.options[i]), answer: order.indexOf(q.answer), key: `${n}:${q.id}` }
}

function handWritten(cat: CatId, tier: Tier): QuizQuestion[] {
  const want = tier === 1 ? 1 : 2
  return QUESTIONS.filter(q => q.cat === cat && q.tier === want)
}

/** The next question for this round (never one already asked in it). */
export function nextQuestion(st: RoundState, rng: Rng): Asked {
  const tier = currentTier(st)
  const cat: CatId = st.pick === 'mix'
    ? pickOne(rng, REAL_CATS.filter(c => c !== st.lastCat))
    : st.pick
  const fresh = handWritten(cat, tier).filter(q => !st.used.includes(q.id))
  // Number categories mix hand-written and generated questions; the top tier is mostly generated.
  const genChance = fresh.length === 0 ? 1 : tier === 3 ? 0.7 : 0.4
  if (hasGenerator(cat) && rng() < genChance) {
    for (let i = 0; i < 12; i++) {
      const g = generate(cat, tier, rng)
      if (g && !st.used.includes(g.id)) return ask(g, rng, st.done)
    }
  }
  const pool = fresh.length ? fresh : QUESTIONS.filter(q => q.cat === cat && !st.used.includes(q.id))
  return ask(pickOne(rng, pool.length ? pool : QUESTIONS.filter(q => q.cat === cat)), rng, st.done)
}

/** How a question ended: right first time, right after one miss, or shown after two misses. */
export type Outcome = 'first' | 'retry' | 'shown'

/** Points for a question: two on the first try, one after a retry, none when the answer was shown. */
export const POINTS: Record<Outcome, number> = { first: 2, retry: 1, shown: 0 }

/** Record an answered question. Returns the new state (the old one is not changed). */
export function record(st: RoundState, asked: Asked, outcome: Outcome): RoundState {
  const firstTry = outcome === 'first'
  const [lo, hi] = HEAT_RANGE[st.level] ?? [0, 0]
  let { heat, streak, missStreak } = st
  let easyNext = false
  if (firstTry) {
    streak += 1
    missStreak = 0
    if (streak >= 3) { heat = Math.min(hi, heat + 1); streak = 0 }
  } else {
    streak = 0
    missStreak += 1
    if (missStreak >= 2) { heat = Math.max(lo, heat - 1); missStreak = 0; easyNext = true }
  }
  return {
    ...st, heat, streak, missStreak, easyNext,
    used: [...st.used, asked.q.id],
    lastCat: asked.q.cat,
    done: st.done + 1,
    firstTries: st.firstTries + (firstTry ? 1 : 0),
    score: st.score + POINTS[outcome],
  }
}

export function roundStars(st: RoundState): 1 | 2 | 3 {
  const f = st.firstTries / ROUND_LENGTH
  return f >= 0.9 ? 3 : f >= 0.6 ? 2 : 1
}

export function headline(stars: 1 | 2 | 3): string {
  return stars === 3 ? 'BIG BRAIN!' : stars === 2 ? 'SMART THINKING!' : 'QUIZ DONE!'
}
