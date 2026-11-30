// Everything Robo Route says. Every spoken sentence must be listed here (fixed text) or in EXTRA (a finite,
// generated list), so the allowlisted voice can say it. Speak them with say(LINES.x) / say(...EXTRA lines).
export const LINES = {
  pitch: 'Program the robot! Lay down the arrows, then press go to reach the battery.',
  intro: 'Help the robot get to the battery!',
  live: 'Tap the arrows to move the robot.',
  plan: 'Now make a plan first. Then press go!',
  star: 'Grab the star on the way!',
  repeat: 'This tile does the next move again and again.',
  ice: 'The ice is slippery!',
  key: 'Get the key to open the door.',
  rock: 'Oops, a rock is in the way. Fix your plan.',
  edge: 'Oops, that is the edge. Fix your plan.',
  door: 'The door is locked. Get the key first.',
  short: 'Not there yet. Add more steps.',
  bonk: 'Bonk! Try another way.',
  follow: 'Follow the glowing path!',
  full: 'No more room. Press go!',
  watch: 'Watch this.',
  found: 'Battery found! Beep beep!',
  greatPlan: 'Great plan! The robot made it!',
  done: 'All charged up!',
} as const

/** Extra lines built from data (still a fixed, finite list). */
export const EXTRA: string[] = []
