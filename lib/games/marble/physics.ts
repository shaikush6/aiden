// Marble Meadow physics: one marble rolling on a top-down meadow. Pure functions, no React, fixed
// 1/120 s substeps so the game, the preview line, the hint solver and the validator all agree exactly.
import type { Ball, Blob, Hole, LevelRules, Log, MarbleEvent, PlayState, Shot, Vec } from './types.ts'

export const W = 800
export const H = 500
/** The hedge around the meadow: the marble bounces off its inner edge. */
export const FIELD = { x0: 28, y0: 28, x1: 772, y1: 472 }
export const BALL_R = 12
export const POST_R = 8
export const SUB = 1 / 120
export const MIN_SPEED = 120
export const MAX_SPEED = 950
/** Bounciness of logs and the hedge (0.8 in the design). Mushrooms give back more than they get. */
const RESTITUTION = 0.8
const BUMPER_BOOST = 1.15
const BUMPER_MIN_OUT = 300
/** Rolling friction: speed falls by DAMP × speed + DECEL every second (much more in sand). */
const DAMP = 1.0
const DECEL = 60
const SAND_DAMP = 3.2
const SAND_DECEL = 220
const REST_SPEED = 7
const MAX_ROLL = 14
const MAGNET_R = 170
const MAGNET_PULL = 520
const FUNNEL = 10

const rad = (deg: number) => (deg * Math.PI) / 180

export function newPlay(hole: Hole): PlayState {
  return {
    ball: { x: hole.start.x, y: hole.start.y, vx: 0, vy: 0, moving: false },
    t: 0,
    acc: 0,
    nextGate: 0,
    open: !hole.gates?.length,
    magnet: false,
    sunk: false,
    rollTime: 0,
    lastRest: { ...hole.start },
  }
}

export function clonePlay(s: PlayState): PlayState {
  return { ...s, ball: { ...s.ball }, lastRest: { ...s.lastRest } }
}

export const speedFor = (power: number) => MIN_SPEED + Math.max(0, Math.min(1, power)) * (MAX_SPEED - MIN_SPEED)

/** Release a shot from where the marble stands. */
export function shoot(s: PlayState, shot: Shot): void {
  const v = speedFor(shot.power)
  s.ball.vx = Math.cos(rad(shot.angle)) * v
  s.ball.vy = Math.sin(rad(shot.angle)) * v
  s.ball.moving = true
  s.lastRest = { x: s.ball.x, y: s.ball.y }
  s.rollTime = 0
}

/** Where a log is at hole time t, and how fast it is moving. */
export function logPose(log: Log, t: number): { x: number; y: number; vx: number; vy: number } {
  if (!log.move) return { x: log.x, y: log.y, vx: 0, vy: 0 }
  const { dx, dy, period, phase = 0 } = log.move
  const w = (2 * Math.PI) / period
  const th = w * t + 2 * Math.PI * phase
  const f = (1 - Math.cos(th)) / 2
  const df = (Math.sin(th) * w) / 2
  return { x: log.x + dx * f, y: log.y + dy * f, vx: dx * df, vy: dy * df }
}

export function inBlob(b: Blob, x: number, y: number, shrink = 0): boolean {
  const a = rad(b.a ?? 0)
  const dx = x - b.x
  const dy = y - b.y
  const lx = dx * Math.cos(a) + dy * Math.sin(a)
  const ly = -dx * Math.sin(a) + dy * Math.cos(a)
  const rx = Math.max(1, b.rx - shrink)
  const ry = Math.max(1, b.ry - shrink)
  return (lx * lx) / (rx * rx) + (ly * ly) / (ry * ry) <= 1
}

