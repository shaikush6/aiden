// Planet Sorter, pure logic (no React): the sorting rules, what each planet shows on screen, puzzle
// generation, checking and reordering. Every puzzle can be solved from what is drawn: two planets are only
// put in the same puzzle when the drawing tells them apart (size, map position, moon count, thermometer).
import { PLANETS, type Planet } from '../../solar-data.ts'
import type { SorterLine } from '../lines/sorter.ts'

export type Criterion = 'size' | 'distance' | 'moons' | 'heat'
export type Rand = () => number

/** Mean surface (or cloud-top) temperature in °C (NASA planetary fact sheets). */
export const MEAN_TEMP_C: Record<string, number> = {
  mercury: 167, venus: 464, earth: 15, mars: -65, jupiter: -110, saturn: -140, uranus: -195, neptune: -200,
}

export interface RuleDef {
  /** The real quantity the answer is sorted by (from the planet data). */
  value: (p: Planet) => number
  /** Planets this rule may use (Saturn's 146 moons is past the numbers he knows). */
  allowed: (p: Planet) => boolean
  /** What the drawing shows, normalised so two planets can be compared on screen. */
  shown: (p: Planet) => number
  /** True when the drawing tells the two values apart clearly. */
  apart: (a: number, b: number) => boolean
  /** The first direction (the one level 1 and 2 use) sorts the value ascending? */
  firstAscending: boolean
  lines: { first: SorterLine; flipped: SorterLine }
  look: SorterLine
}

const maxDiameter = Math.max(...PLANETS.map(p => p.diameterKm))
const minAU = Math.min(...PLANETS.map(p => p.distanceAU))
const maxAU = Math.max(...PLANETS.map(p => p.distanceAU))
/** The thermometer covers 60 K to 760 K on a log scale, like the log map of distances. */
const T_LOW = 60
const T_HIGH = 760

/** Size on screen: compressed true scale (diameter^0.5), so Mercury is still visible next to Jupiter. */
export function sizeShown(p: Planet): number {
  return Math.sqrt(p.diameterKm / maxDiameter)
}
/** Position on the solar-system map, 0 (Mercury) to 1 (Neptune), log scale so all eight spread out. */
export function mapShown(p: Planet): number {
  return Math.log(p.distanceAU / minAU) / Math.log(maxAU / minAU)
}
/** Thermometer fill 0..1 (log of the temperature in kelvin). */
export function heatShown(p: Planet): number {
  const k = MEAN_TEMP_C[p.id] + 273
  return Math.max(0, Math.min(1, Math.log(k / T_LOW) / Math.log(T_HIGH / T_LOW)))
}

export const RULES: Record<Criterion, RuleDef> = {
  size: {
    value: p => p.diameterKm,
    allowed: () => true,
    shown: sizeShown,
    // Drawn diameters must differ by at least 15% (Venus and Earth, Uranus and Neptune, Jupiter and
    // ringed Saturn never meet in a size puzzle).
    apart: (a, b) => Math.max(a, b) / Math.min(a, b) >= 1.15,
    firstAscending: true,
    lines: { first: 'sizeUp', flipped: 'sizeDown' },
    look: 'sizeLook',
  },
  distance: {
    value: p => p.distanceAU,
    allowed: () => true,
    shown: mapShown,
    apart: (a, b) => Math.abs(a - b) >= 0.08,
    firstAscending: true,
    lines: { first: 'distanceUp', flipped: 'distanceDown' },
    look: 'distanceLook',
  },
  moons: {
    value: p => p.moons,
    allowed: p => p.moons <= 100,
    shown: p => p.moons,
    apart: (a, b) => a !== b,
    firstAscending: true,
    lines: { first: 'moonsUp', flipped: 'moonsDown' },
    look: 'moonsLook',
  },
  heat: {
    value: p => MEAN_TEMP_C[p.id],
    allowed: () => true,
    shown: heatShown,
    // The fills must differ by at least 9% of the thermometer.
    apart: (a, b) => Math.abs(a - b) >= 0.09,
    firstAscending: false,
    lines: { first: 'heatDown', flipped: 'heatUp' },
    look: 'heatLook',
  },
}

export const CRITERIA: Criterion[] = ['size', 'distance', 'moons', 'heat']

