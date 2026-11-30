// Rocket Count rounds: a target number and six space rocks. Some rocks "make" the target (a numeral, dots
// in a ten-frame, or a sum, difference, double or times fact, by level); the rest make a nearby number.
// Pure: no React, so the validator can build thousands of rounds.

export type Rand = () => number

/** What a rock shows: text (a numeral or an expression), or dots in a ten-frame when `dots` is set. */
export interface RockFace {
  /** Numeral or expression, e.g. "14", "3+4", "6×5". Empty for a dots rock. */
  text: string
  /** The number it makes. */
  value: number
  /** Show this many dots (ten-frames) instead of text. */
  dots?: number
}

export interface Round {
  target: number
  rocks: RockFace[]
  /** How many rocks make the target. */
  matches: number
  /** Which spoken prompt fits: "Find fourteen" or "Find everything that makes seven". */
  prompt: 'find' | 'makes'
}

export const ROUNDS_PER_GAME = 8
export const ROCKS_PER_ROUND = 6
export const MAX_LEVEL = 5
/** Hidden difficulty inside a round: -1 easy, 0 normal, 1 and 2 harder. */
export const MIN_HEAT = -1
export const MAX_HEAT = 2

const pick = <T,>(rng: Rand, xs: T[]): T => xs[Math.floor(rng() * xs.length)]
function shuffle<T>(rng: Rand, xs: T[]): T[] {
  const a = [...xs]
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(rng() * (i + 1));
    [a[i], a[j]] = [a[j], a[i]]
  }
  return a
}

const num = (n: number): RockFace => ({ text: String(n), value: n })
const dots = (n: number): RockFace => ({ text: '', value: n, dots: n })
const add = (a: number, b: number): RockFace => ({ text: `${a}+${b}`, value: a + b })
const sub = (a: number, b: number): RockFace => ({ text: `${a}−${b}`, value: a - b })
const mul = (a: number, b: number): RockFace => ({ text: `${a}×${b}`, value: a * b })

/** A key that tells two rocks apart (two rocks never look the same in one round). */
export const faceKey = (f: RockFace): string => (f.dots !== undefined ? `dots:${f.dots}` : `text:${f.text}`)

/** Every sum a+b=n with a, b ≥ 1, one order per pair (the order is random when used). */
function sumsOf(n: number, max = 20): RockFace[] {
  const out: RockFace[] = []
  for (let a = 1; a <= n - a; a++) if (n - a <= max) out.push(add(a, n - a))
  return out
}
/** Every difference a−b=n with a ≤ 20, b ≥ 1. */
function diffsOf(n: number, maxA = 20): RockFace[] {
  const out: RockFace[] = []
  for (let b = 1; n + b <= maxA; b++) out.push(sub(n + b, b))
  return out
}
/** Doubles and ×2, ×5, ×10 facts (1 to 10) that make n. */
function factsOf(n: number): RockFace[] {
  const out: RockFace[] = []
  for (let a = 1; a <= 10; a++) {
    if (a + a === n) out.push(add(a, a))
    for (const m of [2, 5, 10]) {
      if (a * m === n) {
        out.push(mul(a, m))
        if (a !== m) out.push(mul(m, a))
      }
    }
  }
  // 2×5 and 5×2 are both found twice (a=2,m=5 and a=5,m=2): keep one of each.
  const seen = new Set<string>()
  return out.filter(f => (seen.has(f.text) ? false : (seen.add(f.text), true)))
}

/** Randomly flip a sum's order (3+4 or 4+3). */
const flip = (rng: Rand, f: RockFace): RockFace => {
  if (!f.text.includes('+') || rng() < 0.5) return f
  const [a, b] = f.text.split('+').map(Number)
  return add(b, a)
}

interface LevelPlan {
  /** Target numbers to choose from at this heat. */
  targets: (heat: number) => number[]
  /** Every face that makes n (the matches are chosen from these). */
  makes: (n: number, heat: number) => RockFace[]
  /** Faces that make a number other than n (distractors are chosen from these, nearest first). */
  near: (n: number, heat: number) => RockFace[]
  prompt: Round['prompt']
}

const range = (lo: number, hi: number) => Array.from({ length: hi - lo + 1 }, (_, i) => lo + i)
const nearValues = (n: number, lo: number, hi: number, spread: number[]) =>
  spread.map(d => n + d).filter(v => v >= lo && v <= hi && v !== n)

