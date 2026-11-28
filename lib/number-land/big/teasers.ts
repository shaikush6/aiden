// Brain teasers: tiny math stories. Each one carries its sum as numbers too, so the checker can prove the answer.
// Spoken text is written in words (never digits), like every other line the voice says.

export type TeaserOp = '+' | '−' | '×' | '÷'

export interface Teaser {
  /** What Kit asks (also shown in the speech bubble). */
  q: string
  /** The picture on the question card. */
  icon: string
  answer: number
  /** The sum behind the story, worked left to right: [4, '×', 2] is 4 × 2. */
  sum: (number | TeaserOp)[]
  /** Said after the answer. */
  told: string
}

export const TEASERS: Teaser[] = [
  { q: 'A dog has four legs. How many legs do two dogs have?', icon: '🐕🐕', answer: 8, sum: [4, '×', 2], told: 'Two dogs have eight legs!' },
  { q: 'A spider has eight legs. How many legs do two spiders have?', icon: '🕷️🕷️', answer: 16, sum: [8, '×', 2], told: 'Two spiders have sixteen legs!' },
  { q: 'There are five birds on a tree. Two fly away. Then one comes back. How many birds are on the tree now?', icon: '🐦🌳', answer: 4, sum: [5, '−', 2, '+', 1], told: 'Four birds are on the tree!' },
  { q: 'You have ten fingers. You hide three of them. How many fingers can you see?', icon: '🖐️🖐️', answer: 7, sum: [10, '−', 3], told: 'You can see seven fingers!' },
  { q: 'One hand has five fingers. How many fingers are on three hands?', icon: '🖐️🖐️🖐️', answer: 15, sum: [5, '×', 3], told: 'Three hands have fifteen fingers!' },
  { q: 'I am thinking of a number. If you add two, you get ten. What is my number?', icon: '🤔', answer: 8, sum: [10, '−', 2], told: 'My number is eight!' },
  { q: 'A week has seven days. How many days are in two weeks?', icon: '📅', answer: 14, sum: [7, '×', 2], told: 'Two weeks have fourteen days!' },
  { q: 'A triangle has three sides. How many sides do four triangles have?', icon: '🔺🔺🔺🔺', answer: 12, sum: [3, '×', 4], told: 'Four triangles have twelve sides!' },
  { q: 'A bike has two wheels. A car has four wheels. How many wheels do one bike and one car have together?', icon: '🚲🚗', answer: 6, sum: [2, '+', 4], told: 'Six wheels altogether!' },
  { q: 'Six cookies are shared fairly by three friends. How many cookies does each friend get?', icon: '🍪🧒', answer: 2, sum: [6, '÷', 3], told: 'Each friend gets two cookies!' },
  { q: 'A boy is five years old. How old will he be in three years?', icon: '🎂', answer: 8, sum: [5, '+', 3], told: 'He will be eight years old!' },
  { q: 'A spider has eight legs. An ant has six legs. How many more legs does the spider have?', icon: '🕷️🐜', answer: 2, sum: [8, '−', 6], told: 'The spider has two more legs!' },
  { q: 'What number is ten more than thirty-five?', icon: '🔟', answer: 45, sum: [35, '+', 10], told: 'Ten more than thirty-five is forty-five!' },
  { q: 'Double me and you get twelve. What number am I?', icon: '👯', answer: 6, sum: [12, '÷', 2], told: 'I am six! Six and six make twelve.' },
  { q: 'A cat has four legs. A bird has two legs. How many legs do they have together?', icon: '🐈🐦', answer: 6, sum: [4, '+', 2], told: 'Six legs together!' },
  { q: 'There are twenty kids at the park. Half of them go home. How many kids are still at the park?', icon: '🛝', answer: 10, sum: [20, '÷', 2], told: 'Ten kids are still at the park!' },
  { q: 'What is one hundred take away one?', icon: '💯', answer: 99, sum: [100, '−', 1], told: 'Ninety-nine!' },
  { q: 'How many tens are in sixty?', icon: '🧱', answer: 6, sum: [60, '÷', 10], told: 'Sixty has six tens!' },
  { q: 'An octopus has eight arms. How many arms do two octopuses have?', icon: '🐙🐙', answer: 16, sum: [8, '×', 2], told: 'Two octopuses have sixteen arms!' },
  { q: 'Three frogs sit on a log. Each frog has four legs. How many legs are on the log?', icon: '🐸🐸🐸', answer: 12, sum: [3, '×', 4], told: 'Twelve legs are on the log!' },
  { q: 'A ladybug has six legs. How many legs do three ladybugs have?', icon: '🐞🐞🐞', answer: 18, sum: [6, '×', 3], told: 'Three ladybugs have eighteen legs!' },
  { q: 'There are nine balloons. Four of them pop. How many balloons are left?', icon: '🎈', answer: 5, sum: [9, '−', 4], told: 'Five balloons are left!' },
  { q: 'A pizza is cut into eight slices. You eat three. How many slices are left?', icon: '🍕', answer: 5, sum: [8, '−', 3], told: 'Five slices are left!' },
  { q: 'A star has five points. How many points do four stars have?', icon: '⭐⭐⭐⭐', answer: 20, sum: [5, '×', 4], told: 'Four stars have twenty points!' },
  { q: 'Mom has ten grapes. She eats half of them. How many grapes are left?', icon: '🍇', answer: 5, sum: [10, '÷', 2], told: 'Five grapes are left!' },
  { q: 'What is fifty plus fifty?', icon: '💰', answer: 100, sum: [50, '+', 50], told: 'Fifty plus fifty is one hundred!' },
  { q: 'A chicken has two legs. How many legs do five chickens have?', icon: '🐔', answer: 10, sum: [2, '×', 5], told: 'Five chickens have ten legs!' },
  { q: 'You have seven stickers. A friend gives you seven more. How many stickers do you have now?', icon: '🌟', answer: 14, sum: [7, '+', 7], told: 'Fourteen stickers! Double seven is fourteen.' },
]

/** Works out a teaser's sum left to right. */
export function teaserSum(sum: (number | TeaserOp)[]): number {
  let value = sum[0] as number
  for (let i = 1; i + 1 < sum.length; i += 2) {
    const op = sum[i] as TeaserOp
    const n = sum[i + 1] as number
    value = op === '+' ? value + n : op === '−' ? value - n : op === '×' ? value * n : value / n
  }
  return value
}
