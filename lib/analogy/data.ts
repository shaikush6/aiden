// Picture analogies ("this turns into that, so this turns into ...?") for the Patterns tab's PUZZLES mode.
// No reading: every puzzle is pictures only, and the spoken lines are short instructions for the child.
//
// Two forms:
//   pair   A → B : C → ?        (the change from A to B, done to C)
//   chain  A → B → C : D → E → ? (the same change done twice, then once more)
//
// Most puzzles are built from figures (shape, colour, size, fill, turn, mirror, count, inner shape, corner dot)
// and changes (functions on a figure). The answer is the change done to C, and each wrong option is a "near miss"
// (only half the change, the wrong turn, the B picture copied, C left as it is), so a guess rarely works.
// Picture riddles (level 7) use emoji pairs written by hand. Mirror puzzles use the flag and the pac (it has
// an eye): an L is almost the same as its own mirror image turned, so it is only used for turning.
//
// Checked by lib/analogy/validate.ts (npm run quest:check): every puzzle has four different options and exactly
// one of them is the answer.

export type Shape = 'circle' | 'square' | 'triangle' | 'diamond' | 'star' | 'heart' | 'arrow' | 'pac' | 'ell' | 'flag'
export type Color = 'red' | 'blue' | 'yellow' | 'green' | 'purple' | 'orange' | 'pink' | 'teal'
export type Size = 'sm' | 'md' | 'lg'
export type Corner = 'tl' | 'tr' | 'br' | 'bl'

export interface Fig {
  shape: Shape
  color: Color
  size?: Size              // default md
  outline?: boolean        // true: drawn as an outline, false/absent: filled
  rot?: number             // clockwise turn in degrees (0, 90, 180, 270)
  flip?: boolean           // mirrored left to right
  count?: number           // 1-6 small copies laid out like dice
  inner?: { shape: Shape; color: Color }
  dot?: Corner             // a small dot in one corner of the tile
  dotColor?: Color
}

export type Item = { fig: Fig } | { emoji: string }

export interface AnalogyPuzzle {
  id: string
  form: 'pair' | 'chain'
  /** pair: [A, B, C]; chain: [A, B, C, D, E] */
  given: Item[]
  answer: Item
  /** four options, the answer among them (shown in a stable shuffled order) */
  options: Item[]
}

export interface AnalogyLevel {
  id: string
  icon: string
  /** short grown-up name, for the parent/admin view and the level card's title attribute */
  name: string
  /** what is said when the level starts */
  intro: string
  puzzles: AnalogyPuzzle[]
}

// ── Canonical key: two items are the same picture when their keys match ───────────────────────────────────

export function itemKey(item: Item): string {
  if ('emoji' in item) return 'e:' + item.emoji
  const f = item.fig
  const [rot, flip] = view(f.shape, f.rot ?? 0, !!f.flip)
  return [
    f.shape, f.color, f.size ?? 'md', f.outline ? 'o' : 's', rot, flip ? 'f' : '-',
    f.count ?? 1, f.inner ? f.inner.shape + '/' + f.inner.color : '-', f.dot ?? '-', f.dot ? (f.dotColor ?? 'red') : '-',
  ].join('|')
}

const norm = (deg: number) => ((deg % 360) + 360) % 360

/**
 * How a turned and mirrored shape really looks, so two options that draw the same picture count as the same.
 * The renderer turns the shape first, then mirrors it left to right on the screen.
 */
function view(shape: Shape, rot: number, flip: boolean): [number, boolean] {
  switch (shape) {
    case 'circle': return [0, false]
    case 'square': case 'diamond': return [norm(rot) % 90, false]
    // the same on both sides of an up-down line: a mirror is a turn the other way
    case 'star': case 'heart': case 'triangle': return [norm(flip ? -rot : rot), false]
    // the same above and below a left-right line: a mirror is a half turn the other way
    case 'arrow': return [norm(flip ? 180 - rot : rot), false]
    default: return [norm(rot), flip]
  }
}

// ── Changes ────────────────────────────────────────────────────────────────────────────────────────────────

