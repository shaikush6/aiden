// Checks for Brain Quiz (wired into npm run quest:check): every question, hand-written or generated, has
// exactly one right answer among distinct options; every sum drawn in a picture really adds up to that answer;
// and every sentence the quiz can speak is a registered line with no digits or script markers.
import { checkScript } from '../../reading-quest/script.ts'
import { EXTRA, LINES } from '../lines/quiz.ts'
import { QUESTIONS, type QuizQuestion, type Tile, type Visual } from './data.ts'
import { generate, hasGenerator, type Tier } from './gen.ts'
import { newRound, nextQuestion, record, ROUND_LENGTH } from './round.ts'
import { CATS, REAL_CATS } from './things.ts'

/** Same as the shell's seededRandom: a stable generator so the checks are repeatable. */
function seeded(seed: number): () => number {
  let s = seed >>> 0 || 1
  return () => {
    s = (s * 1664525 + 1013904223) >>> 0
    return s / 2 ** 32
  }
}

const OPS = new Set(['+', '−', '×'])

/**
 * The value of x that makes a row like "3 + ? = 7" (or "⭐ + ⭐ = 8") true, tested against one candidate.
 * Returns null when the row cannot be read as a sum.
 */
function rowHolds(row: Tile[], unknown: string, given: Record<string, number>, x: number): boolean | null {
  const eq = row.indexOf('=')
  if (eq < 0) return null
  const side = (tiles: Tile[]): number | null => {
    let total = 0, sign = 1, expectValue = true
    for (const t of tiles) {
      if (typeof t === 'string' && OPS.has(t)) {
        if (expectValue) return null
        if (t === '×') return null
        sign = t === '+' ? 1 : -1
        expectValue = true
        continue
      }
      if (!expectValue) return null
      let v: number
      if (typeof t !== 'string') v = (t.n ?? 1) - (t.gone ?? 0)
      else if (t === unknown) v = x
      else if (t in given) v = given[t]
      else if (/^\d+$/.test(t)) v = Number(t)
      else return null
      total += sign * v
      expectValue = false
    }
    return expectValue ? null : total
  }
  const l = side(row.slice(0, eq)), r = side(row.slice(eq + 1))
  if (l === null || r === null) return null
  return l === r
}

function checkSum(q: QuizQuestion, v: Visual, at: (m: string) => void) {
  const unknown = v.unknown ?? '?'
  const sumRows = v.rows.filter(r => r.includes('=') && r.includes(unknown))
  if (!sumRows.length) {
    if (v.unknown) at(`unknown ${v.unknown} is not in any sum`)
    return
  }
  if (q.options.some(o => o.num === undefined)) { at('a sum question needs number answers'); return }
  for (const r of sumRows) {
    const holds = q.options.map(o => rowHolds(r, unknown, v.given ?? {}, o.num!))
    if (holds.some(h => h === null)) { at(`cannot read the sum ${r.map(t => (typeof t === 'string' ? t : t.e)).join(' ')}`); continue }
    const right = holds.flatMap((h, i) => (h ? [i] : []))
    if (right.length !== 1 || right[0] !== q.answer) at(`the sum is true for options [${right.join(', ')}], answer is ${q.answer}`)
  }
}

function checkQuestion(q: QuizQuestion, spoken: Set<string>, problems: string[]) {
  const at = (m: string) => problems.push(`quiz ${q.id}: ${m}`)
  if (!spoken.has(q.say)) at(`question is not a registered line: "${q.say}"`)
  if (q.options.length < 2 || q.options.length > 4) at(`${q.options.length} options`)
  if (!Number.isInteger(q.answer) || q.answer < 0 || q.answer >= q.options.length) at(`answer ${q.answer} is not an option`)
  const shown = q.options.map(o => `${o.pic ?? ''}|${o.text ?? ''}`)
  if (new Set(shown).size !== shown.length) at('two options look the same')
  const said = q.options.map(o => o.say)
  if (new Set(said).size !== said.length) at('two options sound the same')
  for (const o of q.options) {
    if (!o.text && !o.pic) at('an option shows nothing')
    if (o.num !== undefined) {
      if (!Number.isInteger(o.num) || o.num < 0 || o.num > 100) at(`number ${o.num} has no allowlisted word`)
      if (o.text !== String(o.num)) at(`number option shows "${o.text}"`)
    } else if (!spoken.has(o.say)) at(`option is not a registered line: "${o.say}"`)
  }
  if (q.visual) checkSum(q, q.visual, at)
  const blanks = q.visual?.rows.flat().filter(t => t === '?').length ?? 0
  if (q.visual?.count && q.visual.rows.flat().length !== 1) at('a counting picture has one group')
  if (blanks > 2) at('too many gaps')
}

