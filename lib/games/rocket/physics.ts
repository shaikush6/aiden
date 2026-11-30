// Rock drift for Rocket Count: round rocks float at a steady speed, bounce off the walls and push each other
// apart so they never overlap. Pure and mutable in place (no allocations per frame), so it runs in a ref
// inside the game loop and can be tested headlessly.
import type { Rand } from './rounds.ts'

export interface Body {
  x: number
  y: number
  vx: number
  vy: number
  /** Radius in px. */
  r: number
  /** False once the rock is blasted: it stops moving and no longer pushes others. */
  active: boolean
  /** False while frozen in place (still pushes others, e.g. the glowing answer rocks). */
  moving: boolean
}

/** Space kept between two rocks' edges. */
export const GAP = 16

/**
 * Place n rocks of radius r inside a W × H field with at least GAP between edges. Tries random spots first;
 * if the field is crowded it falls back to a grid, so it always returns n bodies.
 */
export function spawn(n: number, r: number, W: number, H: number, rng: Rand, speed: number): Body[] {
  const bodies: Body[] = []
  const minD = 2 * r + GAP
  const fits = (x: number, y: number) => bodies.every(b => Math.hypot(b.x - x, b.y - y) >= minD)
  for (let tries = 0; bodies.length < n && tries < 2000; tries++) {
    const x = r + rng() * Math.max(0, W - 2 * r)
    const y = r + rng() * Math.max(0, H - 2 * r)
    if (fits(x, y)) bodies.push(body(x, y, r, rng, speed))
  }
  if (bodies.length < n) {
    // Crowded: spread them on the grid (edge to edge) that keeps rocks furthest apart.
    bodies.length = 0
    let best = { cols: n, rows: 1, score: -Infinity }
    for (let cols = 1; cols <= n; cols++) {
      const rows = Math.ceil(n / cols)
      const sx = cols > 1 ? (W - 2 * r) / (cols - 1) : Infinity
      const sy = rows > 1 ? (H - 2 * r) / (rows - 1) : Infinity
      const score = Math.min(sx, sy)
      if (score > best.score) best = { cols, rows, score }
    }
    const { cols, rows } = best
    for (let i = 0; i < n; i++) {
      const c = i % cols
      const row = Math.floor(i / cols)
      const x = cols > 1 ? r + (c * (W - 2 * r)) / (cols - 1) : W / 2
      const y = rows > 1 ? r + (row * (H - 2 * r)) / (rows - 1) : H / 2
      bodies.push(body(x, y, r, rng, speed))
    }
  }
  return bodies
}

function body(x: number, y: number, r: number, rng: Rand, speed: number): Body {
  const a = rng() * Math.PI * 2
  return { x, y, r, vx: Math.cos(a) * speed, vy: Math.sin(a) * speed, active: true, moving: true }
}

/**
 * Advance dt seconds. Every moving rock keeps the given speed (px/s); collisions swap the velocity along the
 * line between centres and push the pair fully apart, then walls clamp and reflect.
 */
export function step(bodies: Body[], dt: number, W: number, H: number, speed: number): void {
  for (const b of bodies) {
    if (!b.active || !b.moving) continue
    b.x += b.vx * dt
    b.y += b.vy * dt
  }
  // Two passes resolve chains of three rocks touching.
  for (let pass = 0; pass < 2; pass++) {
    for (let i = 0; i < bodies.length; i++) {
      const a = bodies[i]
      if (!a.active) continue
      for (let j = i + 1; j < bodies.length; j++) {
        const b = bodies[j]
        if (!b.active) continue
        const dx = b.x - a.x
        const dy = b.y - a.y
        const minD = a.r + b.r + GAP / 2
        const d2 = dx * dx + dy * dy
        if (d2 >= minD * minD) continue
        const d = Math.sqrt(d2) || 0.001
        const nx = d2 ? dx / d : 1
        const ny = d2 ? dy / d : 0
        const overlap = minD - d
        // A frozen rock does not get pushed; the moving one takes the whole correction.
        const share = a.moving && b.moving ? 0.5 : 1
        if (a.moving) { a.x -= nx * overlap * share; a.y -= ny * overlap * share }
        if (b.moving) { b.x += nx * overlap * share; b.y += ny * overlap * share }
        // Equal masses: exchange the velocity parts along the normal (only if they are moving together).
        const rel = (b.vx - a.vx) * nx + (b.vy - a.vy) * ny
        if (rel < 0) {
          if (a.moving && b.moving) {
            a.vx += rel * nx; a.vy += rel * ny
            b.vx -= rel * nx; b.vy -= rel * ny
          } else if (a.moving) {
            const va = a.vx * nx + a.vy * ny
            if (va > 0) { a.vx -= 2 * va * nx; a.vy -= 2 * va * ny }
          } else if (b.moving) {
            const vb = b.vx * nx + b.vy * ny
            if (vb < 0) { b.vx -= 2 * vb * nx; b.vy -= 2 * vb * ny }
          }
        }
      }
    }
  }
  for (const b of bodies) {
    if (!b.active) continue
    if (b.x < b.r) { b.x = b.r; b.vx = Math.abs(b.vx) }
    if (b.x > W - b.r) { b.x = Math.max(b.r, W - b.r); b.vx = -Math.abs(b.vx) }
    if (b.y < b.r) { b.y = b.r; b.vy = Math.abs(b.vy) }
    if (b.y > H - b.r) { b.y = Math.max(b.r, H - b.r); b.vy = -Math.abs(b.vy) }
    // Keep a steady drift: collisions change direction, never speed.
    const v = Math.hypot(b.vx, b.vy)
    if (v > 0.0001) { b.vx = (b.vx / v) * speed; b.vy = (b.vy / v) * speed }
    else { b.vx = speed; b.vy = 0 }
  }
}

/** The smallest gap between two active rocks' edges (negative means they overlap). Used by the validator. */
export function minEdgeGap(bodies: Body[]): number {
  let best = Infinity
  for (let i = 0; i < bodies.length; i++) {
    for (let j = i + 1; j < bodies.length; j++) {
      const a = bodies[i]
      const b = bodies[j]
      if (!a.active || !b.active) continue
      best = Math.min(best, Math.hypot(a.x - b.x, a.y - b.y) - a.r - b.r)
    }
  }
  return best
}

/** Rock radius for a field: 88 px across at the smallest, up to 120 px on a big screen. */
export function rockRadius(W: number, H: number): number {
  return Math.round(Math.max(88, Math.min(120, Math.min(W, H) / 4.2)) / 2)
}