type Change = (f: Fig) => Fig

const set = (patch: Partial<Fig>): Change => f => ({ ...f, ...patch })
const turn = (deg: number): Change => f => ({ ...f, rot: ((((f.rot ?? 0) + deg) % 360) + 360) % 360 })
const mirror: Change = f => ({ ...f, flip: !f.flip })
const more = (n: number): Change => f => ({ ...f, count: Math.max(1, Math.min(6, (f.count ?? 1) + n)) })
const same: Change = f => ({ ...f })
const BIGGER: Record<Size, Size> = { sm: 'md', md: 'lg', lg: 'lg' }
const grow: Change = f => ({ ...f, size: BIGGER[f.size ?? 'md'] })
const both = (...changes: Change[]): Change => f => changes.reduce((x, c) => c(x), f)

const CORNERS: Corner[] = ['tl', 'tr', 'br', 'bl']
/** Moves the dot round the corners, clockwise for positive steps. */
const slide = (steps: number): Change => f => {
  const i = CORNERS.indexOf(f.dot ?? 'tl')
  return { ...f, dot: CORNERS[(((i + steps) % 4) + 4) % 4] }
}
/** Inside and outside trade places: shape and colour together. */
const swap: Change = f => f.inner ? { ...f, shape: f.inner.shape, color: f.inner.color, inner: { shape: f.shape, color: f.color } } : f
/** Inside and outside trade colours only. */
const swapColors: Change = f => f.inner ? { ...f, color: f.inner.color, inner: { ...f.inner, color: f.color } } : f
/** Inside and outside trade shapes only. */
const swapShapes: Change = f => f.inner ? { ...f, shape: f.inner.shape, inner: { ...f.inner, shape: f.shape } } : f

// ── Builders ───────────────────────────────────────────────────────────────────────────────────────────────

const fig = (f: Fig): Item => ({ fig: f })
const em = (e: string): Item => ({ emoji: e })

/** A → change(A) : C → ?  The wrong options are other changes done to C, or extra pictures (like B itself). */
function pair(id: string, a: Fig, c: Fig, change: Change, wrong: (Change | Item)[]): AnalogyPuzzle {
  const b = change(a)
  const answer = fig(change(c))
  const options = [answer, ...wrong.map(w => (typeof w === 'function' ? fig(w(c)) : w))]
  return { id, form: 'pair', given: [fig(a), fig(b), fig(c)], answer, options: unique(options) }
}

/** A → B → C : D → E → ?  (the same change done each step). */
function chain(id: string, a: Fig, d: Fig, change: Change, wrong: (Change | Item)[]): AnalogyPuzzle {
  const b = change(a), c = change(b)
  const e = change(d), answer = fig(change(e))
  const options = [answer, ...wrong.map(w => (typeof w === 'function' ? fig(w(e)) : w))]
  return { id, form: 'chain', given: [fig(a), fig(b), fig(c), fig(d), fig(e)], answer, options: unique(options) }
}

function riddle(id: string, a: string, b: string, c: string, answer: string, wrong: string[]): AnalogyPuzzle {
  return { id, form: 'pair', given: [em(a), em(b), em(c)], answer: em(answer), options: unique([em(answer), ...wrong.map(em)]) }
}

function unique(items: Item[]): Item[] {
  const seen = new Set<string>()
  return items.filter(i => { const k = itemKey(i); if (seen.has(k)) return false; seen.add(k); return true })
}

// ── Levels ─────────────────────────────────────────────────────────────────────────────────────────────────

