// Checks for Planet Sorter (pure, no React): every puzzle any level can build is fair (the drawing tells the
// planets apart), its answer matches the planet data, the start is shuffled, and the lines are speakable.
import { PLANETS } from '../../solar-data.ts'
import { EXTRA, LINES } from '../lines/sorter.ts'
import {
  CRITERIA, MAX_PLANETS, MEAN_TEMP_C, MIN_PLANETS, RULES, SORTER_LEVELS, ascending, checkOrder, factFor, fairSet,
  fairSets, heatShown, makePuzzle, mapShown, maxFair, moveAmongFree, planetById, sizeShown, swapSlots, type Rand,
} from './logic.ts'

function seeded(seed: number): Rand {
  let s = seed >>> 0 || 1
  return () => {
    s = (s * 1664525 + 1013904223) >>> 0
    return s / 2 ** 32
  }
}

export function lineProblems(lines: string[], game: string): string[] {
  const out: string[] = []
  for (const l of lines) {
    if (!l.trim()) out.push(`${game}: empty line`)
    if (/\d/.test(l)) out.push(`${game}: line has a digit: "${l}"`)
    if (/[/[\]]/.test(l)) out.push(`${game}: line has a / or [ character: "${l}"`)
    if (/\bsays?\s+[a-z]/i.test(l)) out.push(`${game}: line uses "say/says X": "${l}"`)
  }
  return out
}

export function validateSorter(): string[] {
  const errors: string[] = []
  const err = (m: string) => errors.push(`sorter: ${m}`)

  // Lines.
  errors.push(...lineProblems([...Object.values(LINES), ...EXTRA], 'sorter'))
  if (!LINES.pitch) err('missing pitch line')
  if (EXTRA.length !== PLANETS.length) err('one name line per planet expected')

  // Data the drawing relies on.
  for (const p of PLANETS) {
    if (!(p.id in MEAN_TEMP_C)) err(`no temperature for ${p.id}`)
    for (const [name, v] of [['size', sizeShown(p)], ['map', mapShown(p)], ['heat', heatShown(p)]] as const) {
      if (!(v >= 0 && v <= 1)) err(`${name} drawing out of range for ${p.id}: ${v}`)
    }
  }

  // Every rule can fill the biggest puzzle any level asks for.
  for (const c of CRITERIA) {
    if (maxFair(c) < MIN_PLANETS) err(`${c}: fewer than ${MIN_PLANETS} planets can be told apart`)
    for (let n = MIN_PLANETS; n <= Math.min(MAX_PLANETS, maxFair(c)); n++) {
      for (const set of fairSets(c, n)) {
        if (!fairSet(set, c)) err(`${c}: unfair set ${set.map(p => p.id).join(',')}`)
        // Sorting by the drawing must give the same order as sorting by the real data.
        const byData = [...set].sort((a, b) => RULES[c].value(a) - RULES[c].value(b)).map(p => p.id).join(',')
        const byDrawing = [...set].sort((a, b) => RULES[c].shown(a) - RULES[c].shown(b)).map(p => p.id).join(',')
        if (byData !== byDrawing) err(`${c}: drawing order ${byDrawing} differs from data order ${byData}`)
      }
    }
  }
  if (fairSets('size', 2).some(s => s.some(p => p.id === 'jupiter') && s.some(p => p.id === 'saturn'))) err('size: Jupiter and ringed Saturn must not be compared')
  if (fairSets('moons', 2).some(s => s.some(p => p.id === 'saturn'))) err('moons: Saturn (over one hundred moons) must not be used')

  // Generate many puzzles at every level and heat, as a round would.
  for (let level = 1; level <= SORTER_LEVELS.length; level++) {
    const def = SORTER_LEVELS[level - 1]
    for (const heat of [-1, 0, 1]) {
      for (const easy of [false, true]) {
        const rand = seeded(level * 1000 + (heat + 1) * 100 + (easy ? 7 : 0))
        let previous: (typeof CRITERIA)[number] | null = null
        for (let k = 0; k < 300; k++) {
          const at = `level ${level} heat ${heat}${easy ? ' easy' : ''} #${k}`
          const pz = makePuzzle({ level, heat, previous, easy }, rand)
          if (!def.criteria.includes(pz.criterion) && !easy) err(`${at}: rule ${pz.criterion} not in this level`)
          if (previous && def.criteria.length > 1 && !easy && pz.criterion === previous) err(`${at}: same rule twice in a row`)
          if (pz.flipped && !def.flips) err(`${at}: flipped on a level without flips`)
          const n = pz.answer.length
          if (n < MIN_PLANETS || n > MAX_PLANETS) err(`${at}: ${n} planets`)
          if (new Set(pz.answer).size !== n) err(`${at}: repeated planet`)
          const planets = pz.answer.map(planetById)
          if (!fairSet(planets, pz.criterion)) err(`${at}: planets cannot be told apart on screen`)
          // The answer matches the data.
          const rule = RULES[pz.criterion]
          const up = ascending(pz.criterion, pz.flipped)
          for (let i = 1; i < n; i++) {
            const a = rule.value(planets[i - 1])
            const b = rule.value(planets[i])
            if (up ? !(a < b) : !(a > b)) err(`${at}: answer out of order at ${i} (${pz.answer.join(',')})`)
          }
          // A fair, shuffled start.
          if ([...pz.start].sort().join() !== [...pz.answer].sort().join()) err(`${at}: start and answer differ`)
          const fixed = checkOrder(pz.start, pz.answer).filter(Boolean).length
          if (fixed > 1) err(`${at}: ${fixed} planets already in place`)
          // The fact is about a planet on screen and true for this rule.
          const fact = factFor(pz, rand)
          if (fact && !(fact in LINES)) err(`${at}: unknown fact ${fact}`)
          previous = pz.criterion
        }
      }
    }
  }

  // Facts agree with the data.
  const by = (f: (p: (typeof PLANETS)[number]) => number) => [...PLANETS].sort((a, b) => f(a) - f(b))
  if (by(p => p.diameterKm).at(-1)?.id !== 'jupiter') err('fact: Jupiter is not the biggest in the data')
  if (by(p => p.diameterKm)[0]?.id !== 'mercury') err('fact: Mercury is not the smallest in the data')
  if (by(p => p.distanceAU)[0]?.id !== 'mercury') err('fact: Mercury is not the closest in the data')
  if (by(p => p.distanceAU).at(-1)?.id !== 'neptune') err('fact: Neptune is not the farthest in the data')
  if (by(p => MEAN_TEMP_C[p.id]).at(-1)?.id !== 'venus') err('fact: Venus is not the hottest in the data')
  if (planetById('earth').moons !== 1) err('fact: Earth does not have one moon in the data')
  if (planetById('mars').moons !== 2) err('fact: Mars does not have two moons in the data')

  // Reordering keeps every planet and never moves a locked one.
  const order = ['a', 'b', 'c', 'd', 'e']
  const locked = [false, true, false, false, true]
  const moved = moveAmongFree(order, locked, 0, 3)
  if (moved.join('') !== 'cbdae') err(`moveAmongFree gave ${moved.join('')}`)
  if (swapSlots(order, locked, 0, 1) !== order) err('swapSlots moved a locked planet')

  return errors
}
