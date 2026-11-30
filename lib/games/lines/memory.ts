// Everything Space Memory says. Every spoken sentence must be listed here (fixed text) or in EXTRA (a finite,
// generated list), so the allowlisted voice can say it. Speak them with say(LINES.x) / say(...EXTRA lines).
// Numbers on number cards are spoken as number-word clips (numbers are allowlisted as words).
export const LINES = {
  pitch: 'Flip the cards and find the matching pairs!',
  findPairs: 'Find the pairs!',
  matchWord: 'Match the picture to the word!',
  matchNumber: 'Match the number!',
  matchAll: 'Match pictures, words and numbers!',
  look: 'Look carefully!',
  help: 'Here is a little help.',
  pair1: 'A pair!',
  pair2: 'Great memory!',
  pair3: 'You found a match!',
} as const

/** The spoken name of each space picture, said when its card turns over. */
export const EXTRA_BY_KEY: Record<string, string> = {
  rocket: 'A rocket!',
  planet: 'A planet!',
  moon: 'The moon!',
  sun: 'The sun!',
  alien: 'An alien!',
  saucer: 'A flying saucer!',
  earth: 'Planet Earth!',
  star: 'A star!',
  telescope: 'A telescope!',
  satellite: 'A satellite!',
  comet: 'A comet!',
  astronaut: 'An astronaut!',
}

/** Extra lines built from data (still a fixed, finite list). */
export const EXTRA: string[] = Object.values(EXTRA_BY_KEY)
