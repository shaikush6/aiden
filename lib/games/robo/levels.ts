// The Robo Route puzzles: 12 hand-picked grids per level, 5 drawn per round. Every one is proven
// solvable within its tile budget by validateRobo() (the shortest program is found by the solver,
// not stored, so it can never drift from the grid).
//
// Grid key: R robot, B battery, # rock, S star, I ice, K key, D door, . floor.
import type { Puzzle } from './engine.ts'

export interface RoboLevel {
  level: number
  cols: number
  rows: number
  /** Live mode: each arrow moves the robot at once (no program, no GO). */
  live: boolean
  /** The x2 / x3 repeat tiles are on the pad. */
  repeat: boolean
  puzzles: Puzzle[]
}

export const PUZZLES_PER_ROUND = 5

export const ROBO_LEVELS: RoboLevel[] = [
  {
    // 4 × 3, live mode, straight lines.
    level: 1, cols: 4, rows: 3, live: true, repeat: false,
    puzzles: [
      { rows: ['R.B.', '....', '....'], tiles: 0 },
      { rows: ['....', '....', '.B.R'], tiles: 0 },
      { rows: ['R...', '....', 'B...'], tiles: 0 },
      { rows: ['.B..', '....', '.R..'], tiles: 0 },
      { rows: ['.R.B', '....', '#...'], tiles: 0 },
      { rows: ['...R', '#...', '...B'], tiles: 0 },
      { rows: ['B...', '....', 'R.#.'], tiles: 0 },
      { rows: ['...B', '....', '..#R'], tiles: 0 },
      { rows: ['....', 'R..B', '....'], tiles: 0 },
      { rows: ['B..R', '....', '....'], tiles: 0 },
      { rows: ['..#.', 'R..B', '....'], tiles: 0 },
      { rows: ['....', '..#.', 'B..R'], tiles: 0 },
    ],
  },
  {
    // 5 × 4, live mode, one turn, a rock blocks one of the two ways round.
    level: 2, cols: 5, rows: 4, live: true, repeat: false,
    puzzles: [
      { rows: ['.....', '...R.', '.B.#.', '...#.'], tiles: 0 },
      { rows: ['....#', '.B...', '.#.#.', '..R..'], tiles: 0 },
      { rows: ['....R', '#.#..', '...B#', '.....'], tiles: 0 },
      { rows: ['#....', '...B.', '.....', '..R#.'], tiles: 0 },
      { rows: ['#....', '.....', '...#R', '..B..'], tiles: 0 },
      { rows: ['....#', '.....', '.B...', '.#.#R'], tiles: 0 },
      { rows: ['..#..', '.....', '.R.#.', '....B'], tiles: 0 },
      { rows: ['....B', '.R.#.', '....#', '...#.'], tiles: 0 },
      { rows: ['.B...', '.#...', '...R.', '..#..'], tiles: 0 },
      { rows: ['.#...', '...#B', 'R....', '..#..'], tiles: 0 },
      { rows: ['.....', '...#.', 'R....', '.#.#B'], tiles: 0 },
      { rows: ['#....', '....R', '.....', 'B..#.'], tiles: 0 },
    ],
  },
  {
    // 5 × 4, plan first, then GO. At most 5 tiles.
    level: 3, cols: 5, rows: 4, live: false, repeat: false,
    puzzles: [
      { rows: ['..#R.', '....#', '.....', '##B..'], tiles: 5 },
      { rows: ['....R', '.#..#', '.#..B', '.....'], tiles: 5 },
      { rows: ['R....', '#.#..', '..B.#', '.....'], tiles: 5 },
      { rows: ['.....', '.R...', '.#...', '#..B.'], tiles: 5 },
      { rows: ['..R#B', '.....', '....#', '.....'], tiles: 5 },
      { rows: ['#...#', '.....', '.B##R', '.....'], tiles: 5 },
      { rows: ['#.R..', '.....', '.....', '..#.B'], tiles: 5 },
      { rows: ['R...#', '..#..', '#....', '#.B..'], tiles: 5 },
      { rows: ['#.B.#', '.....', '.....', 'R....'], tiles: 5 },
      { rows: ['.R...', '.#...', '#....', '..#B.'], tiles: 5 },
      { rows: ['..B..', '.....', '#.#..', '..R.#'], tiles: 5 },
      { rows: ['R...#', '..#..', '#....', '.#B..'], tiles: 5 },
    ],
  },
  {
    // 6 × 4, two turns, grab the star on the way.
    level: 4, cols: 6, rows: 4, live: false, repeat: false,
    puzzles: [
      { rows: ['....#.', '.....#', '..R..#', '.S..B.'], tiles: 7 },
      { rows: ['....#.', '..S...', '..R..#', 'B.....'], tiles: 7 },
      { rows: ['...#R.', '..B...', '.#S...', '.....#'], tiles: 7 },
      { rows: ['......', '..R.#.', '.....#', '.S.B..'], tiles: 7 },
      { rows: ['.#RS..', '...#..', '.#....', '.B.#..'], tiles: 8 },
      { rows: ['.B..S.', '#.....', '.##...', '...R..'], tiles: 9 },
      { rows: ['.R....', '..S..#', '#.#..#', '..B...'], tiles: 8 },
      { rows: ['#R.#B.', '.....S', '......', '...#..'], tiles: 9 },
      { rows: ['.....#', '....#.', '#B...#', '...R.S'], tiles: 9 },
      { rows: ['......', '#S....', '...R.#', '..#B..'], tiles: 9 },
      { rows: ['...##.', 'S.....', '......', 'B.#.R.'], tiles: 10 },
      { rows: ['......', '..R...', '.#..S#', 'B....#'], tiles: 10 },
    ],
  },
  {
    // 6 × 5, repeat tiles; too few slots to do it with arrows alone.
    level: 5, cols: 6, rows: 5, live: false, repeat: true,
    puzzles: [
      { rows: ['..B...', '.##...', '##....', '...#.R', '......'], tiles: 5 },
      { rows: ['....#.', '...R.#', '......', '...#..', 'B.....'], tiles: 5 },
      { rows: ['....B.', '......', '.....#', '.R#..#', '......'], tiles: 5 },
      { rows: ['......', '#..B..', '.....#', '#....#', 'R....#'], tiles: 5 },
      { rows: ['..B.#.', '....#.', '#...#R', '......', '......'], tiles: 6 },
      { rows: ['..#...', '......', '.R#..#', '.#....', '....B.'], tiles: 6 },
      { rows: ['...#.B', '....#.', '##.#..', '.R....', '......'], tiles: 6 },
      { rows: ['#R....', '...###', '...#B.', '......', '......'], tiles: 6 },
      { rows: ['.#...R', '.#.#..', '#.#...', 'B.....', '......'], tiles: 7 },
      { rows: ['.....#', 'B.....', '...#.#', '......', '.....R'], tiles: 7 },
      { rows: ['#....R', '......', '...###', '.#...B', '......'], tiles: 7 },
      { rows: ['......', '......', '...#..', '..#.R.', 'B.###.'], tiles: 8 },
    ],
  },
  {
    // 7 × 5, ice (slide until something stops you), keys and doors. Repeat tiles stay.
    level: 6, cols: 7, rows: 5, live: false, repeat: true,
    puzzles: [
      { rows: ['#......', '.I..#..', '.I.....', '.I.IB#.', 'R.#I...'], tiles: 5 },
      { rows: ['...I...', '.#.I.#.', '...I...', '.B.I..R', 'II....#'], tiles: 5 },
      { rows: ['...B...', '...I..#', '...III.', '....#..', '.R..#..'], tiles: 6 },
      { rows: ['.......', '....##.', '.R.II..', '....#..', '...IIIB'], tiles: 6 },
      { rows: ['B...#..', '..IIII.', '..I#...', '..I.R..', '#.I...#'], tiles: 6 },
      { rows: ['.......', '....#B.', '.....#.', '.....#.', 'RIII...'], tiles: 7 },
      { rows: ['.R.....', '...K...', '###D###', '...I...', '...IIIB'], tiles: 7 },
      { rows: ['...#...', '..K#...', 'R..DIIB', '...#...', '...#...'], tiles: 8 },
      { rows: ['R.#....', '..#.IIB', 'K.D....', '..#....', '..#....'], tiles: 8 },
      { rows: ['R..#...', '...#.B.', '.K.D...', '...#...', '...#...'], tiles: 9 },
      { rows: ['.B.#...', '...#...', '...DK..', '...#..#', '...#IIR'], tiles: 9 },
      { rows: ['....#.B', '....#..', '...KD..', '#...#..', 'RIII#..'], tiles: 9 },
    ],
  },
]

export const roboLevel = (level: number): RoboLevel =>
  ROBO_LEVELS[Math.max(0, Math.min(ROBO_LEVELS.length - 1, level - 1))]
