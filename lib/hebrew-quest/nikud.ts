// Hebrew with nikud: the vowel signs, the letters and their sounds, and a parser that turns a fully
// vowelled word into syllables and works out how it is read.
//
// The parser is the backbone of the Hebrew quest and of its checker: every word in the curriculum is
// written twice, in Hebrew with nikud and as a plain pronunciation ("shalom"), and the checker parses the
// Hebrew and makes sure it reads exactly as intended. A missing dot or a wrong vowel cannot slip through.

// ---------- Unicode ----------

export const MARK = {
  shva: 'ְ',
  chatafSegol: 'ֱ',
  chatafPatach: 'ֲ',
  chatafKamatz: 'ֳ',
  chirik: 'ִ',
  tsere: 'ֵ',
  segol: 'ֶ',
  patach: 'ַ',
  kamatz: 'ָ',
  cholam: 'ֹ',
  cholamVav: 'ֺ',
  kubutz: 'ֻ',
  dagesh: 'ּ',
  meteg: 'ֽ',
  rafe: 'ֿ',
  shinDot: 'ׁ',
  sinDot: 'ׂ',
  kamatzKatan: 'ׇ',
} as const

const LETTER = /[א-ת]/
const MARKS = /[֑-ׇ]/

/** The vowel marks, as written under (or over) a letter. */
export type VowelMark = 'shva' | 'chatafSegol' | 'chatafPatach' | 'chatafKamatz' | 'chirik' | 'tsere' | 'segol' | 'patach' | 'kamatz' | 'kamatzKatan' | 'cholam' | 'kubutz'

const MARK_TO_VOWEL: Record<string, VowelMark> = {
  [MARK.shva]: 'shva', [MARK.chatafSegol]: 'chatafSegol', [MARK.chatafPatach]: 'chatafPatach', [MARK.chatafKamatz]: 'chatafKamatz',
  [MARK.chirik]: 'chirik', [MARK.tsere]: 'tsere', [MARK.segol]: 'segol', [MARK.patach]: 'patach', [MARK.kamatz]: 'kamatz',
  [MARK.kamatzKatan]: 'kamatzKatan', [MARK.cholam]: 'cholam', [MARK.cholamVav]: 'cholam', [MARK.kubutz]: 'kubutz',
}

/** Every thing a child is taught to read: each vowel sign, and each reading rule. */
export type SignId =
  | 'kamatz' | 'patach' | 'finals' | 'silentEnd'
  | 'twoSounds' | 'sin'
  | 'chirik' | 'chirikMale'
  | 'cholam' | 'cholamMale'
  | 'shuruk' | 'kubutz'
  | 'tsere' | 'tsereMale' | 'segol'
  | 'shvaNach' | 'shvaNa'
  | 'chatafPatach' | 'chatafSegol' | 'chatafKamatz' | 'patachGnuva' | 'kamatzKatan'

export type Sound = 'a' | 'e' | 'i' | 'o' | 'u'

// ---------- letters ----------

const FINALS = new Set(['ך', 'ם', 'ן', 'ף', 'ץ'])
const GUTTURALS = new Set(['א', 'ה', 'ח', 'ע'])

export interface HLetter {
  ch: string
  /** The letter and its marks, exactly as written. */
  text: string
  dagesh: boolean
  /** ש only: shin (sh) or sin (s). */
  shin: 'sh' | 's' | null
  vowel: VowelMark | null
}

/** The sound a letter makes (an empty string for the silent letters א and ע). */
export function consonantSound(l: HLetter): string {
  switch (l.ch) {
    case 'א': case 'ע': return ''
    case 'ב': return l.dagesh ? 'b' : 'v'
    case 'ג': return 'g'
    case 'ד': return 'd'
    case 'ה': return 'h'
    case 'ו': return 'v'
    case 'ז': return 'z'
    case 'ח': return 'ch'
    case 'ט': return 't'
    case 'י': return 'y'
    case 'כ': case 'ך': return l.dagesh ? 'k' : 'ch'
    case 'ל': return 'l'
    case 'מ': case 'ם': return 'm'
    case 'נ': case 'ן': return 'n'
    case 'ס': return 's'
    case 'פ': case 'ף': return l.dagesh ? 'p' : 'f'
    case 'צ': case 'ץ': return 'ts'
    case 'ק': return 'k'
    case 'ר': return 'r'
    case 'ש': return l.shin === 's' ? 's' : 'sh'
    case 'ת': return 't'
    default: return '?'
  }
}

