// Turns a Hebrew quest level into one play: lessons for the new signs, then syllable games, then word,
// sentence and story reading. Pure: pass a random function (seeded in tests).
import { HEB_LEVELS, hebBankAt, hebLevelIndex, hebTaughtAt, type HLevelDef, type HSentenceDef, type HStoryDef, type HWordDef } from './curriculum.ts'
import { PRACTICE_LETTERS, SIGNS, SYLLABLE_SIGNS, practiceSyllable, readAs, readWord, type SignId, type Sound, type Syllable } from './nikud.ts'

export type Rand = () => number

export type HStep =
  | { kind: 'meet'; sign: SignId; examples: string[] }
  | { kind: 'hearPick'; target: string; options: string[] }
  | { kind: 'sort'; syllable: string; answer: Sound; options: Sound[] }
  | { kind: 'build'; target: string; letter: string; letters: string[]; sign: SignId; signs: SignId[] }
  | { kind: 'blend'; word: HWordDef; syllables: Syllable[]; options: string[] }
  | { kind: 'readPick'; word: HWordDef; options: string[] }
  | { kind: 'rocket'; rounds: { word: HWordDef; options: [string, string] }[] }
  | { kind: 'bubbles'; sound: Sound; bubbles: { text: string; sound: Sound }[] }
  | { kind: 'sentence'; sentence: HSentenceDef; options: string[] }
  | { kind: 'story'; story: HStoryDef }

export const isHScored = (s: HStep): boolean => s.kind !== 'meet' && s.kind !== 'story'

/** How many words he reads in a step, for the "words read" counter. */
export function hWordsInStep(s: HStep): number {
  switch (s.kind) {
    case 'blend': case 'readPick': return 1
    case 'rocket': return s.rounds.length
    case 'sentence': return s.sentence.he.split(/\s+/).length
    case 'story': return s.story.pages.reduce((n, p) => n + p.he.split(/\s+/).length, 0)
    default: return 0
  }
}

export function shuffle<T>(arr: T[], rand: Rand): T[] {
  const a = [...arr]
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(rand() * (i + 1))
    ;[a[i], a[j]] = [a[j], a[i]]
  }
  return a
}
const pick = <T>(list: T[], rand: Rand): T => list[Math.floor(rand() * list.length)]

// ---------- practice syllables ----------

export interface PracticeSyl { text: string; letter: string; sign: SignId; sound: Sound; cons: string; say: string }

const consOf = (letter: string): string => readWord(`${letter}ָ`).sound.replace(/a$/, '')

/** Every letter + vowel syllable that can be practised once these signs are taught. */
export function practicePool(taught: Set<string>): PracticeSyl[] {
  const out: PracticeSyl[] = []
  for (const l of PRACTICE_LETTERS) {
    if (l.needs && !taught.has(l.needs)) continue
    for (const sign of SYLLABLE_SIGNS) {
      // צֵירֵה מָלֵא says "ei", not plain "e": it is met in lessons and words, not in the sound games.
      if (!taught.has(sign) || sign === 'tsereMale') continue
      const text = practiceSyllable(l.text, sign)
      const sound = SIGNS[sign].sound
      if (!text || !sound) continue
      out.push({ text, letter: l.text, sign, sound, cons: consOf(l.text), say: readWord(text).sound })
    }
  }
  return out
}

/** Every practice syllable in the whole quest (for the voice allowlist and the sound check). */
export function allPracticeSyllables(): PracticeSyl[] {
  return practicePool(new Set(Object.keys(SIGNS)))
}

/** Three syllables that all sound different: the target, the same letter with another vowel, another letter. */
function syllableOptions(target: PracticeSyl, pool: PracticeSyl[], rand: Rand): string[] {
  const picked: PracticeSyl[] = [target]
  const ok = (p: PracticeSyl) => picked.every(q => q.say !== p.say && q.text !== p.text)
  const sameLetter = shuffle(pool.filter(p => p.letter === target.letter && p.sound !== target.sound), rand)
  const sameVowel = shuffle(pool.filter(p => p.sound === target.sound && p.cons !== target.cons), rand)
  for (const p of [...sameLetter.slice(0, 1), ...sameVowel, ...shuffle(pool, rand)]) {
    if (picked.length >= 3) break
    if (ok(p)) picked.push(p)
  }
  return shuffle(picked.map(p => p.text), rand)
}

// ---------- the plan ----------

/** Wrong-answer pictures: other words' emoji, never one that looks like the answer. */
function pictureOptions(word: HWordDef, bank: HWordDef[], rand: Rand, count = 3): string[] {
  const others = shuffle(bank.filter(w => w.emoji !== word.emoji && w.he !== word.he), rand)
  const out = [word.emoji]
  for (const w of others) {
    if (out.length >= count) break
    if (!out.includes(w.emoji)) out.push(w.emoji)
  }
  return shuffle(out, rand)
}

