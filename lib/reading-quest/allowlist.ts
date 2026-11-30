// The complete set of things the quest ever asks the voice to say.
// The server only generates speech for ids in this list, so the quest's audio endpoint
// cannot be used to generate arbitrary speech.
// Scripts are stored split at their /sound/ markers: only the text pieces are spoken by the voice;
// the phonics sounds between them are real recordings.
import { hashKey } from '../hash.ts'
import { COUNTING_WORDS, LEVELS, type LevelInfo } from './catalog.ts'
import { WORLDS } from './curriculum/index.ts'
import {
  KIT_LINES, KIT_PRAISE, KIT_RETRY, KIT_SCORE, NARRATOR_LINES, NARRATOR_PRAISE, NARRATOR_RETRY, NARRATOR_SCORE, rescuedLine,
} from './lines.ts'
import { NARRATOR_VOICES, narrationLines, VOICE_HELLO, WORLD_NARRATION } from './narration.ts'
import { phonemeTtsTexts } from './phonemes.ts'
import { spokenFragments } from './script.ts'
import { numberLandScripts } from '../number-land/allowlist.ts'
import { hebrewLines } from '../hebrew-quest/allowlist.ts'
import { gamesScripts } from '../games/lines.ts'
import { SIGN_IN_LINES, STARTING_POINT_LINES } from '../profile/welcome-lines.ts'

/** How a line is voiced: Kit's teacher voice, the narrator, a single word, a made-up word, or a speech sound. */
export type LineKind = 'line' | 'narration' | 'word' | 'alien' | 'sound'

// v3: calmer voice instructions (no shouting or squealing), so every line is generated fresh.
export const VOICE_VERSION = 'v3'

export function lineId(kind: LineKind, text: string, voice = ''): string {
  return hashKey(`${VOICE_VERSION}|${kind}|${voice}|${text}`)
}

export interface QuestLine { kind: LineKind; text: string; voice?: string }

/** Kit's script: every text piece of these scripts, in each guide voice. */
export function asKit(scripts: string[]): QuestLine[] {
  return scripts.flatMap(spokenFragments).flatMap(text => NARRATOR_VOICES.map(v => ({ kind: 'line' as const, text, voice: v.id })))
}

/** Narrator script: every text piece of these scripts, in each guide voice. */
export function asNarrator(scripts: string[]): QuestLine[] {
  return scripts.flatMap(spokenFragments).flatMap(text => NARRATOR_VOICES.map(v => ({ kind: 'narration' as const, text, voice: v.id })))
}

/** Everything one level may say (not counting the shared fixed lines). */
export function levelLines(level: LevelInfo): QuestLine[] {
  const { def } = level
  const firstOfWorld = level.world.levels[0].id === def.id
  // Content scripts are spoken by Kit or by the narrator, depending on the setting.
  const content: string[] = [
    ...(firstOfWorld ? [level.world.intro] : []),
    def.animal.rescue, def.animal.fact, rescuedLine(def.animal.name),
    ...def.sounds.map(s => s.tip),
    ...level.newHeart.map(h => h.tip),
    ...def.sentences.map(s => s.t),
    ...(def.story ? [def.story.title, ...def.story.pages.map(p => p.t), ...def.story.questions.map(q => q.ask)] : []),
    ...level.sums.map(s => s.text),
  ]
  const world = WORLD_NARRATION[level.world.id]
  const narratorOnly = [
    ...(world && firstOfWorld ? [world.arrive] : []),
    ...(world && level.isBoss ? [world.complete] : []),
  ]
  return [
    ...asKit(content),
    ...asNarrator([...content, ...narratorOnly]),
    ...level.newHeart.map(h => ({ kind: 'word' as const, text: h.word.say })),
    ...level.words.map(w => ({ kind: 'word' as const, text: w.say })),
    ...level.aliens.map(a => ({ kind: 'alien' as const, text: a.say })),
    ...level.sums.flatMap(s => s.extra.map(w => ({ kind: 'word' as const, text: w.say }))),
  ]
}

/** The lines every level uses: instructions, praise, narrator moments, and speech sounds. */
export function sharedLines(): QuestLine[] {
  return [
    ...asKit([...Object.values(KIT_LINES), ...KIT_PRAISE, ...KIT_RETRY, ...Object.values(KIT_SCORE)]),
    ...asNarrator([...Object.values(NARRATOR_LINES), ...NARRATOR_PRAISE, ...NARRATOR_RETRY, ...Object.values(NARRATOR_SCORE), ...narrationLines()]),
    ...phonemeTtsTexts().map(text => ({ kind: 'sound' as const, text })),
    // Counting a Block Buddy out loud, and naming a newly unlocked world.
    ...COUNTING_WORDS.map(text => ({ kind: 'word' as const, text })),
    ...asKit(WORLDS.map(w => w.name)),
    ...asNarrator(WORLDS.map(w => w.name)),
    // Each guide voice introduces itself (only in its own voice).
    ...NARRATOR_VOICES.map(v => ({ kind: 'narration' as const, text: VOICE_HELLO[v.id], voice: v.id })),
  ]
}

/** The sign-in screen's lines, in Kit's voice and every narrator voice. Anyone may hear these, signed in or not. */
export function publicLines(): QuestLine[] {
  const scripts = Object.values(SIGN_IN_LINES)
  return [...asKit(scripts), ...asNarrator(scripts)]
}

export function collectQuestLines(): QuestLine[] {
  const out = [...sharedLines(), ...publicLines()]
  // Right after a new account is made: "have you played before?"
  const welcome = Object.values(STARTING_POINT_LINES)
  out.push(...asKit(welcome), ...asNarrator(welcome))
  // Block Buddy Land (the Numbers tab) speaks through the same locked-down endpoint.
  const nl = numberLandScripts()
  out.push(
    ...asKit([...nl.kit, ...nl.shared]),
    ...asNarrator([...nl.narrator, ...nl.shared]),
    ...nl.words.map(text => ({ kind: 'word' as const, text })),
  )
  // The 🎮 GAMES tab, in the guide voice (Kit or the narrator).
  const games = gamesScripts()
  out.push(...asKit(games), ...asNarrator(games))
  for (const level of LEVELS) {
    out.push(...levelLines(level))
    // Any word in the bank can be tapped for help or used as a distractor, so all are allowed.
    level.bank.forEach(w => out.push({ kind: 'word', text: w.say }))
  }
  // The Hebrew quest's lines already name their Hebrew voice (Danit or Itamar).
  return [...out.flatMap(inEachVoice), ...hebrewLines()]
}

/** Single words and made-up words are said by the guide voice too, so each one exists in every voice. */
function inEachVoice(l: QuestLine): QuestLine[] {
  if ((l.kind === 'word' || l.kind === 'alien') && !l.voice) return NARRATOR_VOICES.map(v => ({ ...l, voice: v.id }))
  return [l]
}

let byId: Map<string, QuestLine> | null = null
let publicIds: Set<string> | null = null

export function findQuestLine(id: string): QuestLine | undefined {
  if (!byId) byId = new Map(collectQuestLines().map(l => [lineId(l.kind, l.text, l.voice), l]))
  return byId.get(id)
}

/** True for the few sign-in screen lines that need no account. */
export function isPublicLine(id: string): boolean {
  if (!publicIds) publicIds = new Set(publicLines().map(l => lineId(l.kind, l.text, l.voice)))
  return publicIds.has(id)
}