export function validateQuiz(): string[] {
  const problems: string[] = []
  const lines = [...Object.values(LINES), ...EXTRA]
  const spoken = new Set(lines)

  // Lines: speakable as they are.
  for (const l of lines) {
    if (!l.trim()) problems.push('quiz: empty line')
    if (/\d/.test(l)) problems.push(`quiz line has a digit: "${l}"`)
    if (/[/[\]]/.test(l)) problems.push(`quiz line has a script marker: "${l}"`)
    checkScript(l).forEach(p => problems.push(`quiz line "${l}": ${p}`))
  }
  for (const c of CATS) if (!spoken.has(c.say)) problems.push(`quiz category ${c.id}: name is not a line`)

  // Hand-written questions.
  const ids = new Set<string>()
  for (const q of QUESTIONS) {
    if (ids.has(q.id)) problems.push(`quiz ${q.id}: duplicate id`)
    ids.add(q.id)
    if (q.tier !== 1 && q.tier !== 2) problems.push(`quiz ${q.id}: hand-written questions are tier 1 or 2`)
    checkQuestion(q, spoken, problems)
  }
  for (const cat of REAL_CATS) {
    for (const tier of [1, 2] as const) {
      const n = QUESTIONS.filter(q => q.cat === cat && q.tier === tier).length
      if (n < ROUND_LENGTH && !hasGenerator(cat)) problems.push(`quiz ${cat}: only ${n} tier ${tier} questions`)
    }
  }

  // Generated questions: many seeds per category and tier.
  for (const cat of REAL_CATS) {
    if (!hasGenerator(cat)) continue
    for (const tier of [1, 2, 3] as Tier[]) {
      const rng = seeded(cat.length * 1000 + tier)
      const seen = new Set<string>()
      for (let i = 0; i < 400; i++) {
        const q = generate(cat, tier, rng)!
        if (q.tier !== tier || q.cat !== cat) problems.push(`quiz ${q.id}: wrong tier or category`)
        const before = problems.length
        checkQuestion(q, spoken, problems)
        if (problems.length > before + 20) return problems
        seen.add(q.id)
      }
      if (seen.size < 15) problems.push(`quiz ${cat} tier ${tier}: only ${seen.size} different generated questions`)
    }
  }

  // Whole rounds: five different questions for every pick and level, whatever the answers.
  for (const c of CATS) {
    for (const level of [1, 2, 3]) {
      for (let seed = 1; seed <= 25; seed++) {
        const rng = seeded(seed * 31 + level)
        let st = newRound(level, c.id)
        const keys = new Set<string>()
        for (let i = 0; i < ROUND_LENGTH; i++) {
          const a = nextQuestion(st, rng)
          if (keys.has(a.q.id)) problems.push(`quiz round ${c.id} level ${level} seed ${seed}: ${a.q.id} asked twice`)
          keys.add(a.q.id)
          if (a.options[a.answer] !== a.q.options[a.q.answer]) problems.push(`quiz ${a.q.id}: answer lost in the shuffle`)
          if (c.id !== 'mix' && a.q.cat !== c.id) problems.push(`quiz round ${c.id}: asked a ${a.q.cat} question`)
          st = record(st, a, (['first', 'retry', 'shown'] as const)[Math.floor(rng() * 3)])
        }
      }
    }
  }
  return problems
}
