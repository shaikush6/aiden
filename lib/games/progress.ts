// 🎮 GAMES progress: best score, stars per level, highest unlocked level and plays for every game,
// plus stickers and today's game. Saved in this browser and merged into his profile in the cloud
// (only ever grows: field-wise max, sticker union). Read it with useSyncExternalStore.

export interface GameStat {
  best: number
  /** Best stars per level, keyed by level number. */
  stars: Record<string, number>
  /** Highest unlocked level. */
  level: number
  plays: number
}

export interface GamesSave {
  v: 1
  stats: Record<string, GameStat>
  /** "bridge:1", "bridge:2", "bridge:3" (bronze, silver, gold). */
  stickers: string[]
  /** Today's game: YYYY-MM-DD and whether its bonus round is done. */
  daily: { day: string; done: boolean }
}

const KEY = 'aiden-games-v1'
const EMPTY: GamesSave = { v: 1, stats: {}, stickers: [], daily: { day: '', done: false } }
const EMPTY_STAT: GameStat = { best: 0, stars: {}, level: 1, plays: 0 }

let current: GamesSave | null = null
const listeners = new Set<() => void>()

const n = (v: unknown, min = 0): number => (typeof v === 'number' && Number.isFinite(v) && v >= min ? Math.floor(v) : min)

export function parseGames(raw: unknown): GamesSave {
  const p = raw as Partial<GamesSave> | null
  if (!p || typeof p !== 'object' || p.v !== 1) return EMPTY
  const stats: Record<string, GameStat> = {}
  for (const [id, s] of Object.entries(p.stats ?? {})) {
    if (!s || typeof s !== 'object') continue
    const stars: Record<string, number> = {}
    for (const [lv, st] of Object.entries((s as GameStat).stars ?? {})) stars[lv] = Math.min(3, n(st))
    stats[id] = { best: n((s as GameStat).best), stars, level: Math.max(1, n((s as GameStat).level, 1)), plays: n((s as GameStat).plays) }
  }
  const stickers = Array.isArray(p.stickers) ? p.stickers.filter((x): x is string => typeof x === 'string') : []
  const d = p.daily as { day?: unknown; done?: unknown } | undefined
  return { v: 1, stats, stickers, daily: { day: typeof d?.day === 'string' ? d.day : '', done: Boolean(d?.done) } }
}

export function mergeGames(a: GamesSave, b: GamesSave): GamesSave {
  const stats: Record<string, GameStat> = { ...a.stats }
  for (const [id, s] of Object.entries(b.stats)) {
    const o = stats[id]
    if (!o) { stats[id] = s; continue }
    const stars: Record<string, number> = { ...o.stars }
    for (const [lv, st] of Object.entries(s.stars)) stars[lv] = Math.max(stars[lv] ?? 0, st)
    stats[id] = { best: Math.max(o.best, s.best), stars, level: Math.max(o.level, s.level), plays: Math.max(o.plays, s.plays) }
  }
  const daily = a.daily.day === b.daily.day
    ? { day: a.daily.day, done: a.daily.done || b.daily.done }
    : a.daily.day > b.daily.day ? a.daily : b.daily
  return { v: 1, stats, stickers: [...new Set([...a.stickers, ...b.stickers])], daily }
}

function load(): GamesSave {
  try {
    const raw = localStorage.getItem(KEY)
    return raw ? parseGames(JSON.parse(raw)) : EMPTY
  } catch {
    return EMPTY
  }
}

export function getGames(): GamesSave {
  if (typeof window === 'undefined') return EMPTY
  if (!current) current = load()
  return current
}

export const getServerGames = (): GamesSave => EMPTY

export function subscribeGames(fn: () => void): () => void {
  listeners.add(fn)
  return () => { listeners.delete(fn) }
}

function commit(next: GamesSave) {
  current = next
  try { localStorage.setItem(KEY, JSON.stringify(next)) } catch { /* private mode: memory only */ }
  listeners.forEach(fn => fn())
}

export const statOf = (save: GamesSave, id: string): GameStat => save.stats[id] ?? EMPTY_STAT

/** Local calendar day, YYYY-MM-DD. */
export function today(): string {
  const d = new Date()
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`
}

export interface RoundOutcome {
  newBest: boolean
  /** Stickers earned by this round (their emoji). */
  newStickers: string[]
  /** A harder level was unlocked by this round. */
  unlocked: number | null
  dailyBonus: boolean
}

/** Save a finished round and work out what it earned. */
export function recordRound(
  game: { id: string; levels: number; stickers: [string, string, string] },
  level: number, score: number, stars: number, isDaily: boolean,
): RoundOutcome {
  const save = getGames()
  const old = statOf(save, game.id)
  const newBest = score > old.best && old.plays > 0
  const starsByLevel = { ...old.stars, [level]: Math.max(old.stars[level] ?? 0, stars) }
  const unlock = stars >= 2 && level === old.level && level < game.levels ? level + 1 : null
  const stat: GameStat = { best: Math.max(old.best, score), stars: starsByLevel, level: Math.max(old.level, unlock ?? 1), plays: old.plays + 1 }
  const want = [`${game.id}:1`]
  if (stars >= 3) want.push(`${game.id}:2`)
  if (stars >= 3 && level === game.levels) want.push(`${game.id}:3`)
  const fresh = want.filter(s => !save.stickers.includes(s))
  const dailyBonus = isDaily && !(save.daily.day === today() && save.daily.done)
  commit({
    ...save,
    stats: { ...save.stats, [game.id]: stat },
    stickers: [...save.stickers, ...fresh],
    daily: dailyBonus ? { day: today(), done: true } : save.daily,
  })
  return { newBest, newStickers: fresh.map(s => game.stickers[Number(s.split(':')[1]) - 1]), unlocked: unlock, dailyBonus }
}

export function replaceGames(raw: unknown) {
  commit(parseGames(raw))
}

export function resetGames() {
  commit(EMPTY)
}

/** Total stars across all games: the best stars of every level, plus one per daily bonus already folded into stats. */
export function totalStars(save: GamesSave): number {
  return Object.values(save.stats).reduce((sum, s) => sum + Object.values(s.stars).reduce((a, b) => a + b, 0), 0)
}
