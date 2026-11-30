// Checks for the big-number towns and the Math Arcade (run by `npm run quest:check`, through validateNumberLand).
// Every question every family can build is built and solved again from its numbers, not just a sample.
import { NUMBER_LEVELS, knownTopicsAt } from '../curriculum.ts'
import { LESSONS } from '../lessons.ts'
import { planNumberLevel } from '../plan.ts'
import type { ChooseStep, NStep } from '../steps.ts'
import { TOPIC_SIGNS, optionKey, type Sign, type Term } from '../terms.ts'
import { BIG_MAX } from '../words.ts'
import { ARCADE_LINES, MAX_TIER, MODE_FAMILIES, TIERS, arcadeScripts, arcadeStep, type ArcadeMode } from './arcade.ts'
import { CHART_DIRS, COINS, FAMILIES, FRUIT_PAIRS, ODD_RULES, RIDDLE_INTRO, digitRiddleAnswer, hasRule, pyramidRows, riddleCandidates, standOuts, triangleCells, type Rand } from './families.ts'
import { FAMILY_IDS, isFamilyId, type FamilyId } from './ids.ts'
import { TEASERS, teaserSum } from './teasers.ts'

type ScriptOk = (script: string, what: string, at: (m: string) => void) => void

/** A repeatable random function, so a failure can be reproduced. */
function seeded(seed: number): Rand {
  let s = seed >>> 0
  return () => {
    s = (s * 1664525 + 1013904223) >>> 0
    return s / 2 ** 32
  }
}

const value = (t: Term | undefined): number | null => (t && (t.t === 'num' || t.t === 'buddy') ? t.n : null)
const signOf = (t: Term | undefined): Sign | null => (t && t.t === 'sign' ? t.s : null)

/** Every term, including the ones inside a balance scale. */
const flat = (terms: Term[]): Term[] => terms.flatMap(t => (t.t === 'scale' ? [t, ...flat(t.left), ...flat(t.right)] : [t]))

function arithmetic(a: number, s: Sign, b: number): number | null {
  switch (s) {
    case '+': return a + b
    case '−': return a - b
    case '×': return a * b
    case '÷': return b === 0 ? null : a / b
    default: return null
  }
}