export const ANALOGY_LEVELS: AnalogyLevel[] = [
  {
    id: 'two-changes', icon: '🎨', name: 'Two things change',
    intro: 'Look closely! Two things change. Make the same change to the next one.',
    puzzles: [
      pair('tc1', { shape: 'circle', color: 'red', size: 'sm' }, { shape: 'square', color: 'red', size: 'sm' },
        set({ size: 'lg', color: 'blue' }), [set({ size: 'lg' }), set({ color: 'blue' }), fig({ shape: 'circle', color: 'blue', size: 'lg' })]),
      pair('tc2', { shape: 'star', color: 'yellow', outline: true }, { shape: 'heart', color: 'yellow', outline: true },
        set({ outline: false, color: 'purple' }), [set({ outline: false }), set({ color: 'purple' }), fig({ shape: 'star', color: 'purple' })]),
      pair('tc3', { shape: 'triangle', color: 'green', size: 'lg' }, { shape: 'diamond', color: 'green', size: 'lg' },
        set({ size: 'sm', outline: true }), [set({ size: 'sm' }), set({ outline: true }), set({ size: 'sm', color: 'orange', outline: true })]),
      pair('tc4', { shape: 'square', color: 'orange', size: 'sm' }, { shape: 'square', color: 'teal', size: 'sm' },
        set({ shape: 'circle', size: 'lg' }), [set({ shape: 'circle' }), set({ size: 'lg' }), set({ shape: 'circle', size: 'lg', color: 'orange' })]),
      pair('tc5', { shape: 'heart', color: 'pink', size: 'lg' }, { shape: 'heart', color: 'blue', size: 'lg' },
        set({ shape: 'star', size: 'sm' }), [set({ shape: 'star' }), set({ size: 'sm' }), set({ shape: 'star', size: 'sm', color: 'pink' })]),
      pair('tc6', { shape: 'diamond', color: 'blue', outline: true, size: 'sm' }, { shape: 'circle', color: 'blue', outline: true, size: 'sm' },
        set({ outline: false, size: 'lg' }), [set({ size: 'lg' }), set({ outline: false }), fig({ shape: 'diamond', color: 'blue', size: 'lg' })]),
    ],
  },
  {
    id: 'turn-paint', icon: '🔄', name: 'Turn and paint',
    intro: 'It turns, and it changes colour! What does the next one look like?',
    puzzles: [
      pair('tp1', { shape: 'arrow', color: 'blue' }, { shape: 'pac', color: 'blue' },
        both(turn(90), set({ color: 'red' })), [turn(90), set({ color: 'red' }), both(turn(270), set({ color: 'red' }))]),
      pair('tp2', { shape: 'ell', color: 'green' }, { shape: 'flag', color: 'green' },
        both(turn(90), set({ color: 'orange' })), [both(turn(180), set({ color: 'orange' })), turn(90), set({ color: 'orange' })]),
      pair('tp3', { shape: 'pac', color: 'yellow', rot: 90 }, { shape: 'arrow', color: 'yellow', rot: 90 },
        both(turn(180), set({ color: 'purple' })), [turn(180), both(turn(90), set({ color: 'purple' })), set({ color: 'purple' })]),
      pair('tp4', { shape: 'flag', color: 'red' }, { shape: 'ell', color: 'teal' },
        both(turn(90), set({ size: 'sm' })), [turn(90), set({ size: 'sm' }), both(turn(270), set({ size: 'sm' }))]),
      pair('tp5', { shape: 'triangle', color: 'pink' }, { shape: 'arrow', color: 'pink', rot: 270 },
        both(turn(180), set({ outline: true })), [turn(180), set({ outline: true }), both(turn(90), set({ outline: true }))]),
      pair('tp6', { shape: 'arrow', color: 'green', rot: 180 }, { shape: 'pac', color: 'orange', rot: 180 },
        both(turn(270), set({ color: 'blue', size: 'lg' })), [both(turn(90), set({ color: 'blue', size: 'lg' })), both(turn(270), set({ color: 'blue' })), turn(270)]),
    ],
  },
  {
    id: 'mirror', icon: '🪞', name: 'Mirror flip',
    intro: 'Like a mirror! It flips to the other side. Which one is flipped the same way?',
    puzzles: [
      pair('mf1', { shape: 'pac', color: 'blue' }, { shape: 'flag', color: 'red' },
        mirror, [turn(180), turn(90), same]),
      pair('mf2', { shape: 'flag', color: 'purple' }, { shape: 'pac', color: 'orange' },
        both(mirror, set({ color: 'green' })), [mirror, set({ color: 'green' }), both(turn(180), set({ color: 'green' }))]),
      pair('mf3', { shape: 'pac', color: 'teal', rot: 90 }, { shape: 'flag', color: 'teal', rot: 90 },
        mirror, [turn(180), same, turn(90)]),
      pair('mf4', { shape: 'flag', color: 'yellow', dot: 'tl' }, { shape: 'pac', color: 'pink', dot: 'tl' },
        both(mirror, set({ dot: 'tr' })), [mirror, set({ dot: 'tr' }), both(turn(180), set({ dot: 'tr' }))]),
      pair('mf5', { shape: 'pac', color: 'red', size: 'sm' }, { shape: 'flag', color: 'blue', size: 'sm' },
        both(mirror, set({ size: 'lg' })), [both(turn(180), set({ size: 'lg' })), mirror, set({ size: 'lg' })]),
      pair('mf6', { shape: 'flag', color: 'green', rot: 180 }, { shape: 'pac', color: 'purple', rot: 270 },
        both(mirror, set({ outline: true })), [mirror, set({ outline: true }), both(turn(90), set({ outline: true }))]),
    ],
  },
  {
    id: 'inside-out', icon: '🔁', name: 'Inside out',
    intro: 'What was inside goes outside! Look at the shapes and the colours.',
    puzzles: [
      pair('io1', { shape: 'square', color: 'blue', inner: { shape: 'circle', color: 'yellow' } },
        { shape: 'circle', color: 'red', inner: { shape: 'triangle', color: 'green' } },
        swap, [swapColors, swapShapes, same]),
      pair('io2', { shape: 'circle', color: 'purple', inner: { shape: 'star', color: 'orange' } },
        { shape: 'square', color: 'teal', inner: { shape: 'heart', color: 'pink' } },
        swap, [swapShapes, swapColors, same]),
      pair('io3', { shape: 'square', color: 'green', inner: { shape: 'square', color: 'red' } },
        { shape: 'circle', color: 'yellow', inner: { shape: 'circle', color: 'blue' } },
        swapColors, [same, set({ color: 'red', inner: { shape: 'circle', color: 'green' } }), set({ inner: { shape: 'circle', color: 'yellow' } })]),
      pair('io4', { shape: 'circle', color: 'blue', inner: { shape: 'square', color: 'orange' } },
        { shape: 'square', color: 'pink', inner: { shape: 'triangle', color: 'teal' } },
        swapShapes, [swap, swapColors, same]),
      pair('io5', { shape: 'triangle', color: 'red', inner: { shape: 'circle', color: 'blue' }, size: 'sm' },
        { shape: 'triangle', color: 'green', inner: { shape: 'circle', color: 'purple' }, size: 'sm' },
        both(swap, set({ size: 'lg' })), [swap, set({ size: 'lg' }), both(swapColors, set({ size: 'lg' }))]),
      pair('io6', { shape: 'circle', color: 'orange', inner: { shape: 'diamond', color: 'blue' } },
        { shape: 'diamond', color: 'green', inner: { shape: 'heart', color: 'red' } },
        both(swap, set({ outline: true })), [swap, both(swapColors, set({ outline: true })), both(swapShapes, set({ outline: true }))]),
    ],
  },
  {
    id: 'how-many', icon: '🔢', name: 'How many?',
    intro: 'Count them! How many are there now? Make the same change.',
    puzzles: [
      pair('hm1', { shape: 'star', color: 'yellow', count: 2 }, { shape: 'circle', color: 'red', count: 3 },
        more(1), [same, more(2), fig({ shape: 'star', color: 'yellow', count: 3 })]),
      pair('hm2', { shape: 'heart', color: 'pink', count: 1 }, { shape: 'square', color: 'blue', count: 2 },
        more(2), [more(1), more(3), same]),
      pair('hm3', { shape: 'circle', color: 'green', count: 4 }, { shape: 'triangle', color: 'orange', count: 5 },
        more(-1), [more(-2), same, more(1)]),
      pair('hm4', { shape: 'square', color: 'purple', count: 2 }, { shape: 'star', color: 'teal', count: 3 },
        both(more(2), set({ color: 'red' })), [more(2), both(more(1), set({ color: 'red' })), set({ color: 'red' })]),
      pair('hm5', { shape: 'diamond', color: 'blue', count: 3 }, { shape: 'heart', color: 'red', count: 2 },
        both(more(1), set({ shape: 'circle' })), [more(1), set({ shape: 'circle' }), both(more(2), set({ shape: 'circle' }))]),
      pair('hm6', { shape: 'circle', color: 'orange', count: 6 }, { shape: 'square', color: 'green', count: 5 },
        both(more(-2), set({ outline: true })), [more(-2), both(more(-1), set({ outline: true })), set({ outline: true })]),
    ],
  },
  {
    id: 'dot', icon: '📍', name: 'Where is the dot?',
    intro: 'Watch the little dot. Where does it go?',
    puzzles: [
      pair('dt1', { shape: 'square', color: 'blue', outline: true, dot: 'tl' }, { shape: 'circle', color: 'green', outline: true, dot: 'tr' },
        slide(1), [slide(-1), slide(2), same]),
      pair('dt2', { shape: 'circle', color: 'yellow', outline: true, dot: 'tl' }, { shape: 'triangle', color: 'pink', outline: true, dot: 'bl' },
        slide(2), [slide(1), slide(-1), same]),
      pair('dt3', { shape: 'heart', color: 'red', outline: true, dot: 'tr', dotColor: 'blue' }, { shape: 'star', color: 'purple', outline: true, dot: 'br', dotColor: 'blue' },
        both(slide(1), set({ dotColor: 'green' })), [slide(1), set({ dotColor: 'green' }), both(slide(-1), set({ dotColor: 'green' }))]),
      pair('dt4', { shape: 'square', color: 'teal', outline: true, dot: 'bl' }, { shape: 'diamond', color: 'orange', outline: true, dot: 'tr' },
        both(slide(-1), set({ outline: false })), [slide(-1), both(slide(1), set({ outline: false })), set({ outline: false })]),
      pair('dt5', { shape: 'arrow', color: 'blue', dot: 'tl' }, { shape: 'pac', color: 'red', dot: 'tl' },
        both(slide(1), turn(90)), [slide(1), turn(90), both(slide(-1), turn(90))]),
      pair('dt6', { shape: 'circle', color: 'pink', outline: true, dot: 'tr', size: 'sm' }, { shape: 'square', color: 'green', outline: true, dot: 'bl', size: 'sm' },
        both(slide(2), set({ size: 'lg' })), [slide(2), both(slide(1), set({ size: 'lg' })), set({ size: 'lg' })]),
    ],
  },
  {
    id: 'riddles', icon: '🧠', name: 'Picture riddles',
    intro: 'Think! How do the first two go together? Find the one that goes with this one.',
    puzzles: [
      riddle('pr1', '🥚', '🐣', '🐛', '🦋', ['🐞', '🐛', '🐥']),
      riddle('pr2', '🌱', '🌳', '👶', '🧑', ['🍼', '👶', '🌳']),
      riddle('pr3', '🐟', '🌊', '🐪', '🏜️', ['🌊', '🐫', '🏔️']),
      riddle('pr4', '🌧️', '☂️', '☀️', '🕶️', ['☂️', '🌙', '🧤']),
      riddle('pr5', '🦶', '👟', '✋', '🧤', ['👟', '🧦', '✋']),
      riddle('pr6', '🌽', '🍿', '🥔', '🍟', ['🍿', '🥕', '🥔']),
      riddle('pr7', '🐰', '🥕', '🐒', '🍌', ['🥕', '🐵', '🦴']),
      riddle('pr8', '✈️', '☁️', '🚢', '🌊', ['☁️', '⚓', '🚂']),
      riddle('pr9', '🧑‍🍳', '🍳', '🧑‍🚒', '🚒', ['🍳', '🚓', '🔥']),
    ],
  },
  {
    id: 'two-steps', icon: '🪜', name: 'Two steps',
    intro: 'It changes, and changes again! What comes next?',
    puzzles: [
      chain('ts1', { shape: 'circle', color: 'blue', count: 1 }, { shape: 'star', color: 'orange', count: 2 },
        more(1), [same, more(2), more(-1)]),
      chain('ts2', { shape: 'arrow', color: 'red' }, { shape: 'pac', color: 'green' },
        turn(90), [same, turn(-90), turn(180)]),
      chain('ts3', { shape: 'square', color: 'purple', outline: true, dot: 'tl' }, { shape: 'circle', color: 'teal', outline: true, dot: 'br' },
        slide(1), [same, slide(-1), slide(2)]),
      chain('ts4', { shape: 'star', color: 'yellow', size: 'sm' }, { shape: 'heart', color: 'pink', size: 'sm' },
        grow, [same, set({ size: 'sm' }), both(grow, set({ color: 'yellow' }))]),
      chain('ts5', { shape: 'ell', color: 'blue' }, { shape: 'arrow', color: 'orange', rot: 90 },
        turn(180), [turn(90), turn(270), set({ color: 'blue' })]),
      chain('ts6', { shape: 'pac', color: 'green', dot: 'tl' }, { shape: 'arrow', color: 'red', dot: 'tr' },
        both(turn(90), slide(1)), [turn(90), slide(1), both(turn(-90), slide(1))]),
    ],
  },
  {
    id: 'super-mix', icon: '🏆', name: 'Super mix',
    intro: 'The hardest ones! Three things change. Look at everything.',
    puzzles: [
      pair('sm1', { shape: 'circle', color: 'red', size: 'sm', outline: true }, { shape: 'square', color: 'red', size: 'sm', outline: true },
        set({ size: 'lg', color: 'green', outline: false }), [set({ size: 'lg', color: 'green' }), set({ color: 'green', outline: false }), set({ size: 'lg', outline: false })]),
      pair('sm2', { shape: 'arrow', color: 'blue', size: 'lg' }, { shape: 'ell', color: 'blue', size: 'lg' },
        both(turn(90), set({ color: 'yellow', size: 'sm' })), [both(turn(90), set({ color: 'yellow' })), both(turn(270), set({ color: 'yellow', size: 'sm' })), set({ color: 'yellow', size: 'sm' })]),
      pair('sm3', { shape: 'square', color: 'pink', inner: { shape: 'circle', color: 'teal' }, dot: 'tl' },
        { shape: 'circle', color: 'orange', inner: { shape: 'triangle', color: 'purple' }, dot: 'tl' },
        both(swap, slide(2)), [swap, both(swapColors, slide(2)), both(swap, slide(1))]),
      pair('sm4', { shape: 'star', color: 'purple', count: 2 }, { shape: 'heart', color: 'red', count: 3 },
        both(more(1), set({ color: 'blue', outline: true })), [both(more(1), set({ color: 'blue' })), set({ color: 'blue', outline: true }), both(more(2), set({ color: 'blue', outline: true }))]),
      pair('sm5', { shape: 'flag', color: 'green', size: 'sm' }, { shape: 'pac', color: 'orange', size: 'sm' },
        both(mirror, set({ size: 'lg', outline: true })), [both(turn(180), set({ size: 'lg', outline: true })), both(mirror, set({ size: 'lg' })), set({ size: 'lg', outline: true })]),
      pair('sm6', { shape: 'pac', color: 'teal', count: 1, dot: 'br' }, { shape: 'square', color: 'yellow', count: 2, dot: 'br' },
        both(more(2), slide(1), set({ color: 'red' })), [both(more(2), set({ color: 'red' })), both(more(1), slide(1), set({ color: 'red' })), both(more(2), slide(-1), set({ color: 'red' }))]),
    ],
  },
]

export const ANALOGY_PUZZLE_COUNT = ANALOGY_LEVELS.reduce((n, l) => n + l.puzzles.length, 0)

/** The spoken prompt for a puzzle of each form. */
export const PROMPT: Record<AnalogyPuzzle['form'], string> = {
  pair: 'This one changes into this one. So what does this one change into?',
  chain: 'Watch it change two times. What comes next?',
}