export interface SorterLevel {
  /** Planets per puzzle before adapting. */
  count: number
  criteria: Criterion[]
  /** May the direction flip ("biggest to smallest")? */
  flips: boolean
}

export const SORTER_LEVELS: SorterLevel[] = [
  { count: 3, criteria: ['size', 'distance'], flips: false },
  { count: 4, criteria: ['size', 'distance', 'moons', 'heat'], flips: false },
  { count: 4, criteria: ['size', 'distance', 'moons', 'heat'], flips: true },
  { count: 5, criteria: ['size', 'distance', 'moons', 'heat'], flips: true },
]

export const PUZZLES_PER_ROUND = 5
export const MIN_PLANETS = 3
export const MAX_PLANETS = 5

export interface Puzzle {
  criterion: Criterion
  /** True when the order asked for is the flipped one. */
  flipped: boolean
  /** Planet ids in the right order, left (first) to right (last). */
  answer: string[]
  /** The starting order in the row. */
  start: string[]
}

export const planetById = (id: string): Planet => {
  const p = PLANETS.find(x => x.id === id)
  if (!p) throw new Error(`unknown planet ${id}`)
  return p
}

/** Is the order ascending by the rule's value for this puzzle? */
export function ascending(criterion: Criterion, flipped: boolean): boolean {
  return RULES[criterion].firstAscending !== flipped
}

/** The planets in the right order for a rule and direction. */
export function sortPlanets(planets: Planet[], criterion: Criterion, flipped: boolean): Planet[] {
  const rule = RULES[criterion]
  const up = ascending(criterion, flipped)
  return [...planets].sort((a, b) => (up ? rule.value(a) - rule.value(b) : rule.value(b) - rule.value(a)))
}

/** Can these planets share a puzzle under this rule (every pair told apart by the drawing)? */
export function fairSet(planets: Planet[], criterion: Criterion): boolean {
  const rule = RULES[criterion]
  if (!planets.every(rule.allowed)) return false
  const shown = planets.map(rule.shown).sort((a, b) => a - b)
  for (let i = 1; i < shown.length; i++) if (!rule.apart(shown[i - 1], shown[i])) return false
  return true
}

function subsets<T>(items: T[], k: number): T[][] {
  if (k === 0) return [[]]
  if (items.length < k) return []
  const [head, ...rest] = items
  return [...subsets(rest, k - 1).map(s => [head, ...s]), ...subsets(rest, k)]
}

const fairCache = new Map<string, Planet[][]>()
/** Every fair set of `count` planets for a rule (computed once; at most 56 sets of 8 planets). */
export function fairSets(criterion: Criterion, count: number): Planet[][] {
  const key = `${criterion}:${count}`
  let sets = fairCache.get(key)
  if (!sets) {
    sets = subsets(PLANETS, count).filter(s => fairSet(s, criterion))
    fairCache.set(key, sets)
  }
  return sets
}

/** The most planets a rule can fairly use in one puzzle. */
export function maxFair(criterion: Criterion): number {
  let n = MIN_PLANETS
  while (n < PLANETS.length && fairSets(criterion, n + 1).length > 0) n++
  return n
}

const fixedPoints = (a: string[], b: string[]) => a.reduce((n, id, i) => n + (id === b[i] ? 1 : 0), 0)

/** A shuffled start: never already sorted, and at most one planet already in its right place. */
export function shuffleStart(answer: string[], rand: Rand): string[] {
  for (let tries = 0; tries < 200; tries++) {
    const s = [...answer]
    for (let i = s.length - 1; i > 0; i--) {
      const j = Math.floor(rand() * (i + 1))
      ;[s[i], s[j]] = [s[j], s[i]]
    }
    if (fixedPoints(s, answer) <= 1) return s
  }
  // A rotation by one is always a full derangement.
  return [...answer.slice(1), answer[0]]
}

export interface PuzzleRequest {
  level: number
  /** -1 easier, 0 normal, +1 harder (in-round adaptivity). */
  heat: number
  /** The rule used last time (so rules rotate). */
  previous: Criterion | null
  /** After two misses: an easy one (fewer planets, size, first direction). */
  easy?: boolean
}

export function levelDef(level: number): SorterLevel {
  return SORTER_LEVELS[Math.max(0, Math.min(SORTER_LEVELS.length - 1, level - 1))]
}

