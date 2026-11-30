// The little pictures Number Land is built from. A "term" is one thing on the screen: a Block Buddy,
// a numeral, a sign like + or =, a row of animals. Lessons and questions are just lists of terms,
// so every screen is drawn the same way and everything on it can be tapped for an explanation.

export type Sign = '+' | '−' | '=' | '<' | '>' | '×' | '÷'

export type ClueKind = 'more' | 'less' | 'odd' | 'even' | 'onemore'

export type Fx = 'pairs' | 'leftover' | 'glow'

export type Term =
  /** A Block Buddy: the number as a stack of blocks. */
  | { t: 'buddy'; n: number; fx?: Fx; asleep?: boolean }
  /** The number written as a numeral, like 7. */
  | { t: 'num'; n: number; fx?: Fx }
  | { t: 'sign'; s: Sign; fx?: Fx }
  /** The mystery spot the child fills in. */
  | { t: 'blank' }
  /** A row of the same picture, like three frogs. */
  | { t: 'items'; emoji: string; n: number; faded?: number }
  /** A number word or math word, with sound buttons. */
  | { t: 'word'; text: string }
  /** A small label such as "or" or "makes". */
  | { t: 'text'; text: string }
  /** A riddle clue card, drawn as a picture: "? > 3", "? < 6", "? is odd". */
  | { t: 'clue'; text: string; kind: ClueKind; n: number }
  /** The numbers from..to, with some crossed out (riddle lesson). */
  | { t: 'strip'; from: number; to: number; out: number[]; glow?: number[] }
  /** A number drawn as tens and ones: gold ten-rods and single cubes (47 = 4 rods and 7 cubes). */
  | { t: 'tens'; n: number }
  /** Equal groups of the same picture, like 3 plates with 4 cookies each. */
  | { t: 'groups'; emoji: string; groups: number; each: number }
  /** A balance scale: the two sides weigh the same when it is level. */
  | { t: 'scale'; left: Term[]; right: Term[] }
  /** A coin, worth `v` shekels. */
  | { t: 'coin'; v: number }
  /** A clock face showing h:00 or h:30 (or the time written out, like 3:30). */
  | { t: 'clock'; h: number; m: number; digital?: boolean }
  /** A flat shape, like a hexagon. */
  | { t: 'shape'; name: ShapeName }
  /** A 3×3 window of the hundred chart: the centre number and a mystery square next to it (ask = +10, −10, +1 or −1). */
  | { t: 'chart'; center: number; ask: number; reveal?: boolean }
  /** A number pyramid, top row first; null is the empty brick. */
  | { t: 'pyramid'; rows: (number | null)[][]; glow?: number }
  /** A magic triangle: corners and side middles (A, AB, B, BC, C, CA); null is the missing one. */
  | { t: 'triangle'; cells: (number | null)[]; sum: number; glow?: number }
  /** Starts a new line in a row of terms. */
  | { t: 'break' }

/** An answer card. */
export type Option =
  | { t: 'num'; n: number }
  | { t: 'buddy'; n: number }
  | { t: 'sign'; s: Sign }
  | { t: 'word'; text: string; icon?: string }
  /** A time: a clock face, or written like 3:30. */
  | { t: 'clock'; h: number; m: number; face: 'analog' | 'digital' }
  | { t: 'shape'; name: ShapeName }

export const optionKey = (o: Option): string => {
  switch (o.t) {
    case 'num': case 'buddy': return `${o.t}${o.n}`
    case 'sign': return `sign${o.s}`
    case 'word': return `word${o.text}`
    case 'clock': return `clock${o.h}:${o.m}`
    case 'shape': return `shape${o.name}`
  }
}

/** The lessons a child can be taught, and can ask to be taught again. */
export type Topic =
  | 'numerals' | 'plus' | 'equals' | 'minus' | 'compare' | 'signs' | 'oddEven' | 'teen'
  | 'next' | 'skip' | 'double' | 'bond' | 'riddle' | 'story' | 'words'
  // The big-number towns and the Math Arcade.
  | 'tens' | 'bridge' | 'bigAdd' | 'times' | 'share' | 'half' | 'balance' | 'pattern' | 'teaser'
  | 'money' | 'clock' | 'shapes' | 'puzzle'

export const SHAPES = ['circle', 'triangle', 'square', 'rectangle', 'pentagon', 'hexagon', 'octagon'] as const
export type ShapeName = (typeof SHAPES)[number]
/** How many straight sides each shape has (a circle has none). */
export const SHAPE_SIDES: Record<ShapeName, number> = { circle: 0, triangle: 3, square: 4, rectangle: 4, pentagon: 5, hexagon: 6, octagon: 8 }

/** Which signs a lesson introduces. */
export const TOPIC_SIGNS: Partial<Record<Topic, Sign[]>> = {
  plus: ['+'], equals: ['='], minus: ['−'], signs: ['<', '>'], times: ['×'], share: ['÷'],
}

export const SIGN_TOPIC: Record<Sign, Topic> = { '+': 'plus', '−': 'minus', '=': 'equals', '<': 'signs', '>': 'signs', '×': 'times', '÷': 'share' }

export const SIGN_NAME: Record<Sign, string> = {
  '+': 'plus', '−': 'minus', '=': 'equals', '<': 'less than', '>': 'more than', '×': 'times', '÷': 'divided by',
}
