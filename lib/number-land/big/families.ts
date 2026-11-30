// The big-number questions: numbers to 100, fast sums to 20, two-digit sums, times and sharing,
// puzzles, brain teasers, money, clocks and shapes.
//
// Each "family" lists every set of numbers it can ask about (`params`), builds a question from one set
// (`make`), and works out the right answer on its own (`solve`). What is spoken depends only on the
// numbers, never on the shuffle, so the voice allowlist can hold every line ahead of time
// (see bigScripts) and the checker can prove every question in every family.
import type { ChooseStep } from '../steps.ts'
import type { Option, ShapeName, Sign, Term, Topic } from '../terms.ts'
import { SHAPES, SHAPE_SIDES } from '../terms.ts'
import { BIG_MAX, cap, numberName } from '../words.ts'
import * as sp from '../speech.ts'
import { TEASERS } from './teasers.ts'
import type { FamilyId } from './ids.ts'

export type Rand = () => number

const W = numberName
const C = (n: number): string => cap(numberName(n))

// ---------- little helpers ----------

const num = (n: number, fx?: 'glow'): Term => ({ t: 'num', n, fx })
const sign = (s: Sign): Term => ({ t: 'sign', s })
const text = (t: string): Term => ({ t: 'text', text: t })
const tens = (n: number): Term => ({ t: 'tens', n })
const BLANK: Term = { t: 'blank' }

const numOpt = (n: number): Option => ({ t: 'num', n })
const range = (lo: number, hi: number, step = 1): number[] => {
  const out: number[] = []
  for (let n = lo; n <= hi; n += step) out.push(n)
  return out
}

function shuffle<T>(arr: T[], rand: Rand): T[] {
  const a = [...arr]
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(rand() * (i + 1))
    ;[a[i], a[j]] = [a[j], a[i]]
  }
  return a
}

/** The right number plus tempting wrong ones (lures first, then close neighbours), shuffled. */
function numberCards(answer: number, rand: Rand, lures: number[] = [], o: { lo?: number; hi?: number; count?: number } = {}): Option[] {
  const { lo = 0, hi = BIG_MAX, count = 3 } = o
  const picked: number[] = []
  const add = (x: number) => {
    if (Number.isInteger(x) && x >= lo && x <= hi && x !== answer && !picked.includes(x) && picked.length < count - 1) picked.push(x)
  }
  shuffle(lures, rand).forEach(add)
  shuffle([answer - 1, answer + 1], rand).forEach(add)
  shuffle([answer - 2, answer + 2, answer - 10, answer + 10], rand).forEach(add)
  for (let d = 3; picked.length < count - 1 && d < 200; d++) shuffle([answer - d, answer + d], rand).forEach(add)
  return shuffle([answer, ...picked], rand).map(numOpt)
}

const answerIndex = (options: Option[], right: Option): number => {
  const key = JSON.stringify(right)
  return options.findIndex(o => JSON.stringify(o) === key)
}

/** A finished question. `say` is what Kit asks, line by line; `ask` is the speech bubble (all of it). */
function choose(f: { family: FamilyId; topic: Topic; params: number[]; say: string[]; prompt: Term[]; hint?: Term[]; options: Option[]; right: Option; solved: Term[]; told: string; numbers: number[] }): ChooseStep {
  return {
    kind: 'choose', topic: f.topic, say: f.say, ask: f.say.join(' '), prompt: f.prompt, hint: f.hint,
    options: f.options, answer: answerIndex(f.options, f.right), solved: f.solved, told: f.told,
    numbers: f.numbers, words: 0, family: f.family, params: f.params,
  }
}

/** "four tens and seven ones" */
function tensPhrase(n: number): string {
  const t = Math.floor(n / 10)
  const o = n % 10
  const tPart = `${W(t)} ${t === 1 ? 'ten' : 'tens'}`
  return o === 0 ? tPart : `${tPart} and ${W(o)} ${o === 1 ? 'one' : 'ones'}`
}
export const tensTold = (n: number): string => `${C(n)} is ${tensPhrase(n)}.`

const swapDigits = (n: number): number => (n % 10) * 10 + Math.floor(n / 10)

// ---------- the families ----------

export interface Family {
  id: FamilyId
  topic: Topic
  params: () => number[][]
  make: (p: number[], rand: Rand) => ChooseStep
  solve: (p: number[]) => Option
}

const memo = <T>(fn: () => T): (() => T) => {
  let v: T | undefined
  return () => (v ??= fn())
}

// Hundred Harbor: tens and ones, jumping by tens, numbers to 100.

const tensRead: Family = {
  id: 'tensRead', topic: 'tens',
  params: memo(() => range(11, 99).map(n => [n])),
  solve: ([n]) => numOpt(n),
  make: ([n], rand) => {
    const ask = 'How many blocks? Count the tens, then the ones.'
    const lures = [swapDigits(n), n + 10, n - 10].filter(x => x >= 10)
    return choose({
      family: 'tensRead', topic: 'tens', params: [n], say: [ask], prompt: [tens(n)],
      options: numberCards(n, rand, lures, { lo: 10, hi: 99 }), right: numOpt(n),
      solved: [tens(n), sign('='), num(n)], told: tensTold(n), numbers: [n],
    })
  },
}

const tensMake: Family = {
  id: 'tensMake', topic: 'tens',
  params: memo(() => range(1, 9).flatMap(t => range(0, 9).map(o => [t, o]))),
  solve: ([t, o]) => numOpt(t * 10 + o),
  make: ([t, o], rand) => {
    const n = t * 10 + o
    const ask = `What number has ${tensPhrase(n)}?`
    const lures = [o * 10 + t, t + o, n + 10].filter(x => x >= 1 && x !== n)
    return choose({
      family: 'tensMake', topic: 'tens', params: [t, o], say: [ask],
      prompt: [num(t), text(t === 1 ? 'ten' : 'tens'), num(o), text(o === 1 ? 'one' : 'ones'), sign('='), BLANK],
      hint: [tens(n)], options: numberCards(n, rand, lures, { lo: 1, hi: 99 }), right: numOpt(n),
      solved: [num(t), text(t === 1 ? 'ten' : 'tens'), num(o), text(o === 1 ? 'one' : 'ones'), sign('='), num(n)],
      told: tensTold(n), numbers: [n],
    })
  },
}