const VOWEL_SOUND: Record<VowelMark, Sound | ''> = {
  shva: '', chatafSegol: 'e', chatafPatach: 'a', chatafKamatz: 'o', chirik: 'i', tsere: 'e', segol: 'e',
  patach: 'a', kamatz: 'a', kamatzKatan: 'o', cholam: 'o', kubutz: 'u',
}

/** Split a word into letters with their marks. Anything that is not a Hebrew letter or mark is an error. */
export function letters(word: string): HLetter[] {
  const out: HLetter[] = []
  for (const c of word) {
    if (LETTER.test(c)) {
      out.push({ ch: c, text: c, dagesh: false, shin: null, vowel: null })
      continue
    }
    const l = out[out.length - 1]
    if (!MARKS.test(c) || !l) throw new Error(`"${word}": unexpected character "${c}"`)
    l.text += c
    if (c === MARK.dagesh) l.dagesh = true
    else if (c === MARK.shinDot) l.shin = 'sh'
    else if (c === MARK.sinDot) l.shin = 's'
    else if (c === MARK.meteg || c === MARK.rafe) { /* stress and rafe marks change nothing for a reader */ }
    else if (MARK_TO_VOWEL[c]) {
      if (l.vowel) throw new Error(`"${word}": the letter ${l.ch} has two vowels`)
      l.vowel = MARK_TO_VOWEL[c]
    } else throw new Error(`"${word}": unknown mark U+${c.charCodeAt(0).toString(16).toUpperCase()}`)
  }
  for (const l of out) if (l.ch === 'ש' && !l.shin) throw new Error(`"${word}": ש needs a shin or sin dot`)
  return out
}

// ---------- reading a word ----------

/** One letter as it is read: its sound, the vowel it carries, and the silent letters that ride along. */
export interface Block {
  /** The letters as written, including a silent or vowel letter that follows (וֹ וּ י ה א). */
  text: string
  cons: string
  /** The vowel sound, '' for none (a closing consonant or a silent shva). */
  vowel: Sound | ''
  /** How the vowel is said when it is not just its sound: צֵירֵה מָלֵא is "ei" (בֵּיצָה, beitsa). */
  vt?: string
  /** A start-of-word shva (שְׁוָא נָע): a short e, or nothing, depending on the word. */
  shvaNa?: boolean
  /** Patach gnuva: the "a" is said before the letter (רוּחַ is ru-ach). */
  gnuva?: boolean
  signs: SignId[]
}

export interface Syllable {
  text: string
  sound: string
}

export interface HWord {
  text: string
  /** How it is read, in plain letters: "shalom". */
  sound: string
  syllables: Syllable[]
  signs: SignId[]
}

function vowelSigns(v: VowelMark): SignId[] {
  switch (v) {
    case 'kamatz': return ['kamatz']
    case 'patach': return ['patach']
    case 'chirik': return ['chirik']
    case 'tsere': return ['tsere']
    case 'segol': return ['segol']
    case 'cholam': return ['cholam']
    case 'kubutz': return ['kubutz']
    case 'chatafPatach': return ['chatafPatach']
    case 'chatafSegol': return ['chatafSegol']
    case 'chatafKamatz': return ['chatafKamatz']
    case 'kamatzKatan': return ['kamatzKatan']
    case 'shva': return []
  }
}

function letterSigns(l: HLetter): SignId[] {
  const out: SignId[] = []
  if (FINALS.has(l.ch)) out.push('finals')
  if (l.ch === 'ש' && l.shin === 's') out.push('sin')
  // ב כ פ without a dagesh say v, ch, f: the "letters with two sounds" lesson.
  if ((l.ch === 'ב' || l.ch === 'כ' || l.ch === 'פ' || l.ch === 'ך' || l.ch === 'ף') && !l.dagesh) out.push('twoSounds')
  return out
}