/** Push a circle out of a (turned) rectangle. Returns the outward normal and depth, or null if apart. */
function boxContact(cx: number, cy: number, r: number, bx: number, by: number, w: number, h: number, deg: number) {
  const a = rad(deg)
  const c = Math.cos(a)
  const s = Math.sin(a)
  const dx = cx - bx
  const dy = cy - by
  const lx = dx * c + dy * s
  const ly = -dx * s + dy * c
  const hw = w / 2
  const hh = h / 2
  const px = Math.max(-hw, Math.min(hw, lx))
  const py = Math.max(-hh, Math.min(hh, ly))
  let nx = lx - px
  let ny = ly - py
  let d = Math.hypot(nx, ny)
  let depth: number
  if (d > 1e-6) {
    if (d >= r) return null
    nx /= d
    ny /= d
    depth = r - d
  } else {
    // The centre is inside the log: leave by the nearest side.
    const ox = hw - Math.abs(lx)
    const oy = hh - Math.abs(ly)
    if (ox < oy) { nx = Math.sign(lx) || 1; ny = 0; d = ox } else { nx = 0; ny = Math.sign(ly) || 1; d = oy }
    depth = d + r
  }
  return { nx: nx * c - ny * s, ny: nx * s + ny * c, depth }
}

function bounceOff(b: Ball, nx: number, ny: number, e: number, ux = 0, uy = 0): number {
  const rvx = b.vx - ux
  const rvy = b.vy - uy
  const vn = rvx * nx + rvy * ny
  if (vn >= 0) return 0
  b.vx -= (1 + e) * vn * nx
  b.vy -= (1 + e) * vn * ny
  return -vn
}

function segCross(ax: number, ay: number, bx: number, by: number, cx: number, cy: number, dx: number, dy: number): boolean {
  const d = (bx - ax) * (dy - cy) - (by - ay) * (dx - cx)
  if (Math.abs(d) < 1e-9) return false
  const u = ((cx - ax) * (dy - cy) - (cy - ay) * (dx - cx)) / d
  const v = ((cx - ax) * (by - ay) - (cy - ay) * (bx - ax)) / d
  return u >= 0 && u <= 1 && v >= 0 && v <= 1
}

/** Gate posts, as circles the marble bounces off. */
export function gatePosts(hole: Hole): Vec[] {
  return (hole.gates ?? []).flatMap(g => [{ x: g.x1, y: g.y1 }, { x: g.x2, y: g.y2 }])
}

/** Keep a resting marble out of a log that slides into it (it is nudged, it does not start rolling). */
function nudgeResting(hole: Hole, s: PlayState) {
  const b = s.ball
  for (const log of hole.logs) {
    if (!log.move) continue
    const p = logPose(log, s.t)
    const hit = boxContact(b.x, b.y, BALL_R, p.x, p.y, log.w, log.h, log.a ?? 0)
    if (hit) { b.x += hit.nx * hit.depth; b.y += hit.ny * hit.depth }
  }
  b.x = Math.max(FIELD.x0 + BALL_R, Math.min(FIELD.x1 - BALL_R, b.x))
  b.y = Math.max(FIELD.y0 + BALL_R, Math.min(FIELD.y1 - BALL_R, b.y))
}