/** kind 1: what comes before; kind 2: what is between. ("What comes next" lives in Teen Tower, not here.) */
const bigNext: Family = {
  id: 'bigNext', topic: 'tens',
  params: memo(() => [...range(21, 100).map(n => [1, n]), ...range(19, 98).map(a => [2, a])]),
  solve: ([k, a]) => numOpt(k === 0 ? a + 3 : k === 1 ? a - 1 : a + 1),
  make: ([k, a], rand) => {
    const p = [k, a]
    if (k === 0) {
      return choose({
        family: 'bigNext', topic: 'tens', params: p, say: [sp.nextAsk(a)], prompt: [num(a), num(a + 1), num(a + 2), BLANK],
        options: numberCards(a + 3, rand, [a + 13, a + 2], { lo: 10, hi: 100 }), right: numOpt(a + 3),
        solved: [num(a), num(a + 1), num(a + 2), num(a + 3, 'glow')], told: sp.nextTold(a), numbers: [a + 3],
      })
    }
    if (k === 1) {
      return choose({
        family: 'bigNext', topic: 'tens', params: p, say: [sp.beforeAsk(a)], prompt: [BLANK, num(a)],
        options: numberCards(a - 1, rand, [a + 1, a - 10], { lo: 10, hi: 100 }), right: numOpt(a - 1),
        solved: [num(a - 1, 'glow'), num(a)], told: sp.beforeTold(a), numbers: [a - 1],
      })
    }
    return choose({
      family: 'bigNext', topic: 'tens', params: p, say: [sp.betweenAsk(a)], prompt: [num(a), BLANK, num(a + 2)],
      options: numberCards(a + 1, rand, [a + 3, a - 1, a + 11], { lo: 10, hi: 100 }), right: numOpt(a + 1),
      solved: [num(a), num(a + 1, 'glow'), num(a + 2)], told: sp.betweenTold(a), numbers: [a + 1],
    })
  },
}

const bigCompare: Family = {
  id: 'bigCompare', topic: 'tens',
  params: memo(() => {
    const out: number[][] = []
    for (let a = 10; a <= 100; a++) for (let b = 10; b <= 100; b++) {
      if (a === b) continue
      const swapped = a < 100 && b < 100 && a % 10 !== 0 && b % 10 !== 0 && swapDigits(a) === b
      if (Math.abs(a - b) <= 3 || swapped) out.push([a, b])
    }
    return out
  }),
  solve: ([a, b]) => ({ t: 'sign', s: a > b ? '>' : '<' }),
  make: ([a, b], rand) => {
    const s: Sign = a > b ? '>' : '<'
    const options = shuffle<Option>([{ t: 'sign', s: '<' }, { t: 'sign', s: '>' }, { t: 'sign', s: '=' }], rand)
    return choose({
      family: 'bigCompare', topic: 'tens', params: [a, b], say: [sp.signAsk(a, b)], prompt: [num(a), BLANK, num(b)],
      hint: [tens(a), text('or'), tens(b)], options, right: { t: 'sign', s },
      solved: [num(a), sign(s), num(b)], told: sp.signTold(a, b), numbers: [a, b],
    })
  },
}

// Speedy Sums: adding and taking away to twenty, by making a ten.

const add20: Family = {
  id: 'add20', topic: 'bridge',
  params: memo(() => {
    const out: number[][] = []
    for (let a = 2; a <= 9; a++) for (let b = 2; b <= 9; b++) if (a + b > 10) out.push([a, b])
    for (let a = 11; a <= 18; a++) for (let b = 1; a + b <= 20; b++) out.push([a, b])
    return out
  }),
  solve: ([a, b]) => numOpt(a + b),
  make: ([a, b], rand) => {
    const c = a + b
    const bridge = a < 10 && c > 10
    return choose({
      family: 'add20', topic: 'bridge', params: [a, b], say: [sp.addAsk(a, b)],
      prompt: [num(a), sign('+'), num(b), sign('='), BLANK],
      // Make a ten first: 8 + 5 is 8 + 2 + 3.
      hint: bridge ? [num(a), sign('+'), num(10 - a), sign('+'), num(b - (10 - a))] : [tens(a), sign('+'), tens(b)],
      options: numberCards(c, rand, [c - 10, c + 10, a + b - 1], { lo: 1, hi: 30 }), right: numOpt(c),
      solved: [num(a), sign('+'), num(b), sign('='), num(c)], told: sp.sumTold('plus', a, b, c), numbers: [c],
    })
  },
}

const sub20: Family = {
  id: 'sub20', topic: 'bridge',
  params: memo(() => range(11, 20).flatMap(a => range(2, 9).map(b => [a, b]))),
  solve: ([a, b]) => numOpt(a - b),
  make: ([a, b], rand) => {
    const c = a - b
    const extra = a - 10
    const bridge = b > extra && extra > 0
    return choose({
      family: 'sub20', topic: 'bridge', params: [a, b], say: [sp.subAsk(a, b)],
      prompt: [num(a), sign('−'), num(b), sign('='), BLANK],
      // Back to ten first: 13 − 5 is 13 − 3 − 2.
      hint: bridge ? [num(a), sign('−'), num(extra), sign('−'), num(b - extra)] : [tens(a)],
      options: numberCards(c, rand, [c + 10, a + b > 30 ? c + 2 : a + b], { lo: 0, hi: 30 }), right: numOpt(c),
      solved: [num(a), sign('−'), num(b), sign('='), num(c)], told: sp.sumTold('minus', a, b, c), numbers: [c],
    })
  },
}

const missing20: Family = {
  id: 'missing20', topic: 'bridge',
  params: memo(() => range(2, 15).flatMap(a => range(a + 2, 20).map(c => [a, c]))),
  solve: ([a, c]) => numOpt(c - a),
  make: ([a, c], rand) => {
    const b = c - a
    return choose({
      family: 'missing20', topic: 'bridge', params: [a, c], say: [sp.missingAsk(a, c)],
      prompt: [num(a), sign('+'), BLANK, sign('='), num(c)],
      options: numberCards(b, rand, [c, a + c > 40 ? b + 2 : a + c], { lo: 1, hi: 40 }), right: numOpt(b),
      solved: [num(a), sign('+'), num(b), sign('='), num(c)], told: sp.sumTold('plus', a, b, c), numbers: [b],
    })
  },
}

// Big Sums Bridge: tens, then tens and ones.

