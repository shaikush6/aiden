// Everything Day and Night says. Every spoken sentence must be listed here (fixed text) or in EXTRA (a finite,
// generated list), so the allowlisted voice can say it. Speak them with say(LINES.x) / say(...EXTRA lines).
export const LINES = {
  pitch: 'Spin the Earth to make day and night!',
  spin: 'Spin the Earth!',
  teachDay: 'The Sun lights one side of the Earth. That side has day.',
  teachNight: 'The side away from the Sun has night.',
  teachTimes: 'Watch the window. Find morning, lunchtime, sunset and bedtime!',
  teachTwo: 'Now two places at once!',
  hintDay: 'Turn it to face the Sun!',
  hintNight: 'Turn it away from the Sun!',
  hintMorning: 'Morning is where the Sun comes up.',
  hintLunch: 'At lunchtime it faces the Sun right in the middle.',
  hintSunset: 'Sunset is where the Sun goes down.',
  hintBedtime: 'Bedtime is deep on the dark side.',
  hintTwo: 'One place faces the Sun. The other faces away.',
  always: 'It is always day somewhere!',
  win: 'You are a space scientist!',
} as const

/** Places on the Earth, and how a sentence names them. */
export const PLACE_PHRASE = { home: 'at home', school: 'at school', farm: 'at the farm', city: 'in the city' } as const
/** Times of day a challenge can ask for. */
export const TIME_WORD = {
  day: 'day', night: 'night', morning: 'morning', lunchtime: 'lunchtime', sunset: 'sunset', bedtime: 'bedtime',
} as const

export type PlaceId = keyof typeof PLACE_PHRASE
export type TargetId = keyof typeof TIME_WORD

/** "Make it morning at the farm!" */
export function oneLine(target: TargetId, place: PlaceId): string {
  return `Make it ${TIME_WORD[target]} ${PLACE_PHRASE[place]}!`
}

/** "Make it day at home and night in the city!" */
export function twoLine(t1: TargetId, p1: PlaceId, t2: TargetId, p2: PlaceId): string {
  return `Make it ${TIME_WORD[t1]} ${PLACE_PHRASE[p1]} and ${TIME_WORD[t2]} ${PLACE_PHRASE[p2]}!`
}

/** Places on opposite sides of the Earth (two-place challenges use these pairs). */
export const OPPOSITE_PAIRS: [PlaceId, PlaceId][] = [['home', 'city'], ['school', 'farm']]
/** Target pairs for two opposite places: one faces the Sun, the other faces away. */
export const TWO_TARGETS: [TargetId, TargetId][] = [['day', 'night'], ['night', 'day'], ['lunchtime', 'bedtime'], ['bedtime', 'lunchtime']]

/** Short cheers, said at most every second right answer. */
export const PRAISE = ['Yes, you did it!', 'Nice spinning!', 'Well done, scientist!'] as const

const PLACES = Object.keys(PLACE_PHRASE) as PlaceId[]
const TARGETS = Object.keys(TIME_WORD) as TargetId[]

/** Extra lines built from data (still a fixed, finite list). */
export const EXTRA: string[] = [
  ...TARGETS.flatMap(t => PLACES.map(p => oneLine(t, p))),
  ...OPPOSITE_PAIRS.flatMap(([a, b]) => TWO_TARGETS.map(([ta, tb]) => twoLine(ta, a, tb, b))),
  ...PRAISE,
]
