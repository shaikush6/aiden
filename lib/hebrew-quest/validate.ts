// Checks for the Hebrew reading quest (run by `npm run quest:check`).
// - Every word reads exactly as its written pronunciation says (catches a missing dot or a wrong vowel).
// - Every word, sentence, story page and answer only uses signs taught by then.
// - Every sign is taught once, with a lesson, before it is used.
// - Every activity of every level has a right answer, distinct choices, and allowlisted audio in both voices.
import { collectQuestLines, lineId } from '../reading-quest/allowlist.ts'
import { HEB_LEVELS, HEB_WORLDS, hebTaughtAt } from './curriculum.ts'
import { SIGN_TIP } from './lines.ts'
import { SIGNS, readAs, readWord, sentenceWords, type SignId } from './nikud.ts'
import { allPracticeSyllables, planHebLevel, type HStep, type Rand } from './plan.ts'
import { HEB_VOICES } from './progress.ts'
import { hebrewTexts } from './allowlist.ts'

function seeded(seed: number): Rand {
  let s = seed >>> 0
  return () => {
    s = (s * 1664525 + 1013904223) >>> 0
    return s / 2 ** 32
  }
}

const LATIN_OR_DIGIT = /[A-Za-z0-9]/

export function validateHebrew(): string[] {
  const errors: string[] = []
  const err = (m: string) => errors.push(`hebrew: ${m}`)

  // ----- signs and lessons -----
  const taughtAt = new Map<string, number>()
  HEB_LEVELS.forEach((l, i) => l.teach.forEach(s => {
    if (taughtAt.has(s)) err(`${l.id}: "${s}" is taught twice`)
    taughtAt.set(s, i)
  }))
  for (const id of Object.keys(SIGNS) as SignId[]) {
    if (!taughtAt.has(id)) err(`the sign "${id}" is never taught`)
    if (!SIGN_TIP[id]) err(`the sign "${id}" has no lesson`)
  }

  // ----- every word, sentence and story -----
  const ids = new Set<string>()
  HEB_LEVELS.forEach((level, index) => {
    const at = (m: string) => err(`${level.id}: ${m}`)
    if (ids.has(level.id)) at('duplicate id')
    ids.add(level.id)
    const taught = hebTaughtAt(index)
    const needs = (signs: string[], what: string) => {
      const missing = signs.filter(s => !taught.has(s))
      if (missing.length) at(`${what} uses ${missing.join(', ')} before it is taught`)
    }
    if (level.words.length < 3) at('needs at least three words')
    for (const w of level.words) {
      try {
        const r = readAs(w.he, w.tr)
        if (!r) { at(`"${w.he}" reads as "${readWord(w.he).sound}", not "${w.tr}"`); continue }
        needs(r.signs, `"${w.he}"`)
        if (!w.emoji || !w.en) at(`"${w.he}" needs a picture and a meaning`)
      } catch (e) { at(String((e as Error).message)) }
    }
    const reading = [
      ...level.sentences.map(s => s.he),
      ...(level.story?.pages.map(p => p.he) ?? []),
      ...(level.story?.questions.flatMap(q => q.options) ?? []),
    ]
    for (const t of reading) {
      if (LATIN_OR_DIGIT.test(t)) at(`"${t}" has a Latin letter or digit`)
      for (const tok of sentenceWords(t)) {
        try { needs(readWord(tok).signs, `"${tok}" in "${t.slice(0, 24)}"`) } catch (e) { at(String((e as Error).message)) }
      }
    }
    level.sentences.forEach(s => {
      if (new Set([s.pic, ...s.alts]).size !== 3) at(`"${s.he}" has repeated pictures`)
    })
    level.story?.questions.forEach(q => {
      if (new Set(q.options).size !== 3) at(`story question "${q.ask}" has repeated answers`)
    })
    if (level.boss && !level.story) at('a boss level needs a story')
  })
  HEB_WORLDS.forEach(w => { if (!w.levels.some(l => l.boss)) err(`world ${w.id} has no boss level`) })

  // ----- practice syllables read as their sign says -----
  for (const p of allPracticeSyllables()) {
    try {
      const r = readWord(p.text)
      if (!r.sound.endsWith(SIGNS[p.sign].sound)) err(`syllable ${p.text} reads "${r.sound}"`)
    } catch (e) { err(String((e as Error).message)) }
  }

  // ----- plans: every activity is answerable, and every spoken line is allowlisted -----
  const approved = new Set(collectQuestLines().map(l => lineId(l.kind, l.text, l.voice)))
  const { lines, words } = hebrewTexts()
  for (const text of [...lines, ...words]) if (LATIN_OR_DIGIT.test(text)) err(`spoken Hebrew has a Latin letter or digit: "${text}"`)
  const spoken = (kind: 'line' | 'word', text: string, what: string, at: (m: string) => void) => {
    for (const v of HEB_VOICES) if (!approved.has(lineId(kind, text, v.id))) at(`${what}: ${kind} not allowlisted in ${v.id}: "${text}"`)
  }

  HEB_LEVELS.forEach((level, index) => {
    for (let run = 0; run < 30; run++) {
      const at = (m: string) => err(`${level.id} plan: ${m}`)
      const steps: HStep[] = planHebLevel(level, seeded(run * 977 + index))
      const meets = steps.filter(s => s.kind === 'meet').length
      if (meets !== level.teach.length) at(`${meets} lessons for ${level.teach.length} new signs`)
      if (steps.length < 6) at(`only ${steps.length} activities`)
      for (const s of steps) {
        switch (s.kind) {
          case 'meet':
            spoken('line', SIGN_TIP[s.sign], 'lesson', at)
            s.examples.forEach(e => spoken('word', e, 'lesson example', at))
            break
          case 'hearPick': {
            if (!s.options.includes(s.target) || s.options.length !== 3 || new Set(s.options).size !== 3) at(`hear-pick options ${s.options}`)
            const sounds = s.options.map(o => readWord(o).sound)
            if (new Set(sounds).size !== sounds.length) at(`hear-pick has two syllables that sound the same: ${s.options}`)
            s.options.forEach(o => spoken('word', o, 'hear-pick', at))
            break
          }
          case 'sort':
            if (!s.options.includes(s.answer) || new Set(s.options).size !== s.options.length || s.options.length < 2) at(`sort options ${s.options}`)
            if (!readWord(s.syllable).sound.endsWith(s.answer)) at(`sort: ${s.syllable} does not say ${s.answer}`)
            spoken('word', s.syllable, 'sort', at)
            break
          case 'build': {
            if (!s.letters.includes(s.letter) || !s.signs.includes(s.sign)) at('build has no right answer')
            const letterSounds = s.letters.map(l => readWord(`${l}ָ`).sound)
            if (new Set(letterSounds).size !== s.letters.length) at(`build letters sound alike: ${s.letters}`)
            const signSounds = s.signs.map(g => SIGNS[g].sound)
            if (new Set(signSounds).size !== s.signs.length) at(`build vowels sound alike: ${s.signs}`)
            spoken('word', s.target, 'build', at)
            break
          }
          case 'blend':
            if (s.syllables.map(x => x.text).join('') !== s.word.he) at(`blend syllables of ${s.word.he} do not spell it`)
            if (!s.options.includes(s.word.emoji) || new Set(s.options).size !== s.options.length) at(`blend pictures ${s.options}`)
            s.syllables.forEach(x => spoken('word', x.text, 'blend syllable', at))
            spoken('word', s.word.he, 'blend', at)
            break
          case 'readPick':
            if (!s.options.includes(s.word.emoji) || new Set(s.options).size !== s.options.length) at(`read-pick pictures ${s.options}`)
            spoken('word', s.word.he, 'read-pick', at)
            break
          case 'rocket':
            s.rounds.forEach(r => {
              if (!r.options.includes(r.word.he) || r.options[0] === r.options[1]) at(`rocket options ${r.options}`)
              r.options.forEach(o => spoken('word', o, 'rocket', at))
            })
            break
          case 'bubbles': {
            const yes = s.bubbles.filter(b => b.sound === s.sound)
            if (!yes.length || yes.length === s.bubbles.length) at('bubbles need some right and some wrong')
            s.bubbles.forEach(b => { if (!readWord(b.text).sound.endsWith(b.sound)) at(`bubble ${b.text} is not ${b.sound}`); spoken('word', b.text, 'bubble', at) })
            break
          }
          case 'sentence':
            if (!s.options.includes(s.sentence.pic)) at('sentence has no right picture')
            spoken('line', s.sentence.he, 'sentence', at)
            sentenceWords(s.sentence.he).forEach(w => spoken('word', w, 'sentence word', at))
            break
          case 'story':
            s.story.pages.forEach(p => { spoken('line', p.he, 'story page', at); sentenceWords(p.he).forEach(w => spoken('word', w, 'story word', at)) })
            s.story.questions.forEach(q => { spoken('line', q.ask, 'story question', at); q.options.forEach(o => spoken('word', o, 'story answer', at)) })
            break
        }
      }
    }
  })
  return [...new Set(errors)]
}

export function hebrewSummary() {
  const words = new Set(HEB_LEVELS.flatMap(l => l.words.map(w => w.he)))
  return { worlds: HEB_WORLDS.length, levels: HEB_LEVELS.length, words: words.size, signs: Object.keys(SIGNS).length, stories: HEB_LEVELS.filter(l => l.story).length }
}
