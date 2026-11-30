// Orbit Builder: planets, levels, the lane layout and the placing rules, with no React in it.
// The Sun is a big half-disc on one edge and the orbits are wide curved lanes fanning away from it. Lanes are
// contiguous bands around the Sun's centre, so a point belongs to exactly one lane (no overlapping targets).
import { CLUE_LINE, type PlanetId } from '../lines/orbits.ts'

export type { PlanetId }

export interface PlanetLook { id: PlanetId; name: string; color: string; shade: string; size: number; ring?: boolean }

/** In order from the Sun. Sizes are rough scale classes (px), so the giants look giant. */
export const PLANETS: PlanetLook[] = [
  { id: 'mercury', name: 'MERCURY', color: '#b8b8c0', shade: '#6b7280', size: 40 },
  { id: 'venus', name: 'VENUS', color: '#fde68a', shade: '#d97706', size: 52 },
  { id: 'earth', name: 'EARTH', color: '#38bdf8', shade: '#15803d', size: 54 },
  { id: 'mars', name: 'MARS', color: '#f87171', shade: '#b45309', size: 44 },
  { id: 'jupiter', name: 'JUPITER', color: '#fdba74', shade: '#9a3412', size: 84 },
  { id: 'saturn', name: 'SATURN', color: '#fde047', shade: '#a16207', size: 70, ring: true },
  { id: 'uranus', name: 'URANUS', color: '#a5f3fc', shade: '#0e7490', size: 62 },
  { id: 'neptune', name: 'NEPTUNE', color: '#60a5fa', shade: '#1e3a8a', size: 60 },
]
export const ORDER: PlanetId[] = PLANETS.map(p => p.id)
export const planetById = (id: PlanetId) => PLANETS.find(p => p.id === id) as PlanetLook
/** The lane (0-based, from the Sun) a planet belongs in. */
export const correctLane = (id: PlanetId) => ORDER.indexOf(id)
export const clueFor = (id: PlanetId) => CLUE_LINE[id]

// ---------- levels ----------

export interface LevelDef {
  planets: PlanetId[]
  /** Faint outlines of each planet in its lane (match the picture). */
  ghosts: boolean
  /** Lane numbers 1..n. */
  numbers: boolean
  /** Say the ordinal clue when a planet is picked up. */
  clueOnPick: boolean
  /** Reverse mode: a lane shines and he picks the planet for it. */
  ask: boolean
  /** A "Show me" demo of the answer is offered before the first try. */
  showMe: boolean
}

export const LEVELS: LevelDef[] = [
  { planets: ORDER.slice(0, 4), ghosts: true, numbers: false, clueOnPick: false, ask: false, showMe: true },
  { planets: ORDER, ghosts: false, numbers: true, clueOnPick: true, ask: false, showMe: true },
  { planets: ORDER, ghosts: false, numbers: false, clueOnPick: false, ask: false, showMe: true },
  { planets: ORDER, ghosts: false, numbers: false, clueOnPick: false, ask: true, showMe: false },
]
export const levelDef = (level: number) => LEVELS[Math.min(LEVELS.length, Math.max(1, level)) - 1]

// ---------- placing ----------

export interface Board {
  /** planet → lane it sits in */
  placed: Partial<Record<PlanetId, number>>
  /** misses per question (a planet in place mode, a lane in ask mode) */
  misses: Record<string, number>
}
export type Attempt = 'right' | 'wrong' | 'reveal'

export const emptyBoard = (): Board => ({ placed: {}, misses: {} })

/**
 * Try a planet in a lane. Right → it stays there. First miss → nothing moves (it stays in his hand).
 * Second miss on the same question → the answer is shown: the right planet goes into the right lane.
 * `key` names the question (the planet, or the asked lane in ask mode).
 */
export function attempt(board: Board, planet: PlanetId, lane: number, key: string): { result: Attempt; board: Board; placedPlanet: PlanetId } {
  if (correctLane(planet) === lane) {
    return { result: 'right', board: { ...board, placed: { ...board.placed, [planet]: lane } }, placedPlanet: planet }
  }
  const n = (board.misses[key] ?? 0) + 1
  const misses = { ...board.misses, [key]: n }
  if (n < 2) return { result: 'wrong', board: { ...board, misses }, placedPlanet: planet }
  // Reveal: in place mode the held planet goes home; in ask mode the lane gets its own planet.
  const answer = key.startsWith('lane:') ? ORDER[lane] : planet
  return { result: 'reveal', board: { ...board, misses, placed: { ...board.placed, [answer]: correctLane(answer) } }, placedPlanet: answer }
}

export const isDone = (board: Board, def: LevelDef) => def.planets.every(p => board.placed[p] !== undefined)

