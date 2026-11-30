// Everything Garden Grid says. Every spoken sentence must be listed here (fixed text) or in EXTRA (a finite,
// generated list), so the allowlisted voice can say it. Speak them with say(LINES.x) / say(...EXTRA lines).
export const LINES = {
  pitch: 'Plant the garden so every row and every column has one of each.',
  plant: 'Plant the garden!',
  fourVeggies: 'Now there are four veggies!',
  rule: 'Every row and every column needs one of each.',
  ruleBeds: 'Every row, every column and every little bed needs one of each.',
  howTo: 'Tap a plot, then pick a veggie.',
  inRow: 'Look, there is already one in this row.',
  inColumn: 'Look, there is already one in this column.',
  inBed: 'Look, there is already one in this little bed.',
  fixed: 'That one was already growing here.',
  missing: 'Which one is missing here?',
  nothingFits: 'Oh, now nothing fits here. Let us dig one up.',
  noRoom: 'Oh, one veggie has no room left. Let us dig one up.',
  watch: 'Watch this.',
  growing: 'The garden is growing!',
  beautiful: 'What a beautiful garden!',
} as const

/** Extra lines built from data (still a fixed, finite list). */
export const EXTRA: string[] = []
