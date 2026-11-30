// Beaver Bridge: the pure game rules (no React), so they can be tested headlessly.
// A river gap is N units wide; logs are 1 to 10 units long. Filling the gap exactly builds the bridge.

export type Rand = () => number

export const ROUND_RIVERS = 6
export const HEAT_MAX = 4
export const HEAT_START = 1
export const MAX_LOG = 10

export interface LevelDef {
  /** Smallest and largest gap. */
  gap: readonly [number, number]
  /** Tray holds every length 1..trayMax, as many as you like (ignored for a stock level). */
  trayMax: number
  /** Limited stock: six logs, each one can be used once. */
  stock: boolean
  /** Ruler cells in the gap and notches on the logs. */
  cells: boolean
  /** How many logs the child must place (null: any number). */
  logs: number | null
  /** One log is already in the gap: find the missing part. */
  pre: boolean
  /** The tray never holds one log as long as the whole gap, so every bridge is a number bond. */
  noSingle: boolean
  /** Speak "you still need N" after a part of the bridge is built. */
  sayLeft: boolean
  /** The part still to fill shows its number (otherwise a "?"). */
  showLeft: boolean
}

export const LEVELS: readonly LevelDef[] = [
  { gap: [3, 6], trayMax: 5, stock: false, cells: true, logs: null, pre: false, noSingle: false, sayLeft: true, showLeft: true },
  { gap: [5, 10], trayMax: 9, stock: false, cells: true, logs: null, pre: false, noSingle: true, sayLeft: true, showLeft: true },
  { gap: [8, 12], trayMax: 10, stock: false, cells: true, logs: 2, pre: false, noSingle: true, sayLeft: false, showLeft: true },
  { gap: [10, 20], trayMax: 10, stock: false, cells: false, logs: null, pre: false, noSingle: true, sayLeft: false, showLeft: false },
  { gap: [10, 20], trayMax: 10, stock: true, cells: false, logs: 3, pre: false, noSingle: true, sayLeft: false, showLeft: false },
  { gap: [10, 20], trayMax: 10, stock: false, cells: false, logs: 1, pre: true, noSingle: false, sayLeft: false, showLeft: false },
]

export function levelDef(level: number): LevelDef {
  return LEVELS[Math.max(1, Math.min(LEVELS.length, Math.round(level))) - 1]
}

/** One log type in the tray. count null = unlimited. */
export interface TrayLog { id: string; len: number; count: number | null }

export interface River {
  level: number
  gap: number
  /** Logs already lying in the gap (level 6), from the left bank. */
  pre: number[]
  /** Logs the child must place (null: any number). */
  logs: number | null
  tray: TrayLog[]
  /** One planted solution (the child's logs only). */
  solution: number[]
}

/** How many logs of each length are left: index = length, Infinity = unlimited. */
export type Stock = number[]

const sum = (a: readonly number[]): number => a.reduce((s, n) => s + n, 0)
const randInt = (rng: Rand, lo: number, hi: number): number => lo + Math.floor(rng() * (hi - lo + 1))

export function shuffle<T>(items: readonly T[], rng: Rand): T[] {
  const a = [...items]
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(rng() * (i + 1))
    ;[a[i], a[j]] = [a[j], a[i]]
  }
  return a
}

export function stockOf(tray: readonly { len: number; count: number | null }[]): Stock {
  const s: Stock = Array(MAX_LOG + 1).fill(0)
  for (const t of tray) s[t.len] += t.count === null ? Infinity : t.count
  return s
}

/** What is left in the tray, from how many of each log remain (null = unlimited, a missing id = none). */
export function stockLeft(tray: readonly TrayLog[], counts: Readonly<Record<string, number | null>>): Stock {
  return stockOf(tray.map(t => ({ len: t.len, count: t.id in counts ? counts[t.id] : 0 })))
}

/** The part of the gap still open. */
export function leftToFill(river: River, placed: readonly number[]): number {
  return river.gap - sum(river.pre) - sum(placed)
}

/** Logs the child may still place (null: any number). */
export function slotsLeft(river: River, placed: readonly number[]): number | null {
  return river.logs === null ? null : river.logs - placed.length
}