/** Ask mode: the next lane to ask about. Easy = next to a planet already placed (a neighbour helps). */
export function nextAsk(def: LevelDef, board: Board, rand: () => number, easy: boolean): number | null {
  const free = def.planets.map(correctLane).filter(l => !Object.values(board.placed).includes(l))
  if (!free.length) return null
  const filled = new Set(Object.values(board.placed))
  const near = free.filter(l => filled.has(l - 1) || filled.has(l + 1) || l === 0)
  const pool = easy && near.length ? near : free
  return pool[Math.floor(rand() * pool.length)]
}

/** Score for one planet: 10 first try, 5 second try, 2 when shown. */
export const pointsFor = (missesBefore: number, result: Attempt) => (result === 'reveal' ? 2 : missesBefore === 0 ? 10 : 5)

export function starsFor(firstTry: number, total: number): 1 | 2 | 3 {
  const f = total ? firstTry / total : 0
  return f >= 0.9 ? 3 : f >= 0.6 ? 2 : 1
}

// ---------- layout ----------

export interface LaneLayout {
  /** Which way the lanes fan out from the Sun: to the right (landscape) or downwards (portrait). */
  axis: 0 | 90
  sun: { x: number; y: number; r: number }
  /** Inner edge of the first lane, and the width of each lane (both px, from the Sun's centre). */
  r0: number
  band: number
  n: number
  /** Centre radius of each lane. */
  radii: number[]
  /** Half-angle (degrees) of each lane's arc, so it stays on the stage. */
  span: number[]
}

export const MIN_BAND = 64
const MAX_BAND = 120

/** Lay out n lanes in a w × h area. */
export function laneLayout(w: number, h: number, n: number): LaneLayout {
  const landscape = w >= h * 0.9
  const along = landscape ? w : h
  const across = landscape ? h : w
  const r = Math.max(48, Math.min(170, across * 0.34, along * 0.2))
  const sun = landscape ? { x: -r * 0.35, y: h / 2, r } : { x: w / 2, y: -r * 0.35, r }
  const start = landscape ? sun.x : sun.y
  const r0 = r + 14
  const band = Math.max(24, Math.min(MAX_BAND, (along - 12 - start - r0) / n))
  const radii = Array.from({ length: n }, (_, i) => r0 + band * (i + 0.5))
  const half = across / 2 - 10
  const span = radii.map(rr => Math.min(80, (Math.asin(Math.min(1, half / rr)) * 180) / Math.PI))
  return { axis: landscape ? 0 : 90, sun, r0, band, n, radii, span }
}

/** The lane under a point (px in the lanes area), or null. Drops within 48 px of the lanes snap to the nearest. */
export function laneAt(L: LaneLayout, x: number, y: number): number | null {
  const d = Math.hypot(x - L.sun.x, y - L.sun.y)
  if (d < L.r0 - 48 || d > L.r0 + L.band * L.n + 48) return null
  return Math.max(0, Math.min(L.n - 1, Math.floor((d - L.r0) / L.band)))
}

/** Staggered spots along each lane, so placed planets do not line up like a ruler. */
const SLOT_ANGLES = [-24, 18, -12, 26, -20, 10, -4, 22]

/** A point on lane i at `deg` degrees from the axis. */
export function pointOnLane(L: LaneLayout, i: number, deg: number): { x: number; y: number } {
  const a = ((L.axis + deg) * Math.PI) / 180
  return { x: L.sun.x + L.radii[i] * Math.cos(a), y: L.sun.y + L.radii[i] * Math.sin(a) }
}

/** Where the planet of lane i sits. */
export function slotAngle(L: LaneLayout, i: number): number {
  const want = SLOT_ANGLES[i % SLOT_ANGLES.length]
  const max = L.span[i] * 0.6
  return Math.max(-max, Math.min(max, want))
}

export const slotPoint = (L: LaneLayout, i: number) => pointOnLane(L, i, slotAngle(L, i))

/** Planet drawing size inside a lane (never wider than the lane). */
export const laneSize = (L: LaneLayout, id: PlanetId) => Math.min(planetById(id).size, L.band - 8)

/** SVG path for lane i's arc. */
export function lanePath(L: LaneLayout, i: number): string {
  const a = pointOnLane(L, i, -L.span[i])
  const b = pointOnLane(L, i, L.span[i])
  const r = L.radii[i]
  return `M ${a.x.toFixed(1)} ${a.y.toFixed(1)} A ${r.toFixed(1)} ${r.toFixed(1)} 0 0 1 ${b.x.toFixed(1)} ${b.y.toFixed(1)}`
}

/** Where a lane's number badge goes (near the start of the arc). */
export const badgePoint = (L: LaneLayout, i: number) => pointOnLane(L, i, -L.span[i] * 0.82)
