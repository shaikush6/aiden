// Brain Quiz questions: the 84 hand-written questions of the old Brain Games tab (lib/exam-prep-data.ts),
// reshaped so they can be shown and spoken. Each question has:
//   say      the spoken sentence (also shown in the guide strip), with every number written as a word
//   visual   a picture of the question (pattern tiles, things to count, a little sum), so he does not need to read
//   options  each with what is shown (number, word, picture) and what is spoken
// Tier 1 is the old age-5 set, tier 2 the age-6 set. Three answers in the original data were wrong and are
// fixed here: sm-6-4 (15 - 6 - 3 is 6), mn-5-6 (? - 3 = 5 is 8; it was not among the options) and
// sp-6-2 (red red blue, red red blue, then red).
import { numberName } from '../../number-land/words.ts'
import type { CatId } from './things.ts'

/** One tile in a visual row: text (a number, a sign, a picture, "?") or a group of the same picture. */
export type Tile = string | Cluster
/** n copies of a picture; the last `gone` of them are faded out (they flew away, were eaten...). `small` draws one picture small. */
export interface Cluster { e: string; n?: number; gone?: number; small?: boolean }

export interface Visual {
  rows: Tile[][]
  /** The child can tap the pictures to count them. */
  count?: boolean
  /** The unknown in the sum, when it is a picture instead of "?" (e.g. ⭐ + ⭐ = 8). */
  unknown?: string
  /** Pictures with a known value (e.g. 🌟 = 3). */
  given?: Record<string, number>
}

export interface QuizOption {
  /** Shown as text (a number, a word). */
  text?: string
  /** Shown as a big picture. */
  pic?: string
  /** A number answer: spoken with the allowlisted number word. */
  num?: number
  /** Spoken form, no digits. For numbers it is the number's name. */
  say: string
}

export interface QuizQuestion {
  id: string
  cat: CatId
  tier: 1 | 2 | 3
  say: string
  visual?: Visual
  options: QuizOption[]
  /** Index of the right option (options are shuffled when the question is asked). */
  answer: number
}

// ---------- small helpers that keep the table readable ----------

const n = (x: number): QuizOption => ({ text: String(x), num: x, say: numberName(x) })
const w = (text: string, pic?: string): QuizOption => (pic ? { text, pic, say: text } : { text, say: text })
const ws = (text: string, say: string, pic?: string): QuizOption => (pic ? { text, pic, say } : { text, say })
const p = (pic: string, say: string): QuizOption => ({ pic, say })
const c = (e: string, count: number, gone?: number): Cluster => (gone ? { e, n: count, gone } : { e, n: count })
const small = (e: string): Cluster => ({ e, small: true })
const rows = (...r: Tile[][]): Visual => ({ rows: r })
const row = (...t: Tile[]): Visual => ({ rows: [t] })

function q(id: string, cat: CatId, tier: 1 | 2, say: string, visual: Visual | undefined, options: QuizOption[], answer: number): QuizQuestion {
  return { id, cat, tier, say, visual, options, answer }
}

const PATTERN = 'Look at the pattern. What comes next?'
const RED = p('🔴', 'red circle'), BLUE = p('🔵', 'blue circle'), DIAMOND = p('🔶', 'orange diamond')
const STAR = p('⭐', 'star'), MOON = p('🌙', 'moon'), SUN = p('☀️', 'sun')
const DOG = p('🐶', 'dog'), CAT = p('🐱', 'cat'), BIRD = p('🐦', 'bird')
const TRIANGLE = p('🔺', 'red triangle'), RED_SQ = p('🟥', 'red square'), BLUE_SQ = p('🟦', 'blue square')

