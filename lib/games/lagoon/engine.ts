// Letter Lagoon engine: a pure simulation (no React, no DOM) so it can be stepped headlessly in tests.
// Logical space is 800 × 500: sky and the word boxes on top, the boat on the surface, fish in lanes below.
import { DIGRAPHS, LOOK_ALIKE, PLAIN_LETTERS, type Tier } from './words.ts'

export const W = 800
export const H = 500
export const SURFACE = 200
export const HOOK_REST = 186
export const MAX_DEPTH = 468
export const BOAT_MIN = 40
export const BOAT_MAX = 760
export const MAX_FISH = 7
export const MAX_BUBBLES = 40
export const MAX_RIPPLES = 6
/** Distance from the hook to a fish's middle that counts as a catch. */
export const CATCH_R = 46
/** Tap distance that counts as tapping a fish (logical px; the component widens it on small screens). */
export const TAP_R = 64
const DOWN_SPEED = 560
const UP_SPEED = 470
const EMPTY_UP_SPEED = 720
const WRONG_UP_SPEED = 120
const BOAT_GLIDE = 720
const BOAT_KEYS = 400
const WRONG_WIGGLE = 0.55
const LANE_GAP = 190
const ENTRY_OFF = 70

export interface LevelCfg {
  tier: Tier
  /** The word's letters are shown faintly in the boxes (copying). */
  ghost: boolean
  /** No picture: the word is only spoken until it is spelled. */
  hidePicture: boolean
  /** Fish on screen (needed letters + distractors); 0 means "needed letters + minDistract". */
  fish: number
  minDistract: number
  /** Swim speed range in px/s. */
  speed: [number, number]
  lanes: number[]
  /** Chance that a distractor looks like the next letter (b for d...). */
  lookAlike: number
  /** Distractors may be two-letter fish (sh, ck...). */
  digraphs: boolean
}

export const LEVEL_CFG: LevelCfg[] = [
  { tier: 'cvc', ghost: true, hidePicture: false, fish: 0, minDistract: 1, speed: [36, 48], lanes: [292, 402], lookAlike: 0, digraphs: false },
  { tier: 'cvc', ghost: false, hidePicture: false, fish: 5, minDistract: 2, speed: [50, 66], lanes: [292, 402], lookAlike: 0.15, digraphs: false },
  { tier: 'cvc', ghost: false, hidePicture: false, fish: 6, minDistract: 3, speed: [78, 98], lanes: [262, 352, 442], lookAlike: 0.75, digraphs: false },
  { tier: 'four', ghost: false, hidePicture: false, fish: 6, minDistract: 2, speed: [60, 78], lanes: [262, 352, 442], lookAlike: 0.6, digraphs: true },
  { tier: 'long', ghost: false, hidePicture: true, fish: 7, minDistract: 2, speed: [66, 86], lanes: [262, 352, 442], lookAlike: 0.6, digraphs: true },
]

export function levelCfg(level: number): LevelCfg {
  return LEVEL_CFG[Math.max(1, Math.min(LEVEL_CFG.length, Math.round(level))) - 1]
}

export type FishState = 'swim' | 'hooked' | 'flee'

export interface Fish {
  active: boolean
  id: number
  label: string
  x: number
  y: number
  baseY: number
  lane: number
  vx: number
  phase: number
  color: number
  state: FishState
  /** Hooked fish: the right letter (true) or one that will wriggle free (false). */
  good: boolean
  /** Seconds left before a wrong fish wriggles free. */
  wiggle: number
  /** 0..1, grows when the fish appears (for a soft pop-in). */
  grow: number
}

export interface Bubble { active: boolean; x: number; y: number; r: number; vy: number; drift: number }
export interface Ripple { active: boolean; x: number; t: number }

export type HookPhase = 'idle' | 'aim' | 'up'

