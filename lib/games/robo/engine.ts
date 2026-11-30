// Robo Route rules, with no React: read a puzzle grid, run a program of tiles, and find the shortest
// program (for hints, the "watch this" answer and the validator).
//
// Grid characters: '.' floor, 'R' robot start, 'B' battery, '#' rock, 'S' star (collect it before the
// battery counts), 'I' ice (slide until blocked or off the ice), 'K' key, 'D' door (closed until the key).

export type Dir = 'U' | 'D' | 'L' | 'R'
/** A program tile: an arrow, or a repeat tile that does the NEXT arrow 2 or 3 times. */
export type Tile = Dir | 'x2' | 'x3'

export const ARROWS: Dir[] = ['U', 'L', 'D', 'R']
export const STEP: Record<Dir, { dx: number; dy: number }> = {
  U: { dx: 0, dy: -1 }, D: { dx: 0, dy: 1 }, L: { dx: -1, dy: 0 }, R: { dx: 1, dy: 0 },
}
export const isArrow = (t: Tile): t is Dir => t === 'U' || t === 'D' || t === 'L' || t === 'R'
export const repeatCount = (t: Tile): number => (t === 'x2' ? 2 : t === 'x3' ? 3 : 1)

export interface Puzzle {
  rows: string[]
  /** Program slots (the tile budget). 0 in live mode, where each arrow moves the robot at once. */
  tiles: number
}

export interface Cell { x: number; y: number }

export interface Board {
  w: number
  h: number
  grid: string[][]
  start: Cell
  battery: Cell
  star: Cell | null
  key: Cell | null
}

export function parseBoard(p: Puzzle): Board {
  const grid = p.rows.map(r => r.split(''))
  const find = (ch: string): Cell | null => {
    for (let y = 0; y < grid.length; y++) {
      const x = grid[y].indexOf(ch)
      if (x >= 0) return { x, y }
    }
    return null
  }
  return {
    w: grid[0]?.length ?? 0,
    h: grid.length,
    grid,
    start: find('R') ?? { x: 0, y: 0 },
    battery: find('B') ?? { x: 0, y: 0 },
    star: find('S'),
    key: find('K'),
  }
}

export const cellAt = (b: Board, x: number, y: number): string =>
  (x < 0 || y < 0 || x >= b.w || y >= b.h ? 'OUT' : b.grid[y][x])

/** Where the robot is and what it carries. `pending` is a repeat tile waiting for its arrow. */
export interface RunState { x: number; y: number; star: boolean; key: boolean; pending: number }

export const startState = (b: Board): RunState => ({ x: b.start.x, y: b.start.y, star: false, key: false, pending: 1 })

export type BlockKind = 'rock' | 'edge' | 'door'

/** One square of movement, as the UI plays it. */
export interface Frame {
  x: number
  y: number
  dir: Dir
  /** 'step' = rolled one square, 'slide' = slid on ice, 'bump' = blocked (the robot stays at x, y). */
  kind: 'step' | 'slide' | 'bump'
  /** The arrow tile that made this move (-1 in live mode), and its repeat tile if any. */
  tile: number
  rep: number
  /** Which repeat this is (1-based) when a repeat tile is running. */
  turn: number
  got?: 'star' | 'key'
  block?: BlockKind
  win?: boolean
}

function blocked(b: Board, s: RunState, x: number, y: number): BlockKind | null {
  const c = cellAt(b, x, y)
  if (c === 'OUT') return 'edge'
  if (c === '#') return 'rock'
  if (c === 'D' && !s.key) return 'door'
  return null
}

const wins = (b: Board, s: RunState): boolean => s.x === b.battery.x && s.y === b.battery.y && (!b.star || s.star)

/** Enter a square: pick up what is there. */
function enter(b: Board, s: RunState, x: number, y: number): 'star' | 'key' | undefined {
  s.x = x
  s.y = y
  const c = cellAt(b, x, y)
  if (c === 'S' && !s.star) { s.star = true; return 'star' }
  if (c === 'K' && !s.key) { s.key = true; return 'key' }
  return undefined
}