const sumFamily = (id: FamilyId, op: 'plus' | 'minus', all: () => number[][]): Family => ({
  id, topic: 'bigAdd', params: memo(all),
  solve: ([a, b]) => numOpt(op === 'plus' ? a + b : a - b),
  make: ([a, b], rand) => {
    const c = op === 'plus' ? a + b : a - b
    const s: Sign = op === 'plus' ? '+' : '−'
    // Mixing up tens and ones is the classic slip, so those numbers are the tempting wrong answers.
    const lures = op === 'plus' ? [c + 10, c - 10, a + b % 10] : [c + 10, c - 10, a - (b % 10)]
    return choose({
      family: id, topic: 'bigAdd', params: [a, b], say: [op === 'plus' ? sp.addAsk(a, b) : sp.subAsk(a, b)],
      prompt: [num(a), sign(s), num(b), sign('='), BLANK],
      hint: op === 'plus' ? [tens(a), sign('+'), tens(b)] : [tens(a), sign('−'), num(b)],
      options: numberCards(c, rand, lures, { lo: 0, hi: 100 }), right: numOpt(c),
      solved: [num(a), sign(s), num(b), sign('='), num(c)], told: sp.sumTold(op, a, b, c), numbers: [c],
    })
  },
})

const pairs = (as: number[], bs: number[], ok: (a: number, b: number) => boolean): number[][] =>
  as.flatMap(a => bs.filter(b => ok(a, b)).map(b => [a, b]))

const TENS = range(10, 90, 10)
const ones = (n: number) => n % 10
const tensOf = (n: number) => Math.floor(n / 10)

const addTens = sumFamily('addTens', 'plus', () => pairs(TENS, TENS, (a, b) => a + b <= 100))
const subTens = sumFamily('subTens', 'minus', () => pairs(range(20, 100, 10), TENS, (a, b) => b < a))
/** 34 + 5: a two-digit number plus ones, with no new ten. */
const add2d1 = sumFamily('add2d1', 'plus', () => pairs(range(11, 89), range(2, 9), (a, b) => ones(a) > 0 && ones(a) + b <= 9))
/** 23 + 14: tens with tens, ones with ones, no new ten. */
const add2d2 = sumFamily('add2d2', 'plus', () => pairs(range(11, 88), range(11, 88), (a, b) => ones(a) > 0 && ones(b) > 0 && ones(a) + ones(b) <= 9 && tensOf(a) + tensOf(b) <= 9 && a >= b))
/** 28 + 5 or 27 + 15: the ones make a new ten. */
const add2dR = sumFamily('add2dR', 'plus', () => pairs(range(11, 59), range(3, 29), (a, b) => ones(a) > 0 && ones(b) > 0 && ones(a) + ones(b) >= 10 && a + b <= 80 && a >= b))
/** 47 − 3: take away ones, with no breaking a ten. */
const sub2d1 = sumFamily('sub2d1', 'minus', () => pairs(range(11, 99), range(2, 9), (a, b) => ones(a) > b))
/** 58 − 23: tens from tens, ones from ones. */
const sub2d2 = sumFamily('sub2d2', 'minus', () => pairs(range(21, 99), range(11, 88), (a, b) => ones(b) > 0 && ones(a) > ones(b) && tensOf(a) > tensOf(b)))

// Times Town: equal groups, times, sharing, halves.

export const GROUP_ITEMS = [
  { emoji: '🍎', plural: 'apples' }, { emoji: '🍪', plural: 'cookies' }, { emoji: '⭐', plural: 'stars' }, { emoji: '🐞', plural: 'ladybugs' },
] as const

const groups: Family = {
  id: 'groups', topic: 'times',
  params: memo(() => range(2, 5).flatMap(g => range(2, 5).flatMap(e => range(0, GROUP_ITEMS.length - 1).map(k => [g, e, k])))),
  solve: ([g, e]) => numOpt(g * e),
  make: ([g, e, k], rand) => {
    const item = GROUP_ITEMS[k]
    const c = g * e
    return choose({
      family: 'groups', topic: 'times', params: [g, e, k], say: [`How many ${item.plural} in all? Count the groups!`],
      prompt: [{ t: 'groups', emoji: item.emoji, groups: g, each: e }],
      options: numberCards(c, rand, [g + e, c + e, c - e], { lo: 1, hi: 30 }), right: numOpt(c),
      solved: [{ t: 'groups', emoji: item.emoji, groups: g, each: e }, sign('='), num(c)],
      told: `${C(g)} groups of ${W(e)} make ${W(c)}.`, numbers: [c],
    })
  },
}

const times: Family = {
  id: 'times', topic: 'times',
  params: memo(() => [...range(1, 5), 10].flatMap(a => range(1, 10).map(b => [a, b]))),
  solve: ([a, b]) => numOpt(a * b),
  make: ([a, b], rand) => {
    const c = a * b
    return choose({
      family: 'times', topic: 'times', params: [a, b], say: [`What is ${W(a)} times ${W(b)}?`],
      prompt: [num(a), sign('×'), num(b), sign('='), BLANK],
      hint: a <= 5 && b <= 6 ? [{ t: 'groups', emoji: '🍪', groups: a, each: b }] : undefined,
      options: numberCards(c, rand, [a + b, c + a, c - b], { lo: 0, hi: 100 }), right: numOpt(c),
      solved: [num(a), sign('×'), num(b), sign('='), num(c)], told: `${C(a)} times ${W(b)} equals ${W(c)}.`, numbers: [c],
    })
  },
}

const SHARE_ITEMS = [{ emoji: '🍪', plural: 'cookies' }, { emoji: '🍎', plural: 'apples' }, { emoji: '🍓', plural: 'strawberries' }] as const

const share: Family = {
  id: 'share', topic: 'share',
  params: memo(() => range(2, 4).flatMap(k => range(1, 5).flatMap(e => range(0, SHARE_ITEMS.length - 1).map(i => [k, e, i])))),
  solve: ([, e]) => numOpt(e),
  make: ([k, e, i], rand) => {
    const item = SHARE_ITEMS[i]
    const n = k * e
    return choose({
      family: 'share', topic: 'share', params: [k, e, i],
      say: [`Share ${W(n)} ${item.plural} fairly between ${W(k)} friends. How many does each friend get?`],
      prompt: [{ t: 'items', emoji: item.emoji, n }, text('for'), { t: 'items', emoji: '🧒', n: k }],
      options: numberCards(e, rand, [n, k, e + 1], { lo: 1, hi: 20 }), right: numOpt(e),
      solved: [{ t: 'groups', emoji: item.emoji, groups: k, each: e }], told: `Each friend gets ${W(e)}.`, numbers: [e],
    })
  },
}

