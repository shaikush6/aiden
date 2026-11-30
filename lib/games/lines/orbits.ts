// Everything Orbit Builder says. Every spoken sentence must be listed here (fixed text) or in EXTRA (a finite,
// generated list), so the allowlisted voice can say it. Speak them with say(LINES.x) / say(...EXTRA lines).
export const LINES = {
  pitch: 'Put every planet on its path around the Sun!',
  match: 'Put each planet on the path with its shadow!',
  order: 'Put the planets in order from the Sun!',
  which: 'Which planet goes on the shining path?',
  showMe: 'Watch the planets find their paths.',
  win: 'You built the solar system!',
  winInner: 'You built the inner planets!',
} as const

export type PlanetId = 'mercury' | 'venus' | 'earth' | 'mars' | 'jupiter' | 'saturn' | 'uranus' | 'neptune'

/** Said when a planet is picked up. */
export const NAME_LINE: Record<PlanetId, string> = {
  mercury: 'Mercury!', venus: 'Venus!', earth: 'Earth!', mars: 'Mars!',
  jupiter: 'Jupiter!', saturn: 'Saturn!', uranus: 'Uranus!', neptune: 'Neptune!',
}

/** The ordinal clue for each planet (said on pick-up in level two, after a second miss later on). */
export const CLUE_LINE: Record<PlanetId, string> = {
  mercury: 'Mercury is number one. It is closest to the Sun.',
  venus: 'Venus is number two.',
  earth: 'Earth is number three. That is our home!',
  mars: 'Mars is number four. The red planet.',
  jupiter: 'Jupiter is number five. It is the biggest!',
  saturn: 'Saturn is number six. It has rings!',
  uranus: 'Uranus is number seven.',
  neptune: 'Neptune is number eight. It is the farthest.',
}

/** Short cheers, said at most every second right answer. */
export const PRAISE = ['Yes, that is its path!', 'Nice job!', 'Well done, astronaut!'] as const
/** A first miss. */
export const RETRY = ['Almost! Try another path.', 'Good try! Look again.'] as const

/** Extra lines built from data (still a fixed, finite list). */
export const EXTRA: string[] = [...Object.values(NAME_LINE), ...Object.values(CLUE_LINE), ...PRAISE, ...RETRY]
