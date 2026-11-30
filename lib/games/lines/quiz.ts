// Everything Brain Quiz says. Every spoken sentence must be listed here (fixed text) or in EXTRA (a finite,
// generated list), so the allowlisted voice can say it. Speak them with say(LINES.x) / say(...EXTRA lines).
// Number answers are spoken with the allowlisted number words, so they are not repeated here.
import { QUESTIONS } from '../quiz/data.ts'
import { CATS, PATTERN_POOLS, STORY_THINGS, storyAllLine, storyLeftLine, storyNowLine } from '../quiz/things.ts'

export const LINES = {
  pitch: 'Brain quiz! Listen to each question, and pick the best answer.',
  pick: 'Pick a quiz! Five questions.',
  missing: 'What number is missing?',
  next: 'What comes next?',
  biggest: 'Which number is the biggest?',
  smallest: 'Which number is the smallest?',
  howMany: 'How many are there? Tap them to count.',
  secret: 'What number is hiding in the picture?',
} as const

/** Extra lines built from data (still a fixed, finite list). */
export const EXTRA: string[] = (() => {
  const out = new Set<string>()
  CATS.forEach(c => out.add(c.say))
  for (const q of QUESTIONS) {
    out.add(q.say)
    q.options.forEach(o => { if (o.num === undefined) out.add(o.say) })
  }
  STORY_THINGS.forEach(t => { out.add(storyAllLine(t)); out.add(storyLeftLine(t)); out.add(storyNowLine(t)) })
  PATTERN_POOLS.forEach(pool => pool.forEach(pic => out.add(pic.name)))
  const fixed = new Set<string>(Object.values(LINES))
  return [...out].filter(l => !fixed.has(l))
})()