export interface Hook {
  x: number
  y: number
  phase: HookPhase
  /** Fish being aimed at (homing), or -1 for a drop to a point. */
  target: number
  tx: number
  ty: number
  /** The fish on the hook, or -1. */
  carry: number
  aimT: number
}

export type LagoonEvent =
  | { type: 'drop'; x: number }
  | { type: 'catch'; label: string; good: boolean; x: number; y: number }
  | { type: 'miss'; label: string; x: number; y: number }
  | { type: 'land'; label: string; index: number; x: number; y: number }
  | { type: 'word' }
  | { type: 'empty' }

type Command = { kind: 'fish'; id: number } | { kind: 'point'; x: number; y: number } | { kind: 'straight' }

export interface LagoonState {
  cfg: LevelCfg
  rand: () => number
  time: number
  boatX: number
  /** Boat x the pointer asked for (no drop), or null. */
  boatGoal: number | null
  hook: Hook
  fish: Fish[]
  bubbles: Bubble[]
  ripples: Ripple[]
  /** Labels of the current word's boxes. */
  units: string[]
  filled: number
  wordActive: boolean
  laneDir: number[]
  laneSpeed: number[]
  /** -2..2: harder (more fish, faster) or easier (fewer, slower). */
  heat: number
  /** Seconds of extra-slow swimming after a rough patch. */
  slowT: number
  /** The next fish glows (idle hint). */
  hint: boolean
  /** "Watch this": the game catches the right fish by itself; input is ignored until it lands. */
  assist: boolean
  queued: Command | null
  spawnT: number
  nextId: number
  events: LagoonEvent[]
}

export function createLagoon(cfg: LevelCfg, rand: () => number): LagoonState {
  const fish: Fish[] = Array.from({ length: MAX_FISH }, () => ({
    active: false, id: -1, label: '', x: 0, y: 0, baseY: 0, lane: 0, vx: 0, phase: 0, color: 0, state: 'swim' as FishState, good: false, wiggle: 0, grow: 1,
  }))
  return {
    cfg, rand, time: 0, boatX: W / 2, boatGoal: null,
    hook: { x: W / 2, y: HOOK_REST, phase: 'idle', target: -1, tx: 0, ty: 0, carry: -1, aimT: 0 },
    fish,
    bubbles: Array.from({ length: MAX_BUBBLES }, () => ({ active: false, x: 0, y: 0, r: 0, vy: 0, drift: 0 })),
    ripples: Array.from({ length: MAX_RIPPLES }, () => ({ active: false, x: 0, t: 0 })),
    units: [], filled: 0, wordActive: false,
    laneDir: cfg.lanes.map(() => 1), laneSpeed: cfg.lanes.map(() => 50),
    heat: 0, slowT: 0, hint: false, assist: false, queued: null, spawnT: 0, nextId: 1, events: [],
  }
}

/** The label of the next box to fill, or null when the word is done. */
export function needed(s: LagoonState): string | null {
  return s.wordActive && s.filled < s.units.length ? s.units[s.filled] : null
}

function remainingLabels(s: LagoonState): string[] {
  const out: string[] = []
  for (let i = s.filled; i < s.units.length; i++) if (!out.includes(s.units[i])) out.push(s.units[i])
  return out
}

/** How many fish should be swimming right now. */
export function targetFishCount(s: LagoonState): number {
  const minD = Math.max(1, s.cfg.minDistract - (s.heat <= -1 ? 1 : 0))
  const base = Math.max(s.cfg.fish + (s.heat >= 2 ? 1 : 0) - (s.heat <= -2 ? 1 : 0), remainingLabels(s).length + minD)
  return Math.min(MAX_FISH, base)
}

export function byId(s: LagoonState, id: number): Fish | null {
  for (const f of s.fish) if (f.active && f.id === id) return f
  return null
}

function swimming(f: Fish): boolean {
  return f.active && f.state === 'swim'
}

function visible(f: Fish): boolean {
  return f.x > 30 && f.x < W - 30
}

