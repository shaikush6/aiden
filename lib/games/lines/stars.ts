// Everything Star Connect says. Every spoken sentence must be listed here (fixed text) or in EXTRA (a finite,
// generated list), so the allowlisted voice can say it. Speak them with say(LINES.x) / say(...EXTRA lines).
import { PICTURES } from '../stars/pictures.ts'

export const LINES = {
  pitch: 'Join the stars to draw a picture in the sky!',
  // How to count, one per mode; followed by "Start at" and the first number.
  ones: 'Join the stars in order!',
  onesTo20: 'Count up, one by one!',
  twos: 'Count by twos!',
  tens: 'Count by tens!',
  fives: 'Count by fives!',
  back: 'Count backwards!',
  startAt: 'Start at',
  // Help: followed by the number to find.
  nowFind: 'Now find',
  hereItIs: 'Here it is!',
} as const

export type StarsLine = keyof typeof LINES

/** Extra lines built from data (still a fixed, finite list): one per picture. */
export const EXTRA: string[] = PICTURES.map(p => p.made)
