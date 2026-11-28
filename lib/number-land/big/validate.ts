// Checks for the big-number towns and the Math Arcade (run by `npm run quest:check`, through validateNumberLand).
// Every question every family can build is built and solved again from its numbers, not just a sample.
import { NUMBER_LEVELS, knownTopicsAt } from '../curriculum.ts'
import { LESSONS } from '../lessons.ts'
import { planNumberLevel } from '../plan.ts'
import type { ChooseStep, NStep } from '../steps.ts'
import { TOPIC_SIGNS, optionKey, type Sign, type Term } from '../terms.ts'
import { BIG_MAX } from '../words.ts'
import { ARCADE_LINES, MAX_TIER, MODE_FAMILIES, TIERS, arcadeScripts, arcadeStep, type ArcadeMode } from './arcade.ts'
import { COINS, FAMILIES, RIDDLE_INTRO, riddleCandidates, type Rand } from './families.ts'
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
  for (const line of arcadeScripts()) speak(line, 'arcade', m => err(m))
  Object.entries(ARCADE_LINES).forEach(([k, line]) => { if (!line.trim()) err(`arcade line ${k} is empty`) })

  return [...new Set(errors)]
}
