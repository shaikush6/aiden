// A small shot finder: tries many directions and powers from where the marble stands and keeps the
// most forgiving shot that sinks it (or, failing that, the one that leaves it closest by the walking
// path around logs and ponds). Used for the "Watch this." hint after two missed shots on a hole.
import { BALL_R, FIELD, POST_R, clonePlay, gatePosts, inBlob, simulateShot } from './physics.ts'
import type { Hole, LevelRules, PlayState, Shot, Vec } from './types.ts'

export interface Found { shot: Shot; sinks: boolean }

const CELL = 10
const COLS = Math.ceil(800 / CELL)
const ROWS = Math.ceil(500 / CELL)

/** True when a marble centred here would touch a log (where it starts), a post, a mushroom or a pond. */
function blocked(hole: Hole, x: number, y: number): boolean {
  const r = BALL_R + 2
  if (x < FIELD.x0 + r || x > FIELD.x1 - r || y < FIELD.y0 + r || y > FIELD.y1 - r) return true
  for (const l of hole.logs) {
    if (l.move) continue
    const a = ((l.a ?? 0) * Math.PI) / 180
    const dx = x - l.x
    const dy = y - l.y
    const lx = Math.abs(dx * Math.cos(a) + dy * Math.sin(a))
    const ly = Math.abs(-dx * Math.sin(a) + dy * Math.cos(a))
    const ox = Math.max(0, lx - l.w / 2)
    const oy = Math.max(0, ly - l.h / 2)
    if (Math.hypot(ox, oy) < r) return true
  }
  if (gatePosts(hole).some(p => Math.hypot(x - p.x, y - p.y) < POST_R + r)) return true
  if (hole.bumpers?.some(m => Math.hypot(x - m.x, y - m.y) < m.r + r)) return true
  return hole.ponds?.some(p => inBlob(p, x, y, -2)) ?? false
}

/** Distance fields for the current hole only (a new hole drops the old ones, so nothing piles up). */
let fieldsHole: Hole | null = null
const fields = new Map<string, Float64Array>()

/** Walking distance from every cell to `to`, going around obstacles (Dijkstra on a 10 px grid). */
function fieldTo(hole: Hole, to: Vec): Float64Array {
  if (fieldsHole !== hole) { fields.clear(); fieldsHole = hole }
  const key = `${Math.round(to.x)},${Math.round(to.y)}`
  const hit = fields.get(key)
  if (hit) return hit
  const n = COLS * ROWS
  const dist = new Float64Array(n).fill(Infinity)
  const open = new Uint8Array(n)
  for (let i = 0; i < n; i++) open[i] = blocked(hole, (i % COLS) * CELL + CELL / 2, Math.floor(i / COLS) * CELL + CELL / 2) ? 0 : 1
  const start = Math.min(ROWS - 1, Math.floor(to.y / CELL)) * COLS + Math.min(COLS - 1, Math.floor(to.x / CELL))
  dist[start] = 0
  open[start] = 1
  // A small binary heap of [distance, cell].
  const heap: [number, number][] = [[0, start]]
  const push = (d: number, c: number) => {
    heap.push([d, c])
    let i = heap.length - 1
    while (i > 0) { const p = (i - 1) >> 1; if (heap[p][0] <= heap[i][0]) break; [heap[p], heap[i]] = [heap[i], heap[p]]; i = p }
  }
  const pop = (): [number, number] => {
    const top = heap[0]
    const last = heap.pop() as [number, number]
    if (heap.length) {
      heap[0] = last
      let i = 0
      for (;;) {
        const l = i * 2 + 1
        const r = l + 1
        let m = i
        if (l < heap.length && heap[l][0] < heap[m][0]) m = l
        if (r < heap.length && heap[r][0] < heap[m][0]) m = r
        if (m === i) break
        ;[heap[m], heap[i]] = [heap[i], heap[m]]
        i = m
      }
    }
    return top
  }
  const steps: [number, number, number][] = [[1, 0, 1], [-1, 0, 1], [0, 1, 1], [0, -1, 1], [1, 1, Math.SQRT2], [1, -1, Math.SQRT2], [-1, 1, Math.SQRT2], [-1, -1, Math.SQRT2]]
  while (heap.length) {
    const [d, c] = pop()
    if (d > dist[c]) continue
    const cx = c % COLS
    const cy = Math.floor(c / COLS)
    for (const [sx, sy, w] of steps) {
      const nx = cx + sx
      const ny = cy + sy
      if (nx < 0 || ny < 0 || nx >= COLS || ny >= ROWS) continue
      const nc = ny * COLS + nx
      if (!open[nc]) continue
      const nd = d + w * CELL
      if (nd < dist[nc]) { dist[nc] = nd; push(nd, nc) }
    }
  }
  fields.set(key, dist)
  return dist
}