const divide: Family = {
  id: 'divide', topic: 'share',
  params: memo(() => [2, 3, 4, 5, 10].flatMap(k => range(1, 10).map(e => [k * e, k]))),
  solve: ([n, k]) => numOpt(n / k),
  make: ([n, k], rand) => {
    const e = n / k
    return choose({
      family: 'divide', topic: 'share', params: [n, k], say: [`What is ${W(n)} divided by ${W(k)}?`],
      prompt: [num(n), sign('÷'), num(k), sign('='), BLANK],
      hint: n <= 25 ? [{ t: 'groups', emoji: '🍪', groups: k, each: e }] : undefined,
      options: numberCards(e, rand, [n - k, k, e + k], { lo: 1, hi: 100 }), right: numOpt(e),
      solved: [num(n), sign('÷'), num(k), sign('='), num(e)], told: `${C(n)} divided by ${W(k)} equals ${W(e)}.`, numbers: [e],
    })
  },
}

const half: Family = {
  id: 'half', topic: 'half',
  params: memo(() => [...range(2, 20, 2), 30, 40, 50, 60, 80, 100].map(n => [n])),
  solve: ([n]) => numOpt(n / 2),
  make: ([n], rand) => {
    const h = n / 2
    return choose({
      family: 'half', topic: 'half', params: [n], say: [`What is half of ${W(n)}?`],
      prompt: [text('half of'), num(n), sign('='), BLANK],
      hint: n <= 20 ? [{ t: 'groups', emoji: '🍪', groups: 2, each: h }] : undefined,
      options: numberCards(h, rand, [n, n * 2 <= 100 ? n * 2 : h + 2, h + 10], { lo: 1, hi: 100 }), right: numOpt(h),
      solved: [text('half of'), num(n), sign('='), num(h)], told: `Half of ${W(n)} is ${W(h)}.`, numbers: [h],
    })
  },
}

// Puzzle Peaks: balance scales, missing signs, number patterns, riddles, brain teasers.

const balance: Family = {
  id: 'balance', topic: 'balance',
  params: memo(() => {
    const out: number[][] = []
    for (let a = 1; a <= 9; a++) for (let b = 1; b <= 9; b++) for (let c = 1; c <= 9; c++) {
      const d = a + b - c
      if (d >= 1 && d <= 9 && c !== a && c !== b) out.push([a, b, c])
    }
    return out
  }),
  solve: ([a, b, c]) => numOpt(a + b - c),
  make: ([a, b, c], rand) => {
    const d = a + b - c
    return choose({
      family: 'balance', topic: 'balance', params: [a, b, c], say: ['Make the scale balance! Which number goes in the box?'],
      prompt: [{ t: 'scale', left: [num(a), sign('+'), num(b)], right: [num(c), sign('+'), BLANK] }],
      options: numberCards(d, rand, [a + b, c, d + 1], { lo: 1, hi: 20 }), right: numOpt(d),
      solved: [{ t: 'scale', left: [num(a), sign('+'), num(b)], right: [num(c), sign('+'), num(d)] }],
      told: `${C(a)} plus ${W(b)} is the same as ${W(c)} plus ${W(d)}.`, numbers: [d],
    })
  },
}

/** op 0 is plus, 1 is minus. */
const missSign: Family = {
  id: 'missSign', topic: 'equals',
  params: memo(() => {
    const out: number[][] = []
    for (let a = 1; a <= 20; a++) for (let b = 1; b <= 20; b++) {
      if (a + b <= 20) out.push([a, 0, b])
      if (b < a) out.push([a, 1, b])
    }
    for (const a of TENS) for (const b of TENS) {
      if (a + b <= 100) out.push([a, 0, b])
      if (b < a) out.push([a, 1, b])
    }
    // 10 + 10 and 20 − 10 are in both lists: keep each question once.
    return [...new Map(out.map(p => [p.join(','), p])).values()]
  }),
  solve: ([, op]) => ({ t: 'sign', s: op === 0 ? '+' : '−' }),
  make: ([a, op, b], rand) => {
    const s: Sign = op === 0 ? '+' : '−'
    const c = op === 0 ? a + b : a - b
    const options = shuffle<Option>([{ t: 'sign', s: '+' }, { t: 'sign', s: '−' }], rand)
    return choose({
      family: 'missSign', topic: 'equals', params: [a, op, b], say: ['Which sign makes it true?'],
      prompt: [num(a), BLANK, num(b), sign('='), num(c)], options, right: { t: 'sign', s },
      solved: [num(a), sign(s), num(b), sign('='), num(c)], told: sp.sumTold(op === 0 ? 'plus' : 'minus', a, b, c), numbers: [c],
    })
  },
}

/** How each pattern grows: a step up or down, or doubling (0). */
/** Counting by 2, 5 and 10 is Teen Tower's skip counting, so patterns use other rules. */
export const PATTERN_STEPS = [3, 4, -1, -2, -5, -10, 0] as const

const patternSeq = (start: number, step: number): number[] =>
  Array.from({ length: 5 }, (_, i) => (step === 0 ? start * 2 ** i : start + step * i))

const pattern: Family = {
  id: 'pattern', topic: 'pattern',
  params: memo(() => {
    const out: number[][] = []
    PATTERN_STEPS.forEach((step, si) => {
      const starts = step === 0 ? range(1, 6) : step > 0 ? range(0, 20) : step === -10 ? range(40, 100, 10) : step === -5 ? range(20, 50) : range(10, 30)
      for (const a of starts) {
        const seq = patternSeq(a, step)
        if (seq.every(x => x >= 0 && x <= 100)) out.push([a, si])
      }
    })
    return out
  }),
  solve: ([a, si]) => numOpt(patternSeq(a, PATTERN_STEPS[si])[4]),
  make: ([a, si], rand) => {
    const step = PATTERN_STEPS[si]
    const seq = patternSeq(a, step)
    const answer = seq[4]
    const rule = step === 0 ? 'It doubles each time!' : step > 0 ? `It goes up by ${W(step)} each time.` : `It goes down by ${W(-step)} each time.`
    const lures = step === 0 ? [seq[3] + seq[3] / 2, answer + 2] : [seq[3] + (step > 0 ? 1 : -1), answer + step]
    return choose({
      family: 'pattern', topic: 'pattern', params: [a, si], say: [`What comes next? ${C(seq[0])}, ${seq.slice(1, 4).map(W).join(', ')}.`],
      prompt: [...seq.slice(0, 4).map(n => num(n)), BLANK],
      options: numberCards(answer, rand, lures, { lo: 0, hi: 100 }), right: numOpt(answer),
      solved: [...seq.slice(0, 4).map(n => num(n)), num(answer, 'glow')],
      told: `${C(seq[0])}, ${seq.slice(1).map(W).join(', ')}! ${rule}`, numbers: [answer],
    })
  },
}