/** Group letters into blocks: each consonant with its vowel, and vowel letters folded into the letter before. */
export function blocks(word: string): Block[] {
  const ls = letters(word)
  const out: Block[] = []
  ls.forEach((l, i) => {
    const prev = out[out.length - 1]
    const prevOpen = prev && prev.vowel === '' && !prev.shvaNa && !prevHasShva(ls, i)
    const last = i === ls.length - 1

    // וֹ after a letter with no vowel: cholam male, the letter before says "o".
    if (l.ch === 'ו' && l.vowel === 'cholam' && !l.dagesh && prevOpen) {
      prev.text += l.text; prev.vowel = 'o'; prev.signs.push('cholamMale'); return
    }
    // וּ after a letter with no vowel: shuruk, the letter before says "u".
    if (l.ch === 'ו' && l.dagesh && !l.vowel && prevOpen) {
      prev.text += l.text; prev.vowel = 'u'; prev.signs.push('shuruk'); return
    }
    // וּ at the start of a word is just "u".
    if (l.ch === 'ו' && l.dagesh && !l.vowel && i === 0) {
      out.push({ text: l.text, cons: '', vowel: 'u', signs: ['shuruk'] }); return
    }
    // י after chirik, tsere or segol is silent: חִירִיק מָלֵא, צֵירֵה מָלֵא.
    if (l.ch === 'י' && !l.vowel && !l.dagesh && prev && ls[i - 1] && ['chirik', 'tsere', 'segol'].includes(ls[i - 1].vowel ?? '')) {
      prev.text += l.text
      if (ls[i - 1].vowel === 'chirik') prev.signs.push('chirikMale')
      else { prev.signs.push('tsereMale'); prev.vt = 'ei' }
      return
    }
    // ה at the end with no vowel and no dot is silent; so is א with no vowel after the first letter.
    if ((l.ch === 'ה' && last && !l.vowel && !l.dagesh) || (l.ch === 'א' && !l.vowel && i > 0)) {
      if (prev) { prev.text += l.text; prev.signs.push('silentEnd') }
      return
    }
    // Patach gnuva: a patach under a last ח, ע or הּ after a vowel is said first.
    if (last && l.vowel === 'patach' && (l.ch === 'ח' || l.ch === 'ע' || (l.ch === 'ה' && l.dagesh)) && prev && prev.vowel !== '') {
      out.push({ text: l.text, cons: consonantSound(l), vowel: 'a', gnuva: true, signs: ['patachGnuva', ...letterSigns(l)] }); return
    }

    const signs = [...letterSigns(l), ...(l.vowel ? vowelSigns(l.vowel) : [])]
    if (l.vowel === 'shva') {
      // A shva at the very start, or right after another shva, is "moving" (נָע); anywhere else it is silent.
      const moving = i === 0 || (ls[i - 1]?.vowel === 'shva' && i < ls.length - 1)
      signs.push(moving ? 'shvaNa' : 'shvaNach')
      out.push({ text: l.text, cons: consonantSound(l), vowel: '', shvaNa: moving, signs })
      return
    }
    if (l.vowel && GUTTURALS.has(l.ch) === false && l.vowel.startsWith('chataf')) {
      // Chataf vowels belong under the throat letters; anywhere else it is a typo.
      throw new Error(`"${word}": a chataf vowel under ${l.ch}`)
    }
    out.push({ text: l.text, cons: consonantSound(l), vowel: l.vowel ? VOWEL_SOUND[l.vowel] : '', signs })
  })
  return out
}

/** Did the letter before index i carry a shva (so it cannot take a vowel letter)? */
function prevHasShva(ls: HLetter[], i: number): boolean {
  return ls[i - 1]?.vowel === 'shva'
}

/**
 * Read a word. `shvaSaid` decides a start-of-word shva: true reads it as a short e (מְכוֹנִית, me-cho-nit),
 * false folds it into the next syllable (דְּבוֹרָה, dvo-ra). Modern Hebrew says both, depending on the word.
 */
