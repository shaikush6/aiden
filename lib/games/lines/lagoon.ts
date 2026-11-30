// Everything Letter Lagoon says. Every spoken sentence must be listed here (fixed text) or in EXTRA (a finite,
// generated list), so the allowlisted voice can say it. Speak them with say(LINES.x) / say(...EXTRA lines).
// Words and letter sounds come from the Reading Quest (wordClip / phonemeClips), which are already allowlisted.
export const LINES = {
  pitch: 'Catch the letter fish to spell the word!',
  howTo: 'Tap the fish with the next letter.',
  listen: 'Listen, then spell the word.',
  spell: 'Spell',
  whatNext: 'What comes next?',
  notNext: 'That is not the next letter. Try again.',
  watch: 'Watch this.',
  youSpelled: 'You spelled',
  greatCatch: 'What a catch!',
} as const

/** Extra lines built from data (still a fixed, finite list). */
export const EXTRA: string[] = []