/** A mystery number from 21 to 99, found with four clues: its tens, odd or even, more than, less than. */
export function riddleCandidates(x: number, y: number, t: number, parity: number): number[] {
  return range(1, 100).filter(m => m > x && m < y && Math.floor(m / 10) === t && m % 2 === parity)
}

export const RIDDLE_INTRO = 'Listen to all the clues. Who am I?'

const bigRiddle: Family = {
  id: 'bigRiddle', topic: 'teaser',
  params: memo(() => {
    const out: number[][] = []
    for (let n = 21; n <= 99; n++) for (let x = n - 5; x < n; x++) for (let y = n + 1; y <= Math.min(100, n + 5); y++) {
      if (y - x < 4) continue
      const cands = riddleCandidates(x, y, Math.floor(n / 10), n % 2)
      if (cands.length === 1 && cands[0] === n) out.push([n, x, y])
    }
    return out
  }),
  solve: ([n]) => numOpt(n),
  make: ([n, x, y], rand) => {
    const t = Math.floor(n / 10)
    const odd = n % 2 === 1
    const clues = [`I have ${W(t)} tens.`, odd ? 'I am odd.' : 'I am even.', `I am more than ${W(x)}.`, `I am less than ${W(y)}.`]
    return choose({
      family: 'bigRiddle', topic: 'teaser', params: [n, x, y], say: [RIDDLE_INTRO, ...clues],
      prompt: [
        text(`🧱 ${t} tens`),
        { t: 'clue', kind: odd ? 'odd' : 'even', n: 0, text: clues[1] },
        { t: 'clue', kind: 'more', n: x, text: clues[2] },
        { t: 'clue', kind: 'less', n: y, text: clues[3] },
      ],
      options: numberCards(n, rand, [n + 1, n - 1, n + 10, y, x], { lo: 10, hi: 100, count: 4 }), right: numOpt(n),
      solved: [num(n, 'glow')], told: sp.riddleTold(n), numbers: [n],
    })
  },
}

const teaser: Family = {
  id: 'teaser', topic: 'teaser',
  params: memo(() => TEASERS.map((_, i) => [i])),
  solve: ([i]) => numOpt(TEASERS[i].answer),
  make: ([i], rand) => {
    const tz = TEASERS[i]
    const nums = tz.sum.filter((x): x is number => typeof x === 'number')
    return choose({
      family: 'teaser', topic: 'teaser', params: [i], say: [tz.q], prompt: [text(tz.icon)],
      options: numberCards(tz.answer, rand, nums, { lo: 0, hi: 100, count: 4 }), right: numOpt(tz.answer),
      solved: [text(tz.icon), num(tz.answer, 'glow')], told: tz.told, numbers: [tz.answer],
    })
  },
}

// Market Street: coins (shekels), the shop, the clock, shapes.

export const COINS = [10, 5, 2, 1] as const

const coins: Family = {
  id: 'coins', topic: 'money',
  params: memo(() => {
    // Every handful of two to four coins, biggest first.
    const out: number[][] = []
    const grow = (hand: number[], from: number) => {
      if (hand.length >= 2) out.push(hand)
      if (hand.length === 4) return
      for (let i = from; i < COINS.length; i++) grow([...hand, COINS[i]], i)
    }
    grow([], 0)
    return out
  }),
  solve: p => numOpt(p.reduce((s, v) => s + v, 0)),
  make: (p, rand) => {
    const total = p.reduce((s, v) => s + v, 0)
    return choose({
      family: 'coins', topic: 'money', params: p, say: ['How much money is this? Add up the coins.'],
      prompt: p.map(v => ({ t: 'coin', v }) as Term),
      options: numberCards(total, rand, [p.length, total + 1, total - 1, total + 5], { lo: 1, hi: 50 }), right: numOpt(total),
      solved: [...p.map(v => ({ t: 'coin', v }) as Term), sign('='), num(total)],
      told: `That makes ${W(total)} shekels.`, numbers: [total],
    })
  },
}

export const SHOP_ITEMS = [
  { emoji: '🎈', name: 'balloon' }, { emoji: '🍦', name: 'ice cream' }, { emoji: '🍎', name: 'apple' },
  { emoji: '🧃', name: 'juice box' }, { emoji: '🍪', name: 'cookie' },
] as const

const article = (word: string): string => (/^[aeiou]/i.test(word) ? 'An' : 'A')
const shekels = (n: number): string => `${W(n)} ${n === 1 ? 'shekel' : 'shekels'}`

const shop: Family = {
  id: 'shop', topic: 'money',
  params: memo(() => range(0, SHOP_ITEMS.length - 1).flatMap(i => range(1, 9).map(p => [i, p]))),
  solve: ([, p]) => numOpt(10 - p),
  make: ([i, p], rand) => {
    const item = SHOP_ITEMS[i]
    const left = 10 - p
    return choose({
      family: 'shop', topic: 'money', params: [i, p],
      say: [`You have ten shekels. ${article(item.name)} ${item.name} costs ${shekels(p)}. How much money is left?`],
      prompt: [text(item.emoji), { t: 'coin', v: 10 }, sign('−'), num(p), sign('='), BLANK],
      options: numberCards(left, rand, [p, left + 1, 10 + p > 20 ? left + 2 : 10 + p], { lo: 0, hi: 20 }), right: numOpt(left),
      solved: [text(item.emoji), { t: 'coin', v: 10 }, sign('−'), num(p), sign('='), num(left)],
      told: `Ten take away ${W(p)} is ${W(left)}. You have ${shekels(left)} left.`, numbers: [left],
    })
  },
}

export const timeName = (h: number, m: number): string => (m === 0 ? `${W(h)} o’clock` : `half past ${W(h)}`)
const wrapHour = (h: number): number => ((h - 1 + 12) % 12) + 1

