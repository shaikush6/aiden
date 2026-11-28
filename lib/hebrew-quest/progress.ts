// Hebrew reading quest progress, saved in this browser and merged into his profile in the cloud
// (like the Reading Quest and Block Buddy Land). Read it with useSyncExternalStore.

export type HebVoice = 'danit' | 'itamar'
export const HEB_VOICES: { id: HebVoice; label: string; emoji: string }[] = [
  { id: 'danit', label: 'דָּנִית', emoji: '👩' },
  { id: 'itamar', label: 'אִיתָמָר', emoji: '👨' },
]

export interface HebLevelProgress { stars: number; plays: number }

export interface HebProgress {
  v: 1
  levels: Record<string, HebLevelProgress>
  /** The vowel signs and reading rules he has met. */
  signs: string[]
  wordsRead: number
  celebratedWorlds: string[]
  unlockAll: boolean
  voice: HebVoice
}

const KEY = 'aiden-hebrew-quest-v1'
const EMPTY: HebProgress = { v: 1, levels: {}, signs: [], wordsRead: 0, celebratedWorlds: [], unlockAll: false, voice: 'danit' }

let current: HebProgress | null = null
const listeners = new Set<() => void>()

const strings = (v: unknown): string[] => (Array.isArray(v) ? v.filter((x): x is string => typeof x === 'string') : [])

/** Turn anything (saved text, or data from the cloud) into valid progress. */
export function parseHeb(raw: unknown): HebProgress {
  const p = raw as Partial<HebProgress> | null
  if (!p || typeof p !== 'object' || p.v !== 1) return EMPTY
  const levels: Record<string, HebLevelProgress> = {}
  for (const [id, l] of Object.entries(p.levels ?? {})) {
    if (l && Number.isFinite(l.stars) && Number.isFinite(l.plays)) levels[id] = { stars: l.stars, plays: l.plays }
  }
  return {
    v: 1,
    levels,
    signs: strings(p.signs),
    wordsRead: Math.max(0, Number(p.wordsRead) || 0),
    celebratedWorlds: strings(p.celebratedWorlds),
    unlockAll: Boolean(p.unlockAll),
    voice: p.voice === 'itamar' ? 'itamar' : 'danit',
  }
}

export function mergeHeb(a: HebProgress, b: HebProgress, newer: 'a' | 'b'): HebProgress {
  const levels: Record<string, HebLevelProgress> = { ...a.levels }
  for (const [k, v] of Object.entries(b.levels)) {
    levels[k] = k in levels ? { stars: Math.max(levels[k].stars, v.stars), plays: Math.max(levels[k].plays, v.plays) } : v
  }
  return {
    v: 1,
    levels,
    signs: [...new Set([...a.signs, ...b.signs])],
    wordsRead: Math.max(a.wordsRead, b.wordsRead),
    celebratedWorlds: [...new Set([...a.celebratedWorlds, ...b.celebratedWorlds])],
    unlockAll: a.unlockAll || b.unlockAll,
    voice: newer === 'a' ? a.voice : b.voice,
  }
}

function load(): HebProgress {
  try {
    const raw = localStorage.getItem(KEY)
    return raw ? parseHeb(JSON.parse(raw)) : EMPTY
  } catch {
    return EMPTY
  }
}

export function getHeb(): HebProgress {
  if (typeof window === 'undefined') return EMPTY
  if (!current) current = load()
  return current
}

export const getServerHeb = (): HebProgress => EMPTY

export function subscribeHeb(fn: () => void): () => void {
  listeners.add(fn)
  return () => { listeners.delete(fn) }
}

function commit(next: HebProgress) {
  current = next
  try { localStorage.setItem(KEY, JSON.stringify(next)) } catch { /* private mode: memory only */ }
  listeners.forEach(fn => fn())
}

export function recordHebLevel(levelId: string, stars: number, wordsRead: number, signs: string[]) {
  const p = getHeb()
  const prev = p.levels[levelId]
  commit({
    ...p,
    levels: { ...p.levels, [levelId]: { stars: Math.max(prev?.stars ?? 0, stars), plays: (prev?.plays ?? 0) + 1 } },
    signs: [...new Set([...p.signs, ...signs])],
    wordsRead: p.wordsRead + wordsRead,
  })
}

/** Mark a sign as met as soon as its lesson ends (the sign shelf fills up live). */
export function meetHebSign(sign: string) {
  const p = getHeb()
  if (!p.signs.includes(sign)) commit({ ...p, signs: [...p.signs, sign] })
}

export function setHebVoice(voice: HebVoice) {
  commit({ ...getHeb(), voice })
}

export function markHebWorldCelebrated(id: string) {
  const p = getHeb()
  if (!p.celebratedWorlds.includes(id)) commit({ ...p, celebratedWorlds: [...p.celebratedWorlds, id] })
}

export function setHebUnlockAll(v: boolean) {
  commit({ ...getHeb(), unlockAll: v })
}

export function replaceHeb(raw: unknown) {
  commit(parseHeb(raw))
}

export function resetHeb() {
  commit({ ...EMPTY, voice: getHeb().voice })
}