export function readWord(word: string, shvaSaid = true): HWord {
  const bs = blocks(word)
  const syllables: Syllable[] = []
  let onset = ''
  let onsetSound = ''
  for (const b of bs) {
    if (b.shvaNa) {
      if (shvaSaid) syllables.push({ text: b.text, sound: `${b.cons}e` })
      else { onset += b.text; onsetSound += b.cons }
      continue
    }
    if (b.vowel !== '' && !b.gnuva) {
      syllables.push({ text: onset + b.text, sound: onsetSound + b.cons + (b.vt ?? b.vowel) })
      onset = ''; onsetSound = ''
      continue
    }
    // Patach gnuva is its own little syllable when blending: תַּ · פּוּ · חַ.
    if (b.gnuva) { syllables.push({ text: b.text, sound: `a${b.cons}` }); continue }
    const sound = b.cons
    const cur = syllables[syllables.length - 1]
    if (cur) { cur.text += b.text; cur.sound += sound }
    else { onset += b.text; onsetSound += sound }
  }
  if (onset) syllables.push({ text: onset, sound: onsetSound })
  const signs = [...new Set(bs.flatMap(b => b.signs))]
  return { text: word, sound: syllables.map(s => s.sound).join(''), syllables, signs }
}

/** Does this word start with a moving shva? (Then it has two possible readings.) */
export const startsWithShva = (word: string): boolean => blocks(word)[0]?.shvaNa === true