/** dir 0: read the clock face; dir 1: find the clock for a time. m is 0 or 30. */
const clock: Family = {
  id: 'clock', topic: 'clock',
  params: memo(() => [0, 1].flatMap(dir => range(1, 12).flatMap(h => [0, 30].map(m => [dir, h, m])))),
  solve: ([dir, h, m]) => ({ t: 'clock', h, m, face: dir === 0 ? 'digital' : 'analog' }),
  make: ([dir, h, m], rand) => {
    const face = dir === 0 ? 'digital' : 'analog'
    const others: [number, number][] = [[h, m === 0 ? 30 : 0], [wrapHour(h + 1), m], [wrapHour(h - 1), m], [wrapHour(h + 1), m === 0 ? 30 : 0]]
    const picks = shuffle(others, rand).slice(0, 2)
    const options = shuffle<Option>([[h, m] as [number, number], ...picks].map(([hh, mm]) => ({ t: 'clock', h: hh, m: mm, face })), rand)
    const name = timeName(h, m)
    return choose({
      family: 'clock', topic: 'clock', params: [dir, h, m],
      say: [dir === 0 ? 'What time is it on this clock?' : `Which clock shows ${name}?`],
      prompt: [{ t: 'clock', h, m, digital: dir === 1 }], options, right: { t: 'clock', h, m, face },
      solved: [{ t: 'clock', h, m }, { t: 'clock', h, m, digital: true }], told: `It is ${name}.`, numbers: [h],
    })
  },
}

const anA = (word: string): string => (/^[aeiou]/i.test(word) ? 'an' : 'a')
const SIDED = SHAPES.filter(s => SHAPE_SIDES[s] > 0)

/** kind 0: how many sides; kind 1: find the shape by name. */
const shape: Family = {
  id: 'shape', topic: 'shapes',
  params: memo(() => [...SIDED.map((_, i) => [0, i]), ...SHAPES.map((_, i) => [1, i])]),
  solve: ([k, i]) => (k === 0 ? numOpt(SHAPE_SIDES[SIDED[i]]) : { t: 'shape', name: SHAPES[i] }),
  make: ([k, i], rand) => {
    if (k === 0) {
      const name = SIDED[i]
      const sides = SHAPE_SIDES[name]
      return choose({
        family: 'shape', topic: 'shapes', params: [k, i], say: ['How many sides does this shape have?'],
        prompt: [{ t: 'shape', name }], options: numberCards(sides, rand, [sides + 1, sides - 1, sides + 2], { lo: 3, hi: 8 }), right: numOpt(sides),
        solved: [{ t: 'shape', name }, sign('='), num(sides)], told: `${cap(anA(name))} ${name} has ${W(sides)} sides.`, numbers: [sides],
      })
    }
    const name: ShapeName = SHAPES[i]
    // Never offer a square and a rectangle together when one of them is the answer: too close to call.
    const twins: ShapeName[] = name === 'square' ? ['rectangle'] : name === 'rectangle' ? ['square'] : []
    const others = shuffle(SHAPES.filter(s => s !== name && !twins.includes(s)), rand).slice(0, 2)
    const options = shuffle<Option>([name, ...others].map(n => ({ t: 'shape', name: n })), rand)
    return choose({
      family: 'shape', topic: 'shapes', params: [k, i], say: [`Which one is ${anA(name)} ${name}?`],
      prompt: [text('🔍')], options, right: { t: 'shape', name },
      solved: [{ t: 'shape', name }], told: `This is ${anA(name)} ${name}!`, numbers: [],
    })
  },
}


// ---------- each section its own kind of exercise ----------

// Hundred Harbor: the hundred chart. Below is ten more, above is ten less, right is one more, left is one less.

/** Centres whose whole 3×3 window sits on the chart, inside one block of rows. */
const CHART_CENTRES = range(12, 89).filter(c => c % 10 >= 2 && c % 10 <= 9)
export const CHART_DIRS = [10, -10, 1, -1] as const
const DIR_WORDS: Record<number, { where: string; rule: string }> = {
  10: { where: 'right below', rule: 'Ten more!' },
  [-10]: { where: 'right above', rule: 'Ten less!' },
  1: { where: 'right after', rule: 'One more!' },
  [-1]: { where: 'right before', rule: 'One less!' },
}

const chart: Family = {
  id: 'chart', topic: 'tens',
  params: memo(() => CHART_CENTRES.flatMap(c => CHART_DIRS.map((_, d) => [c, d]))),
  solve: ([c, d]) => numOpt(c + CHART_DIRS[d]),
  make: ([c, d], rand) => {
    const dir = CHART_DIRS[d]
    const ans = c + dir
    const w = DIR_WORDS[dir]
    const other = Math.abs(dir) === 10 ? Math.sign(dir) : Math.sign(dir) * 10
    return choose({
      family: 'chart', topic: 'tens', params: [c, d],
      say: [`On the hundred chart, which number is ${w.where} ${W(c)}?`],
      prompt: [{ t: 'chart', center: c, ask: dir }],
      options: numberCards(ans, rand, [c - dir, c + other, ans + 1, ans - 1], { lo: 1, hi: 100 }), right: numOpt(ans),
      solved: [{ t: 'chart', center: c, ask: dir, reveal: true }],
      told: `${C(ans)} is ${w.where} ${W(c)}. ${w.rule}`, numbers: [ans],
    })
  },
}

// Arcade Riddles: digit riddles and odd one out (no other section has these).

/** rel 0: ones is k more than tens; 1: k less; 2: the same; 3: double. */
export function digitRiddleAnswer(t: number, rel: number, k: number): number | null {
  const ones = rel === 0 ? t + k : rel === 1 ? t - k : rel === 2 ? t : 2 * t
  return ones >= 0 && ones <= 9 ? t * 10 + ones : null
}

