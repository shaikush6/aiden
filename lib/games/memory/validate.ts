// Checks for Space Memory (to be wired into `npm run quest:check`). Deals thousands of boards at every level
// and checks that every card has exactly one partner, nothing that is not a pair looks alike, the maths is
// right, every picture has a spoken name, and the star rule is fair to a player with a perfect memory.
import { EXTRA, EXTRA_BY_KEY, LINES } from '../lines/memory.ts'
import { LEVELS, PICTURES, READABLE, deal, faceKey, starsFor, type Card, type Rand } from './deck.ts'

function seeded(seed: number): Rand {
  let s = seed >>> 0 || 1
  return () => {
    s = (s * 1664525 + 1013904223) >>> 0
    return s / 2 ** 32
  }
}

function lineProblems(text: string, where: string): string[] {
  const out: string[] = []
  if (/\d/.test(text)) out.push(`${where}: digits in a spoken line ("${text}")`)
  if (/[/[\]]/.test(text)) out.push(`${where}: "/" or "[" in a spoken line ("${text}")`)
  if (/\b(says?)\s+[a-z]+\b/i.test(text)) out.push(`${where}: "say X" in a spoken line ("${text}")`)
  if (!text.trim()) out.push(`${where}: empty line`)
  return out
}

/** Turns a player with a perfect memory needs: flip an unknown card, take its partner if seen, else guess. */
export function perfectMemoryTurns(cards: Card[], rng: Rand): number {
  const seen = new Map<string, number[]>()
  const gone = new Set<number>()
  const unseen = cards.map(c => c.id)
  const take = () => unseen.splice(Math.floor(rng() * unseen.length), 1)[0]
  const remember = (id: number) => {
    const list = seen.get(cards[id].pair) ?? []
    if (!list.includes(id)) list.push(id)
    seen.set(cards[id].pair, list)
  }
  let turns = 0
  while (gone.size < cards.length) {
    turns++
    // A pair already known: take it.
    const known = [...seen.values()].find(l => l.length === 2 && !gone.has(l[0]))
    if (known) { known.forEach(i => gone.add(i)); continue }
    const a = take()
    remember(a)
    const partner = seen.get(cards[a].pair)!.find(i => i !== a)
    if (partner !== undefined) { gone.add(a); gone.add(partner); continue }
    const b = take()
    remember(b)
    if (cards[b].pair === cards[a].pair) { gone.add(a); gone.add(b) }
  }
  return turns
}

export function validateMemory(): string[] {
  const problems: string[] = []
  const add = (p: string) => { if (problems.length < 60) problems.push(p) }

  Object.entries(LINES).forEach(([k, v]) => lineProblems(v, `memory line ${k}`).forEach(add))
  EXTRA.forEach((v, i) => lineProblems(v, `memory extra ${i}`).forEach(add))
  for (const p of PICTURES) if (!EXTRA_BY_KEY[p.key]) add(`memory: no spoken name for ${p.key}`)
  if (new Set(PICTURES.map(p => p.emoji)).size !== PICTURES.length) add('memory: two pictures share an emoji')
  for (const w of READABLE) if (!PICTURES.some(p => p.key === w)) add(`memory: readable word ${w} has no picture`)
  if (LEVELS.length !== 5) add(`memory: ${LEVELS.length} levels, the registry says 5`)

  const rng = seeded(4242)
  LEVELS.forEach((def, li) => {
    const level = li + 1
    if (def.cols * def.rows !== def.pairs * 2) add(`memory L${level}: grid ${def.cols}x${def.rows} does not hold ${def.pairs} pairs`)
    if (def.cols < def.rows) add(`memory L${level}: landscape grid should be wider than tall`)
    const turnsList: number[] = []
    for (let i = 0; i < 1500; i++) {
      const at = `memory L${level} deal ${i}`
      const cards = deal(level, rng)
      if (cards.length !== def.pairs * 2) { add(`${at}: ${cards.length} cards`); continue }
      if (cards.some((c, k) => c.id !== k)) add(`${at}: card ids are not 0..n`)
      const byPair = new Map<string, Card[]>()
      cards.forEach(c => byPair.set(c.pair, [...(byPair.get(c.pair) ?? []), c]))
      if (byPair.size !== def.pairs) add(`${at}: ${byPair.size} pairs, expected ${def.pairs}`)
      for (const [pair, cs] of byPair) if (cs.length !== 2) add(`${at}: pair ${pair} has ${cs.length} cards`)
      // Cards that look the same must be partners.
      const looks = new Map<string, string>()
      for (const c of cards) {
        const k = faceKey(c.face)
        const owner = looks.get(k)
        if (owner && owner !== c.pair) add(`${at}: ${k} appears in two different pairs`)
        looks.set(k, c.pair)
      }
      // Number values are all different, and right.
      const values = new Map<number, string>()
      for (const c of cards) {
        const f = c.face
        if (f.kind === 'picture' || f.kind === 'word') {
          if (!c.picture || !EXTRA_BY_KEY[c.picture]) add(`${at}: card without a spoken name`)
          if (f.kind === 'word' && !READABLE.includes(f.text)) add(`${at}: word ${f.text} is not a readable word`)
          if (f.kind === 'word' && def.mode !== 'words' && def.mode !== 'mixed') add(`${at}: word card at a picture level`)
          continue
        }
        if (def.mode !== 'numbers' && def.mode !== 'mixed') add(`${at}: number card at a picture level`)
        const v = f.kind === 'sum' ? f.a + f.b : f.n
        if (v !== c.value) add(`${at}: ${faceKey(f)} is ${v}, card says ${c.value}`)
        if (f.kind === 'dots' && (f.n < 1 || f.n > 10)) add(`${at}: ${f.n} dots`)
        if (f.kind === 'sum' && (f.a > 10 || f.b > 10 || f.a < 1 || f.b < 1)) add(`${at}: sum ${f.a}+${f.b} has a part above ten`)
        if (v > 20) add(`${at}: number ${v} above twenty`)
        const owner = values.get(v)
        if (owner && owner !== c.pair) add(`${at}: value ${v} in two pairs`)
        values.set(v, c.pair)
      }
      // In the mixed level, a picture is used by one pair only.
      const picPairs = new Map<string, string>()
      for (const c of cards) {
        if (!c.picture) continue
        const owner = picPairs.get(c.picture)
        if (owner && owner !== c.pair) add(`${at}: picture ${c.picture} used by two pairs`)
        picPairs.set(c.picture, c.pair)
      }
      turnsList.push(perfectMemoryTurns(cards, rng))
    }
    // A perfect memory should usually earn 3 stars and nearly always at least 2.
    const st = turnsList.map(t => starsFor(t, def.pairs))
    const three = st.filter(s => s === 3).length / st.length
    const twoPlus = st.filter(s => s >= 2).length / st.length
    if (three < 0.5) add(`memory L${level}: a perfect memory gets 3 stars only ${(three * 100).toFixed(0)}% of the time`)
    if (twoPlus < 0.95) add(`memory L${level}: a perfect memory gets 2+ stars only ${(twoPlus * 100).toFixed(0)}% of the time`)
    if (starsFor(def.pairs, def.pairs) !== 3) add(`memory L${level}: a perfect game is not 3 stars`)
    if (starsFor(def.pairs * 20, def.pairs) !== 1) add(`memory L${level}: a long game is not 1 star`)
  })
  return problems
}
