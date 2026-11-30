// Day and Night: which challenges a round asks, level by level.
//   L1  day or night for one place (lunchtime and bedtime join when he is doing well).
//   L2  morning, lunchtime, sunset and bedtime for one place, with the window as the clue.
//   L3  two opposite places at once ("day at home and night in the city"), mixed with L2 times.
import {
  OPPOSITE_PAIRS, TWO_TARGETS, oneLine, twoLine, type PlaceId, type TargetId,
} from '../lines/daynight.ts'
import { PLACES, challengeMet, turnNeeded, type Challenge } from './model.ts'

export const ROUND_LENGTH = 5
/** A new challenge must need at least this much turning, so it is never solved by a nudge. */
export const MIN_TURN = 45
/** An "easy" challenge (after two helped ones in a row) needs at most this much turning. */
export const EASY_TURN = 100
/** Seconds the place must stay in its zone (the ring fills), by heat. */
export const HOLD_SECONDS = [0.8, 0.8, 1.0, 1.2]

export const one = (target: TargetId, place: PlaceId): Challenge => ({ goals: [{ place, target }], line: oneLine(target, place) })
export const two = (t1: TargetId, p1: PlaceId, t2: TargetId, p2: PlaceId): Challenge => ({
  goals: [{ place: p1, target: t1 }, { place: p2, target: t2 }], line: twoLine(t1, p1, t2, p2),
})

const PLACE_IDS = PLACES.map(p => p.id)
const singles = (targets: TargetId[]) => targets.flatMap(t => PLACE_IDS.map(p => one(t, p)))
const TWOS = OPPOSITE_PAIRS.flatMap(([a, b]) => TWO_TARGETS.map(([ta, tb]) => two(ta, a, tb, b)))

/** Every challenge a level can ask, by heat (0 = normal, 1+ = doing well). */
export function poolFor(level: number, heat: number, index: number): Challenge[] {
  if (level <= 1) return singles(heat >= 2 ? ['day', 'night', 'lunchtime', 'bedtime'] : ['day', 'night'])
  if (level === 2) return singles(['morning', 'lunchtime', 'sunset', 'bedtime'])
  // Level 3: the first and every other challenge is a two-place one; a cold streak gets single ones.
  if (heat < 0) return singles(['day', 'night', 'lunchtime', 'bedtime'])
  return index % 2 === 0 || heat >= 2 ? TWOS : singles(['morning', 'sunset', 'lunchtime', 'bedtime'])
}

export const isTwo = (c: Challenge) => c.goals.length > 1

/**
 * The next challenge: from the level's pool, not already true at the current spin (it needs at least
 * MIN_TURN degrees), not the same place and target as last time, and close by when `easy`.
 */
export function nextChallenge(level: number, heat: number, index: number, spin: number, rand: () => number,
  prev: Challenge | null, easy = false): Challenge {
  const pool = poolFor(level, heat, index)
  const fits = (c: Challenge, maxTurn: number) => {
    if (challengeMet(c, spin)) return false
    if (prev && c.line === prev.line) return false
    if (prev && !isTwo(c) && !isTwo(prev) && c.goals[0].place === prev.goals[0].place) return false
    const t = turnNeeded(c, spin)
    return t !== null && Math.abs(t) >= MIN_TURN && Math.abs(t) <= maxTurn
  }
  let ok = pool.filter(c => fits(c, easy ? EASY_TURN : 180))
  if (!ok.length) ok = pool.filter(c => fits(c, 180))
  if (!ok.length) ok = pool.filter(c => !challengeMet(c, spin))
  return ok[Math.floor(rand() * ok.length)] ?? pool[0]
}

/** Every challenge any level can ask (for the validator). */
export function allChallenges(): Challenge[] {
  const seen = new Map<string, Challenge>()
  for (const level of [1, 2, 3]) for (const heat of [-1, 0, 1, 2]) for (const i of [0, 1]) {
    poolFor(level, heat, i).forEach(c => seen.set(c.line, c))
  }
  return [...seen.values()]
}