/**
 * A way to fill `remaining` with logs from `stock`, using exactly `slots` logs (or any number when null).
 * Fewest logs first, longest logs first. Null when it cannot be done.
 */
export function finish(remaining: number, slots: number | null, stock: Stock): number[] | null {
  if (remaining === 0) return slots === null || slots === 0 ? [] : null
  if (remaining < 0) return null
  const counts = [...stock]
  const pick: number[] = []
  const dfs = (rem: number, k: number, maxLen: number): boolean => {
    if (k === 0) return rem === 0
    for (let len = Math.min(maxLen, rem); len >= 1; len--) {
      if (counts[len] <= 0) continue
      // The longest log left must still be able to reach the total with the slots left.
      if (len * k < rem) break
      counts[len]--
      pick.push(len)
      if (dfs(rem - len, k - 1, len)) return true
      pick.pop()
      counts[len]++
    }
    return false
  }
  const tries = slots === null ? Array.from({ length: remaining }, (_, i) => i + 1) : [slots]
  for (const k of tries) {
    if (k <= 0) continue
    pick.length = 0
    if (dfs(remaining, k, MAX_LOG)) return [...pick]
  }
  return null
}

export type Verdict =
  | { kind: 'fits' } // the bridge is done
  | { kind: 'partial' } // a good part of the bridge
  | { kind: 'tooLong' } // sticks out past the bank
  | { kind: 'tooShort' } // leaves a gap the logs left can never fill
  | { kind: 'tooFew' } // fills the gap, but more logs were asked for
  | { kind: 'stuck' } // the stock left cannot finish it

/** What happens if a log of length `len` is laid next. Only "fits" and "partial" are accepted. */
export function judge(river: River, placed: readonly number[], stock: Stock, len: number): Verdict {
  const rem = leftToFill(river, placed)
  const slots = slotsLeft(river, placed)
  if (len > rem) return { kind: 'tooLong' }
  if (len === rem) return slots !== null && slots > 1 ? { kind: 'tooFew' } : { kind: 'fits' }
  if (slots !== null && slots <= 1) return { kind: 'tooShort' }
  const after = [...stock]
  after[len]--
  const nextSlots = slots === null ? null : slots - 1
  if (finish(rem - len, nextSlots, after)) return { kind: 'partial' }
  let longest = 0
  for (let l = MAX_LOG; l >= 1; l--) if (after[l] > 0) { longest = l; break }
  if (nextSlots !== null && rem - len > longest * nextSlots) return { kind: 'tooShort' }
  return { kind: 'stuck' }
}

/** A gap for this level: heat 0..HEAT_MAX slides a window from the small end to the big end of the range. */
export function pickGap(def: LevelDef, heat: number, rng: Rand, opts: { easy?: boolean; avoid?: number } = {}): number {
  const [lo, hi] = def.gap
  let from: number
  let to: number
  if (opts.easy) {
    from = lo
    to = Math.min(hi, lo + 1)
  } else {
    const h = Math.max(0, Math.min(HEAT_MAX, heat))
    const center = lo + ((hi - lo) * h) / HEAT_MAX
    const half = Math.max(1, (hi - lo) / 4)
    from = Math.max(lo, Math.round(center - half))
    to = Math.min(hi, Math.round(center + half))
  }
  let g = randInt(rng, from, to)
  for (let i = 0; i < 6 && g === opts.avoid && to > from; i++) g = randInt(rng, from, to)
  return g
}

/** Every way to pick `k` different lengths from 1..max that add up to `total`. */
export function distinctSums(total: number, k: number, max = MAX_LOG): number[][] {
  const out: number[][] = []
  const rec = (start: number, rem: number, left: number, acc: number[]) => {
    if (left === 0) { if (rem === 0) out.push([...acc]); return }
    for (let n = start; n <= max && n <= rem; n++) { acc.push(n); rec(n + 1, rem - n, left - 1, acc); acc.pop() }
  }
  rec(1, total, k, [])
  return out
}