function pick<T>(s: LagoonState, list: readonly T[]): T {
  return list[Math.floor(s.rand() * list.length) % list.length]
}

/** A distractor label: never one of the word's remaining letters and never one already swimming. */
export function chooseDistractor(s: LagoonState): string {
  const avoid = new Set(remainingLabels(s))
  for (const f of s.fish) if (swimming(f)) avoid.add(f.label)
  const next = needed(s)
  if (next && s.rand() < s.cfg.lookAlike) {
    const alikes = (LOOK_ALIKE[next] ?? []).filter(l => !avoid.has(l))
    if (alikes.length) return pick(s, alikes)
  }
  const pool = s.cfg.digraphs && s.rand() < 0.3 ? DIGRAPHS : PLAIN_LETTERS
  const ok = pool.filter(l => !avoid.has(l))
  if (ok.length) return pick(s, ok)
  const any = PLAIN_LETTERS.filter(l => !avoid.has(l))
  return any.length ? pick(s, any) : 'z'
}

function freeSlot(s: LagoonState): Fish | null {
  for (const f of s.fish) if (!f.active) return f
  return null
}

function laneClear(s: LagoonState, lane: number, x: number): boolean {
  for (const f of s.fish) if (f.active && f.state === 'swim' && f.lane === lane && Math.abs(f.x - x) < LANE_GAP) return false
  return true
}

function laneCount(s: LagoonState, lane: number): number {
  let n = 0
  for (const f of s.fish) if (swimming(f) && f.lane === lane) n++
  return n
}

function place(s: LagoonState, f: Fish, label: string, lane: number, x: number, grow: number) {
  f.active = true
  f.id = s.nextId++
  f.label = label
  f.lane = lane
  f.baseY = s.cfg.lanes[lane]
  f.y = f.baseY
  f.x = x
  f.vx = s.laneDir[lane] * s.laneSpeed[lane]
  f.phase = s.rand() * Math.PI * 2
  f.color = Math.floor(s.rand() * 1000)
  f.state = 'swim'
  f.good = false
  f.wiggle = 0
  f.grow = grow
}

/** A new fish swimming in from the edge of a lane with room, or false when every lane entry is busy. */
function spawnAtEdge(s: LagoonState, label: string): boolean {
  const slot = freeSlot(s)
  if (!slot) return false
  const order = s.cfg.lanes.map((_, i) => i).sort((a, b) => laneCount(s, a) - laneCount(s, b) || s.rand() - 0.5)
  for (const lane of order) {
    const x = s.laneDir[lane] > 0 ? -ENTRY_OFF + 20 : W + ENTRY_OFF - 20
    if (laneClear(s, lane, x)) { place(s, slot, label, lane, x, 1); return true }
  }
  return false
}

/** Start a word: a fresh school is already on screen (the old one swam off during the celebration). */
export function startWord(s: LagoonState, units: string[]) {
  s.units = units
  s.filled = 0
  s.wordActive = true
  s.hint = false
  s.assist = false
  s.queued = null
  s.boatGoal = null
  // Whatever is left of the old school is gone (it swam off during the celebration).
  for (const f of s.fish) f.active = false
  if (s.hook.phase !== 'idle') resetHook(s)
  const mul = 1 + 0.12 * s.heat
  const startDir = s.rand() < 0.5 ? 1 : -1
  s.cfg.lanes.forEach((_, i) => {
    s.laneDir[i] = i % 2 === 0 ? startDir : -startDir
    s.laneSpeed[i] = (s.cfg.speed[0] + s.rand() * (s.cfg.speed[1] - s.cfg.speed[0])) * mul
  })
  // Fresh school: the remaining letters plus distractors, spread over the lanes, all visible.
  const labels = remainingLabels(s)
  const total = targetFishCount(s)
  const free = s.fish.filter(f => !f.active).length
  const want = Math.min(total, free)
  while (labels.length < want) labels.push(chooseDistractorFrom(s, labels))
  shuffle(s, labels)
  const lanes = s.cfg.lanes.length
  const perLane: string[][] = s.cfg.lanes.map(() => [])
  labels.forEach((l, i) => perLane[i % lanes].push(l))
  perLane.forEach((list, lane) => {
    const gap = W / Math.max(1, list.length)
    const off = s.rand() * Math.max(0, gap - LANE_GAP)
    list.forEach((label, k) => {
      const slot = freeSlot(s)
      if (slot) place(s, slot, label, lane, Math.min(W - 70, 70 + off + k * gap + (lane % 2) * gap * 0.35), 0)
    })
  })
}