/** Read a word the way its pronunciation says: both readings are tried for a start-of-word shva. */
export function readAs(word: string, sound: string): HWord | null {
  const want = sound.toLowerCase().replace(/['’\- ]/g, '')
  for (const said of startsWithShva(word) ? [true, false] : [true]) {
    const r = readWord(word, said)
    if (r.sound === want) return r
  }
  return null
}

/** The words of a sentence, without punctuation. */
export const sentenceWords = (sentence: string): string[] =>
  sentence.split(/[\s־]+/).map(w => w.replace(/[.,!?:;"״׳'()־]/g, '')).filter(Boolean)

// ---------- the vowel signs, for teaching ----------

export interface SignInfo {
  id: SignId
  /** The sign's Hebrew name, with nikud. */
  name: string
  /** The sign shown on a dotted circle, or an example. */
  show: string
  /** The sound it makes ('' for the rules that are not one sound). */
  sound: Sound | ''
  emoji: string
}

const ON = '◌' // ◌, the dotted circle a vowel sign is drawn on

export const SIGNS: Record<SignId, SignInfo> = {
  kamatz: { id: 'kamatz', name: 'קָמָץ', show: `${ON}${MARK.kamatz}`, sound: 'a', emoji: '⛱️' },
  patach: { id: 'patach', name: 'פַּתָּח', show: `${ON}${MARK.patach}`, sound: 'a', emoji: '➖' },
  finals: { id: 'finals', name: 'אוֹתִיּוֹת סוֹפִיּוֹת', show: 'ך ם ן ף ץ', sound: '', emoji: '🔚' },
  silentEnd: { id: 'silentEnd', name: 'אוֹת שְׁקֵטָה', show: 'מָה', sound: '', emoji: '🤫' },
  twoSounds: { id: 'twoSounds', name: 'בּ ב · כּ כ · פּ פ', show: 'בּ ב', sound: '', emoji: '🎭' },
  sin: { id: 'sin', name: 'שִׁין וְשִׂין', show: 'שׁ שׂ', sound: '', emoji: '🐍' },
  chirik: { id: 'chirik', name: 'חִירִיק', show: `${ON}${MARK.chirik}`, sound: 'i', emoji: '🔴' },
  chirikMale: { id: 'chirikMale', name: 'חִירִיק מָלֵא', show: `${ON}${MARK.chirik}י`, sound: 'i', emoji: '🎈' },
  cholam: { id: 'cholam', name: 'חוֹלָם', show: `${ON}${MARK.cholam}`, sound: 'o', emoji: '🎩' },
  cholamMale: { id: 'cholamMale', name: 'חוֹלָם מָלֵא', show: `${ON}וֹ`, sound: 'o', emoji: '🧍' },
  shuruk: { id: 'shuruk', name: 'שׁוּרוּק', show: `${ON}וּ`, sound: 'u', emoji: '🫃' },
  kubutz: { id: 'kubutz', name: 'קֻבּוּץ', show: `${ON}${MARK.kubutz}`, sound: 'u', emoji: '↘️' },
  tsere: { id: 'tsere', name: 'צֵירֵה', show: `${ON}${MARK.tsere}`, sound: 'e', emoji: '👀' },
  tsereMale: { id: 'tsereMale', name: 'צֵירֵה מָלֵא', show: `${ON}${MARK.tsere}י`, sound: 'e', emoji: '👁️' },
  segol: { id: 'segol', name: 'סֶגּוֹל', show: `${ON}${MARK.segol}`, sound: 'e', emoji: '🔺' },
  shvaNach: { id: 'shvaNach', name: 'שְׁוָא נָח', show: `${ON}${MARK.shva}`, sound: '', emoji: '😴' },
  shvaNa: { id: 'shvaNa', name: 'שְׁוָא נָע', show: `${ON}${MARK.shva}`, sound: 'e', emoji: '🏃' },
  chatafPatach: { id: 'chatafPatach', name: 'חֲטַף פַּתָּח', show: `${ON}${MARK.chatafPatach}`, sound: 'a', emoji: '⚡' },
  chatafSegol: { id: 'chatafSegol', name: 'חֲטַף סֶגּוֹל', show: `${ON}${MARK.chatafSegol}`, sound: 'e', emoji: '⚡' },
  chatafKamatz: { id: 'chatafKamatz', name: 'חֲטַף קָמָץ', show: `${ON}${MARK.chatafKamatz}`, sound: 'o', emoji: '⚡' },
  patachGnuva: { id: 'patachGnuva', name: 'פַּתָּח גְּנוּבָה', show: 'רוּחַ', sound: 'a', emoji: '🦹' },
  kamatzKatan: { id: 'kamatzKatan', name: 'קָמָץ קָטָן', show: `${ON}${MARK.kamatzKatan}`, sound: 'o', emoji: '🐭' },
}

// ---------- syllables for practice ----------

/** How a vowel sign is written after a letter, for building practice syllables like בָּ, מִי, לוֹ. */
const SIGN_SUFFIX: Partial<Record<SignId, string>> = {
  kamatz: MARK.kamatz, patach: MARK.patach, chirik: MARK.chirik, chirikMale: `${MARK.chirik}י`, cholam: MARK.cholam,
  cholamMale: 'וֹ', shuruk: 'וּ', kubutz: MARK.kubutz, tsere: MARK.tsere, tsereMale: `${MARK.tsere}י`, segol: MARK.segol,
  chatafPatach: MARK.chatafPatach, chatafSegol: MARK.chatafSegol, chatafKamatz: MARK.chatafKamatz,
}

/** The vowel signs that make a syllable on their own (the ones practised as letter + vowel). */
export const SYLLABLE_SIGNS = Object.keys(SIGN_SUFFIX) as SignId[]

/** A letter as it starts a practice syllable: the dagesh forms of בּ כּ פּ until "two sounds" is taught. */
export interface PracticeLetter { text: string; needs?: SignId }

export const PRACTICE_LETTERS: PracticeLetter[] = [
  { text: 'א' }, { text: 'בּ' }, { text: 'ג' }, { text: 'דּ' }, { text: 'ה' }, { text: 'ז' }, { text: 'ח' }, { text: 'ט' },
  { text: 'כּ' }, { text: 'ל' }, { text: 'מ' }, { text: 'נ' }, { text: 'ס' }, { text: 'ע' }, { text: 'פּ' }, { text: 'צ' },
  { text: 'ק' }, { text: 'ר' }, { text: 'שׁ' }, { text: 'תּ' },
  { text: 'ב', needs: 'twoSounds' }, { text: 'כ', needs: 'twoSounds' }, { text: 'פ', needs: 'twoSounds' }, { text: 'שׂ', needs: 'sin' },
]

/** One practice syllable: a letter with a vowel sign. Some pairs are never used (they look confusing). */
export function practiceSyllable(letter: string, sign: SignId): string | null {
  const suffix = SIGN_SUFFIX[sign]
  if (!suffix) return null
  const base = letter[0]
  if (sign.startsWith('chataf') && !GUTTURALS.has(base)) return null
  // A shin or sin dot and a cholam dot sit on top of each other.
  if ((base === 'ש') && (sign === 'cholam')) return null
  return letter + suffix
}
