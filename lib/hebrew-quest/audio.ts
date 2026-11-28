// Playing the Hebrew quest's audio: every line is spoken by the chosen Hebrew voice (Danit or Itamar)
// through the same allowlisted, cached endpoint as the rest of the app.
import { playSequence, withFallback, type ClipSource } from '../audio-player'
import { cachedAudioUrl } from '../speech'
import { timeoutSignal } from '../fetch-timeout'
import { lineId } from '../reading-quest/allowlist.ts'
import { getHeb, type HebVoice } from './progress.ts'

export type HebKind = 'line' | 'word'

export function hebClip(text: string, kind: HebKind = 'line', voice: HebVoice = getHeb().voice): ClipSource {
  const id = lineId(kind, text, voice)
  const load = () => cachedAudioUrl(`q:${id}`, `/__tts-cache/q-${id}`, () => fetch(`/api/tts?id=${id}`, { signal: timeoutSignal(10_000) }))
  return withFallback(load, text)
}

/** Strings are teacher lines; clips (from hebClip) are played as they are. */
export function hebSay(...parts: (string | ClipSource)[]): Promise<boolean> {
  return playSequence(parts.map(p => (typeof p === 'string' ? hebClip(p) : p)))
}

/** A single word or syllable, said slowly and clearly. */
export const hebWord = (text: string): Promise<boolean> => hebSay(hebClip(text, 'word'))

/** Warm the caches for a level's audio in the background (three at a time), in the voice he will hear. */
export async function prefetchHeb(items: { text: string; kind: HebKind }[], concurrency = 3): Promise<void> {
  const queue = [...items]
  const voice = getHeb().voice
  const worker = async () => {
    while (queue.length) {
      const item = queue.shift()!
      const clip = hebClip(item.text, item.kind, voice)
      if (typeof clip !== 'string') await clip().catch(() => null)
    }
  }
  await Promise.all(Array.from({ length: concurrency }, worker))
}