function chooseDistractorFrom(s: LagoonState, planned: string[]): string {
  // Temporarily treat planned labels as swimming so the school has no repeats.
  const avoid = new Set([...remainingLabels(s), ...planned])
  const next = needed(s)
  if (next && s.rand() < s.cfg.lookAlike) {
    const alikes = (LOOK_ALIKE[next] ?? []).filter(l => !avoid.has(l))
    if (alikes.length) return pick(s, alikes)
  }
  const pool = s.cfg.digraphs && s.rand() < 0.3 ? DIGRAPHS : PLAIN_LETTERS
  const ok = pool.filter(l => !avoid.has(l))
  return ok.length ? pick(s, ok) : chooseDistractor(s)
}

function shuffle<T>(s: LagoonState, a: T[]) {
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(s.rand() * (i + 1))
    ;[a[i], a[j]] = [a[j], a[i]]
  }
}

function resetHook(s: LagoonState) {
  const h = s.hook
  h.phase = 'idle'
  h.target = -1
  h.carry = -1
  h.x = s.boatX
  h.y = HOOK_REST
}

// ---------- Commands (from taps, clicks and keys) ----------

function busy(s: LagoonState): boolean {
  return !s.wordActive || s.assist
}

function run(s: LagoonState, c: Command): boolean {
  const h = s.hook
  if (h.phase === 'up') { s.queued = c; return true }
  if (c.kind === 'fish') {
    const f = byId(s, c.id)
    if (!f || f.state !== 'swim') return false
    h.target = f.id
  } else if (c.kind === 'point') {
    h.target = -1
    h.tx = Math.max(BOAT_MIN, Math.min(BOAT_MAX, c.x))
    h.ty = Math.max(SURFACE + 20, Math.min(MAX_DEPTH, c.y))
  } else {
    h.target = -1
    h.tx = s.boatX
    h.ty = MAX_DEPTH
  }
  if (h.phase === 'idle') s.events.push({ type: 'drop', x: s.boatX })
  h.phase = 'aim'
  h.aimT = 0
  s.boatGoal = null
  return true
}

/** Tap or click on a fish: the boat glides over it and the hook follows it down. */
export function aimFish(s: LagoonState, id: number): boolean {
  return busy(s) ? false : run(s, { kind: 'fish', id })
}

/** Tap on open water: the boat glides there and the hook drops to that depth. */
export function dropAt(s: LagoonState, x: number, y: number): boolean {
  return busy(s) ? false : run(s, { kind: 'point', x, y })
}

/** Space or ↓: drop the hook straight down from where the boat is. */
export function dropStraight(s: LagoonState): boolean {
  return busy(s) ? false : run(s, { kind: 'straight' })
}

/** Tap in the sky: just move the boat there. */
export function moveBoat(s: LagoonState, x: number) {
  if (busy(s) || s.hook.phase !== 'idle') return
  s.boatGoal = Math.max(BOAT_MIN, Math.min(BOAT_MAX, x))
}

/** The swimming fish nearest to (x, y) within r, or null. */
export function fishAt(s: LagoonState, x: number, y: number, r = TAP_R): Fish | null {
  let best: Fish | null = null
  let bestD = r
  for (const f of s.fish) {
    if (!swimming(f) || f.x < -10 || f.x > W + 10) continue
    // Fish are wider than tall: squash the vertical distance a little.
    const d = Math.hypot(x - f.x, (y - f.y) * 1.25)
    if (d < bestD) { bestD = d; best = f }
  }
  return best
}

