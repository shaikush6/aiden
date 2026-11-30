// Every sentence the 🎮 GAMES tab says, for the voice allowlist (merged in lib/reading-quest/allowlist.ts).
// Shared lines are below; each game lists its own in lib/games/lines/<id>.ts.
import * as galaxy from './lines/galaxy.ts'
import * as rocket from './lines/rocket.ts'
import * as lagoon from './lines/lagoon.ts'
import * as marble from './lines/marble.ts'
import * as robo from './lines/robo.ts'
import * as garden from './lines/garden.ts'
import * as memory from './lines/memory.ts'
import * as sorter from './lines/sorter.ts'
import * as quiz from './lines/quiz.ts'
import * as bridge from './lines/bridge.ts'
import * as pizza from './lines/pizza.ts'
import * as stars from './lines/stars.ts'
import * as orbits from './lines/orbits.ts'
import * as daynight from './lines/daynight.ts'

export const SHARED = {
  pickGame: 'Pick a game!',
  todaysGame: "Today's game!",
  ready: 'Ready? Go!',
  watch: 'Watch this.',
  levelUp: 'Level up!',
  oneStar: 'You finished! One star!',
  twoStars: 'Great playing! Two stars!',
  threeStars: 'Wow! Three stars!',
  newBest: 'New best score!',
  sticker: 'You won a new sticker!',
  stop: 'Stop playing?',
  paused: 'Paused. Tap play when you are ready.',
} as const

const PER_GAME = [galaxy, rocket, lagoon, marble, robo, garden, memory, sorter, quiz, bridge, pizza, stars, orbits, daynight]

/** Every game sentence (shared and per game). */
export function gamesScripts(): string[] {
  const out = new Set<string>(Object.values(SHARED))
  for (const g of PER_GAME) {
    Object.values(g.LINES as Record<string, string>).forEach(l => out.add(l))
    g.EXTRA.forEach(l => out.add(l))
  }
  return [...out]
}
