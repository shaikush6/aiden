// Letter Lagoon words: picture words from the Reading Quest bank (already allowlisted for the voice, with
// real letter-sound recordings), grouped by how hard they are to spell. Pure data and helpers, no React.
import { LEVELS } from '../../reading-quest/catalog.ts'
import type { ParsedWord, PhonemeKey } from '../../reading-quest/types.ts'

export type Tier = 'cvc' | 'four' | 'long'

/** One letter box: what the fish carries (a letter, or two letters that make one sound, like "sh") and its sound. */
export interface LagoonUnit { label: string; phoneme: PhonemeKey }

export interface LagoonWord { word: ParsedWord; emoji: string; units: LagoonUnit[] }

/** The words for each tier, by text. Every one must be a picture word in the Reading Quest bank. */
export const TIER_WORDS: Record<Tier, string[]> = {
  // Three letters, one sound each (consonant, vowel, consonant).
  cvc: [
    'cat', 'dog', 'pig', 'sun', 'bus', 'hat', 'bed', 'fox', 'bug', 'cup', 'map', 'hen', 'van', 'bat', 'pen',
    'web', 'nut', 'box', 'log', 'hut', 'pan', 'pin', 'cap', 'pot', 'net', 'rat', 'cub', 'jet', 'leg', 'fan',
    'hug', 'ten', 'red', 'six', 'kid', 'mom', 'dad', 'tin', 'tap',
  ],
  // Four letters: two-letter sounds (sh, ck, ll, ng...) ride on one fish.
  four: [
    'frog', 'crab', 'drum', 'duck', 'fish', 'ship', 'bell', 'sock', 'lock', 'doll', 'kiss', 'buzz', 'dish',
    'shop', 'chop', 'bath', 'ring', 'king', 'sing', 'tent', 'milk', 'hand', 'gift', 'vest', 'mask', 'stop',
    'swim', 'clap', 'plug', 'flag', 'sled', 'star', 'moon', 'boat', 'goat', 'coat', 'soap', 'rain', 'sail',
    'corn', 'fork',
  ],
  // Longer words: blends and vowel teams, up to five boxes.
  long: [
    'truck', 'brick', 'dress', 'plant', 'clock', 'smell', 'snack', 'skunk', 'shell', 'chick', 'sheep', 'train',
    'snail', 'spoon', 'broom', 'shark', 'storm', 'crown', 'cloud', 'tooth', 'beach', 'peach', 'shrimp',
    'splash', 'string', 'brush', 'sting', 'teeth', 'chain', 'tree', 'green',
  ],
}

/** Letters that look or sound alike, for the tricky fish (b and d, p and q, m and n, sh and ch...). */
export const LOOK_ALIKE: Record<string, string[]> = {
  b: ['d', 'p'], d: ['b', 'q'], p: ['q', 'b'], q: ['p', 'g'], m: ['n', 'w'], n: ['m', 'u', 'h'], u: ['n', 'v'],
  w: ['m', 'v'], v: ['w', 'u'], i: ['l', 'j'], l: ['i', 't'], j: ['i', 'g'], e: ['a', 'o'], a: ['e', 'o'],
  o: ['a', 'c'], h: ['n', 'k'], f: ['t', 'v'], t: ['f', 'l'], g: ['q', 'j'], s: ['z', 'c'], z: ['s', 'x'],
  c: ['o', 'k'], k: ['h', 'c'], x: ['k', 'z'], r: ['n', 'h'], y: ['v', 'g'],
  sh: ['ch', 'th'], ch: ['sh', 'th'], th: ['sh', 'ch'], ck: ['ng', 'nk'], ng: ['nk', 'ck'], nk: ['ng', 'ck'],
  ll: ['ss', 'ff'], ss: ['ll', 'zz'], ff: ['ll', 'ss'], zz: ['ss', 'ff'],
  ee: ['oo', 'ea'], ea: ['ee', 'ai'], oo: ['ee', 'oa'], oa: ['oo', 'ai'], ai: ['oa', 'ee'],
  ar: ['or', 'er'], or: ['ar', 'er'], ow: ['ou', 'oo'], ou: ['ow', 'oo'],
}

/** Plain distractor letters (easy to tell apart, common in his words). */
export const PLAIN_LETTERS = 'abcdefghijklmnoprstuvwyz'.split('')
/** Two-letter sounds used as extra fish from level 4 on. */
export const DIGRAPHS = ['sh', 'ch', 'th', 'ck', 'ng', 'll', 'ss', 'ee', 'oo', 'ar', 'ai', 'or']

const BANK: Map<string, ParsedWord> = LEVELS[LEVELS.length - 1].bank

/** Graphemes a fish can carry: plain letters only, no split vowels (a_e) or alternate sounds (ow=oa). */
export function fishable(w: ParsedWord): boolean {
  return w.units.every(u => /^[a-z]{1,2}$/.test(u.grapheme) && u.gpc === u.grapheme)
}

export function lagoonWord(text: string): LagoonWord | null {
  const w = BANK.get(text)
  if (!w || !w.emoji || !fishable(w)) return null
  return { word: w, emoji: w.emoji, units: w.units.map(u => ({ label: u.grapheme, phoneme: u.phoneme })) }
}

const CACHE = new Map<Tier, LagoonWord[]>()

/** Every usable word of a tier (words missing from the bank are skipped; the validator reports them). */
export function tierWords(tier: Tier): LagoonWord[] {
  let list = CACHE.get(tier)
  if (!list) {
    list = TIER_WORDS[tier].flatMap(t => { const w = lagoonWord(t); return w ? [w] : [] })
    CACHE.set(tier, list)
  }
  return list
}

/** The words of one round: `count` different words of the tier, in a random order. */
export function pickRound(tier: Tier, count: number, rand: () => number): LagoonWord[] {
  const pool = [...tierWords(tier)]
  for (let i = pool.length - 1; i > 0; i--) {
    const j = Math.floor(rand() * (i + 1))
    ;[pool[i], pool[j]] = [pool[j], pool[i]]
  }
  return pool.slice(0, count)
}