/**
 * Typing a letter sends the hook to a fish whose label starts with it: the next needed fish if it matches
 * (so "s" finds the "sh" fish when sh comes next), otherwise the nearest such fish. Returns the fish id or -1.
 */
export function typeLetter(s: LagoonState, ch: string): number {
  if (busy(s)) return -1
  const next = needed(s)
  let best: Fish | null = null
  let bestScore = Infinity
  for (const f of s.fish) {
    if (!swimming(f) || !visible(f) || !f.label.startsWith(ch)) continue
    const score = (next && f.label === next && next.startsWith(ch) ? 0 : 10_000) + Math.abs(f.x - s.boatX) + (f.label.length - 1) * 500
    if (score < bestScore) { bestScore = score; best = f }
  }
  if (!best) return -1
  return aimFish(s, best.id) ? best.id : -1
}

/** "Watch this": after two misses the game catches the right fish by itself. */
export function startAssist(s: LagoonState) {
  if (!s.wordActive) return
  s.assist = true
  s.queued = null
}

// ---------- The step ----------

export interface StepInput { left: boolean; right: boolean }

function bubble(s: LagoonState, x: number, y: number, r: number) {
  for (const b of s.bubbles) {
    if (b.active) continue
    b.active = true
    b.x = x
    b.y = y
    b.r = r
    b.vy = 30 + s.rand() * 40
    b.drift = s.rand() * Math.PI * 2
    return
  }
}

function ripple(s: LagoonState, x: number) {
  for (const r of s.ripples) {
    if (r.active) continue
    r.active = true
    r.x = x
    r.t = 0
    return
  }
}

function catchFish(s: LagoonState, f: Fish) {
  const h = s.hook
  const next = needed(s)
  f.state = 'hooked'
  f.good = f.label === next
  f.wiggle = f.good ? 0 : WRONG_WIGGLE
  h.carry = f.id
  h.target = -1
  h.phase = 'up'
  s.events.push({ type: 'catch', label: f.label, good: f.good, x: f.x, y: f.y })
  for (let i = 0; i < 4; i++) bubble(s, f.x + (s.rand() - 0.5) * 40, f.y, 3 + s.rand() * 4)
}

