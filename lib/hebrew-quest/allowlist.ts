// Everything the Hebrew quest can ever ask the voice to say, in both Hebrew voices.
// The quest's audio endpoint only speaks lines from this list (merged into the Quest allowlist).
import type { QuestLine } from '../reading-quest/allowlist.ts'
import { HEB_LEVELS, HEB_WORLDS } from './curriculum.ts'
import { HEB_VOICE_HELLO, SOUND_SAY, fixedHebLines } from './lines.ts'
import { SIGNS, readAs, readWord, sentenceWords } from './nikud.ts'
import { allPracticeSyllables } from './plan.ts'
import { HEB_VOICES } from './progress.ts'

/** Teacher sentences (said naturally) and single words or syllables (said slowly and clearly). */
export function hebrewTexts(): { lines: string[]; words: string[] } {
  const lines = new Set<string>(fixedHebLines())
  const words = new Set<string>(Object.values(SOUND_SAY))
  Object.values(SIGNS).forEach(s => lines.add(s.name))
  for (const w of HEB_WORLDS) { lines.add(w.name); lines.add(w.intro) }
  for (const p of allPracticeSyllables()) words.add(p.text)
  for (const level of HEB_LEVELS) {
    lines.add(level.title)
    for (const w of level.words) {
      words.add(w.he)
      ;(readAs(w.he, w.tr) ?? readWord(w.he)).syllables.forEach(s => words.add(s.text))
    }
    const reading = [...level.sentences.map(s => s.he), ...(level.story?.pages.map(p => p.he) ?? [])]
    for (const t of reading) { lines.add(t); sentenceWords(t).forEach(x => words.add(x)) }
    if (level.story) {
      lines.add(level.story.title)
      level.story.questions.forEach(q => { lines.add(q.ask); q.options.forEach(o => words.add(o)) })
    }
  }
  return { lines: [...lines], words: [...words] }
}

export function hebrewLines(): QuestLine[] {
  const { lines, words } = hebrewTexts()
  const out: QuestLine[] = []
  for (const v of HEB_VOICES) {
    lines.forEach(text => out.push({ kind: 'line', text, voice: v.id }))
    words.forEach(text => out.push({ kind: 'word', text, voice: v.id }))
    out.push({ kind: 'line', text: HEB_VOICE_HELLO[v.id], voice: v.id })
  }
  return out
}
