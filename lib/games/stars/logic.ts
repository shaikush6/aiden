// Star Connect, pure logic (no React): counting modes per level, the numbers on a picture's stars,
// picking pictures, scoring, hit-testing and keyboard moves between stars.
import { BOX, PICTURES, type Picture } from './pictures.ts'
import type { StarsLine } from '../lines/stars.ts'

export type Rand = () => number
export type CountMode = 'ones' | 'onesTo20' | 'twos' | 'tens' | 'fives' | 'back'

/** What each level counts: 1s to 10, 1s to 20, 2s and 10s, 5s and backwards from 20. */
export const LEVEL_MODES: CountMode[][] = [['ones'], ['onesTo20'], ['twos', 'tens'], ['fives', 'back']]

export const MODE_LINE: Record<CountMode, StarsLine> = {
  ones: 'ones', onesTo20: 'onesTo20', twos: 'twos', tens: 'tens', fives: 'fives', back: 'back',
}

export const PICTURES_PER_ROUND = 3
/** A star can be touched this far from its centre (logical units): a 100-unit target. */
export const HIT = 50
/** Stars are at least this far apart, so two hit areas never overlap. */
export const MIN_GAP = 96
/** Lines pass at least this far from any star that is not one of their ends. */
export const LINE_CLEAR = 44

export function modeFor(level: number, pictureIndex: number, offset: number): CountMode {
  const modes = LEVEL_MODES[Math.max(0, Math.min(LEVEL_MODES.length - 1, level - 1))]
  return modes[(pictureIndex + offset) % modes.length]
}

/**
 * The numbers on the stars, in joining order. `heat` is -1 (easier), 0 or +1 (harder): it moves where
 * the count starts, never the counting rule.
 */
export function sequenceFor(mode: CountMode, n: number, heat: number, rand: Rand): number[] {
  const pickInt = (lo: number, hi: number) => lo + Math.floor(rand() * (hi - lo + 1))
  let start = 1
  let step = 1
  switch (mode) {
    case 'ones': start = 1; break
    case 'onesTo20': {
      const top = 21 - n
      start = heat < 0 ? pickInt(1, Math.min(5, top)) : heat > 0 ? top : pickInt(Math.min(6, top), top)
      break
    }
    case 'twos': step = 2; start = heat > 0 ? 2 * pickInt(1, 11 - n) : 2; break
    case 'tens': step = 10; start = 10; break
    case 'fives': step = 5; start = 5; break
    case 'back': step = -1; start = heat < 0 ? Math.max(n, 10) : 20; break
  }
  return Array.from({ length: n }, (_, i) => start + i * step)
}

/** Pick a picture: fewer stars when easier, more when harder, and not one he saw lately. */
export function pickPicture(heat: number, avoid: string[], rand: Rand): Picture {
  const fits = (p: Picture) => (heat < 0 ? p.stars.length <= 7 : heat > 0 ? p.stars.length >= 8 : true)
  const fresh = PICTURES.filter(p => !avoid.includes(p.id))
  const pool = fresh.filter(fits).length ? fresh.filter(fits) : fresh.length ? fresh : PICTURES
  return pool[Math.floor(rand() * pool.length)]
}

/** Points for a star: first try, after one miss, or after being shown. */
export function starPoints(misses: number): number {
  return misses === 0 ? 10 : misses === 1 ? 5 : 2
}

export function roundStars(firstTry: number, total: number): 1 | 2 | 3 {
  const f = total ? firstTry / total : 0
  return f >= 0.9 ? 3 : f >= 0.6 ? 2 : 1
}

export interface Pt { x: number; y: number }

/** The star under a point (box coordinates), or -1. */
export function starAt(stars: Pt[], p: Pt, radius = HIT): number {
  let best = -1
  let bestD = radius
  stars.forEach((s, i) => {
    const d = Math.hypot(s.x - p.x, s.y - p.y)
    if (d <= bestD) { bestD = d; best = i }
  })
  return best
}

/**
 * Arrow keys: the nearest star within 40° of the arrow's direction; when there is none, the best one
 * anywhere on that side (straight ahead counts more than off to the side).
 */
export function nextFocus(stars: Pt[], from: number, dx: number, dy: number): number {
  const o = stars[from]
  const cone = Math.cos((40 * Math.PI) / 180)
  let best = from
  let bestScore = Infinity
  let coneBest = -1
  let coneDist = Infinity
  stars.forEach((s, i) => {
    if (i === from) return
    const vx = s.x - o.x
    const vy = s.y - o.y
    const along = vx * dx + vy * dy
    if (along <= 0) return
    const dist = Math.hypot(vx, vy)
    if (along / dist >= cone && dist < coneDist) { coneDist = dist; coneBest = i }
    const score = along + Math.abs(vx * dy - vy * dx) * 2
    if (score < bestScore) { bestScore = score; best = i }
  })
  return coneBest >= 0 ? coneBest : best
}

/** Tab order: left to right (not joining order, which would give the answer away). */
export function tabOrder(stars: Pt[]): number[] {
  return stars.map((_, i) => i).sort((a, b) => stars[a].x - stars[b].x || stars[a].y - stars[b].y)
}

/** The star nearest the middle: where the keyboard focus starts. */
export function middleStar(stars: Pt[]): number {
  return starAt(stars, { x: BOX.w / 2, y: BOX.h / 2 }, Infinity)
}

/** Every line of a finished picture, as pairs of star indexes. */
export function segments(p: Picture): [number, number][] {
  const out: [number, number][] = []
  for (let i = 1; i < p.stars.length; i++) out.push([i - 1, i])
  if (p.closeTo !== undefined) out.push([p.stars.length - 1, p.closeTo])
  return out
}

/** The middle of a picture (where its emoji appears when it is finished). */
export function centre(p: Picture): Pt {
  const xs = p.stars.map(s => s.x)
  const ys = p.stars.map(s => s.y)
  return { x: (Math.min(...xs) + Math.max(...xs)) / 2, y: (Math.min(...ys) + Math.max(...ys)) / 2 }
}

/** Distance from a point to a line segment. */
export function distToSegment(p: Pt, a: Pt, b: Pt): number {
  const vx = b.x - a.x
  const vy = b.y - a.y
  const len2 = vx * vx + vy * vy
  const t = len2 ? Math.max(0, Math.min(1, ((p.x - a.x) * vx + (p.y - a.y) * vy) / len2)) : 0
  return Math.hypot(p.x - (a.x + t * vx), p.y - (a.y + t * vy))
}