const digitRiddle: Family = {
  id: 'digitRiddle', topic: 'teaser',
  params: memo(() => {
    const out: number[][] = []
    for (let t = 1; t <= 9; t++) {
      for (let k = 1; k <= 3; k++) { if (digitRiddleAnswer(t, 0, k) !== null) out.push([t, 0, k]); if (digitRiddleAnswer(t, 1, k) !== null) out.push([t, 1, k]) }
      out.push([t, 2, 0])
      if (digitRiddleAnswer(t, 3, 0) !== null) out.push([t, 3, 0])
    }
    return out
  }),
  solve: ([t, rel, k]) => numOpt(digitRiddleAnswer(t, rel, k) as number),
  make: ([t, rel, k], rand) => {
    const n = digitRiddleAnswer(t, rel, k) as number
    const ones = n % 10
    const clue = rel === 0 ? `My ones digit is ${W(k)} more than my tens digit.`
      : rel === 1 ? `My ones digit is ${W(k)} less than my tens digit.`
        : rel === 2 ? 'My ones digit is the same as my tens digit.'
          : 'My ones digit is double my tens digit.'
    const lures = [ones > 0 ? ones * 10 + t : n + 10, n + 1, n - 1, t * 10 + (rel === 1 ? Math.min(9, t + k) : Math.max(0, t - Math.max(1, k)))]
    return choose({
      family: 'digitRiddle', topic: 'teaser', params: [t, rel, k],
      say: [RIDDLE_INTRO, `I have two digits. My tens digit is ${W(t)}.`, clue],
      prompt: [text('🕵️'), BLANK],
      options: numberCards(n, rand, lures, { lo: 10, hi: 99, count: 4 }), right: numOpt(n),
      solved: [text('🕵️'), num(n, 'glow')], told: sp.riddleTold(n), numbers: [n],
    })
  },
}

/** The ways a number can stand out in a group of four. */
export const ODD_RULES = ['even', 'odd', 'tens', 'twins', 'twoDigit'] as const
export type OddRule = (typeof ODD_RULES)[number]
export const hasRule = (rule: OddRule, n: number): boolean =>
  rule === 'even' ? n % 2 === 0 : rule === 'odd' ? n % 2 === 1 : rule === 'tens' ? n % 10 === 0 && n > 0
    : rule === 'twins' ? n >= 11 && n <= 99 && n % 11 === 0 : n >= 10

/** The numbers that are the only one in the group with (or without) some rule: the answer must be the only such number. */
export function standOuts(group: number[]): Set<number> {
  const out = new Set<number>()
  for (const rule of ODD_RULES) {
    const yes = group.filter(n => hasRule(rule, n))
    if (yes.length === 1) out.add(yes[0])
    if (yes.length === group.length - 1) out.add(group.find(n => !hasRule(rule, n)) as number)
  }
  return out
}

const ODD_TOLD: Record<OddRule, (x: number) => string> = {
  even: x => `${C(x)} is odd. The others are even.`,
  odd: x => `${C(x)} is even. The others are odd.`,
  tens: x => `${C(x)} is not a whole ten. The others are tens.`,
  twins: x => `${C(x)} has two different digits. The others have twin digits.`,
  twoDigit: x => `${C(x)} has one digit. The others have two.`,
}

/** A fixed list of groups per rule (made once, the same every time), so every spoken line is known ahead. */
const ODD_GROUPS: Record<OddRule, number[][]> = (() => {
  let s = 20261130
  const rnd = () => { s = (s * 1664525 + 1013904223) >>> 0; return s / 2 ** 32 }
  const pickFrom = (list: number[]) => list[Math.floor(rnd() * list.length)]
  const pools: Record<OddRule, { yes: number[]; no: number[] }> = {
    even: { yes: range(2, 20, 2), no: range(1, 19, 2) },
    odd: { yes: range(1, 19, 2), no: range(2, 20, 2) },
    tens: { yes: range(10, 90, 10), no: range(11, 99).filter(n => n % 10 !== 0) },
    twins: { yes: range(11, 99, 11), no: range(12, 98).filter(n => n % 11 !== 0) },
    twoDigit: { yes: range(10, 30), no: range(1, 9) },
  }
  const out = {} as Record<OddRule, number[][]>
  for (const rule of ODD_RULES) {
    const groups: number[][] = []
    const seen = new Set<string>()
    for (let tries = 0; groups.length < 30 && tries < 3000; tries++) {
      const yes = new Set<number>()
      while (yes.size < 3) yes.add(pickFrom(pools[rule].yes))
      const group = [...yes, pickFrom(pools[rule].no)].sort((a, b) => a - b)
      const key = group.join(',')
      const odd = group.find(n => !yes.has(n)) as number
      const so = standOuts(group)
      if (seen.has(key) || new Set(group).size !== 4 || so.size !== 1 || !so.has(odd)) continue
      seen.add(key)
      groups.push([...group, odd])
    }
    out[rule] = groups
  }
  return out
})()

const oddOneOut: Family = {
  id: 'oddOneOut', topic: 'teaser',
  params: memo(() => ODD_RULES.flatMap((rule, r) => ODD_GROUPS[rule].map((_, i) => [r, i]))),
  solve: ([r, i]) => numOpt(ODD_GROUPS[ODD_RULES[r]][i][4]),
  make: ([r, i], rand) => {
    const rule = ODD_RULES[r]
    const g = ODD_GROUPS[rule][i]
    const group = g.slice(0, 4)
    const odd = g[4]
    return choose({
      family: 'oddOneOut', topic: 'teaser', params: [r, i],
      say: [`Which number does not belong? ${C(group[0])}, ${group.slice(1).map(W).join(', ')}.`],
      prompt: [text('🤔'), ...group.map(n => num(n))],
      options: shuffle(group, rand).map(numOpt), right: numOpt(odd),
      solved: group.map(n => num(n, n === odd ? 'glow' : undefined)), told: ODD_TOLD[rule](odd), numbers: [odd],
    })
  },
}

// Arcade Puzzles: fruit codes, number pyramids, magic triangles.

export const FRUIT_PAIRS = [
  [{ e: '🍎', one: 'apple', many: 'apples' }, { e: '🍌', one: 'banana', many: 'bananas' }],
  [{ e: '🍓', one: 'strawberry', many: 'strawberries' }, { e: '🍋', one: 'lemon', many: 'lemons' }],
  [{ e: '🍩', one: 'donut', many: 'donuts' }, { e: '🧁', one: 'cupcake', many: 'cupcakes' }],
] as const

const withA = (word: string, cap0 = false): string => {
  const a = /^[aeiou]/i.test(word) ? 'an' : 'a'
  return `${cap0 ? cap(a) : a} ${word}`
}
const BREAK: Term = { t: 'break' }

