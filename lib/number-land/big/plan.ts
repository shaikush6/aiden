// Turns a big-number level's recipe into one play: its lessons first, then one question per family token.
import type { NLevel } from '../curriculum.ts'
import type { NStep } from '../steps.ts'
import { makeFrom, type Rand } from './families.ts'
import { isFamilyId } from './ids.ts'

export function planBigLevel(level: NLevel, rand: Rand): NStep[] {
  const steps: NStep[] = level.learn.map(topic => ({ kind: 'learn', topic }))
  // The same question never comes up twice in one play.
  const used = new Set<string>()
  for (const token of level.plan) if (isFamilyId(token)) steps.push(makeFrom(token, rand, used))
  return steps
}
