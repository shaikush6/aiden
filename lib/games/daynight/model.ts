// Day and Night: the science, in one place. The drawing and the judging both use these functions, so what
// the child sees and what the game checks can never disagree.
//
// Angles are screen degrees, clockwise from "right" (0 = right, 90 = down, 180 = left, 270 = up), as on a
// canvas where y grows downwards. We look down on the North Pole, so the real Earth turns counter-clockwise
// on screen (its spin angle goes DOWN as time passes).
import type { PlaceId, TargetId } from '../lines/daynight.ts'

/** The Sun is fixed on the left. */
export const SUN_DIR = 180

export interface Place { id: PlaceId; name: string; emoji: string; /** angle on the Earth's surface at spin 0 */ at: number }

/** Four places, a quarter turn apart: home and city are opposite, and so are school and farm. */
export const PLACES: Place[] = [
  { id: 'home', name: 'HOME', emoji: '🏠', at: 0 },
  { id: 'school', name: 'SCHOOL', emoji: '🏫', at: 90 },
  { id: 'city', name: 'CITY', emoji: '🏙️', at: 180 },
  { id: 'farm', name: 'FARM', emoji: '🌾', at: 270 },
]
export const placeById = (id: PlaceId): Place => PLACES.find(p => p.id === id) as Place

export const norm360 = (d: number) => ((d % 360) + 360) % 360
/** -180..180 */
export const norm180 = (d: number) => { const n = norm360(d); return n > 180 ? n - 360 : n }
const rad = (d: number) => (d * Math.PI) / 180

/** Where a place is on screen right now. */
export function placeAngle(place: Place, spin: number): number {
  return norm360(place.at + spin)
}

/**
 * How far a place is from facing the Sun, signed (-180..180). 0 = the Sun straight overhead (noon).
 * Positive = the morning side (the real spin carries it INTO the light), negative = the evening side.
 */
export function sunOffset(place: Place, spin: number): number {
  return norm180(placeAngle(place, spin) - SUN_DIR)
}

/** The one rule: a place has daylight exactly when it faces the Sun (it is on the Sun's half of the Earth). */
export function isLit(place: Place, spin: number): boolean {
  return Math.abs(sunOffset(place, spin)) < 90
}

/**
 * How much the night shadow darkens a point, from p = how much that point faces the Sun (-1 away .. 1 towards,
 * the dot product of its direction with the Sun's direction). The edge (p = 0) is soft, about ten degrees wide.
 * The renderer builds its shadow gradient from this, so the shadow sits exactly on the side away from the Sun.
 */
export const SHADOW_MAX = 0.72
export const SHADOW_SOFT = 0.17
export function shadeAt(p: number): number {
  return SHADOW_MAX * Math.min(1, Math.max(0, (SHADOW_SOFT - p) / (2 * SHADOW_SOFT)))
}

/** How much a point at screen angle `deg` faces the Sun (dot product with the Sun direction). */
export function facing(deg: number): number {
  return Math.cos(rad(deg)) * Math.cos(rad(SUN_DIR)) + Math.sin(rad(deg)) * Math.sin(rad(SUN_DIR))
}

/** How high the Sun is in the sky for this place, in degrees (negative = below the horizon). */
export const sunAltitude = (off: number) => 90 - Math.abs(off)

export type TimeOfDay = 'sunrise' | 'morning' | 'noon' | 'afternoon' | 'sunset' | 'night'

/** The time of day a place is having (what its window shows). */
export function timeOfDay(off: number): TimeOfDay {
  const a = Math.abs(off)
  if (a <= 30) return 'noon'
  if (a < 80) return off > 0 ? 'morning' : 'afternoon'
  if (a <= 100) return off > 0 ? 'sunrise' : 'sunset'
  return 'night'
}

export const TIME_LABEL: Record<TimeOfDay, string> = {
  sunrise: '🌅 MORNING', morning: '🌤️ MORNING', noon: '☀️ LUNCHTIME', afternoon: '🌤️ DAY', sunset: '🌇 SUNSET', night: '🌙 NIGHT',
}

/**
 * The zone each target asks for, as a range of sunOffset (inclusive). Day and night leave a gap around the
 * edge, so the place must clearly be in the light or in the dark.
 */
export const ZONES: Record<TargetId, { from: number; to: number }[]> = {
  day: [{ from: -70, to: 70 }],
  lunchtime: [{ from: -30, to: 30 }],
  morning: [{ from: 55, to: 100 }],
  sunset: [{ from: -100, to: -55 }],
  night: [{ from: 110, to: 180 }, { from: -180, to: -110 }],
  bedtime: [{ from: 125, to: 180 }, { from: -180, to: -125 }],
}

export function inZone(target: TargetId, off: number): boolean {
  return ZONES[target].some(z => off >= z.from && off <= z.to)
}

/** The middle of a target's zone (as a sunOffset), where the "Watch this" demo parks the place. */
export function zoneCentre(target: TargetId): number {
  const z = ZONES[target][0]
  return target === 'night' || target === 'bedtime' ? 180 : (z.from + z.to) / 2
}

export interface Goal { place: PlaceId; target: TargetId }
export interface Challenge { goals: Goal[]; line: string }

export function goalMet(g: Goal, spin: number): boolean {
  return inZone(g.target, sunOffset(placeById(g.place), spin))
}

export function challengeMet(c: Challenge, spin: number): boolean {
  return c.goals.every(g => goalMet(g, spin))
}

/** The smallest turn (signed, whole degrees) that solves a challenge from this spin, or null if none does. */
export function turnNeeded(c: Challenge, spin: number): number | null {
  for (let d = 0; d <= 180; d++) {
    if (challengeMet(c, spin + d)) return d
    if (d && challengeMet(c, spin - d)) return -d
  }
  return null
}

/**
 * The spin that puts the challenge right in the middle of its zone, nearest to the current spin
 * (the "Watch this" demo turns the Earth there).
 */
export function bestSpin(c: Challenge, spin: number): number {
  const g = c.goals[0]
  const p = placeById(g.place)
  // sunOffset = place.at + spin - SUN_DIR  →  spin = SUN_DIR + offset - place.at
  const want = SUN_DIR + zoneCentre(g.target) - p.at
  let best = spin + norm180(want - spin)
  if (!challengeMet(c, best)) {
    const d = turnNeeded(c, spin)
    if (d !== null) best = spin + d + Math.sign(d || 1) * 8
  }
  return best
}
