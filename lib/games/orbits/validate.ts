// Checks for Orbit Builder (wired into `npm run quest:check`): the order matches the real solar system, lanes
// never overlap and are big enough to tap, every level can be finished, misses lead to help, lines are safe.
import { PLANETS as SOLAR } from '../../solar-data.ts'
import { CLUE_LINE, EXTRA, LINES, NAME_LINE } from '../lines/orbits.ts'
import { seededRandom } from './random.ts'
import {
  LEVELS, MIN_BAND, ORDER, PLANETS, attempt, correctLane, emptyBoard, isDone, laneAt, laneLayout, laneSize, nextAsk,
  pointOnLane, slotPoint, starsFor, type Board,
} from './model.ts'

const WORDS = ['one', 'two', 'three', 'four', 'five', 'six', 'seven', 'eight']

export function validateOrbits(): string[] {
  const errors: string[] = []
  const err = (m: string) => { if (errors.length < 40) errors.push(`orbits: ${m}`) }

  // 1. Order and clues match the real solar system.
  const real = [...SOLAR].sort((a, b) => a.distanceAU - b.distanceAU).map(p => p.id)
  if (real.join() !== ORDER.join()) err(`planet order ${ORDER.join()} is not the real order ${real.join()}`)
  ORDER.forEach((id, i) => {
    if (!CLUE_LINE[id].toLowerCase().includes(`number ${WORDS[i]}`)) err(`clue for ${id} should say number ${WORDS[i]}`)
    if (!NAME_LINE[id]) err(`no name line for ${id}`)
  })
  const biggest = [...SOLAR].sort((a, b) => b.diameterKm - a.diameterKm)[0].id
  if (!CLUE_LINE[biggest as keyof typeof CLUE_LINE]?.includes('biggest')) err('the biggest planet clue is wrong')
  if (PLANETS.find(p => p.id === 'jupiter')!.size <= PLANETS.find(p => p.id === 'earth')!.size) err('Jupiter must look bigger than Earth')

  // 2. Lanes: contiguous, never overlapping, big enough on iPad and laptop, every spot hits its own lane.
  const sizes: [string, number, number, boolean][] = [
    ['iPad landscape', 1180, 520, true], ['laptop', 1440, 640, true], ['small laptop', 1024, 460, true],
    ['phone landscape', 667, 230, false], ['phone portrait', 375, 380, false],
  ]
  for (const [name, w, h, mustFit] of sizes) {
    for (const n of [4, 8]) {
      const L = laneLayout(w, h, n)
      if (mustFit && L.band < MIN_BAND) err(`${name}: lanes are ${L.band.toFixed(0)} px wide (need ${MIN_BAND})`)
      for (let i = 0; i < n; i++) {
        if (i && L.radii[i] - L.radii[i - 1] < L.band - 0.01) err(`${name}: lanes ${i} and ${i + 1} overlap`)
        for (const deg of [-L.span[i], -L.span[i] / 2, 0, L.span[i] / 2, L.span[i]]) {
          const p = pointOnLane(L, i, deg)
          if (laneAt(L, p.x, p.y) !== i) err(`${name}: a tap on lane ${i + 1} lands on ${laneAt(L, p.x, p.y)}`)
        }
        // The planet's spot is on the stage.
        const s = slotPoint(L, i)
        const rad = laneSize(L, ORDER[i]) / 2
        if (s.x - rad < -1 || s.y - rad < -1 || s.x + rad > w + 1 || s.y + rad > h + 1) err(`${name}: lane ${i + 1}'s planet is off the stage`)
        // The middle of the lane is on the stage.
        const m = pointOnLane(L, i, 0)
        if (m.x < 0 || m.y < 0 || m.x > w || m.y > h) err(`${name}: lane ${i + 1} is off the stage`)
      }
      // The edges of the bands snap: just inside the first and last lane, and 40 px outside, hit a lane.
      const edge = pointOnLane({ ...L, radii: [L.r0 - 40] }, 0, 0)
      if (laneAt(L, edge.x, edge.y) !== 0) err(`${name}: a drop just inside the first lane does not snap`)
      if (laneAt(L, L.sun.x, L.sun.y) !== null) err(`${name}: the Sun itself counts as a lane`)
    }
  }

  // 3. Placing rules: right stays, a first miss moves nothing, a second miss shows the answer.
  let b: Board = emptyBoard()
  let r = attempt(b, 'mars', 1, 'mars')
  if (r.result !== 'wrong' || r.board.placed.mars !== undefined) err('a first miss should not place the planet')
  r = attempt(r.board, 'mars', 6, 'mars')
  if (r.result !== 'reveal' || r.board.placed.mars !== 3) err('a second miss should put the planet in its own lane')
  r = attempt(emptyBoard(), 'earth', 2, 'earth')
  if (r.result !== 'right' || r.board.placed.earth !== 2) err('the right lane should place the planet')
  r = attempt(attempt(emptyBoard(), 'venus', 5, 'lane:5').board, 'venus', 5, 'lane:5')
  if (r.result !== 'reveal' || r.placedPlanet !== 'saturn' || r.board.placed.saturn !== 5) err('ask mode should reveal the lane\'s own planet')

  // 4. Every level can be finished, by a perfect player and by one who always misses twice.
  LEVELS.forEach((def, li) => {
    for (const style of ['perfect', 'lost'] as const) {
      for (let seed = 1; seed <= 40; seed++) {
        const rand = seededRandom(seed * 7 + li)
        b = emptyBoard()
        let steps = 0
        while (!isDone(b, def) && steps++ < 100) {
          const free = def.planets.filter(p => b.placed[p] === undefined)
          if (def.ask) {
            const lane = nextAsk(def, b, rand, rand() < 0.5)
            if (lane === null) { err(`L${li + 1}: no lane to ask but not done`); break }
            if (lane >= def.planets.length) err(`L${li + 1}: asked about a lane with no planet`)
            const pick = style === 'perfect' ? ORDER[lane] : free.find(p => correctLane(p) !== lane) ?? ORDER[lane]
            b = attempt(b, pick, lane, `lane:${lane}`).board
          } else {
            const p = free[Math.floor(rand() * free.length)]
            const lane = style === 'perfect' ? correctLane(p) : (correctLane(p) + 1) % def.planets.length
            b = attempt(b, p, lane, p).board
          }
        }
        if (!isDone(b, def)) err(`L${li + 1} (${style}) cannot be finished`)
        const lanes = Object.values(b.placed)
        if (new Set(lanes).size !== lanes.length) err(`L${li + 1} (${style}): two planets in one lane`)
        if (Object.entries(b.placed).some(([p, l]) => correctLane(p as typeof ORDER[number]) !== l)) err(`L${li + 1}: a planet ended in the wrong lane`)
      }
    }
    if (def.planets.some(p => correctLane(p) >= def.planets.length)) err(`L${li + 1}: a planet has no lane`)
  })
  if (LEVELS.length !== 4) err('Orbit Builder should have four levels')
  if (starsFor(8, 8) !== 3 || starsFor(5, 8) !== 2 || starsFor(0, 8) !== 1) err('star thresholds are off')

  // 5. Lines: allowlist-safe text.
  const lines = [...Object.values(LINES), ...EXTRA]
  for (const l of lines) {
    if (/\d/.test(l)) err(`line has a digit: "${l}"`)
    if (/[/[\]]/.test(l)) err(`line has a slash or bracket: "${l}"`)
    if (/\b(say|says)\b/i.test(l)) err(`line uses say: "${l}"`)
  }
  if (new Set(lines).size !== lines.length) err('duplicate lines')
  return errors
}
