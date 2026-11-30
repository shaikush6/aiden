// Everything Planet Sorter says. Every spoken sentence must be listed here (fixed text) or in EXTRA (a finite,
// generated list), so the allowlisted voice can say it. Speak them with say(LINES.x) / say(...EXTRA lines).
import { PLANETS } from '../../solar-data.ts'

export const LINES = {
  pitch: 'Put the planets in order!',
  // The task, one per sorting rule and direction.
  sizeUp: 'Smallest to biggest!',
  sizeDown: 'Biggest to smallest!',
  distanceUp: 'Closest to the Sun first!',
  distanceDown: 'Farthest from the Sun first!',
  moonsUp: 'Fewest moons to most moons!',
  moonsDown: 'Most moons to fewest moons!',
  heatDown: 'Hottest to coldest!',
  heatUp: 'Coldest to hottest!',
  // Idle help: where to look.
  sizeLook: 'Look at how big each planet is.',
  distanceLook: 'Look at the map. Find the Sun!',
  moonsLook: 'Count the little moons.',
  heatLook: 'Look at the thermometers.',
  pressRocket: 'Press the rocket to check!',
  // One fact after a right sort (only ones the planets on screen show).
  jupiterBiggest: 'Jupiter is the biggest planet!',
  mercurySmallest: 'Mercury is the smallest planet!',
  mercuryClosest: 'Mercury is the closest planet to the Sun!',
  neptuneFarthest: 'Neptune is the farthest planet from the Sun!',
  earthOneMoon: 'Earth has just one moon. We see it at night!',
  marsTwoMoons: 'Mars has two tiny moons!',
  noMoons: 'Some planets have no moons at all!',
  venusHottest: 'Venus is the hottest planet!',
  venusHotterThanMercury: 'Venus is even hotter than Mercury!',
  farIsCold: 'Far from the Sun, planets are freezing cold!',
} as const

export type SorterLine = keyof typeof LINES

/** The planet's name, said when he picks it up: "Jupiter!" */
export function planetNameLine(name: string): string {
  return `${name.charAt(0)}${name.slice(1).toLowerCase()}!`
}

/** Extra lines built from data (still a fixed, finite list). */
export const EXTRA: string[] = PLANETS.map(p => planetNameLine(p.name))
