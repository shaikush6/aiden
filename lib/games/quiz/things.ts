// Brain Quiz building blocks with no other imports: the quiz categories, the things that appear in the
// generated story sums, and the picture sets used for generated patterns. The lines file reads these to
// register every sentence they can produce.

export type CatId = 'stories' | 'mystery' | 'patterns' | 'numbers' | 'words' | 'detective'
export type PickId = CatId | 'mix'

export interface CatDef {
  id: PickId
  emoji: string
  /** Short name on the picker card. */
  title: string
  /** Spoken when picked. */
  say: string
  /** Card gradient. */
  color: string
}

export const CATS: CatDef[] = [
  { id: 'stories', emoji: '🧮', title: 'STORIES', say: 'Story sums!', color: 'from-orange-400 to-rose-500 border-rose-700' },
  { id: 'mystery', emoji: '🔍', title: 'MYSTERY', say: 'Mystery numbers!', color: 'from-violet-400 to-purple-600 border-purple-800' },
  { id: 'patterns', emoji: '🔷', title: 'PATTERNS', say: 'Patterns!', color: 'from-cyan-400 to-sky-600 border-sky-800' },
  { id: 'numbers', emoji: '🔢', title: 'NUMBERS', say: 'Numbers!', color: 'from-emerald-400 to-teal-600 border-teal-800' },
  { id: 'words', emoji: '🔗', title: 'WORDS', say: 'Word pairs!', color: 'from-pink-400 to-fuchsia-600 border-fuchsia-800' },
  { id: 'detective', emoji: '🕵️', title: 'DETECTIVE', say: 'Story detective!', color: 'from-amber-400 to-orange-600 border-orange-800' },
  { id: 'mix', emoji: '🎲', title: 'MIX', say: 'A bit of everything!', color: 'from-indigo-400 to-blue-600 border-blue-800' },
]

export const REAL_CATS: CatId[] = ['stories', 'mystery', 'patterns', 'numbers', 'words', 'detective']

/** Things in the generated story sums (plural name and picture). */
export interface StoryThing { plural: string; e: string }

export const STORY_THINGS: StoryThing[] = [
  { plural: 'apples', e: '🍎' },
  { plural: 'birds', e: '🐦' },
  { plural: 'fish', e: '🐟' },
  { plural: 'cookies', e: '🍪' },
  { plural: 'balloons', e: '🎈' },
  { plural: 'ducks', e: '🦆' },
  { plural: 'cars', e: '🚗' },
  { plural: 'stars', e: '⭐' },
]

export const storyAllLine = (t: StoryThing) => `How many ${t.plural} in all?`
export const storyLeftLine = (t: StoryThing) => `How many ${t.plural} are left?`
export const storyNowLine = (t: StoryThing) => `How many ${t.plural} are there now?`

/** A picture with its spoken name (pattern pieces). */
export interface Pic { e: string; name: string }

/** Picture sets for generated patterns: four in each, so there is always a picture that is not in the pattern. */
export const PATTERN_POOLS: Pic[][] = [
  [{ e: '🔴', name: 'red circle' }, { e: '🔵', name: 'blue circle' }, { e: '🟡', name: 'yellow circle' }, { e: '🟢', name: 'green circle' }],
  [{ e: '🐶', name: 'dog' }, { e: '🐱', name: 'cat' }, { e: '🐦', name: 'bird' }, { e: '🐰', name: 'bunny' }],
  [{ e: '🍎', name: 'apple' }, { e: '🍌', name: 'banana' }, { e: '🍇', name: 'grapes' }, { e: '🍓', name: 'strawberry' }],
  [{ e: '⭐', name: 'star' }, { e: '🌙', name: 'moon' }, { e: '☀️', name: 'sun' }, { e: '☁️', name: 'cloud' }],
  [{ e: '🟥', name: 'red square' }, { e: '🟦', name: 'blue square' }, { e: '🟩', name: 'green square' }, { e: '🟨', name: 'yellow square' }],
  [{ e: '🚗', name: 'car' }, { e: '🚌', name: 'bus' }, { e: '🚲', name: 'bike' }, { e: '✈️', name: 'plane' }],
]

/** Pictures to count in generated "how many" questions. */
export const COUNT_THINGS: string[] = ['🐸', '⭐', '🍓', '🐞', '🎈', '🐟', '🌸', '🚗']
