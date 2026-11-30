// Checks for Garden Grid (wired into `npm run quest:check`). Every level is generated from many seeds and at
// every heat; each garden is re-checked from scratch: the answer is a real Latin square, the pre-planted plots
// match it, a full search finds exactly one answer, and it can be finished by looking alone.
import { EXTRA, LINES } from '../lines/garden.ts'
import { checkScript } from '../../reading-quest/script.ts'
import { candidates, clashes, deadEnd, isConsistent, isSolved, type Cell, type Shape } from './grid.ts'
import { countSolutions, solveLogically } from './solver.ts'
import { GARDEN_LEVELS, HEAT_MAX, HEAT_MIN, generatePuzzle, givensFor, rng } from './generate.ts'
import { gardenScore, hint, plant, roundStars, wrongPlants } from './round.ts'

const SEEDS = 150

export function validateGarden(): string[] {
  const errors: string[] = []
  const err = (m: string) => errors.push(`garden: ${m}`)

  // ----- gardens -----
  for (const def of GARDEN_LEVELS) {
    const shape: Shape = { size: def.size, beds: def.beds }
    const seen = new Set<string>()
    for (let heat = HEAT_MIN; heat <= HEAT_MAX; heat++) {
      const target = givensFor(def.level, heat)
      for (let s = 1; s <= SEEDS; s++) {
        const seed = s * 7919 + def.level * 104729 + (heat + 5) * 1299709
        const p = generatePuzzle(def.level, seed, heat)
        const name = `level ${def.level} heat ${heat} seed ${seed}`
        const n = def.size * def.size
        if (p.givens.length !== n || p.solution.length !== n) { err(`${name}: wrong grid size`); continue }
        if (p.size !== def.size || p.beds !== def.beds) err(`${name}: shape does not match the level`)
        if (!isSolved(shape, p.solution)) err(`${name}: the answer breaks a rule`)
        if (p.givens.some((v, i) => v !== null && v !== p.solution[i])) err(`${name}: a pre-planted plot disagrees with the answer`)
        const count = p.givens.filter(v => v !== null).length
        if (count !== target) err(`${name}: ${count} pre-planted plots, expected ${target}`)
        if (count === n) err(`${name}: nothing left to plant`)
        if (countSolutions(shape, p.givens, 3) !== 1) err(`${name}: does not have exactly one answer`)
        const logical = solveLogically(shape, p.givens, def.mode)
        if (logical.some((v, i) => v !== p.solution[i])) err(`${name}: cannot be finished by looking alone`)
        if (!isConsistent(shape, p.givens)) err(`${name}: pre-planted plots clash`)
        if (deadEnd(shape, p.givens)) err(`${name}: starts at a dead end`)
        seen.add(p.givens.map(v => (v === null ? '.' : v)).join(''))
        const again = generatePuzzle(def.level, seed, heat)
        if (again.givens.join() !== p.givens.join()) err(`${name}: same seed made a different garden`)
      }
    }
    if (seen.size < 20) err(`level ${def.level}: only ${seen.size} different gardens, too repetitive`)
  }

  // ----- rule helpers agree with each other -----
  const shape: Shape = { size: 4, beds: true }
  const p = generatePuzzle(5, 42, 0)
  const cells: Cell[] = p.givens.slice()
  for (let i = 0; i < cells.length; i++) {
    if (cells[i] !== null) continue
    for (let v = 0; v < 4; v++) {
      const fits = candidates(shape, cells, i).includes(v)
      if (fits !== (clashes(shape, cells, i, v).length === 0)) err(`candidates and clashes disagree at plot ${i}`)
    }
    if (!candidates(shape, cells, i).includes(p.solution[i])) err(`the answer is not a candidate at plot ${i}`)
  }

  // ----- a child playing at random always gets to a finished garden (with the game's help rules) -----
  for (const def of GARDEN_LEVELS) {
    for (let s = 1; s <= 40; s++) {
      const puzzle = generatePuzzle(def.level, s * 31337, 0)
      const rand = rng(s)
      let board: Cell[] = puzzle.givens.slice()
      let misses = 0
      let done = false
      for (let move = 0; move < 400 && !done; move++) {
        const open = board.flatMap((c, j) => (puzzle.givens[j] === null ? [j] : []))
        const i = open[Math.floor(rand() * open.length)]
        const v = Math.floor(rand() * def.size)
        const out = plant(puzzle, board, i, v)
        if (out.type === 'clash') misses++
        else if (out.type === 'stuck') { board = out.cells.map((c, j) => (out.dig.includes(j) ? null : c)); misses++ }
        else { board = out.cells; misses = 0; done = out.type === 'done' }
        if (!done && misses >= 2) {
          for (const j of wrongPlants(puzzle, board)) board[j] = null
          const h = hint(puzzle, board)
          if (!h) { err(`level ${def.level} seed ${s}: no hint on an unfinished garden`); break }
          if (clashes(puzzle, board, h.cell, h.value).length) err(`level ${def.level} seed ${s}: the hint clashes`)
          board[h.cell] = h.value
          misses = 0
          done = isSolved(puzzle, board)
        }
      }
      if (!done) err(`level ${def.level} seed ${s}: a random player never finished`)
      else if (board.some((c, j) => c !== puzzle.solution[j])) err(`level ${def.level} seed ${s}: finished garden differs from the answer`)
    }
  }
  if (gardenScore(0) !== 3 || gardenScore(9) !== 1 || roundStars(1) !== 3 || roundStars(3) !== 2 || roundStars(4) !== 1) err('scoring rules changed')

  // ----- lines -----
  if (!LINES.pitch) err('the pitch line is missing')
  for (const line of [...Object.values(LINES), ...EXTRA]) {
    if (!line.trim()) err('an empty line')
    if (/\d/.test(line)) err(`"${line}" has a digit (write numbers as words)`)
    if (/[/[]/.test(line)) err(`"${line}" has a / or [ character`)
    checkScript(line).forEach(m => err(`"${line}": ${m}`))
  }
  return errors
}