export function step(s: LagoonState, dt: number, input: StepInput) {
  s.events.length = 0
  s.time += dt
  if (s.slowT > 0) s.slowT = Math.max(0, s.slowT - dt)
  const h = s.hook
  const swimMul = s.slowT > 0 ? 0.6 : 1

  // Assist: once the hook is free, aim at the nearest visible right fish.
  if (s.assist && h.phase === 'idle') {
    const next = needed(s)
    let best: Fish | null = null
    for (const f of s.fish) {
      if (swimming(f) && f.label === next && f.x > 70 && f.x < W - 70 && (!best || Math.abs(f.x - s.boatX) < Math.abs(best.x - s.boatX))) best = f
    }
    if (best) run(s, { kind: 'fish', id: best.id })
  }

  // Boat.
  let goal: number | null = null
  if (h.phase === 'aim') {
    const t = h.target >= 0 ? byId(s, h.target) : null
    if (h.target >= 0 && (!t || t.state !== 'swim')) { h.phase = 'up'; h.target = -1 }
    else goal = t ? t.x + t.vx * 0.12 : h.tx
  } else if (h.phase === 'idle') {
    if (input.left !== input.right && !s.assist) {
      s.boatGoal = null
      s.boatX += (input.left ? -1 : 1) * BOAT_KEYS * dt
    } else if (s.boatGoal !== null) {
      goal = s.boatGoal
      if (Math.abs(s.boatGoal - s.boatX) < 2) s.boatGoal = null
    }
  }
  if (goal !== null) {
    const v = Math.max(-BOAT_GLIDE, Math.min(BOAT_GLIDE, (goal - s.boatX) * 8))
    s.boatX += v * dt
  }
  s.boatX = Math.max(BOAT_MIN, Math.min(BOAT_MAX, s.boatX))

  // Hook.
  h.x = s.boatX
  if (h.phase === 'idle') {
    h.y = HOOK_REST + Math.sin(s.time * 2.2) * 3
  } else if (h.phase === 'aim') {
    h.aimT += dt
    const t = h.target >= 0 ? byId(s, h.target) : null
    const ty = t ? t.y : h.ty
    const wasAbove = h.y < SURFACE
    h.y = Math.min(ty, h.y + DOWN_SPEED * dt)
    if (wasAbove && h.y >= SURFACE) ripple(s, h.x)
    if (t) {
      if (Math.hypot(h.x - t.x, h.y - t.y) < CATCH_R) catchFish(s, t)
      else if (h.aimT > 5) { h.phase = 'up'; h.target = -1 }
    } else {
      const near = Math.abs(s.boatX - h.tx) < 30
      if (near && h.y > SURFACE + 10) {
        const f = fishAt(s, h.x, h.y, CATCH_R)
        if (f) catchFish(s, f)
      }
      if (h.phase === 'aim' && h.y >= ty - 0.5 && Math.abs(s.boatX - h.tx) < 6) {
        h.phase = 'up'
        s.events.push({ type: 'empty' })
      }
    }
  } else if (h.phase === 'up') {
    const f = h.carry >= 0 ? byId(s, h.carry) : null
    // A wrong fish is reeled slowly while it wriggles, and always gets free before the surface.
    h.y -= (f ? (f.good ? UP_SPEED : WRONG_UP_SPEED) : EMPTY_UP_SPEED) * dt
    if (f) {
      f.x = h.x
      f.y = h.y + 30
      if (!f.good) {
        f.wiggle -= dt
        if (f.wiggle <= 0 || h.y <= SURFACE + 30) {
          // The wrong fish wriggles free and darts away.
          f.state = 'flee'
          f.vx = (f.x < W / 2 ? 1 : -1) * 380
          h.carry = -1
          s.events.push({ type: 'miss', label: f.label, x: f.x, y: f.y })
          for (let i = 0; i < 5; i++) bubble(s, f.x + (s.rand() - 0.5) * 30, f.y, 3 + s.rand() * 5)
        }
      }
    }
    if (h.y <= SURFACE + 4 && f && f.good) {
      ripple(s, h.x)
      f.active = false
      const index = s.filled
      s.filled++
      h.carry = -1
      s.assist = false
      s.events.push({ type: 'land', label: f.label, index, x: h.x, y: h.y })
      if (s.filled >= s.units.length) {
        s.wordActive = false
        s.hint = false
        s.events.push({ type: 'word' })
        // The school swims off while the word is celebrated.
        for (const o of s.fish) if (swimming(o)) { o.state = 'flee'; o.vx = (o.vx >= 0 ? 1 : -1) * 420 }
      }
    }
    if (h.y <= HOOK_REST) {
      if (h.carry >= 0) { const c = byId(s, h.carry); if (c) c.active = false }
      resetHook(s)
      const q = s.queued
      s.queued = null
      if (q && !busy(s)) run(s, q)
    }
  }

  // Fish.
  for (const f of s.fish) {
    if (!f.active) continue
    if (f.grow < 1) f.grow = Math.min(1, f.grow + dt * 3)
    if (f.state === 'swim') {
      const targeted = h.phase === 'aim' && h.target === f.id
      // A fish being aimed at slows down (curious about the hook) and turns back instead of leaving.
      if (targeted && ((f.vx > 0 && f.x > W - 70) || (f.vx < 0 && f.x < 70))) f.vx = -f.vx
      f.x += f.vx * swimMul * (targeted ? 0.35 : 1) * dt
      f.y = f.baseY + Math.sin(s.time * 1.6 + f.phase) * 7
      if ((f.vx > 0 && f.x > W + ENTRY_OFF) || (f.vx < 0 && f.x < -ENTRY_OFF)) f.active = false
      else if (s.rand() < dt * 0.25) bubble(s, f.x + (f.vx > 0 ? 50 : -50), f.y - 6, 2 + s.rand() * 3)
    } else if (f.state === 'flee') {
      f.x += f.vx * dt
      f.y += 50 * dt
      if (f.x > W + ENTRY_OFF + 40 || f.x < -ENTRY_OFF - 40) f.active = false
    }
  }

  // Spawner: every remaining letter of the word is always swimming (or swimming in right now).
  if (s.wordActive) {
    const left = remainingLabels(s)
    for (const label of left) {
      let present = false
      for (const f of s.fish) if ((swimming(f) && f.label === label) || (f.active && f.state === 'hooked' && f.good && f.label === label)) present = true
      if (!present && !spawnAtEdge(s, label)) {
        // Every slot busy: send the farthest distractor away to make room.
        const extra = s.fish.find(f => swimming(f) && !left.includes(f.label) && h.target !== f.id && !visible(f))
          ?? s.fish.find(f => swimming(f) && !left.includes(f.label) && h.target !== f.id)
        if (extra) { extra.state = 'flee'; extra.vx = (extra.vx >= 0 ? 1 : -1) * 420 }
      }
    }
    s.spawnT -= dt
    if (s.spawnT <= 0) {
      let n = 0
      for (const f of s.fish) if (swimming(f) || (f.active && f.state === 'hooked')) n++
      if (n < targetFishCount(s)) spawnAtEdge(s, chooseDistractor(s))
      s.spawnT = 0.7
    }
  }

  // Bubbles and ripples.
  for (const b of s.bubbles) {
    if (!b.active) continue
    b.y -= b.vy * dt
    b.x += Math.sin(s.time * 3 + b.drift) * 12 * dt
    if (b.y < SURFACE + 4) b.active = false
  }
  for (const r of s.ripples) {
    if (!r.active) continue
    r.t += dt
    if (r.t > 0.9) r.active = false
  }
}

