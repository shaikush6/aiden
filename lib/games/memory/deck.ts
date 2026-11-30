// Space Memory decks: which cards are on the board at each level, and how stars are earned.
// Pure (no React), so the validator can deal thousands of boards.
import { EXTRA_BY_KEY, LINES } from '../lines/memory.ts'

export type Rand = () => number

/** The twelve space pictures: clearly different shapes, each with a spoken name. */
export interface SpacePicture { key: string; emoji: string; word: string }
export const PICTURES: SpacePicture[] = [
  { key: 'rocket', emoji: '🚀', word: 'rocket' },
  { key: 'planet', emoji: '🪐', word: 'planet' },
  { key: 'moon', emoji: '🌙', word: 'moon' },
  { key: 'sun', emoji: '☀️', word: 'sun' },
  { key: 'alien', emoji: '👽', word: 'alien' },
  { key: 'saucer', emoji: '🛸', word: 'saucer' },
  { key: 'earth', emoji: '🌍', word: 'earth' },
  { key: 'star', emoji: '⭐', word: 'star' },
  { key: 'telescope', emoji: '🔭', word: 'telescope' },
  { key: 'satellite', emoji: '🛰️', word: 'satellite' },
  { key: 'comet', emoji: '☄️', word: 'comet' },
  { key: 'astronaut', emoji: '👨‍🚀', word: 'astronaut' },
]

/** Words he can read (short, sounded-out words from the reading quest), used for picture ↔ word pairs. */
export const READABLE = ['sun', 'moon', 'star', 'rocket', 'planet', 'comet']

export type Face =
  | { kind: 'picture'; emoji: string }
  | { kind: 'word'; text: string }
  | { kind: 'number'; n: number }
  | { kind: 'dots'; n: number }
  | { kind: 'sum'; a: number; b: number }

export interface Card {
  id: number
  /** Two cards match when their pair keys are equal. */
  pair: string
  face: Face
  /** Picture key (for the spoken name) or the number it shows. */
  picture?: string
  value?: number
}

export type Mode = 'pictures' | 'words' | 'numbers' | 'mixed'

export interface LevelDef {
  pairs: number
  /** Grid in landscape (cols ≥ rows); portrait swaps them. */
  cols: number
  rows: number
  mode: Mode
  /** All cards shown face up at the start (ms). */
  peekMs: number
  /** How long a mismatched pair stays open (ms). */
  holdMs: number
  /** The instruction for this level. */
  line: string
}

export const LEVELS: LevelDef[] = [
  { pairs: 6, cols: 4, rows: 3, mode: 'pictures', peekMs: 3000, holdMs: 1400, line: LINES.findPairs },
  { pairs: 8, cols: 4, rows: 4, mode: 'pictures', peekMs: 0, holdMs: 1000, line: LINES.findPairs },
  { pairs: 6, cols: 4, rows: 3, mode: 'words', peekMs: 0, holdMs: 1300, line: LINES.matchWord },
  { pairs: 8, cols: 4, rows: 4, mode: 'numbers', peekMs: 0, holdMs: 1200, line: LINES.matchNumber },
  { pairs: 10, cols: 5, rows: 4, mode: 'mixed', peekMs: 0, holdMs: 1000, line: LINES.matchAll },
]

export const levelDef = (level: number): LevelDef => LEVELS[Math.max(1, Math.min(LEVELS.length, Math.round(level))) - 1]

function shuffle<T>(rng: Rand, xs: T[]): T[] {
  const a = [...xs]
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(rng() * (i + 1));
    [a[i], a[j]] = [a[j], a[i]]
  }
  return a
}

interface PairSpec { pair: string; a: Omit<Card, 'id' | 'pair'>; b: Omit<Card, 'id' | 'pair'> }

const picCard = (p: SpacePicture): Omit<Card, 'id' | 'pair'> => ({ face: { kind: 'picture', emoji: p.emoji }, picture: p.key })
const wordCard = (p: SpacePicture): Omit<Card, 'id' | 'pair'> => ({ face: { kind: 'word', text: p.word }, picture: p.key })
const byKey = (k: string) => PICTURES.find(p => p.key === k)!

