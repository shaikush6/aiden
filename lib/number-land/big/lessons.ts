// The short animated lessons behind the big-number towns. Same shape as the first lessons:
// each beat is one thing Kit says while the picture on the stage changes.
import type { Lesson } from '../lessons.ts'
import type { Sign, Term } from '../terms.ts'

const N = (n: number, fx?: 'glow'): Term => ({ t: 'num', n, fx })
const S = (s: Sign, fx?: 'glow'): Term => ({ t: 'sign', s, fx })
const T = (text: string): Term => ({ t: 'text', text })
const TENS = (n: number): Term => ({ t: 'tens', n })
const G = (emoji: string, groups: number, each: number): Term => ({ t: 'groups', emoji, groups, each })
const I = (emoji: string, n: number): Term => ({ t: 'items', emoji, n })

export type BigTopic = 'tens' | 'bridge' | 'bigAdd' | 'times' | 'share' | 'half' | 'balance' | 'pattern' | 'teaser' | 'money' | 'clock' | 'shapes' | 'puzzle'

export const BIG_LESSONS: Record<BigTopic, Lesson> = {
  tens: {
    topic: 'tens',
    title: 'Tens and ones',
    icon: '🧱',
    beats: [
      { say: 'Here are ten blocks, stuck together into one gold ten-rod.', terms: [TENS(10)] },
      { say: 'Three rods are thirty. Count the rods by tens: ten, twenty, thirty!', terms: [TENS(30)] },
      { say: 'Forty-seven is four tens and seven ones. The tens come first, then the ones.', terms: [TENS(47), N(47)] },
      { say: 'In a big number, the first digit tells the tens, and the second digit tells the ones.', terms: [N(4), T('tens'), N(7), T('ones')] },
      { say: 'To compare big numbers, look at the tens first. More tens means a bigger number!', terms: [N(52), S('>'), N(38)] },
      { say: 'On the hundred chart, every row is ten numbers. One step down is ten more, and one step right is one more.', terms: [{ t: 'chart', center: 34, ask: 10, reveal: true }] },
    ],
  },

  bridge: {
    topic: 'bridge',
    title: 'Make a ten',
    icon: '⚡',
    beats: [
      { say: 'Eight plus five. Here is a trick: make a ten first!', terms: [N(8), S('+'), N(5)] },
      { say: 'Eight needs two more to make ten. So we take two from the five.', terms: [N(8), S('+'), N(2), S('+'), N(3)] },
      { say: 'Eight and two make ten. Ten and three make thirteen!', terms: [N(10), S('+'), N(3), S('='), N(13, 'glow')] },
      { say: 'Taking away works the same way. Thirteen take away five: first take away three to get to ten, then two more.', terms: [N(13), S('−'), N(3), S('−'), N(2), S('='), N(8, 'glow')] },
    ],
  },

  bigAdd: {
    topic: 'bigAdd',
    title: 'Adding big numbers',
    icon: '🌉',
    beats: [
      { say: 'Adding tens is easy! Three tens plus four tens is seven tens.', terms: [TENS(30), S('+'), TENS(40)] },
      { say: 'So thirty plus forty equals seventy.', terms: [N(30), S('+'), N(40), S('='), N(70, 'glow')] },
      { say: 'Twenty-three plus fourteen: add the tens together, then add the ones together.', terms: [TENS(23), S('+'), TENS(14)] },
      { say: 'Two tens and one ten make three tens. Three ones and four ones make seven ones. Thirty-seven!', terms: [N(23), S('+'), N(14), S('='), N(37, 'glow')] },
      { say: 'If the ones make ten or more, they stick together into a brand new ten!', terms: [TENS(28), S('+'), TENS(5), S('='), TENS(33)] },
    ],
  },

  times: {
    topic: 'times',
    title: 'The times sign',
    icon: '✖️',
    beats: [
      { say: 'Here are three plates, with two cookies on each one.', terms: [G('🍪', 3, 2)] },
      { say: 'Three groups of two. Count them by twos: two, four, six!', terms: [G('🍪', 3, 2), S('='), N(6)] },
      { say: 'This is the times sign. Three times two means three groups of two.', terms: [N(3), S('×', 'glow'), N(2)] },
      { say: 'Three times two equals six!', terms: [N(3), S('×'), N(2), S('='), N(6, 'glow')] },
    ],
  },

  share: {
    topic: 'share',
    title: 'Sharing fairly',
    icon: '🍪',
    beats: [
      { say: 'Six cookies, and three friends. Let us share them fairly, so everyone gets the same.', terms: [I('🍪', 6), T('for'), I('🧒', 3)] },
      { say: 'Give one to each friend, again and again, until the cookies are all gone.', terms: [G('🍪', 3, 2)] },
      { say: 'Each friend gets two! This is the divide sign. Six divided by three equals two.', terms: [N(6), S('÷', 'glow'), N(3), S('='), N(2, 'glow')] },
    ],
  },

  half: {
    topic: 'half',
    title: 'Halves',
    icon: '🌗',
    beats: [
      { say: 'Half means two parts that are exactly the same.', terms: [G('🍪', 2, 4)] },
      { say: 'Eight cookies, split into two equal parts. Each part has four.', terms: [I('🍪', 8), S('='), G('🍪', 2, 4)] },
      { say: 'So half of eight is four. Half of ten is five!', terms: [T('half of'), N(8), S('='), N(4, 'glow')] },
    ],
  },

  balance: {
    topic: 'balance',
    title: 'The balance scale',
    icon: '⚖️',
    beats: [
      { say: 'This is a balance scale. When both sides weigh the same, it stays level.', terms: [{ t: 'scale', left: [N(5)], right: [N(5)] }] },
      { say: 'Three plus two on this side. Four plus one on that side. Both make five, so it stays level!', terms: [{ t: 'scale', left: [N(3), S('+'), N(2)], right: [N(4), S('+'), N(1)] }] },
      { say: 'To balance it, find the number that makes both sides the same.', terms: [{ t: 'scale', left: [N(6), S('+'), N(2)], right: [N(5), S('+'), { t: 'blank' }] }] },
    ],
  },

  pattern: {
    topic: 'pattern',
    title: 'Number patterns',
    icon: '🧩',
    beats: [
      { say: 'A pattern follows a rule, over and over.', terms: [N(2), N(4), N(6), N(8)] },
      { say: 'Two, four, six, eight. Each number is two more. So ten comes next!', terms: [N(2), N(4), N(6), N(8), N(10, 'glow')] },
      { say: 'Patterns can go down too. Fifty, forty, thirty. Next comes twenty!', terms: [N(50), N(40), N(30), N(20, 'glow')] },
    ],
  },

  teaser: {
    topic: 'teaser',
    title: 'Brain teasers',
    icon: '🧠',
    beats: [
      { say: 'A brain teaser is a math puzzle hiding inside a story.', terms: [T('🧠')] },
      { say: 'Listen to every word, and make a picture in your head.', terms: [T('🐕'), T('🐕')] },
      { say: 'Two dogs, with four legs each. Four plus four is eight legs!', terms: [N(4), S('+'), N(4), S('='), N(8, 'glow')] },
    ],
  },

  money: {
    topic: 'money',
    title: 'Coins',
    icon: '🪙',
    beats: [
      { say: 'These are coins. Each coin shows how many shekels it is worth.', terms: [{ t: 'coin', v: 1 }, { t: 'coin', v: 2 }, { t: 'coin', v: 5 }, { t: 'coin', v: 10 }] },
      { say: 'To count money, add up the coins. Start with the biggest one.', terms: [{ t: 'coin', v: 10 }, { t: 'coin', v: 5 }, { t: 'coin', v: 2 }] },
      { say: 'Ten, then five more is fifteen, then two more is seventeen shekels!', terms: [{ t: 'coin', v: 10 }, { t: 'coin', v: 5 }, { t: 'coin', v: 2 }, S('='), N(17, 'glow')] },
    ],
  },

  clock: {
    topic: 'clock',
    title: 'Telling the time',
    icon: '🕒',
    beats: [
      { say: 'A clock has a short hand for the hour, and a long hand for the minutes.', terms: [{ t: 'clock', h: 3, m: 0 }] },
      { say: 'When the long hand points straight up, it is something o’clock. This is three o’clock.', terms: [{ t: 'clock', h: 3, m: 0 }, { t: 'clock', h: 3, m: 0, digital: true }] },
      { say: 'When the long hand points straight down, it is half past. This is half past three.', terms: [{ t: 'clock', h: 3, m: 30 }, { t: 'clock', h: 3, m: 30, digital: true }] },
    ],
  },

  puzzle: {
    topic: 'puzzle',
    title: 'Number puzzles',
    icon: '🧩',
    beats: [
      { say: 'In a fruit code, each picture is a secret number. Two apples make eight, so one apple is four!', terms: [T('🍎'), S('+'), T('🍎'), S('='), N(8), { t: 'break' }, T('🍎'), S('='), N(4, 'glow')] },
      { say: 'In a number pyramid, each brick is the two bricks under it, added together.', terms: [{ t: 'pyramid', rows: [[8], [3, 5], [1, 2, 3]] }] },
      { say: 'In a magic triangle, every side adds up to the same number.', terms: [{ t: 'triangle', cells: [1, 6, 3, 5, 2, 7], sum: 10 }] },
    ],
  },

  shapes: {
    topic: 'shapes',
    title: 'Shapes',
    icon: '🔷',
    beats: [
      { say: 'Shapes have sides and corners. A triangle has three sides.', terms: [{ t: 'shape', name: 'triangle' }] },
      { say: 'A square has four sides, all the same length. A rectangle has four sides too.', terms: [{ t: 'shape', name: 'square' }, { t: 'shape', name: 'rectangle' }] },
      { say: 'A hexagon has six sides, like a honeycomb! A circle has no sides at all.', terms: [{ t: 'shape', name: 'hexagon' }, { t: 'shape', name: 'circle' }] },
    ],
  },
}