export function validateBig(scriptOk: ScriptOk): string[] {
  const errors: string[] = []
  const err = (m: string) => errors.push(`number-land big: ${m}`)
  const checkedLines = new Set<string>()
  const speak = (line: string, what: string, at: (m: string) => void) => {
    if (checkedLines.has(line)) return
    checkedLines.add(line)
    if (/\d/.test(line)) at(`${what}: spoken line has a digit: "${line}"`)
    scriptOk(line, what, at)
  }

  /** Everything that must hold for any big question, wherever it comes from. */
  const checkStep = (s: ChooseStep, at: (m: string) => void) => {
    const id = s.family
    const what = `${id} [${s.params?.join(',')}]`
    if (!id || !isFamilyId(id) || !s.params) { at(`${what}: no family or numbers`); return }
    const fam = FAMILIES[id]
    if (s.topic !== fam.topic) at(`${what}: topic ${s.topic}, expected ${fam.topic}`)
    if (!LESSONS[s.topic]) at(`${what}: no lesson for ${s.topic}`)
    if (s.options.length < 2 || s.options.length > 4) at(`${what}: ${s.options.length} choices`)
    const keys = s.options.map(optionKey)
    if (new Set(keys).size !== keys.length) at(`${what}: repeated choices`)
    if (s.answer < 0 || s.answer >= s.options.length) { at(`${what}: no right answer`); return }
    const want = optionKey(fam.solve(s.params))
    if (keys[s.answer] !== want) at(`${what}: the right card is ${keys[s.answer]}, but the answer is ${want}`)
    if (keys.filter(k => k === want).length !== 1) at(`${what}: the answer appears ${keys.filter(k => k === want).length} times`)

    for (const t of flat([...s.prompt, ...s.solved, ...(s.hint ?? [])])) {
      if ((t.t === 'num' || t.t === 'buddy' || t.t === 'tens') && (t.n < 0 || t.n > BIG_MAX)) at(`${what}: shows ${t.n}`)
      if (t.t === 'tens' && t.n < 1) at(`${what}: tens picture of ${t.n}`)
      if (t.t === 'groups' && (t.groups < 1 || t.each < 1 || t.groups * t.each > 40)) at(`${what}: groups ${t.groups}×${t.each}`)
      if (t.t === 'coin' && !(COINS as readonly number[]).includes(t.v)) at(`${what}: a ${t.v} coin`)
      if (t.t === 'clock' && (t.h < 1 || t.h > 12 || (t.m !== 0 && t.m !== 30))) at(`${what}: clock ${t.h}:${t.m}`)
    }
    s.options.forEach(o => { if ((o.t === 'num' || o.t === 'buddy') && (o.n < 0 || o.n > BIG_MAX || !Number.isInteger(o.n))) at(`${what}: card ${o.n}`) })
    if (flat(s.prompt).filter(t => t.t === 'blank').length > 1) at(`${what}: two blanks`)
    if (flat(s.solved).some(t => t.t === 'blank')) at(`${what}: the solved picture still has a blank`)

    // The blank fills with the right card.
    const blank = s.prompt.findIndex(t => t.t === 'blank')
    const right = s.options[s.answer]
    if (blank >= 0) {
      const filled = s.solved[blank]
      const have = right.t === 'sign' ? signOf(filled) : value(filled)
      const need = right.t === 'sign' ? right.s : right.t === 'num' ? right.n : null
      if (have === null || have !== need) at(`${what}: the right card does not fill the blank`)
    }

    // Number sentences in the solved picture add up: a ? b = c, and a + b = c + d on a scale.
    const sentence = (terms: Term[]) => {
      if (terms.length === 5 && signOf(terms[3]) === '=') {
        const [a, op, b, c] = [value(terms[0]), signOf(terms[1]), value(terms[2]), value(terms[4])]
        if (a !== null && op && b !== null && c !== null && arithmetic(a, op, b) !== c) at(`${what}: ${a} ${op} ${b} is not ${c}`)
      }
    }
    sentence(s.solved)
    for (const t of s.solved) {
      if (t.t !== 'scale') continue
      const side = (ts: Term[]) => (ts.length === 3 ? arithmetic(value(ts[0]) ?? NaN, signOf(ts[1]) ?? '=', value(ts[2]) ?? NaN) : value(ts[0]))
      if (side(t.left) !== side(t.right)) at(`${what}: the scale does not balance`)
    }

    // Family-specific proofs.
    if (id === 'bigRiddle') {
      const [n, x, y] = s.params
      const c = riddleCandidates(x, y, Math.floor(n / 10), n % 2)
      if (c.length !== 1 || c[0] !== n) at(`${what}: riddle fits ${c.join(',')}, not only ${n}`)
      if (s.say[0] !== RIDDLE_INTRO) at(`${what}: riddle has no intro`)
    }
    if (id === 'teaser') {
      const tz = TEASERS[s.params[0]]
      if (teaserSum(tz.sum) !== tz.answer) at(`${what}: teaser sum is ${teaserSum(tz.sum)}, not ${tz.answer}`)
    }
    if (id === 'coins' && s.params.some(v => !(COINS as readonly number[]).includes(v))) at(`${what}: not a coin`)
    if (id === 'chart') {
      const [c, d] = s.params
      const t = s.prompt[0]
      if (t?.t !== 'chart' || t.center !== c || t.ask !== CHART_DIRS[d]) at(`${what}: chart picture does not match`)
      if (c % 10 < 2 || c + 11 > 100 || c - 11 < 1) at(`${what}: chart window runs off the chart`)
    }
    if (id === 'digitRiddle') {
      const [t, rel, k] = s.params
      const n = digitRiddleAnswer(t, rel, k)
      const fits = s.options.filter(o => o.t === 'num' && Math.floor(o.n / 10) === t && digitRiddleAnswer(t, rel, k) === o.n)
      if (n === null || fits.length !== 1) at(`${what}: digit riddle has ${fits.length} fitting cards`)
    }
    if (id === 'oddOneOut') {
      const nums = s.options.flatMap(o => (o.t === 'num' ? [o.n] : []))
      const so = standOuts(nums)
      const right = s.options[s.answer]
      if (so.size !== 1 || right.t !== 'num' || !so.has(right.n)) at(`${what}: odd one out is not unique (${[...so]})`)
      const rule = ODD_RULES[s.params[0]]
      if (right.t === 'num' && nums.filter(n => hasRule(rule, n)).length !== 3) at(`${what}: three numbers should follow the ${rule} rule`)
    }
    if (id === 'fruits') {
      const [a, b, p] = s.params
      if (!FRUIT_PAIRS[p] || a === b) at(`${what}: bad fruit code`)
      const nums = s.solved.flatMap(t => (t.t === 'num' ? [t.n] : []))
      if (nums.join() !== [2 * a, a + b, b].join()) at(`${what}: fruit code does not add up (${nums})`)
    }
    if (id === 'pyramid') {
      const solved = s.solved[0]
      if (solved?.t !== 'pyramid') at(`${what}: no pyramid`)
      else {
        const r = solved.rows as number[][]
        const ok = r[0][0] === r[1][0] + r[1][1] && r[1][0] === r[2][0] + r[2][1] && r[1][1] === r[2][1] + r[2][2]
        if (!ok) at(`${what}: pyramid bricks do not add up`)
        const want = pyramidRows(s.params[0], s.params[1], s.params[2]).flat()
        if (r.flat().join() !== want.join()) at(`${what}: pyramid is not the one asked for`)
        const blanks = (s.prompt[0] as { rows: (number | null)[][] }).rows.flat().filter(v => v === null).length
        if (blanks !== 1) at(`${what}: pyramid has ${blanks} empty bricks`)
      }
    }
    if (id === 'triangle') {
      const [A, B, C, S] = s.params
      const cells = triangleCells(A, B, C, S)
      const t = s.solved[0]
      if (!cells || t?.t !== 'triangle') at(`${what}: no triangle`)
      else {
        const v = t.cells as number[]
        const sides = [v[0] + v[1] + v[2], v[2] + v[3] + v[4], v[4] + v[5] + v[0]]
        if (sides.some(x => x !== S) || t.sum !== S) at(`${what}: triangle sides are ${sides}, not ${S}`)
        if (new Set(v).size !== 6) at(`${what}: triangle repeats a number`)
      }
    }

    s.say.forEach(line => speak(line, what, at))
    speak(s.told, `${what} (told)`, at)
  }

  // ----- every question every family can build -----
  for (const id of FAMILY_IDS) {
    const fam = FAMILIES[id]
    if (fam.id !== id) err(`family ${id} is named ${fam.id}`)
    const all = fam.params()
    if (!all.length) err(`family ${id} has nothing to ask`)
    const seen = new Set<string>()
    all.forEach((p, i) => {
      const key = p.join(',')
      if (seen.has(key)) err(`family ${id} lists [${key}] twice`)
      seen.add(key)
      for (const seed of [i + 1, i + 7919]) {
        const s = fam.make(p, seeded(seed))
        if (s.params?.join(',') !== key) err(`family ${id} built [${s.params}] from [${key}]`)
        checkStep(s, m => err(m))
      }
    })
  }

  // ----- the big-number levels -----
  NUMBER_LEVELS.forEach((level, index) => {
    const at = (m: string) => err(`${level.id}: ${m}`)
    const families = level.plan.filter(isFamilyId)
    if (!level.big) {
      if (families.length) at('a first-towns level uses big-number questions')
      return
    }
    if (families.length !== level.plan.length) at('a big-number level uses a first-towns activity')
    const topics = knownTopicsAt(index)
    const signs = new Set<Sign>([...topics].flatMap(t => TOPIC_SIGNS[t] ?? []))
    families.forEach(f => { if (!topics.has(FAMILIES[f].topic)) at(`"${f}" needs the "${FAMILIES[f].topic}" lesson first`) })
    for (let run = 0; run < 40; run++) {
      const steps: NStep[] = planNumberLevel(level, [], seeded(run * 131 + index))
      if (steps.length !== level.learn.length + level.plan.length) at(`plan has ${steps.length} steps`)
      const asked = new Set<string>()
      for (const s of steps) {
        if (s.kind === 'learn') continue
        if (s.kind !== 'choose') { at(`plan has a ${s.kind} step`); continue }
        const k = `${s.family}:${s.params?.join(',')}`
        if (asked.has(k) && FAMILIES[s.family as FamilyId].params().length > 12) at(`asks ${k} twice in one play`)
        asked.add(k)
        flat([...s.prompt, ...s.solved]).forEach(t => { if (t.t === 'sign' && !signs.has(t.s)) at(`shows "${t.s}" before it is taught`) })
        s.options.forEach(o => { if (o.t === 'sign' && !signs.has(o.s)) at(`offers "${o.s}" before it is taught`) })
      }
    }
  })

  // ----- the Math Arcade -----
  const tiered = new Set(TIERS.flat())
  FAMILY_IDS.forEach(id => { if (!tiered.has(id)) err(`arcade: family ${id} is in no Mix It Up tier`) })
  const modes: ArcadeMode[] = ['mix', 'riddles', 'puzzles', 'speed']
  for (const mode of modes) {
    for (let tier = 1; tier <= MAX_TIER; tier++) {
      const rand = seeded(tier * 97 + mode.length)
      const used = new Set<string>()
      const allowed = mode === 'mix' ? new Set(TIERS.slice(0, tier).flat()) : new Set(MODE_FAMILIES[mode])
      for (let i = 0; i < 150; i++) {
        const s = arcadeStep(mode, tier, rand, used)
        if (!allowed.has(s.family as FamilyId)) err(`arcade ${mode} tier ${tier}: asked ${s.family}`)
        checkStep(s, m => err(`arcade ${mode}: ${m}`))
      }
    }
  }
  // Each section has its own kind of exercise: the Arcade's Riddles and Puzzles appear in no town,
  // and "what comes next" style sequences live in one town only.
  const inTowns = new Set(NUMBER_LEVELS.flatMap(l => l.plan))
  for (const f of [...MODE_FAMILIES.riddles, ...MODE_FAMILIES.puzzles]) if (inTowns.has(f)) err(`arcade: "${f}" also appears in a town`)
  const riddleOverlap = MODE_FAMILIES.riddles.filter(f => MODE_FAMILIES.puzzles.includes(f))
  if (riddleOverlap.length) err(`arcade: Riddles and Puzzles share ${riddleOverlap}`)
  const sequenceTowns = new Set(NUMBER_LEVELS.filter(l => l.plan.some(t => t === 'next' || t === 'skip' || t === 'pattern')).map(l => l.town))
  if (sequenceTowns.size > 2) err(`"what comes next" sequences appear in ${sequenceTowns.size} towns`)
  // A pattern with the same step of 2, 5 or 10 every time is skip counting, which Teen Tower already teaches.
  for (const p of FAMILIES.pattern.params()) {
    const seq = FAMILIES.pattern.make(p, () => 0.5).solved.flatMap(t => (t.t === 'num' ? [t.n] : []))
    const steps = seq.slice(1).map((n, i) => n - seq[i])
    if (steps.every(d => d === steps[0]) && [2, 5, 10].includes(steps[0])) err(`pattern ${seq} repeats Teen Tower skip counting`)
  }

  for (const line of arcadeScripts()) speak(line, 'arcade', m => err(m))
  Object.entries(ARCADE_LINES).forEach(([k, line]) => { if (!line.trim()) err(`arcade line ${k} is empty`) })

  return [...new Set(errors)]
}