/** One fixed physics substep. */
export function substep(hole: Hole, rules: LevelRules, s: PlayState, out: MarbleEvent[]): void {
  s.t += SUB
  const b = s.ball
  if (!b.moving || s.sunk) {
    if (!s.sunk) nudgeResting(hole, s)
    return
  }
  s.rollTime += SUB

  // Friction (sand is sticky).
  const sandy = hole.sand?.some(z => inBlob(z, b.x, b.y)) ?? false
  const speed0 = Math.hypot(b.vx, b.vy)
  if (speed0 > 0) {
    const loss = ((sandy ? SAND_DAMP : DAMP) * speed0 + (sandy ? SAND_DECEL : DECEL)) * SUB
    const k = Math.max(0, speed0 - loss) / speed0
    b.vx *= k
    b.vy *= k
  }

  // The burrow: a little funnel at its rim, and the magnet after many shots.
  const cdx = hole.cup.x - b.x
  const cdy = hole.cup.y - b.y
  const cd = Math.hypot(cdx, cdy)
  let pulled = false
  if (s.open && cd > 0.5) {
    if (cd < rules.cupR + FUNNEL) {
      const f = 900 * (1 - cd / (rules.cupR + FUNNEL))
      b.vx += (cdx / cd) * f * SUB
      b.vy += (cdy / cd) * f * SUB
    }
    if (s.magnet && cd < MAGNET_R) {
      const f = MAGNET_PULL * (0.5 + 0.5 * (1 - cd / MAGNET_R))
      b.vx += (cdx / cd) * f * SUB
      b.vy += (cdy / cd) * f * SUB
      pulled = true
    }
  }

  const px = b.x
  const py = b.y
  b.x += b.vx * SUB
  b.y += b.vy * SUB

  // Sinking.
  const speed = Math.hypot(b.vx, b.vy)
  if (s.open && Math.hypot(hole.cup.x - b.x, hole.cup.y - b.y) < rules.cupR - 2 && speed < (s.magnet ? rules.capture * 1.6 : rules.capture)) {
    b.x = hole.cup.x
    b.y = hole.cup.y
    b.vx = 0
    b.vy = 0
    b.moving = false
    s.sunk = true
    out.push({ k: 'sunk' })
    return
  }

  // Hedge.
  const hedge = (nx: number, ny: number) => {
    const sp = bounceOff(b, nx, ny, RESTITUTION)
    if (sp > 25) out.push({ k: 'bounce', x: b.x, y: b.y, speed: sp })
  }
  if (b.x < FIELD.x0 + BALL_R) { b.x = FIELD.x0 + BALL_R; hedge(1, 0) }
  if (b.x > FIELD.x1 - BALL_R) { b.x = FIELD.x1 - BALL_R; hedge(-1, 0) }
  if (b.y < FIELD.y0 + BALL_R) { b.y = FIELD.y0 + BALL_R; hedge(0, 1) }
  if (b.y > FIELD.y1 - BALL_R) { b.y = FIELD.y1 - BALL_R; hedge(0, -1) }

  // Logs (moving ones push with their own speed).
  for (const log of hole.logs) {
    const p = logPose(log, s.t)
    const hit = boxContact(b.x, b.y, BALL_R, p.x, p.y, log.w, log.h, log.a ?? 0)
    if (!hit) continue
    b.x += hit.nx * hit.depth
    b.y += hit.ny * hit.depth
    const sp = bounceOff(b, hit.nx, hit.ny, RESTITUTION, p.vx, p.vy)
    if (sp > 25) out.push({ k: 'bounce', x: b.x, y: b.y, speed: sp })
  }

  // Mushrooms.
  hole.bumpers?.forEach((m, i) => {
    const dx = b.x - m.x
    const dy = b.y - m.y
    const d = Math.hypot(dx, dy)
    const min = m.r + BALL_R
    if (d >= min || d < 1e-6) return
    const nx = dx / d
    const ny = dy / d
    b.x = m.x + nx * min
    b.y = m.y + ny * min
    const vn = b.vx * nx + b.vy * ny
    if (vn >= 0) return
    b.vx -= (1 + BUMPER_BOOST) * vn * nx
    b.vy -= (1 + BUMPER_BOOST) * vn * ny
    const out2 = Math.hypot(b.vx, b.vy)
    if (out2 < BUMPER_MIN_OUT) { b.vx *= BUMPER_MIN_OUT / out2; b.vy *= BUMPER_MIN_OUT / out2 }
    out.push({ k: 'bumper', i, x: m.x, y: m.y })
  })

  // Gate posts, then gates rolled through.
  for (const p of gatePosts(hole)) {
    const dx = b.x - p.x
    const dy = b.y - p.y
    const d = Math.hypot(dx, dy)
    const min = POST_R + BALL_R
    if (d >= min || d < 1e-6) continue
    b.x = p.x + (dx / d) * min
    b.y = p.y + (dy / d) * min
    const sp = bounceOff(b, dx / d, dy / d, RESTITUTION)
    if (sp > 25) out.push({ k: 'bounce', x: b.x, y: b.y, speed: sp })
  }
  hole.gates?.forEach((g, i) => {
    if (!segCross(px, py, b.x, b.y, g.x1, g.y1, g.x2, g.y2)) return
    if (i < s.nextGate) return
    const ok = i === s.nextGate
    out.push({ k: 'gate', i, ok })
    if (ok) {
      s.nextGate++
      if (s.nextGate >= (hole.gates?.length ?? 0) && !s.open) { s.open = true; out.push({ k: 'open' }) }
    }
  })

  // Ponds: splash, and back to where it last stood.
  if (hole.ponds?.some(p => inBlob(p, b.x, b.y, 4))) {
    out.push({ k: 'splash', x: b.x, y: b.y })
    b.x = s.lastRest.x
    b.y = s.lastRest.y
    b.vx = 0
    b.vy = 0
    b.moving = false
    return
  }

  // Coming to rest.
  const sp = Math.hypot(b.vx, b.vy)
  if ((sp < REST_SPEED && !pulled) || s.rollTime > MAX_ROLL) {
    b.vx = 0
    b.vy = 0
    b.moving = false
    s.lastRest = { x: b.x, y: b.y }
    out.push({ k: 'rest' })
  }
}

