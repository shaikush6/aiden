// Everything Beaver Bridge says. Every spoken sentence must be listed here (fixed text) or in EXTRA (a finite,
// generated list), so the allowlisted voice can say it. Speak them with say(LINES.x) / say(...EXTRA lines).
// Numbers are spoken as separate number-word clips: "The gap is" + nine, "four" + "and" + "five" + "make" + "nine".
export const LINES = {
  pitch: 'Help the animals cross the river! Fill the gap with the right logs.',
  start: 'Build a bridge! Fill the gap with logs.',
  fill: 'Fill the gap with logs.',
  gapIs: 'The gap is',
  tooLong: 'Too long! Try a shorter log.',
  tooShort: 'Too short! Try a longer log.',
  stillNeed: 'Almost! You still need',
  two: 'Use two logs this time.',
  three: 'Use three logs this time.',
  missing: 'Find the missing log!',
  stuck: 'Hmm, try another log.',
  watch: 'Watch this.',
  ready: 'The bridge is ready! Off they go!',
  allHome: 'All the animals are home!',
  and: 'and',
  make: 'make',
  perfect: 'Perfect fit!',
  builder: 'Great building!',
  justRight: 'Just right!',
} as const

/** Praise after a bridge (spoken at most every second bridge). */
export const PRAISE: readonly string[] = [LINES.perfect, LINES.builder, LINES.justRight]

/** Extra lines built from data (still a fixed, finite list). */
export const EXTRA: string[] = []
