// The Math Arcade: endless questions from every big-number family.
// Mix It Up climbs through four tiers as he gets answers right; Riddles and Puzzles stay on their theme;
// Speed Run is a silent 60-second dash of quick sums.
import type { ChooseStep } from '../steps.ts'
import { numberName, cap } from '../words.ts'
import { makeFrom, type Rand } from './families.ts'
import type { FamilyId } from './ids.ts'

export type { ArcadeMode } from '../progress.ts'
import type { ArcadeMode } from '../progress.ts'

/** Mix It Up tiers, easiest first. A tier also mixes in everything below it. */
export const TIERS: FamilyId[][] = [
  ['add20', 'sub20', 'tensRead', 'coins', 'shape', 'half'],
  ['missing20', 'tensMake', 'chart', 'bigNext', 'bigCompare', 'groups', 'clock', 'addTens', 'subTens', 'oddOneOut'],
  ['add2d1', 'add2d2', 'sub2d1', 'times', 'share', 'pattern', 'balance', 'shop', 'digitRiddle', 'pyramid'],
  ['add2dR', 'sub2d2', 'divide', 'missSign', 'bigRiddle', 'teaser', 'fruits', 'triangle'],
]
export const MAX_TIER = TIERS.length

export const MODE_FAMILIES: Record<Exclude<ArcadeMode, 'mix'>, FamilyId[]> = {
  // Riddles and Puzzles have their own exercises, found nowhere else in the app.
  riddles: ['digitRiddle', 'oddOneOut', 'bigRiddle'],
  puzzles: ['fruits', 'pyramid', 'triangle'],
  speed: ['add20', 'sub20', 'missing20', 'addTens', 'times', 'half', 'tensMake'],
}

/** In a row, first try, to move up a tier; wrong in a row to move down. */
export const TIER_UP = 3
export const TIER_DOWN = 2

const pick = <T>(list: T[], rand: Rand): T => list[Math.floor(rand() * list.length)]

export function arcadeFamily(mode: ArcadeMode, tier: number, rand: Rand): FamilyId {
  if (mode !== 'mix') return pick(MODE_FAMILIES[mode], rand)
  const t = Math.min(MAX_TIER, Math.max(1, tier))
  const top = TIERS[t - 1]
  const lower = TIERS.slice(0, t - 1).flat()
  // Mostly the current tier, with some easier ones mixed in for a quick win.
  return !lower.length || rand() < 0.65 ? pick(top, rand) : pick(lower, rand)
}

export function arcadeStep(mode: ArcadeMode, tier: number, rand: Rand, used: Set<string>): ChooseStep {
  return makeFrom(arcadeFamily(mode, tier, rand), rand, used)
}

export const SPEED_SECONDS = 60

export const ARCADE_LINES = {
  welcome: 'Welcome to the Math Arcade! Pick a game.',
  mix: 'Mix it up! A bit of everything you have learned. Every right answer makes the next ones a little harder.',
  riddles: 'Riddle time! Mystery numbers, and find the one that does not belong.',
  puzzles: 'Puzzle time! Fruit codes, number pyramids, and magic triangles.',
  speed: 'Speed run! Answer as many as you can before the time runs out. Ready, set, go!',
  levelUp: 'Level up! Here come some harder ones.',
  levelDown: 'Let us try some easier ones.',
  timeUp: 'Time is up!',
  newBest: 'That is a new high score!',
} as const

export const speedScore = (n: number): string => `You got ${numberName(Math.min(100, n))} right!`
export const streakLine = (n: number): string => `${cap(numberName(Math.min(100, n)))} in a row!`

/** Everything the Arcade's own screens say, for the voice allowlist. */
export function arcadeScripts(): string[] {
  const out: string[] = [...Object.values(ARCADE_LINES)]
  for (let n = 0; n <= 100; n++) out.push(speedScore(n))
  for (let n = 5; n <= 100; n += 5) out.push(streakLine(n))
  return out
}