const fruits: Family = {
  id: 'fruits', topic: 'puzzle',
  params: memo(() => {
    const out: number[][] = []
    for (let p = 0; p < FRUIT_PAIRS.length; p++) for (let a = 1; a <= 9; a++) for (let b = 1; b <= 9; b++) {
      if (a !== b && a + b <= 15) out.push([a, b, p])
    }
    return out
  }),
  solve: ([, b]) => numOpt(b),
  make: ([a, b, p], rand) => {
    const [x, y] = FRUIT_PAIRS[p]
    const fx: Term = text(x.e)
    const fy: Term = text(y.e)
    return choose({
      family: 'fruits', topic: 'puzzle', params: [a, b, p],
      say: [
        `Each picture is a secret number. Two ${x.many} make ${W(2 * a)}.`,
        `${withA(x.one, true)} and ${withA(y.one)} make ${W(a + b)}.`,
        `What number is the ${y.one}?`,
      ],
      prompt: [fx, sign('+'), fx, sign('='), num(2 * a), BREAK, fx, sign('+'), fy, sign('='), num(a + b), BREAK, fy, sign('='), BLANK],
      options: numberCards(b, rand, [a, a + b, 2 * a - b], { lo: 1, hi: 20 }), right: numOpt(b),
      solved: [fx, sign('+'), fx, sign('='), num(2 * a), BREAK, fx, sign('+'), fy, sign('='), num(a + b), BREAK, fy, sign('='), num(b, 'glow')],
      told: `The ${x.one} is ${W(a)}, so the ${y.one} is ${W(b)}!`, numbers: [b],
    })
  },
}

/** A pyramid: three bricks at the bottom, each brick above is the two under it added up. */
export function pyramidRows(a: number, b: number, c: number): number[][] {
  return [[a + 2 * b + c], [a + b, b + c], [a, b, c]]
}
/** The six bricks top to bottom, left to right. */
const flatRows = (rows: number[][]): number[] => rows.flat()

const pyramid: Family = {
  id: 'pyramid', topic: 'puzzle',
  params: memo(() => {
    const out: number[][] = []
    for (let a = 1; a <= 6; a++) for (let b = 1; b <= 6; b++) for (let c = 1; c <= 6; c++) for (let h = 0; h < 6; h++) out.push([a, b, c, h])
    return out
  }),
  solve: ([a, b, c, h]) => numOpt(flatRows(pyramidRows(a, b, c))[h]),
  make: ([a, b, c, h], rand) => {
    const rows = pyramidRows(a, b, c)
    const all = flatRows(rows)
    const ans = all[h]
    let i = 0
    const hidden = rows.map(r => r.map(v => (i++ === h ? null : v)))
    return choose({
      family: 'pyramid', topic: 'puzzle', params: [a, b, c, h],
      say: ['Each brick is the two bricks under it, added together. Which number goes in the empty brick?'],
      prompt: [{ t: 'pyramid', rows: hidden }],
      options: numberCards(ans, rand, all.filter(v => v !== ans), { lo: 1, hi: 40 }), right: numOpt(ans),
      solved: [{ t: 'pyramid', rows, glow: h }], told: `The empty brick is ${W(ans)}.`, numbers: [ans],
    })
  },
}

/** A magic triangle: corners A, B, C and the middle of each side. Order: A, AB, B, BC, C, CA. Every side adds up to the same number. */
export function triangleCells(A: number, B: number, C: number, S: number): number[] | null {
  const ab = S - A - B
  const bc = S - B - C
  const ca = S - C - A
  return ab >= 1 && bc >= 1 && ca >= 1 && ab <= 12 && bc <= 12 && ca <= 12 ? [A, ab, B, bc, C, ca] : null
}

const triangle: Family = {
  id: 'triangle', topic: 'puzzle',
  params: memo(() => {
    const out: number[][] = []
    for (let A = 1; A <= 6; A++) for (let B = 1; B <= 6; B++) for (let Cc = 1; Cc <= 6; Cc++) for (let S = 10; S <= 15; S++) {
      // Only triangles where every number is different, so the puzzle has one clear answer to look for.
      const cells = triangleCells(A, B, Cc, S)
      if (!cells || new Set(cells).size !== 6) continue
      for (const h of [1, 3, 5, 0]) out.push([A, B, Cc, S, h])
    }
    return out
  }),
  solve: ([A, B, Cc, S, h]) => numOpt((triangleCells(A, B, Cc, S) as number[])[h]),
  make: ([A, B, Cc, S, h], rand) => {
    const cells = triangleCells(A, B, Cc, S) as number[]
    const ans = cells[h]
    return choose({
      family: 'triangle', topic: 'puzzle', params: [A, B, Cc, S, h],
      say: [`Every side of the triangle adds up to ${W(S)}. Which number is missing?`],
      prompt: [{ t: 'triangle', cells: cells.map((v, i) => (i === h ? null : v)), sum: S }],
      options: numberCards(ans, rand, [ans + 1, ans - 1, S - ans], { lo: 1, hi: 15 }), right: numOpt(ans),
      solved: [{ t: 'triangle', cells, sum: S, glow: h }], told: `The missing number is ${W(ans)}.`, numbers: [ans],
    })
  },
}

export const FAMILIES: Record<FamilyId, Family> = {
  tensRead, tensMake, chart, bigNext, bigCompare,
  add20, sub20, missing20,
  addTens, subTens, add2d1, add2d2, add2dR, sub2d1, sub2d2,
  groups, times, share, divide, half,
  balance, missSign, pattern, bigRiddle, teaser,
  digitRiddle, oddOneOut, fruits, pyramid, triangle,
  coins, shop, clock, shape,
}

/** One question from a family: a random set of numbers, avoiding ones already asked when possible. */
export function makeFrom(id: FamilyId, rand: Rand, used?: Set<string>): ChooseStep {
  const fam = FAMILIES[id]
  const all = fam.params()
  let p = all[Math.floor(rand() * all.length)]
  if (used) {
    for (let i = 0; i < 12 && used.has(`${id}:${p.join(',')}`); i++) p = all[Math.floor(rand() * all.length)]
    used.add(`${id}:${p.join(',')}`)
  }
  return fam.make(p, rand)
}

/** Everything the big-number questions can ever say, for the voice allowlist. */
export function familyScripts(): string[] {
  const out = new Set<string>()
  const fixed: Rand = () => 0.5
  for (const fam of Object.values(FAMILIES)) {
    for (const p of fam.params()) {
      const s = fam.make(p, fixed)
      s.say.forEach(l => out.add(l))
      out.add(s.told)
    }
  }
  return [...out]
}

/** Words read aloud on answer cards and when a big numeral or a clock is tapped. */
export function familyWords(): string[] {
  const out: string[] = []
  for (let n = 21; n <= BIG_MAX; n++) out.push(numberName(n))
  for (let h = 1; h <= 12; h++) out.push(timeName(h, 0), timeName(h, 30))
  SHAPES.forEach(s => out.push(s))
  return out
}