const PLANS: Record<number, LevelPlan> = {
  // L1: numerals to 20. Look-alikes: one more, one less, ten more or ten less (4 and 14).
  1: {
    targets: heat => (heat < 0 ? range(1, 10) : range(1, 20)),
    makes: n => [num(n), num(n), num(n)],
    near: n => nearValues(n, 1, 20, [1, -1, 10, -10, 2, -2, 3, -3, 5, -5, 4, -4]).map(num),
    prompt: 'find',
  },
  // L2: dots in ten-frames and numerals, mixed.
  2: {
    targets: heat => (heat < 1 ? range(2, 10) : range(2, 20)),
    makes: n => [num(n), dots(n), dots(n)],
    near: n => nearValues(n, 1, 20, [1, -1, 2, -2, 3, -3]).flatMap(v => [num(v), dots(v)]),
    prompt: 'find',
  },
  // L3: sums to 10 (the numeral itself counts too).
  3: {
    targets: heat => (heat < 0 ? range(3, 7) : range(4, 10)),
    makes: (n, heat) => [...sumsOf(n, 10), ...(heat < 1 ? [num(n)] : [])],
    near: n => nearValues(n, 2, 10, [1, -1, 2, -2, 3, -3]).flatMap(v => sumsOf(v, 10)),
    prompt: 'makes',
  },
  // L4: sums and differences to 20.
  4: {
    targets: heat => (heat < 0 ? range(5, 12) : range(6, 19)),
    // Easy heat keeps differences small (12 at most), so the gentle rounds stay gentle.
    makes: (n, heat) => [...sumsOf(n), ...diffsOf(n, heat < 0 ? 12 : 20)],
    near: (n, heat) => nearValues(n, 1, 20, [1, -1, 2, -2, 3, -3]).flatMap(v => [...sumsOf(v), ...diffsOf(v, heat < 0 ? 12 : 20)]),
    prompt: 'makes',
  },
  // L5: doubles and ×2, ×5, ×10 facts.
  5: {
    targets: heat => (heat < 0 ? [4, 6, 8, 10, 12] : [4, 6, 8, 10, 12, 14, 16, 18, 20, 15, 30, 40, 50]),
    makes: n => factsOf(n),
    near: n => {
      const vs = new Set<number>()
      for (let a = 1; a <= 10; a++) [a + a, a * 2, a * 5, a * 10].forEach(v => { if (v !== n) vs.add(v) })
      return [...vs].sort((x, y) => Math.abs(x - n) - Math.abs(y - n)).slice(0, 8).flatMap(factsOf)
    },
    prompt: 'makes',
  },
}

/** How many rocks make the target: 2, or 3 when he is on a roll (never more than the level can show). */
function matchCount(level: number, heat: number): number {
  return heat >= 1 && level !== 2 ? 3 : 2
}

/**
 * Build one round. `prev` is the last target (never asked twice in a row). `easy` forces the gentlest round
 * at this level (after two misses in a row).
 */
export function makeRound(level: number, heat: number, rng: Rand, prev = -1, easy = false): Round {
  const lv = Math.max(1, Math.min(MAX_LEVEL, Math.round(level)))
  const h = easy ? MIN_HEAT : Math.max(MIN_HEAT, Math.min(MAX_HEAT, heat))
  const plan = PLANS[lv]
  const want = matchCount(lv, h)
  for (let attempt = 0; attempt < 200; attempt++) {
    const choices = plan.targets(h).filter(t => t !== prev)
    const target = pick(rng, choices.length ? choices : plan.targets(h))
    const pool = plan.makes(target, h)
    const matches = lv === 1 || lv === 2
      ? pool.slice(0, want)
      : uniqueFaces(shuffle(rng, pool)).slice(0, want).map(f => flip(rng, f))
    if (matches.length < want) continue
    // Distractors: closest numbers first (shuffled within the near list), never the target, never a repeat face.
    const taken = new Set(matches.map(faceKey))
    const distractors: RockFace[] = []
    const near = shuffle(rng, plan.near(target, h)).map(f => flip(rng, f))
    // Prefer a spread of different values so the rocks are not all the same wrong number.
    const usedValues = new Map<number, number>()
    for (const pass of [1, 2, 3]) {
      for (const f of near) {
        if (distractors.length >= ROCKS_PER_ROUND - want) break
        if (f.value === target || taken.has(faceKey(f))) continue
        if ((usedValues.get(f.value) ?? 0) >= pass) continue
        taken.add(faceKey(f))
        usedValues.set(f.value, (usedValues.get(f.value) ?? 0) + 1)
        distractors.push(f)
      }
    }
    if (distractors.length < ROCKS_PER_ROUND - want) continue
    return { target, rocks: shuffle(rng, [...matches, ...distractors]), matches: want, prompt: plan.prompt }
  }
  throw new Error(`Rocket Count: could not build a round for level ${lv}`)
}

/** L1 and L2 repeat a face on purpose (two "7" rocks); expressions are never repeated. */
function uniqueFaces(fs: RockFace[]): RockFace[] {
  const seen = new Set<string>()
  return fs.filter(f => (seen.has(faceKey(f)) ? false : (seen.add(faceKey(f)), true)))
}

/** What a rock equals, shown after a wrong tap so a miss teaches ("3+4=7", "=7" for dots). */
export function explain(f: RockFace): string {
  if (f.dots !== undefined) return `= ${f.value}`
  if (/^\d+$/.test(f.text)) return f.text
  return `${f.text}=${f.value}`
}

/** Work out an expression from its text alone (the validator checks every rock against this). */
export function evaluate(text: string): number | null {
  const m = /^(\d+)([+−×])(\d+)$/.exec(text)
  if (!m) return /^\d+$/.test(text) ? Number(text) : null
  const a = Number(m[1])
  const b = Number(m[3])
  return m[2] === '+' ? a + b : m[2] === '−' ? a - b : a * b
}

/** Stars from rounds cleared on the first try (out of 8): 7+ is three stars, 5+ is two. */
export function starsFor(firstTryRounds: number): 1 | 2 | 3 {
  return firstTryRounds >= 7 ? 3 : firstTryRounds >= 5 ? 2 : 1
}

/** The hidden heat after a round: three first-try rounds in a row warm it up. */
export function nextHeat(heat: number, firstTryStreak: number): number {
  return firstTryStreak > 0 && firstTryStreak % 3 === 0 ? Math.min(MAX_HEAT, heat + 1) : heat
}