export function makePuzzle(req: PuzzleRequest, rand: Rand): Puzzle {
  const def = levelDef(req.level)
  const pool = def.criteria.length > 1 && req.previous ? def.criteria.filter(c => c !== req.previous) : def.criteria
  const criterion: Criterion = req.easy ? 'size' : pool[Math.floor(rand() * pool.length)]
  let count = Math.max(MIN_PLANETS, Math.min(MAX_PLANETS, def.count + (req.easy ? -1 : req.heat)))
  count = Math.min(count, maxFair(criterion))
  const sets = fairSets(criterion, count)
  const chosen = sets[Math.floor(rand() * sets.length)]
  const flipped = !req.easy && def.flips && rand() < 0.5
  const answer = sortPlanets(chosen, criterion, flipped).map(p => p.id)
  return { criterion, flipped, answer, start: shuffleStart(answer, rand) }
}

/** Which slots hold the right planet. */
export function checkOrder(order: string[], answer: string[]): boolean[] {
  return order.map((id, i) => id === answer[i])
}

export function swapSlots(order: string[], locked: boolean[], a: number, b: number): string[] {
  if (a === b || locked[a] || locked[b]) return order
  const next = [...order]
  ;[next[a], next[b]] = [next[b], next[a]]
  return next
}

/**
 * Move the planet in slot `from` to slot `to`, sliding the planets in between over (live reflow while
 * dragging). Locked slots never move: the free planets slide around them.
 */
export function moveAmongFree(order: string[], locked: boolean[], from: number, to: number): string[] {
  if (from === to || locked[from] || locked[to]) return order
  const free = order.map((_, i) => i).filter(i => !locked[i])
  const items = free.map(i => order[i])
  const a = free.indexOf(from)
  const b = free.indexOf(to)
  const [moved] = items.splice(a, 1)
  items.splice(b, 0, moved)
  const next = [...order]
  free.forEach((slot, k) => { next[slot] = items[k] })
  return next
}

/** The nearest free slot to the left (-1) or right (+1), or the same slot when there is none. */
export function neighbourFree(locked: boolean[], from: number, dir: -1 | 1): number {
  for (let i = from + dir; i >= 0 && i < locked.length; i += dir) if (!locked[i]) return i
  return from
}

/** One true fact the planets on screen show, for after a right sort (null when none fits). */
export function factFor(p: Puzzle, rand: Rand): SorterLine | null {
  const has = (id: string) => p.answer.includes(id)
  const options: SorterLine[] = []
  if (p.criterion === 'size') {
    if (has('jupiter')) options.push('jupiterBiggest')
    if (has('mercury')) options.push('mercurySmallest')
  } else if (p.criterion === 'distance') {
    if (has('mercury')) options.push('mercuryClosest')
    if (has('neptune')) options.push('neptuneFarthest')
  } else if (p.criterion === 'moons') {
    if (has('earth')) options.push('earthOneMoon')
    if (has('mars')) options.push('marsTwoMoons')
    if (has('mercury') || has('venus')) options.push('noMoons')
  } else {
    if (has('venus') && has('mercury')) options.push('venusHotterThanMercury')
    else if (has('venus')) options.push('venusHottest')
    if (has('neptune') || has('uranus')) options.push('farIsCold')
  }
  return options.length ? options[Math.floor(rand() * options.length)] : null
}

/** Points for one puzzle: right first time, right after one try, or shown the answer. */
export function puzzlePoints(misses: number): number {
  return misses === 0 ? 10 : misses === 1 ? 6 : 2
}

/** Stars for the round from the share of puzzles sorted right the first time. */
export function roundStars(firstTry: number, total: number): 1 | 2 | 3 {
  const f = total ? firstTry / total : 0
  return f >= 0.9 ? 3 : f >= 0.6 ? 2 : 1
}

/** Where up to 12 moon dots sit around a planet of radius r (the count is also shown as a number). */
export function moonDots(count: number, r: number): { x: number; y: number }[] {
  const n = Math.min(count, 12)
  const ring = r + 16
  return Array.from({ length: n }, (_, i) => {
    const a = -Math.PI / 2 + (i / Math.max(1, n)) * Math.PI * 2
    return { x: Math.cos(a) * ring, y: Math.sin(a) * ring }
  })
}