/** Meet examples: syllables for a vowel sign, words for a reading rule. */
function examplesFor(sign: SignId, level: HLevelDef): string[] {
  if (SYLLABLE_SIGNS.includes(sign) && sign !== 'tsereMale') {
    const letters = sign.startsWith('chataf') ? ['א', 'ח', 'ע'] : ['בּ', 'מ', 'ל']
    return letters.map(l => practiceSyllable(l, sign)).filter((s): s is string => Boolean(s))
  }
  const matching = level.words.filter(w => readWord(w.he).signs.includes(sign))
  return (matching.length ? matching : level.words).slice(0, 3).map(w => w.he)
}

export function planHebLevel(level: HLevelDef, rand: Rand = Math.random): HStep[] {
  const index = hebLevelIndex(level.id)
  const taught = hebTaughtAt(index)
  const bank = hebBankAt(index)
  const pool = practicePool(taught)
  const sounds = [...new Set(pool.map(p => p.sound))]
  const steps: HStep[] = level.teach.map(sign => ({ kind: 'meet', sign, examples: examplesFor(sign, level) }))

  // Practise what is new: the new vowel's syllables, or the newly unlocked letters (ב כ פ שׂ).
  const newSigns = level.teach.filter(s => SYLLABLE_SIGNS.includes(s))
  const newLetters = level.teach.includes('twoSounds') ? ['ב', 'כ', 'פ'] : level.teach.includes('sin') ? ['שׂ'] : []
  const focus = pool.filter(p => newSigns.includes(p.sign) || newLetters.includes(p.letter))
  const practice = focus.length ? focus : level.boss || !level.teach.length ? pool : []

  if (practice.length) {
    const rounds = focus.length ? 2 : 1
    for (let i = 0; i < rounds; i++) {
      const target = pick(practice, rand)
      steps.push({ kind: 'hearPick', target: target.text, options: syllableOptions(target, pool, rand) })
    }
    if (sounds.length >= 2) {
      const s = pick(practice, rand)
      steps.push({ kind: 'sort', syllable: s.text, answer: s.sound, options: shuffle([s.sound, ...shuffle(sounds.filter(x => x !== s.sound), rand).slice(0, 2)], rand) })
    }
    const b = pick(practice, rand)
    // Three letters that all sound different (א and ע are both silent, כּ and ק both say k).
    const letters = [b.letter]
    const heard = new Set([b.cons])
    for (const p of shuffle(pool, rand)) {
      if (letters.length >= 3) break
      if (!heard.has(p.cons)) { heard.add(p.cons); letters.push(p.letter) }
    }
    const signsBySound = new Map<Sound, SignId>()
    for (const p of shuffle(pool, rand)) if (!signsBySound.has(p.sound)) signsBySound.set(p.sound, p.sign)
    const signs = [b.sign, ...[...signsBySound.entries()].filter(([s]) => s !== b.sound).map(([, sg]) => sg).slice(0, 2)]
    steps.push({ kind: 'build', target: b.text, letter: b.letter, letters: shuffle(letters, rand), sign: b.sign, signs: shuffle(signs, rand) })
    if (sounds.length >= 2) {
      const sound = focus.length ? focus[0].sound : pick(sounds, rand)
      const yes = shuffle(pool.filter(p => p.sound === sound), rand).slice(0, 4)
      const no = shuffle(pool.filter(p => p.sound !== sound), rand).slice(0, 8 - yes.length)
      steps.push({ kind: 'bubbles', sound, bubbles: shuffle([...yes, ...no].map(p => ({ text: p.text, sound: p.sound })), rand) })
    }
  }

  // Words: blend the new ones syllable by syllable, then read some straight off.
  const words = shuffle(level.words, rand)
  words.slice(0, 3).forEach(w => {
    // Split the way the word is said (a start-of-word shva is a syllable only when it is heard).
    const syllables = (readAs(w.he, w.tr) ?? readWord(w.he)).syllables
    steps.push({ kind: 'blend', word: w, syllables, options: pictureOptions(w, bank, rand) })
  })
  const readable = words.length > 3 ? words.slice(3) : words
  readable.slice(0, 2).forEach(w => steps.push({ kind: 'readPick', word: w, options: pictureOptions(w, bank, rand) }))
  if (bank.length >= 4) {
    const rounds = shuffle(bank, rand).slice(0, 5).map(w => {
      const other = pick(bank.filter(x => x.emoji !== w.emoji && x.he !== w.he), rand)
      return { word: w, options: shuffle([w.he, other.he], rand) as [string, string] }
    })
    steps.push({ kind: 'rocket', rounds })
  }

  level.sentences.forEach(s => steps.push({ kind: 'sentence', sentence: s, options: shuffle([s.pic, ...s.alts], rand) }))
  if (level.story) steps.push({ kind: 'story', story: level.story })
  return steps
}

export { HEB_LEVELS }
