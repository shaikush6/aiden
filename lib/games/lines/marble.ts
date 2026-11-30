// Everything Marble Meadow says. Every spoken sentence must be listed here (fixed text) or in EXTRA (a finite,
// generated list), so the allowlisted voice can say it. Speak them with say(LINES.x) / say(...EXTRA lines).
export const LINES = {
  pitch: 'Pull back, aim, and roll the marble into the burrow!',
  intro: 'Roll the marble into the burrow!',
  howTo: 'Pull back and let go.',
  close: 'So close!',
  splash: 'Splash! Try again from here.',
  bank: 'Bounce it off the log!',
  pond: 'Roll around the pond!',
  mushroom: 'Mushrooms make it bounce!',
  sand: 'Sand slows the marble down!',
  moving: 'Watch the moving log!',
  gates: 'Roll through the numbers in order!',
  smallerFirst: 'Find the smaller number first!',
  open: 'The burrow is open!',
  magnet: 'The burrow magnet is on!',
  watch: 'Watch this.',
  sunk: 'In the burrow!',
  niceShot: 'Nice shot!',
  holeInOne: 'A hole in one!',
  done: 'You finished the meadow!',
} as const

/** "Can you do it in two?": one line per hole target (targets are one to four shots). */
export const TARGET_WORDS = ['one', 'two', 'three', 'four'] as const
export const targetLine = (n: number): string => `Can you do it in ${TARGET_WORDS[Math.max(1, Math.min(4, n)) - 1]}?`

/** Extra lines built from data (still a fixed, finite list). */
export const EXTRA: string[] = TARGET_WORDS.map((_, i) => targetLine(i + 1))