function picturePairs(rng: Rand, n: number, avoid: Set<string>): PairSpec[] {
  return shuffle(rng, PICTURES.filter(p => !avoid.has(p.key))).slice(0, n).map(p => ({ pair: `pic:${p.key}`, a: picCard(p), b: picCard(p) }))
}

function wordPairs(rng: Rand, n: number, avoid: Set<string>): PairSpec[] {
  return shuffle(rng, READABLE.filter(k => !avoid.has(k))).slice(0, n).map(k => ({ pair: `word:${k}`, a: picCard(byKey(k)), b: wordCard(byKey(k)) }))
}

/**
 * Number pairs: a numeral with its dots (1 to 10), or a sum with its answer (to 20). Every pair on a board
 * has a different value, so a card can only ever match its own partner.
 */
function numberPairs(rng: Rand, n: number, used: Set<number>): PairSpec[] {
  const out: PairSpec[] = []
  const dotsCount = Math.ceil(n / 2)
  for (const v of shuffle(rng, [2, 3, 4, 5, 6, 7, 8, 9, 10])) {
    if (out.length >= dotsCount) break
    if (used.has(v)) continue
    used.add(v)
    out.push({ pair: `num:${v}`, a: { face: { kind: 'number', n: v }, value: v }, b: { face: { kind: 'dots', n: v }, value: v } })
  }
  for (const v of shuffle(rng, [5, 6, 7, 8, 9, 10, 11, 12, 13, 14, 15, 16, 17, 18])) {
    if (out.length >= n) break
    if (used.has(v)) continue
    used.add(v)
    // Both parts are ten or less (sums he knows), bigger part first.
    const lo = Math.max(Math.ceil(v / 2), v - 10)
    const hi = Math.min(10, v - 1)
    const big = lo + Math.floor(rng() * (hi - lo + 1))
    out.push({ pair: `num:${v}`, a: { face: { kind: 'sum', a: big, b: v - big }, value: v }, b: { face: { kind: 'number', n: v }, value: v } })
  }
  return out
}

/** Deal a shuffled board for a level. */
export function deal(level: number, rng: Rand): Card[] {
  const def = levelDef(level)
  let specs: PairSpec[]
  if (def.mode === 'pictures') specs = picturePairs(rng, def.pairs, new Set())
  else if (def.mode === 'words') specs = wordPairs(rng, def.pairs, new Set())
  else if (def.mode === 'numbers') specs = numberPairs(rng, def.pairs, new Set())
  else {
    // Mixed: 3 picture ↔ word, 4 picture ↔ picture (never the same pictures), 3 number pairs.
    const words = wordPairs(rng, 3, new Set())
    const usedPics = new Set(words.map(w => w.a.picture!))
    specs = [...words, ...picturePairs(rng, def.pairs - 6, usedPics), ...numberPairs(rng, 3, new Set())]
  }
  const cards = specs.flatMap(s => [{ ...s.a, pair: s.pair }, { ...s.b, pair: s.pair }])
  return shuffle(rng, cards).map((c, id) => ({ ...c, id }))
}

/** A short key for how a card looks (two cards that look the same must be partners). */
export function faceKey(f: Face): string {
  switch (f.kind) {
    case 'picture': return `p:${f.emoji}`
    case 'word': return `w:${f.text}`
    case 'number': return `n:${f.n}`
    case 'dots': return `d:${f.n}`
    case 'sum': return `s:${f.a}+${f.b}`
  }
}

/** The spoken name of a picture or word card (one of the registered EXTRA lines). */
export function nameLine(card: Card): string | null {
  return card.picture ? EXTRA_BY_KEY[card.picture] ?? null : null
}

/**
 * Stars from turns (a turn = two cards flipped). A perfect memory still needs some lucky guesses: on average
 * about 1.6 turns per pair, so 3 stars is at most 1.75 turns per pair and 2 stars at most 2.75.
 */
export function starsFor(turns: number, pairs: number): 1 | 2 | 3 {
  if (turns <= Math.ceil(pairs * 1.75)) return 3
  if (turns <= Math.ceil(pairs * 2.75)) return 2
  return 1
}

/** Score: 10 per pair, plus 5 when the pair was found without a miss since the last one. */
export const PAIR_POINTS = 10
export const STREAK_BONUS = 5