/** Advance real time dt (seconds) in fixed substeps. */
export function step(hole: Hole, rules: LevelRules, s: PlayState, dt: number, out: MarbleEvent[]): void {
  s.acc += dt
  while (s.acc >= SUB) {
    s.acc -= SUB
    substep(hole, rules, s, out)
  }
}

/** Play one shot to the end (rest, splash or sunk). Returns the events it caused. */
export function simulateShot(hole: Hole, rules: LevelRules, s: PlayState, shot: Shot, maxTime = MAX_ROLL + 1): MarbleEvent[] {
  if (shot.at !== undefined) while (s.t < shot.at - 1e-9) substep(hole, rules, s, [])
  shoot(s, shot)
  const out: MarbleEvent[] = []
  const end = s.t + maxTime
  while (s.ball.moving && !s.sunk && s.t < end) substep(hole, rules, s, out)
  return out
}

export interface Preview { pts: Vec[]; end: 'sunk' | 'splash' | 'rest' | 'cut'; bounces: number }

/** The dotted aiming line: the same physics, looked ahead, stopped after a number of bounces. */
export function previewPath(hole: Hole, rules: LevelRules, from: PlayState, shot: Shot, maxBounces = rules.previewBounces, tail = rules.previewTail): Preview {
  const s = clonePlay(from)
  s.acc = 0
  shoot(s, shot)
  const pts: Vec[] = [{ x: s.ball.x, y: s.ball.y }]
  const out: MarbleEvent[] = []
  let bounces = 0
  let after = -1
  let n = 0
  while (n++ < 120 * 8) {
    const lx = s.ball.x
    const ly = s.ball.y
    out.length = 0
    substep(hole, rules, s, out)
    for (const e of out) {
      if (e.k === 'sunk') { pts.push({ ...hole.cup }); return { pts, end: 'sunk', bounces } }
      if (e.k === 'splash') return { pts, end: 'splash', bounces }
      if (e.k === 'bounce' || e.k === 'bumper') {
        bounces++
        if (bounces >= maxBounces && after < 0) after = 0
      }
    }
    if (after >= 0) {
      after += Math.hypot(s.ball.x - lx, s.ball.y - ly)
      if (after >= tail) { pts.push({ x: s.ball.x, y: s.ball.y }); return { pts, end: 'cut', bounces } }
    }
    if (n % 3 === 0) pts.push({ x: s.ball.x, y: s.ball.y })
    if (!s.ball.moving) { pts.push({ x: s.ball.x, y: s.ball.y }); return { pts, end: 'rest', bounces } }
  }
  return { pts, end: 'cut', bounces }
}

/** The power that rolls a marble about `dist` px on open grass (used to aim by tapping a spot). */
export function powerForDistance(dist: number): number {
  // Stopping distance from speed v: v/DAMP - DECEL/DAMP² · ln(1 + DAMP·v/DECEL). Solve by bisection.
  const stop = (v: number) => v / DAMP - (DECEL / (DAMP * DAMP)) * Math.log(1 + (DAMP * v) / DECEL)
  let lo = MIN_SPEED
  let hi = MAX_SPEED
  if (stop(hi) <= dist) return 1
  if (stop(lo) >= dist) return 0
  for (let i = 0; i < 30; i++) {
    const mid = (lo + hi) / 2
    if (stop(mid) < dist) lo = mid
    else hi = mid
  }
  return (lo - MIN_SPEED) / (MAX_SPEED - MIN_SPEED)
}
