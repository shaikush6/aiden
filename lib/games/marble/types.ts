// Marble Meadow data shapes. Logical space is 800 × 500, y grows downward, angles are in degrees
// (0 = right, 90 = down). Holes are authored as plain data so they can be checked without React.

export interface Vec { x: number; y: number }

/** A log (wall): a rounded rectangle centred at x, y, `w` long and `h` thick, turned by `a` degrees. */
export interface Log {
  x: number
  y: number
  w: number
  h: number
  a?: number
  /** A moving log slides by (dx, dy) and back once every `period` seconds, starting at `phase` (0..1). */
  move?: { dx: number; dy: number; period: number; phase?: number }
}

/** A bumper mushroom: a circle that bounces the marble harder than it came in. */
export interface Disc { x: number; y: number; r: number }

/** A pond or a sand patch: an ellipse turned by `a` degrees. */
export interface Blob { x: number; y: number; rx: number; ry: number; a?: number }

/** A number gate: two posts; the marble must roll between them, gates in counting order. */
export interface Gate { n: number; x1: number; y1: number; x2: number; y2: number }

/** One shot: direction, power (0..1) and, for holes with moving logs, the hole clock when it is released. */
export interface Shot { angle: number; power: number; at?: number }

export interface Hole {
  start: Vec
  cup: Vec
  /** Shots that par this hole ("can you do it in three?"). */
  target: number
  logs: Log[]
  ponds?: Blob[]
  sand?: Blob[]
  bumpers?: Disc[]
  gates?: Gate[]
  /** A known good way to sink it (checked by validateMarble), within `target` shots. */
  solution: Shot[]
  /** What the guide says about this hole. */
  tip?: 'bank' | 'gates' | 'pond' | 'mushroom' | 'sand' | 'moving'
}

/** How a level plays: burrow size, how slow the marble must be to drop in, and how much preview line is drawn. */
export interface LevelRules {
  cupR: number
  capture: number
  /** Bounces drawn in the preview line (Infinity = the whole path) and how far it goes after the last one. */
  previewBounces: number
  previewTail: number
  /** Shots on one hole before the burrow's magnet switches on. */
  magnetAfter: number
}

export interface Ball { x: number; y: number; vx: number; vy: number; moving: boolean }

/** Everything that changes while a hole is played. Plain data: copy it to look ahead (preview, solver). */
export interface PlayState {
  ball: Ball
  /** Hole clock in seconds (moving logs follow it). */
  t: number
  /** Leftover time below one physics substep. */
  acc: number
  /** Index (in counting order) of the next gate to roll through. */
  nextGate: number
  /** The burrow is open once every gate is passed (always open on holes without gates). */
  open: boolean
  magnet: boolean
  sunk: boolean
  rollTime: number
  /** Where the marble last stood still (a splash brings it back here). */
  lastRest: Vec
}

export type MarbleEvent =
  | { k: 'bounce'; x: number; y: number; speed: number }
  | { k: 'bumper'; i: number; x: number; y: number }
  | { k: 'splash'; x: number; y: number }
  | { k: 'gate'; i: number; ok: boolean }
  | { k: 'open' }
  | { k: 'sunk' }
  | { k: 'rest' }