/**
 * One arrow's worth of movement (one square, then sliding while on ice). Mutates `s`.
 * Returns the frames; the last one says whether it bumped or reached the battery.
 */
export function moveOnce(b: Board, s: RunState, dir: Dir, tile = -1, rep = -1, turn = 1): Frame[] {
  const { dx, dy } = STEP[dir]
  const frames: Frame[] = []
  const block = blocked(b, s, s.x + dx, s.y + dy)
  if (block) {
    frames.push({ x: s.x, y: s.y, dir, kind: 'bump', tile, rep, turn, block })
    return frames
  }
  const got = enter(b, s, s.x + dx, s.y + dy)
  frames.push({ x: s.x, y: s.y, dir, kind: 'step', tile, rep, turn, got, win: wins(b, s) || undefined })
  // Ice: keep sliding until the next square is blocked or we are off the ice. Sliding into a wall is fine.
  while (!wins(b, s) && cellAt(b, s.x, s.y) === 'I' && !blocked(b, s, s.x + dx, s.y + dy)) {
    const g = enter(b, s, s.x + dx, s.y + dy)
    frames.push({ x: s.x, y: s.y, dir, kind: 'slide', tile, rep, turn, got: g, win: wins(b, s) || undefined })
  }
  return frames
}

export type Outcome = 'win' | 'bump' | 'short' | 'nostar'

export interface RunResult {
  frames: Frame[]
  outcome: Outcome
  /** The tile to blame: the arrow that bumped, or -1. */
  failTile: number
  block?: BlockKind
  end: RunState
  /** Tiles used up to and including the one that reached the battery. */
  usedTiles: number
}

/** Run a whole program from the start (or from `from`). Stops at the battery or at the first bump. */
export function runProgram(b: Board, program: Tile[], from?: RunState): RunResult {
  const s: RunState = { ...(from ?? startState(b)) }
  const frames: Frame[] = []
  let rep = -1
  for (let i = 0; i < program.length; i++) {
    const t = program[i]
    if (!isArrow(t)) { s.pending = repeatCount(t); rep = i; continue }
    const times = s.pending
    const repIdx = times > 1 ? rep : -1
    s.pending = 1
    rep = -1
    for (let k = 1; k <= times; k++) {
      const fs = moveOnce(b, s, t, i, repIdx, k)
      frames.push(...fs)
      const last = fs[fs.length - 1]
      if (last.kind === 'bump') return { frames, outcome: 'bump', failTile: i, block: last.block, end: s, usedTiles: i + 1 }
      if (last.win) return { frames, outcome: 'win', failTile: -1, end: s, usedTiles: i + 1 }
    }
  }
  return { frames, outcome: b.star && !s.star ? 'nostar' : 'short', failTile: -1, end: s, usedTiles: program.length }
}

interface Node { x: number; y: number; star: boolean; key: boolean }
const nodeKey = (n: Node) => `${n.x},${n.y},${n.star ? 1 : 0},${n.key ? 1 : 0}`

export interface SolveOptions {
  /** Repeat tiles (x2, x3) may be used. */
  repeat: boolean
  /** Start somewhere other than the puzzle start (with a repeat tile possibly waiting). */
  from?: RunState
  /** Give up on programs longer than this. */
  budget?: number
}

/**
 * The shortest program (fewest tiles) that reaches the battery, or null. Dijkstra over
 * (square, star, key): an arrow costs 1 tile, a repeat tile plus its arrow costs 2.
 */
