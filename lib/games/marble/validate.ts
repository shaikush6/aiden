// Checks for Marble Meadow (wired into `npm run quest:check`). Every hole's known good solution is replayed
// through the real physics and must reach the burrow within the hole's target; the last shot must also be
// forgiving (most small nudges of aim and power still sink it). Layout and spoken lines are checked too.
import { EXTRA, LINES, TARGET_WORDS, targetLine } from '../lines/marble.ts'
import { HOLES, HOLES_PER_ROUND, LEVEL_RULES } from './holes.ts'
import { BALL_R, FIELD, clonePlay, gatePosts, inBlob, logPose, newPlay, simulateShot } from './physics.ts'
import { holePoints, pickHoles, roundStars, rulesFor } from './round.ts'
import type { Hole, LevelRules, PlayState, Shot, Vec } from './types.ts'

const LEVEL_COUNT = 5

function touchesLog(hole: Hole, p: Vec, pad: number): boolean {
  return hole.logs.some(l => {
    const { x, y } = l.move ? logPose(l, 0) : l
    const a = ((l.a ?? 0) * Math.PI) / 180
    const dx = p.x - x
    const dy = p.y - y
    const lx = Math.abs(dx * Math.cos(a) + dy * Math.sin(a))
    const ly = Math.abs(-dx * Math.sin(a) + dy * Math.cos(a))
    return Math.hypot(Math.max(0, lx - l.w / 2), Math.max(0, ly - l.h / 2)) < pad
  })
}

function placementProblems(hole: Hole, rules: LevelRules, at: (m: string) => void) {
  for (const [name, p, pad] of [['start', hole.start, BALL_R + 4], ['burrow', hole.cup, rules.cupR + 2]] as const) {
    if (p.x - pad < FIELD.x0 || p.x + pad > FIELD.x1 || p.y - pad < FIELD.y0 || p.y + pad > FIELD.y1) at(`${name} is outside the meadow`)
    if (touchesLog(hole, p, pad)) at(`${name} touches a log`)
    if (hole.ponds?.some(z => inBlob(z, p.x, p.y, -pad))) at(`${name} is in a pond`)
    if (hole.bumpers?.some(m => Math.hypot(p.x - m.x, p.y - m.y) < m.r + pad)) at(`${name} touches a mushroom`)
  }
  if (hole.target < 1 || hole.target > TARGET_WORDS.length) at(`target ${hole.target} has no spoken line`)
  if (!hole.solution.length) at('has no known solution')
  if (hole.solution.length > hole.target) at(`known solution takes ${hole.solution.length} shots, more than the target ${hole.target}`)
  hole.solution.forEach((s, i) => { if (s.power < 0 || s.power > 1) at(`shot ${i + 1} power is out of range`) })
  const gates = hole.gates ?? []
  gates.forEach((g, i) => {
    if (i > 0 && g.n <= gates[i - 1].n) at('gates are not in counting order')
    if (Math.hypot(g.x2 - g.x1, g.y2 - g.y1) < 80) at(`gate ${g.n} is too narrow`)
  })
  for (const p of gatePosts(hole)) if (touchesLog(hole, p, 6)) at('a gate post touches a log')
  if (hole.tip === 'gates' && !gates.length) at('says "gates" but has none')
  if (hole.logs.some(l => l.move) && hole.solution.some(s => s.at === undefined)) at('has a moving log, so every shot needs a release time')
}

/** Replay a solution. Returns the state after the last shot, or a reason it went wrong. */
function replay(hole: Hole, rules: LevelRules, shots: Shot[]): { s: PlayState; err?: string } {
  const s = newPlay(hole)
  for (let i = 0; i < shots.length; i++) {
    if (s.sunk) return { s, err: `already in the burrow before shot ${i + 1}` }
    const sh = shots[i]
    if (sh.at !== undefined && sh.at < s.t - 1e-6) return { s, err: `shot ${i + 1} is released at ${sh.at.toFixed(2)} s, before the marble stops` }
    const ev = simulateShot(hole, rules, s, sh)
    if (s.ball.moving) return { s, err: `shot ${i + 1} never stops rolling` }
    if (ev.some(e => e.k === 'splash') && i === shots.length - 1) return { s, err: 'the last shot splashes' }
  }
  return { s }
}

export function validateMarble(): string[] {
  const errors: string[] = []
  if (HOLES.length !== LEVEL_COUNT || LEVEL_RULES.length !== LEVEL_COUNT) errors.push(`Marble Meadow: expected ${LEVEL_COUNT} levels of holes and rules`)

  HOLES.forEach((level, li) => {
    if (level.length < HOLES_PER_ROUND) errors.push(`Marble Meadow level ${li + 1}: ${level.length} holes, a round needs ${HOLES_PER_ROUND}`)
    level.forEach((hole, hi) => {
      const at = (m: string) => errors.push(`Marble Meadow ${li + 1}-${hi + 1}: ${m}`)
      // Check with every heat: the known shot must work however big the burrow is right now.
      for (const heat of [0, -1, 1] as const) {
        const rules = rulesFor(li + 1, heat)
        if (heat === 0) placementProblems(hole, rules, at)
        const { s, err } = replay(hole, rules, hole.solution)
        if (err) { at(`(heat ${heat}) ${err}`); continue }
        if (!s.sunk) { at(`(heat ${heat}) the known solution does not reach the burrow (stops at ${Math.round(s.ball.x)}, ${Math.round(s.ball.y)})`); continue }
        if (heat !== 0) continue
        // Forgiving: replay all but the last shot, then nudge the last one.
        const before = replay(hole, rules, hole.solution.slice(0, -1)).s
        const last = hole.solution[hole.solution.length - 1]
        const nudges: Shot[] = [
          { ...last, angle: last.angle - 2 }, { ...last, angle: last.angle + 2 },
          { ...last, power: Math.max(0, last.power - 0.04) }, { ...last, power: Math.min(1, last.power + 0.04) },
        ]
        const ok = nudges.filter(n => { const t = clonePlay(before); simulateShot(hole, rules, t, n); return t.sunk }).length
        if (ok < 2) at(`the last shot is too precise (${ok} of 4 small nudges still sink)`)
      }
    })
  })

  // Scoring never fails a child.
  if (holePoints(99, 2) < 1) errors.push('Marble Meadow: a hole can score 0 points')
  if (roundStars([1, 1, 1, 1, 1]) < 1) errors.push('Marble Meadow: a finished round can get 0 stars')
  if (roundStars([3, 3, 3, 3, 3]) !== 3) errors.push('Marble Meadow: a perfect round is not 3 stars')
  for (let lv = 1; lv <= LEVEL_COUNT; lv++) {
    for (let k = 0; k < 6; k++) {
      const picked = pickHoles(lv, () => k / 6)
      if (picked.length !== HOLES_PER_ROUND) errors.push(`Marble Meadow level ${lv}: a round picked ${picked.length} holes`)
    }
  }

  // Spoken lines: no digits, no slash or brackets, short.
  const lines = [...Object.values(LINES), ...EXTRA]
  for (const l of lines) {
    if (/[0-9/[\]]/.test(l)) errors.push(`Marble Meadow line has a digit, slash or bracket: "${l}"`)
    if (l.length > 70) errors.push(`Marble Meadow line is too long: "${l}"`)
  }
  for (const level of HOLES) for (const hole of level) if (!EXTRA.includes(targetLine(hole.target))) errors.push(`Marble Meadow: no target line for ${hole.target}`)
  return errors
}