function pathDistance(hole: Hole, from: Vec, to: Vec): number {
  const f = fieldTo(hole, to)
  const cx = Math.max(0, Math.min(COLS - 1, Math.floor(from.x / CELL)))
  const cy = Math.max(0, Math.min(ROWS - 1, Math.floor(from.y / CELL)))
  let best = f[cy * COLS + cx]
  // A marble resting against a log can sit in a blocked cell: use the nearest open neighbour.
  if (!Number.isFinite(best)) {
    for (let oy = -2; oy <= 2; oy++) for (let ox = -2; ox <= 2; ox++) {
      const x = cx + ox
      const y = cy + oy
      if (x >= 0 && y >= 0 && x < COLS && y < ROWS) best = Math.min(best, f[y * COLS + x] + Math.hypot(ox, oy) * CELL)
    }
  }
  return Number.isFinite(best) ? best : 2000 + Math.hypot(from.x - to.x, from.y - to.y)
}

/** Where the marble should head next: the next number gate, or the burrow. */
export function nextGoal(hole: Hole, s: PlayState): Vec {
  const g = !s.open ? hole.gates?.[s.nextGate] : undefined
  return g ? { x: (g.x1 + g.x2) / 2, y: (g.y1 + g.y2) / 2 } : hole.cup
}

/** How good a finished shot is: sunk beats a new gate, which beats ending near the goal. */
function scoreOf(hole: Hole, before: PlayState, after: PlayState, splashed: boolean): number {
  if (after.sunk) return 10_000
  if (splashed) return -1
  const gates = (after.nextGate - before.nextGate) * 3000
  return gates + 2500 - pathDistance(hole, after.ball, nextGoal(hole, after))
}

/**
 * A shot search that can be spread over several frames: each run() call tries one power level (one row of
 * directions) and returns the answer once every row is done.
 */
export function shotSearch(hole: Hole, rules: LevelRules, from: PlayState, angleStep = 3, powers = 9) {
  const start = clonePlay(from)
  const angles = Math.round(360 / angleStep)
  const grid: number[][] = []
  let best: { a: number; p: number; v: number } | null = null

  const finish = (): Found => {
    if (!best) return { shot: { angle: 0, power: 0.5 }, sinks: false }
    // Among sinking shots, prefer the middle of the widest run of neighbouring angles that also sink.
    let pick = best
    if (best.v >= 10_000) {
      let widest = -1
      grid.forEach((row, pi) => {
        for (let ai = 0; ai < angles; ai++) {
          if (row[ai] < 10_000) continue
          let l = 0
          let r = 0
          while (l < angles && row[(ai - l - 1 + angles) % angles] >= 10_000) l++
          while (r < angles && row[(ai + r + 1) % angles] >= 10_000) r++
          const width = Math.min(l, r) * 2 + (pi > 0 && grid[pi - 1][ai] >= 10_000 ? 1 : 0) + (pi < powers - 1 && grid[pi + 1][ai] >= 10_000 ? 1 : 0)
          if (width > widest) { widest = width; pick = { a: ai, p: pi, v: row[ai] } }
        }
      })
    }
    return { shot: { angle: pick.a * angleStep, power: (pick.p + 1) / powers }, sinks: pick.v >= 10_000 }
  }

  return {
    run(): Found | null {
      const pi = grid.length
      if (pi >= powers) return finish()
      const power = (pi + 1) / powers
      const row: number[] = []
      for (let ai = 0; ai < angles; ai++) {
        const s = clonePlay(start)
        s.acc = 0
        const ev = simulateShot(hole, rules, s, { angle: ai * angleStep, power })
        const v = scoreOf(hole, start, s, ev.some(e => e.k === 'splash'))
        row.push(v)
        if (!best || v > best.v) best = { a: ai, p: pi, v }
      }
      grid.push(row)
      return grid.length >= powers ? finish() : null
    },
  }
}