function fullTray(max: number, skip: number): TrayLog[] {
  const tray: TrayLog[] = []
  for (let len = 1; len <= max; len++) if (len !== skip) tray.push({ id: `t${len}`, len, count: null })
  return tray
}

/** A new river for this level and heat. Always solvable with its tray. */
export function generateRiver(level: number, heat: number, rng: Rand, opts: { easy?: boolean; avoid?: number } = {}): River {
  const def = levelDef(level)
  const lv = LEVELS.indexOf(def) + 1
  const gap = pickGap(def, heat, rng, opts)

  if (def.stock) {
    const combos = distinctSums(gap, def.logs ?? 3).filter(c => !c.includes(gap))
    const solution = combos[Math.floor(rng() * combos.length)]
    const others = shuffle(Array.from({ length: MAX_LOG }, (_, i) => i + 1).filter(n => !solution.includes(n) && n !== gap), rng)
    const lens = [...solution, ...others.slice(0, 3)].sort((a, b) => a - b)
    const tray = lens.map(len => ({ id: `t${len}`, len, count: 1 }))
    return { level: lv, gap, pre: [], logs: def.logs, tray, solution: shuffle(solution, rng) }
  }

  if (def.pre) {
    const lo = Math.max(2, gap - MAX_LOG)
    const hi = Math.min(MAX_LOG, gap - 2)
    const p = randInt(rng, lo, Math.max(lo, hi))
    const tray = fullTray(def.trayMax, 0)
    return { level: lv, gap, pre: [p], logs: def.logs, tray, solution: [gap - p] }
  }

  const tray = fullTray(def.trayMax, def.noSingle ? gap : 0)
  const solution = finish(gap, def.logs, stockOf(tray)) ?? []
  return { level: lv, gap, pre: [], logs: def.logs, tray, solution }
}

/** Stars from first-try bridges: 5+ of 6 is three stars, 3+ is two, finishing is always one. */
export function starsFor(firstTry: number, total = ROUND_RIVERS): 1 | 2 | 3 {
  if (firstTry >= total - 1) return 3
  if (firstTry >= Math.ceil(total / 2)) return 2
  return 1
}

/** 1 point per bridge, +1 when no log was sent back. */
export function bridgePoints(firstTry: boolean): number {
  return firstTry ? 2 : 1
}

export interface Heat { heat: number; streak: number; easyNext: boolean }

/** 3 first-try bridges in a row → a little harder; a bridge that needed the answer shown → easier, next one easy. */
export function adapt(h: Heat, outcome: 'first' | 'helped' | 'shown'): Heat {
  if (outcome === 'first') {
    const streak = h.streak + 1
    return streak >= 3 ? { heat: Math.min(HEAT_MAX, h.heat + 1), streak: 0, easyNext: false } : { ...h, streak, easyNext: false }
  }
  if (outcome === 'shown') return { heat: Math.max(0, h.heat - 1), streak: 0, easyNext: true }
  return { ...h, streak: 0, easyNext: false }
}

/** The animals that cross, one per river. */
export const ANIMALS = ['🐰', '🦔', '🐿️', '🦆', '🐢', '🦊'] as const

/** One fixed colour per log length (no red: 2 is pink). ink = numeral colour. */
export const LOG_COLORS: Record<number, { fill: string; edge: string; ink: string }> = {
  1: { fill: '#f8fafc', edge: '#94a3b8', ink: '#334155' },
  2: { fill: '#f472b6', edge: '#be185d', ink: '#ffffff' },
  3: { fill: '#a3e635', edge: '#4d7c0f', ink: '#1a2e05' },
  4: { fill: '#c084fc', edge: '#7e22ce', ink: '#ffffff' },
  5: { fill: '#fde047', edge: '#ca8a04', ink: '#422006' },
  6: { fill: '#10b981', edge: '#047857', ink: '#ffffff' },
  7: { fill: '#64748b', edge: '#334155', ink: '#ffffff' },
  8: { fill: '#b45309', edge: '#78350f', ink: '#ffffff' },
  9: { fill: '#0ea5e9', edge: '#0369a1', ink: '#ffffff' },
  10: { fill: '#fb923c', edge: '#c2410c', ink: '#ffffff' },
}
