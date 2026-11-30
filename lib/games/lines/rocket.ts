// Everything Rocket Count says. Every spoken sentence must be listed here (fixed text) or in EXTRA (a finite,
// generated list), so the allowlisted voice can say it. Speak them with say(LINES.x) / say(...EXTRA lines).
// Target numbers are spoken as number-word clips after "find" or "makes" (numbers are allowlisted as words).
export const LINES = {
  pitch: 'Blast the space rocks with the right answer!',
  find: 'Find',
  makes: 'Find everything that makes',
  liftOff: 'Fuel full! Lift off!',
} as const

/** Extra lines built from data (still a fixed, finite list). */
export const EXTRA: string[] = []