export function solve(b: Board, opts: SolveOptions): Tile[] | null {
  const from = opts.from ?? startState(b)
  const budget = opts.budget ?? 99
  const startNode: Node = { x: from.x, y: from.y, star: from.star, key: from.key }
  const s0: RunState = { ...startNode, pending: 1 }
  if (wins(b, s0)) return []
  // With a repeat tile waiting, the start is its own node (coming back to that square later is free to move).
  const startK = from.pending > 1 ? 'start' : nodeKey(startNode)
  const dist = new Map<string, number>([[startK, 0]])
  const prev = new Map<string, { from: string; tiles: Tile[] }>()
  const nodes = new Map<string, Node>([[startK, startNode]])
  const open: { key: string; cost: number; first: boolean }[] = [{ key: startK, cost: 0, first: true }]
  let best: { cost: number; from: string; tiles: Tile[] } | null = null

  while (open.length) {
    open.sort((a, c) => a.cost - c.cost)
    const cur = open.shift()!
    if (cur.cost > (dist.get(cur.key) ?? Infinity)) continue
    if (best && cur.cost >= best.cost) break
    const n = nodes.get(cur.key)!
    // The first move may be forced by a repeat tile already placed.
    const options: { times: number; cost: number; tiles: (d: Dir) => Tile[] }[] =
      cur.first && from.pending > 1
        ? [{ times: from.pending, cost: 1, tiles: d => [d] }]
        : [
          { times: 1, cost: 1, tiles: d => [d] },
          ...(opts.repeat ? [2, 3].map(k => ({ times: k, cost: 2, tiles: (d: Dir): Tile[] => [k === 2 ? 'x2' : 'x3', d] })) : []),
        ]
    for (const d of ARROWS) {
      for (const o of options) {
        const s: RunState = { ...n, pending: 1 }
        let ok = true
        let won = false
        for (let k = 0; k < o.times && ok && !won; k++) {
          const fs = moveOnce(b, s, d)
          const last = fs[fs.length - 1]
          if (last.kind === 'bump') ok = false
          else if (last.win) won = true
        }
        if (!ok) continue
        const cost = cur.cost + o.cost
        if (cost > budget) continue
        if (won) {
          if (!best || cost < best.cost) best = { cost, from: cur.key, tiles: o.tiles(d) }
          continue
        }
        const nn: Node = { x: s.x, y: s.y, star: s.star, key: s.key }
        const k = nodeKey(nn)
        if (cost < (dist.get(k) ?? Infinity)) {
          dist.set(k, cost)
          nodes.set(k, nn)
          prev.set(k, { from: cur.key, tiles: o.tiles(d) })
          open.push({ key: k, cost, first: false })
        }
      }
    }
  }
  if (!best) return null
  const out: Tile[] = [...best.tiles]
  let k = best.from
  while (k !== startK) {
    const p = prev.get(k)
    if (!p) break
    out.unshift(...p.tiles)
    k = p.from
  }
  return out
}

export type Hint = { kind: 'add'; tile: Tile } | { kind: 'remove'; index: number } | { kind: 'go' }

/** What would help next while building a program: the next tile, a tile to take away, or GO. */
export function hintFor(b: Board, program: Tile[], budget: number, repeat: boolean): Hint | null {
  const r = runProgram(b, program)
  if (r.outcome === 'win') return { kind: 'go' }
  if (r.outcome === 'bump') return { kind: 'remove', index: r.failTile }
  const left = budget - program.length
  const rest = left > 0 ? solve(b, { repeat, from: r.end, budget: left }) : null
  if (rest && rest.length) return { kind: 'add', tile: rest[0] }
  return program.length ? { kind: 'remove', index: program.length - 1 } : null
}

/** How many times a path of arrows changes direction. */
export function turns(tiles: Tile[]): number {
  const arrows = tiles.filter(isArrow)
  let n = 0
  for (let i = 1; i < arrows.length; i++) if (arrows[i] !== arrows[i - 1]) n++
  return n
}

/** Expand repeat tiles into the arrows they make. */
export function expand(tiles: Tile[]): Dir[] {
  const out: Dir[] = []
  let times = 1
  for (const t of tiles) {
    if (!isArrow(t)) { times = repeatCount(t); continue }
    for (let k = 0; k < times; k++) out.push(t)
    times = 1
  }
  return out
}