// ---------- Scoring ----------

/** 3 points per word minus 1 per wrong catch (at least 1). */
export function wordScore(wrong: number): number {
  return Math.max(1, 3 - wrong)
}

/** Stars from wrong catches in the whole round: 3 stars for 2 or fewer. */
export function roundStars(wrong: number): 1 | 2 | 3 {
  return wrong <= 2 ? 3 : wrong <= 6 ? 2 : 1
}

export function headline(stars: number): string {
  return stars === 3 ? 'WHAT A CATCH!' : stars === 2 ? 'WORDS SPELLED!' : 'GONE FISHING!'
}

// ---------- Word panel layout (shared by the DOM boxes and the flying letters) ----------

export const PANEL_TOP = 10
export const PANEL_H = 112
export const PIC_W = 112
const SLOT_W1 = 88
const SLOT_W2 = 122
const SLOT_GAP = 12
const PIC_GAP = 22

export interface PanelLayout { picX: number; slots: { x: number; w: number }[]; width: number }

/** Where the picture card and each letter box sit (logical px), centred at the top of the stage. */
export function panelLayout(units: string[]): PanelLayout {
  const widths = units.map(u => (u.length > 1 ? SLOT_W2 : SLOT_W1))
  const width = PIC_W + PIC_GAP + widths.reduce((a, b) => a + b, 0) + SLOT_GAP * Math.max(0, units.length - 1)
  const left = (W - width) / 2
  let x = left + PIC_W + PIC_GAP
  const slots = widths.map(w => { const s = { x, w }; x += w + SLOT_GAP; return s })
  return { picX: left, slots, width }
}
