// Checks for the 🎮 GAMES tab (run by `npm run quest:check`): the registry, every game's spoken lines,
// the save format, and each game's own checker.
import { collectQuestLines, lineId } from '../reading-quest/allowlist.ts'
import { NARRATOR_VOICES } from '../reading-quest/narration.ts'
import { checkScript, spokenFragments } from '../reading-quest/script.ts'
import { GAMES } from './registry.ts'
import { SHARED, gamesScripts } from './lines.ts'
import { mergeGames, parseGames, type GamesSave } from './progress.ts'

export function validateGames(gameCheckers: Record<string, () => string[]> = {}): string[] {
  const errors: string[] = []
  const err = (m: string) => errors.push(`games: ${m}`)

  // ----- registry -----
  const ids = new Set<string>()
  for (const g of GAMES) {
    if (ids.has(g.id)) err(`duplicate game id ${g.id}`)
    ids.add(g.id)
    if (g.levels < 1 || g.levels > 6) err(`${g.id}: ${g.levels} levels (1 to 6 allowed)`)
    if (g.stickers.length !== 3 || new Set(g.stickers).size !== 3) err(`${g.id}: needs three different stickers`)
    if (!g.pitch) err(`${g.id}: no pitch`)
  }

  // ----- spoken lines: plain words, and allowlisted in every guide voice (Kit and narrator) -----
  const approved = new Set(collectQuestLines().map(l => lineId(l.kind, l.text, l.voice)))
  const scripts = gamesScripts()
  for (const g of GAMES) if (!scripts.includes(g.pitch)) err(`${g.id}: pitch is not a registered line`)
  Object.values(SHARED).forEach(l => { if (!scripts.includes(l)) err(`shared line missing: ${l}`) })
  for (const line of scripts) {
    if (/\d/.test(line)) err(`spoken line has a digit: "${line}"`)
    if (/[[\]/]/.test(line)) err(`spoken line has a bracket or slash: "${line}"`)
    checkScript(line).forEach(p => err(`line "${line.slice(0, 40)}": ${p}`))
    for (const frag of spokenFragments(line)) {
      for (const v of NARRATOR_VOICES) {
        if (!approved.has(lineId('line', frag, v.id))) err(`not allowlisted (Kit, ${v.id}): "${frag}"`)
        if (!approved.has(lineId('narration', frag, v.id))) err(`not allowlisted (narrator, ${v.id}): "${frag}"`)
      }
    }
  }

  // ----- save format: parse is safe, merge only grows -----
  const a: GamesSave = { v: 1, stats: { bridge: { best: 5, stars: { 1: 2 }, level: 2, plays: 3 } }, stickers: ['bridge:1'], daily: { day: '2026-11-30', done: false } }
  const b: GamesSave = { v: 1, stats: { bridge: { best: 3, stars: { 1: 3, 2: 1 }, level: 3, plays: 1 }, robo: { best: 9, stars: { 1: 1 }, level: 1, plays: 1 } }, stickers: ['bridge:2'], daily: { day: '2026-11-30', done: true } }
  const m = mergeGames(a, b)
  if (m.stats.bridge.best !== 5 || m.stats.bridge.stars['1'] !== 3 || m.stats.bridge.level !== 3 || m.stats.bridge.plays !== 3 || !m.stats.robo) err('merge lost progress')
  if (m.stickers.length !== 2 || !m.daily.done) err('merge lost stickers or the daily bonus')
  const junk = parseGames({ v: 1, stats: { x: { best: 'lots', stars: { 1: 9 }, level: -2 } }, stickers: [3, 'a:1'], daily: 5 })
  if (junk.stats.x.best !== 0 || junk.stats.x.stars['1'] !== 3 || junk.stats.x.level !== 1 || junk.stickers.length !== 1) err('parse does not clean bad data')

  // ----- each game's own checker -----
  for (const [id, check] of Object.entries(gameCheckers)) {
    try { check().forEach(p => err(`${id}: ${p}`)) } catch (e) { err(`${id}: checker crashed: ${String((e as Error).message)}`) }
  }
  return [...new Set(errors)]
}
