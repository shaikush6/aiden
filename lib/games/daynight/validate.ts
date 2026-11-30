// Checks for Day and Night (wired into `npm run quest:check`): the science is right, every challenge can be
// solved, a new challenge is never already solved, and the spoken lines are allowlist-safe.
import { EXTRA, LINES, TIME_WORD, type TargetId } from '../lines/daynight.ts'
import { seededRandom } from './random.ts'
import {
  PLACES, SUN_DIR, ZONES, bestSpin, challengeMet, facing, inZone, isLit, placeAngle, shadeAt, sunAltitude, sunOffset,
  timeOfDay, turnNeeded,
} from './model.ts'
import { MIN_TURN, ROUND_LENGTH, allChallenges, isTwo, nextChallenge } from './challenges.ts'

export function validateDaynight(): string[] {
  const errors: string[] = []
  const err = (m: string) => { if (errors.length < 40) errors.push(`daynight: ${m}`) }

  // 1. The science: a place is in daylight exactly when it faces the Sun, and the shadow is on the other side.
  for (const place of PLACES) {
    for (let spin = -720; spin <= 720; spin += 0.5) {
      const ang = placeAngle(place, spin)
      const f = facing(ang)
      const lit = isLit(place, spin)
      if (Math.abs(f) > 1e-9 && lit !== f > 0) err(`${place.id} at spin ${spin}: lit=${lit} but facing=${f.toFixed(3)}`)
      // The shadow drawn over a point is dark exactly on the night side.
      if (Math.abs(f) > 0.01 && (shadeAt(f) > shadeAt(0)) === lit) err(`${place.id} at spin ${spin}: shadow on the wrong side`)
      const off = sunOffset(place, spin)
      if ((sunAltitude(off) > 0) !== lit && Math.abs(off) !== 90) err(`${place.id} at spin ${spin}: Sun above the horizon but not lit`)
      // Day and lunchtime are always lit; night and bedtime never are.
      for (const t of ['day', 'lunchtime'] as TargetId[]) if (inZone(t, off) && !lit) err(`${t} in the dark at spin ${spin}`)
      for (const t of ['night', 'bedtime'] as TargetId[]) if (inZone(t, off) && lit) err(`${t} in the light at spin ${spin}`)
      // Morning: the real spin (counter-clockwise, spin going down) carries the place towards noon; sunset away from it.
      if (inZone('morning', off) && !(Math.abs(sunOffset(place, spin - 1)) < Math.abs(off))) err(`morning is not on the sunrise side at spin ${spin}`)
      if (inZone('sunset', off) && !(Math.abs(sunOffset(place, spin - 1)) > Math.abs(off))) err(`sunset is not on the sunset side at spin ${spin}`)
      // The window agrees with the judging.
      const tod = timeOfDay(off)
      if (inZone('lunchtime', off) && tod !== 'noon') err(`lunchtime window shows ${tod}`)
      if (inZone('bedtime', off) && tod !== 'night') err(`bedtime window shows ${tod}`)
      if (inZone('sunset', off) && !['sunset', 'afternoon'].includes(tod)) err(`sunset window shows ${tod}`)
      if (inZone('morning', off) && !['sunrise', 'morning'].includes(tod)) err(`morning window shows ${tod}`)
    }
  }
  // The place straight under the Sun (facing left) is at noon, the one on the right at midnight.
  const city = PLACES.find(p => p.id === 'city')!
  if (placeAngle(city, 0) !== SUN_DIR || timeOfDay(sunOffset(city, 0)) !== 'noon') err('the city should start at noon, facing the Sun')
  if (!PLACES.some(p => isLit(p, 0)) || PLACES.every(p => isLit(p, 0))) err('at the start some places should have day and some night')
  // It is always day somewhere: at every spin at least one place is lit and one is dark (the opposite pairs).
  for (let spin = 0; spin < 360; spin++) {
    if (!PLACES.some(p => isLit(p, spin))) err(`no daylight anywhere at spin ${spin}`)
  }
  for (const t of Object.keys(TIME_WORD) as TargetId[]) if (!ZONES[t]?.length) err(`no zone for ${t}`)

  // 2. Every challenge can be solved, and the demo parks it solved.
  const all = allChallenges()
  for (const c of all) {
    for (let spin = 0; spin < 360; spin += 7) {
      if (turnNeeded(c, spin) === null) err(`"${c.line}" cannot be solved from spin ${spin}`)
      if (!challengeMet(c, bestSpin(c, spin))) err(`demo does not solve "${c.line}" from spin ${spin}`)
    }
    if (!EXTRA.includes(c.line)) err(`"${c.line}" is not a registered line`)
  }
  if (!all.some(isTwo)) err('no two-place challenges')

  // 3. Simulated rounds: every new challenge is false where it appears and needs a real turn.
  for (let seed = 1; seed <= 300; seed++) {
    const rand = seededRandom(seed)
    for (const level of [1, 2, 3]) {
      let spin = Math.floor(rand() * 360)
      let prev = null
      for (let i = 0; i < ROUND_LENGTH; i++) {
        const heat = Math.floor(rand() * 4) - 1
        const c = nextChallenge(level, heat, i, spin, rand, prev, rand() < 0.3)
        if (challengeMet(c, spin)) err(`L${level} seed ${seed}: "${c.line}" is already true when it appears`)
        const t = turnNeeded(c, spin)
        if (t === null || Math.abs(t) < MIN_TURN) err(`L${level} seed ${seed}: "${c.line}" needs only ${t} degrees`)
        if (level === 3 && i === 0 && heat >= 0 && !isTwo(c)) err(`L3 should open with a two-place challenge`)
        spin = bestSpin(c, spin)
        prev = c
      }
    }
  }

  // 4. Lines: allowlist-safe text.
  const lines = [...Object.values(LINES), ...EXTRA]
  for (const l of lines) {
    if (/\d/.test(l)) err(`line has a digit: "${l}"`)
    if (/[/[\]]/.test(l)) err(`line has a slash or bracket: "${l}"`)
    if (/\b(say|says)\b/i.test(l)) err(`line uses say: "${l}"`)
    if (l.length > 90) err(`line too long: "${l}"`)
  }
  if (new Set(lines).size !== lines.length) err('duplicate lines')
  return errors
}