export const QUESTIONS: QuizQuestion[] = [
  // ---------- 🧮 story sums ----------
  q('sm-5-1', 'stories', 1, 'Aiden has three apples. His friend gives him two more. How many apples does Aiden have now?',
    row(c('🍎', 3), '+', c('🍎', 2), '=', '?'), [n(4), n(5), n(6)], 1),
  q('sm-5-2', 'stories', 1, 'There are eight birds sitting on a fence. Three fly away. How many birds are left?',
    row(c('🐦', 8, 3), '=', '?'), [n(8), n(5), n(3)], 1),
  q('sm-5-3', 'stories', 1, 'Aiden has four toy cars. He shares them with one friend, so they each get the same. How many does each one get?',
    row(c('🚗', 4), '➡️', '👦', '🧒'), [n(2), n(3), n(4)], 0),
  q('sm-5-4', 'stories', 1, 'Aiden bakes five cookies. His dog gets two. How many cookies does Aiden get?',
    rows(['🐶'], [c('🍪', 5, 2), '=', '?']), [n(3), n(2), n(1)], 0),
  q('sm-5-5', 'stories', 1, 'There are six fish in a tank. Aiden adds two more fish. How many fish are in the tank?',
    row(c('🐟', 6), '+', c('🐟', 2), '=', '?'), [n(7), n(8), n(10)], 1),
  q('sm-5-6', 'stories', 1, 'Aiden has nine grapes. He eats four. How many are left?',
    row(c('🍇', 9, 4), '=', '?'), [n(4), n(5), n(6)], 1),
  q('sm-6-1', 'stories', 2, 'Aiden has six strawberries. He eats two of them. Then his mom gives him four more. How many strawberries does he have now?',
    row(c('🍓', 6, 2), '+', c('🍓', 4), '=', '?'), [n(6), n(8), n(10)], 1),
  q('sm-6-2', 'stories', 2, 'There are twelve birds on a fence. Five fly away, then three more land. How many birds are on the fence now?',
    row(c('🐦', 12, 5), '+', c('🐦', 3), '=', '?'), [n(8), n(10), n(12)], 1),
  q('sm-6-3', 'stories', 2, 'Aiden has nine stickers. He gives the same number to each of his three friends. How many stickers does each friend get?',
    row(c('⭐', 9), '➡️', '👧', '👦', '🧒'), [n(2), n(3), n(4)], 1),
  q('sm-6-4', 'stories', 2, 'Aiden bakes fifteen cookies. He gives six to his classmates and eats three himself. How many cookies are left?',
    row(c('🍪', 15), '−', c('🍪', 6), '−', c('🍪', 3), '=', '?'), [n(6), n(9), n(3)], 0),
  q('sm-6-5', 'stories', 2, 'Aiden has seven blue balloons and five red balloons. His sister pops four balloons. How many balloons are left?',
    row(c('🎈', 7), '+', c('🎈', 5), '−', c('🎈', 4), '=', '?'), [n(7), n(8), n(10)], 1),
  q('sm-6-6', 'stories', 2, 'Aiden scores eight points in a game. His friend scores double that. How many points does his friend have?',
    row(c('⭐', 8), '+', c('⭐', 8), '=', '?'), [n(14), n(16), n(18)], 1),

  // ---------- 🔍 mystery numbers ----------
  q('mn-5-1', 'mystery', 1, 'Three plus what makes seven?', row('3', '+', '?', '=', '7'), [n(4), n(5), n(6)], 0),
  q('mn-5-2', 'mystery', 1, 'Ten take away what makes six?', row('10', '−', '?', '=', '6'), [n(3), n(4), n(5)], 1),
  q('mn-5-3', 'mystery', 1, 'The star is a secret number. Star plus star makes eight. What is one star?',
    { rows: [['⭐', '+', '⭐', '=', '8']], unknown: '⭐' }, [n(3), n(4), n(6)], 1),
  q('mn-5-4', 'mystery', 1, 'Two plus what makes nine?', row('2', '+', '?', '=', '9'), [n(5), n(6), n(7)], 2),
  q('mn-5-5', 'mystery', 1, 'A star is three. What is star plus star?',
    { rows: [['🌟', '=', '3'], ['🌟', '+', '🌟', '=', '?']], given: { '🌟': 3 } }, [n(4), n(5), n(6)], 2),
  q('mn-5-6', 'mystery', 1, 'What number take away three makes five?', row('?', '−', '3', '=', '5'), [n(6), n(8), n(10)], 1),
  q('mn-5-7', 'mystery', 1, 'Four plus what makes ten?', row('4', '+', '?', '=', '10'), [n(5), n(6), n(7)], 1),
  q('mn-6-1', 'mystery', 2, 'What number plus six makes fourteen?', row('?', '+', '6', '=', '14'), [n(6), n(7), n(8)], 2),
  q('mn-6-2', 'mystery', 2, 'Twenty take away what makes thirteen?', row('20', '−', '?', '=', '13'), [n(6), n(7), n(8)], 1),
  q('mn-6-3', 'mystery', 2, 'Star plus star plus star makes twelve. What is one star?',
    { rows: [['⭐', '+', '⭐', '+', '⭐', '=', '12']], unknown: '⭐' }, [n(3), n(4), n(6)], 1),
  q('mn-6-4', 'mystery', 2, 'Five plus what makes seventeen?', row('5', '+', '?', '=', '17'), [n(10), n(11), n(12)], 2),
  q('mn-6-5', 'mystery', 2, 'An apple is four. What is apple plus apple plus apple?',
    { rows: [['🍎', '=', '4'], ['🍎', '+', '🍎', '+', '🍎', '=', '?']], given: { '🍎': 4 } }, [n(10), n(11), n(12)], 2),
  q('mn-6-6', 'mystery', 2, 'A star is three. Frog plus star makes ten. What is the frog?',
    { rows: [['🌟', '=', '3'], ['🐸', '+', '🌟', '=', '10']], unknown: '🐸', given: { '🌟': 3 } }, [n(5), n(7), n(9)], 1),
  q('mn-6-7', 'mystery', 2, 'Pizza plus pizza makes eighteen. What is one pizza?',
    { rows: [['🍕', '+', '🍕', '=', '18']], unknown: '🍕' }, [n(7), n(9), n(11)], 1),

  // ---------- 🔷 patterns ----------
  q('sp-5-1', 'patterns', 1, PATTERN, row('🔴', '🔵', '🔴', '🔵', '?'), [BLUE, RED, DIAMOND], 0),
  q('sp-5-2', 'patterns', 1, PATTERN, row('⭐', '⭐', '🌙', '⭐', '⭐', '?'), [MOON, STAR, SUN], 0),
  q('sp-5-3', 'patterns', 1, 'Which one is different from all the others?', row('🔴', '🔴', '🔴', '🔵', '🔴'), [BLUE, RED, DIAMOND], 0),
  q('sp-5-4', 'patterns', 1, 'One shape, two shapes, three shapes. How many shapes come next?',
    row(c('🟦', 1), c('🟦', 2), c('🟦', 3), '?'), [n(3), n(4), n(5)], 1),
  q('sp-5-5', 'patterns', 1, PATTERN, row('🐶', '🐱', '🐶', '🐱', '🐶', '?'), [DOG, CAT, BIRD], 1),
  q('sp-5-6', 'patterns', 1, 'Which one does not belong?', row('🔺', '🔺', '🔴', '🔺'), [RED, TRIANGLE, DIAMOND], 0),
  q('sp-5-7', 'patterns', 1, 'Big, small, big, small. What comes after big, small, big?',
    row('🔵', small('🔵'), '🔵', small('🔵'), '🔵', '?'), [w('big'), w('small'), w('medium')], 1),
  q('sp-6-1', 'patterns', 2, PATTERN, row('🔺', '🔶', '🔵', '🔺', '🔶', '?'), [BLUE, TRIANGLE, DIAMOND], 0),
  q('sp-6-2', 'patterns', 2, PATTERN, row('🟥', '🟥', '🟦', '🟥', '🟥', '🟦', '?'), [MOON, RED_SQ, BLUE_SQ], 1),
  q('sp-6-3', 'patterns', 2, 'Big circle, small circle, big square, small square, big triangle. What comes next?',
    row('🔵', small('🔵'), '🟦', small('🟦'), '🔺', '?'), [w('small triangle'), w('big circle'), w('small square')], 0),
  q('sp-6-4', 'patterns', 2, 'This pattern adds two each time. Two, four, six. What comes next?', row('2', '4', '6', '?'), [n(7), n(8), n(9)], 1),
  q('sp-6-5', 'patterns', 2, PATTERN, row('🐶', '🐱', '🐦', '🐶', '🐱', '🐦', '🐶', '?'), [DOG, CAT, BIRD], 1),
  q('sp-6-6', 'patterns', 2, 'Which shape does not belong? Circle, oval, ball, square.',
    row('⚪', '🥚', '⚽', '🟧'), [w('circle', '⚪'), w('oval', '🥚'), w('square', '🟧')], 2),
  q('sp-6-7', 'patterns', 2, 'A growing pattern. One star, two stars, three stars, four stars. How many stars come next?',
    row(c('🌟', 1), c('🌟', 2), c('🌟', 3), c('🌟', 4), '?'), [n(4), n(5), n(6)], 1),

  // ---------- 🔢 numbers ----------
  q('nn-5-1', 'numbers', 1, 'Which number is bigger, four or seven?', row('4', 'or', '7'), [n(4), n(7), ws('same', 'the same')], 1),
  q('nn-5-2', 'numbers', 1, 'Count the stars. How many are there?', { rows: [[c('⭐', 5)]], count: true }, [n(3), n(5), n(4)], 1),
  q('nn-5-3', 'numbers', 1, 'Which group has more, the apples or the oranges?',
    row(c('🍎', 3), 'or', c('🍊', 5)), [p('🍎🍎🍎', 'the apples'), p('🍊🍊🍊🍊🍊', 'the oranges'), ws('same', 'the same')], 1),
  q('nn-5-4', 'numbers', 1, 'What number comes after six?', row('6', '?'), [n(5), n(7), n(8)], 1),
  q('nn-5-5', 'numbers', 1, 'Count backwards. Five, four, three. What comes next?', row('5', '4', '3', '?'), [n(4), n(2), n(1)], 1),
  q('nn-5-6', 'numbers', 1, 'Which is smallest, two, eight, or five?', row('2', '8', '5'), [n(2), n(5), n(8)], 0),
  q('nn-5-7', 'numbers', 1, 'How many frogs are there?', { rows: [[c('🐸', 7)]], count: true }, [n(6), n(7), n(8)], 1),
  q('nn-5-8', 'numbers', 1, 'What number is missing? Three, four, something, six.', row('3', '4', '?', '6'), [n(4), n(5), n(6)], 1),
  q('nn-6-1', 'numbers', 2, 'Put these numbers in order, from smallest to biggest. Nine, three, fifteen, six.',
    row('9', '3', '15', '6'), [ws('3, 6, 9, 15', 'three, six, nine, fifteen'), ws('6, 3, 9, 15', 'six, three, nine, fifteen'), ws('9, 6, 3, 15', 'nine, six, three, fifteen')], 0),
  q('nn-6-2', 'numbers', 2, 'Aiden has twelve points and his friend has eight. How many more points does Aiden have?',
    row(c('⭐', 12), '−', c('⭐', 8), '=', '?'), [n(3), n(4), n(5)], 1),
  q('nn-6-3', 'numbers', 2, 'Which number is between eleven and fourteen?', row('11', '?', '14'), [n(10), n(12), n(15)], 1),
  q('nn-6-4', 'numbers', 2, 'What number comes right before seventeen?', row('?', '17'), [n(14), n(15), n(16)], 2),
  q('nn-6-5', 'numbers', 2, 'Count by twos. Two, four, six, eight. What comes next?', row('2', '4', '6', '8', '?'), [n(9), n(10), n(11)], 1),
  q('nn-6-6', 'numbers', 2, 'Which number is closest to ten, seven, twelve, or fifteen?', rows(['🎯', '10'], ['7', '12', '15']), [n(7), n(12), n(15)], 1),
  q('nn-6-7', 'numbers', 2, 'Aiden counts five red fish and seven blue fish. How many more blue fish are there?',
    row(c('🐠', 5), 'and', c('🐟', 7)), [n(1), n(2), n(3)], 1),
  q('nn-6-8', 'numbers', 2, 'Count by fives. Five, ten, something, twenty, something. Which numbers are missing?',
    row('5', '10', '?', '20', '?'), [ws('15 and 25', 'fifteen and twenty-five'), ws('12 and 22', 'twelve and twenty-two'), ws('13 and 23', 'thirteen and twenty-three')], 0),

  // ---------- 🔗 word pairs ----------
  q('ww-5-1', 'words', 1, 'Dog goes with puppy. Cat goes with what?', rows(['🐕', '➡️', '🐶'], ['🐈', '➡️', '?']),
    [w('kitten', '🐱'), w('cub', '🐻'), w('chick', '🐥')], 0),
  q('ww-5-2', 'words', 1, 'A shoe goes on your foot. A hat goes on your what?', rows(['👟', '➡️', '🦶'], ['🧢', '➡️', '?']),
    [w('hand', '✋'), w('head', '👦'), w('neck', '🧣')], 1),
  q('ww-5-3', 'words', 1, 'An apple is a fruit. A carrot is a what?', row('🍎', '🥕'),
    [w('fruit', '🍇'), w('vegetable', '🥦'), w('meat', '🍖')], 1),
  q('ww-5-4', 'words', 1, 'Day is bright. Night is what?', row('☀️', '🌙'), [w('loud', '📢'), w('dark', '🌑'), w('warm', '♨️')], 1),
  q('ww-5-5', 'words', 1, 'You eat with a fork. You drink with a what?', rows(['🍴', '➡️', '🍝'], ['?', '➡️', '🥛']),
    [w('spoon', '🥄'), w('plate', '🍽️'), w('cup', '🥤')], 2),
  q('ww-5-6', 'words', 1, 'Rain is wet. Sun is what?', row('🌧️', '☀️'), [w('cold', '🥶'), w('hot', '🥵'), w('windy', '🌬️')], 1),
  q('ww-5-7', 'words', 1, 'A banana is yellow. An apple is what color?', rows(['🍌', '➡️', '🟡'], ['🍎', '➡️', '?']),
    [w('red', '🔴'), w('blue', '🔵'), w('green', '🟢')], 0),
  q('ww-6-1', 'words', 2, 'A bird flies. A fish does what?', rows(['🐦', '➡️', '☁️'], ['🐟', '➡️', '?']),
    [w('swims', '🏊'), w('runs', '🏃'), w('jumps', '🦘')], 0),
  q('ww-6-2', 'words', 2, 'A pen is for writing. Scissors are for what?', rows(['🖊️', '➡️', '✍️'], ['✂️', '➡️', '?']),
    [w('cutting'), w('drawing'), w('gluing')], 0),
  q('ww-6-3', 'words', 2, 'A doctor works in a hospital. A teacher works in a what?', rows(['🧑‍⚕️', '➡️', '🏥'], ['🧑‍🏫', '➡️', '?']),
    [w('store', '🏪'), w('school', '🏫'), w('park', '🏞️')], 1),
  q('ww-6-4', 'words', 2, 'Ice is cold. Fire is what?', row('🧊', '🔥'), [w('hot', '🥵'), w('big', '🐘'), w('loud', '📢')], 0),
  q('ww-6-5', 'words', 2, 'A wheel is part of a car. A wing is part of a what?', rows(['🛞', '➡️', '🚗'], ['🪽', '➡️', '?']),
    [w('boat', '⛵'), w('plane', '✈️'), w('train', '🚆')], 1),
  q('ww-6-6', 'words', 2, 'A kitten grows into a cat. A puppy grows into a what?', rows(['🐱', '➡️', '🐈'], ['🐶', '➡️', '?']),
    [w('bear', '🐻'), w('dog', '🐕'), w('wolf', '🐺')], 1),
  q('ww-6-7', 'words', 2, 'Sad is the opposite of happy. Fast is the opposite of what?', rows(['😢', '↔️', '😄'], ['🐇', '↔️', '?']),
    [w('quick', '⚡'), w('slow', '🐢'), w('loud', '📢')], 1),

  // ---------- 🕵️ story detective ----------
  q('sd-5-1', 'detective', 1, 'Aiden went to the park. He saw three dogs and two cats. Which animal did he see more of?',
    row(c('🐕', 3), 'and', c('🐈', 2)), [w('cats', '🐈'), w('dogs', '🐕'), ws('same', 'the same')], 1),
  q('sd-5-2', 'detective', 1, 'Mia is cold. She puts on her coat. Why did Mia put on her coat?', row('🥶', '🧥'),
    [w('to look nice', '😎'), w('to stay warm', '🧣'), w('to go swimming', '🏊')], 1),
  q('sd-5-3', 'detective', 1, 'Aiden felt tired after playing all day. What would help him feel better?', row('⚽', '🥱'),
    [w('run faster', '🏃'), w('take a rest', '🛌'), w('eat ice cream', '🍦')], 1),
  q('sd-5-4', 'detective', 1, 'Lily has a red umbrella. It is raining outside. Why does Lily take her umbrella?', row('☂️', '🌧️'),
    [w('it looks cool', '😎'), w('to stay dry', '🌂'), w('it is heavy', '🏋️')], 1),
  q('sd-5-5', 'detective', 1, 'The cat sat by the warm fireplace on a cold night. Why was the cat by the fireplace?', row('🐈', '🔥', '🌙'),
    [w('to sleep', '😴'), w('to stay warm', '🧣'), w('to eat', '🍽️')], 1),
  q('sd-5-6', 'detective', 1, 'Jake was hungry. What would Jake probably do next?', row('👦', '😋'),
    [w('go to sleep', '😴'), w('find food', '🍎'), w('play outside', '⚽')], 1),
  q('sd-5-7', 'detective', 1, 'Aiden was happy at the park. Which word means the same as happy?', row('😄'),
    [w('sad', '😢'), w('angry', '😠'), w('joyful', '😁')], 2),
  q('sd-6-1', 'detective', 2, 'You should sleep ten hours a night. Aiden slept eight hours. How many more hours should he have slept?',
    row('10', '−', '8', '=', '?'), [n(1), n(2), n(3)], 1),
  q('sd-6-2', 'detective', 2, 'Sam ate breakfast, then brushed his teeth, then went to school. What did Sam do first?', row('🥣', '🪥', '🏫'),
    [w('brush teeth', '🪥'), w('go to school', '🏫'), w('eat breakfast', '🥣')], 2),
  q('sd-6-3', 'detective', 2, 'The story says the body repairs itself while you sleep. What does repair mean?', row('😴', '🔧'),
    [w('fix and grow', '🔧'), w('eat and drink', '🍽️'), w('run and jump', '🏃')], 0),
  q('sd-6-4', 'detective', 2, 'Tom goes to bed at eight at night and wakes up at seven in the morning. How many hours did Tom sleep?',
    row('🌙', '🕗', '➡️', '🕖', '☀️'), [n(9), n(10), n(11)], 2),
  q('sd-6-5', 'detective', 2, 'Eating chocolate before bed makes it harder to fall asleep. What is the best snack before bed?', row('🍫', '🛏️'),
    [w('chocolate cake', '🎂'), w('warm milk', '🥛'), w('candy bar', '🍬')], 1),
  q('sd-6-6', 'detective', 2, 'Three things help you sleep: no screens, a dark room, and a quiet room. Your room is very bright. What would help the most?',
    row('📵', '🌑', '🤫'), [w('turn off the lights', '💡'), w('turn off the TV', '📺'), w('make the room quiet', '🤫')], 0),
  q('sd-6-7', 'detective', 2, 'It is important to exercise every day to stay healthy. What does exercise mean?', row('💪', '❤️'),
    [w('move your body', '🤸'), w('eat vegetables', '🥦'), w('drink water', '💧')], 0),
]
