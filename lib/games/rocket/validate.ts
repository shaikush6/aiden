// Checks for Rocket Count (to be wired into `npm run quest:check`). Builds thousands of rounds at every level
// and heat and checks each one, runs the drift physics on several screen sizes, and checks the spoken lines.
import { EXTRA, LINES } from '../lines/rocket.ts'
import { GAP, minEdgeGap, rockRadius, spawn, step } from './physics.ts'
import {
  MAX_HEAT, MAX_LEVEL, MIN_HEAT, ROCKS_PER_ROUND, ROUNDS_PER_GAME, evaluate, faceKey, makeRound, starsFor, type Rand,
} from './rounds.ts'

function seeded(seed: number): Rand {
  let s = seed >>> 0 || 1
  return () => {
    s = (s * 1664525 + 1013904223) >>> 0
    return s / 2 ** 32
  }
}

function lineProblems(text: string, where: string): string[] {
  const out: string[] = []
  if (/\d/.test(text)) out.push(`${where}: digits in a spoken line ("${text}")`)
  if (/[/[\]]/.test(text)) out.push(`${where}: "/" or "[" in a spoken line ("${text}")`)
  if (/\b(says?)\s+[a-z]+\b/i.test(text)) out.push(`${where}: "say X" in a spoken line ("${text}")`)
  if (!text.trim()) out.push(`${where}: empty line`)
  return out
}

export function validateRocket(): string[] {
  const problems: string[] = []
  const add = (p: string) => { if (problems.length < 60) problems.push(p) }

  Object.entries(LINES).forEach(([k, v]) => lineProblems(v, `rocket line ${k}`).forEach(add))
  EXTRA.forEach((v, i) => lineProblems(v, `rocket extra ${i}`).forEach(add))
  if (!LINES.pitch) add('rocket: missing pitch line')

  const rng = seeded(20261130)
  for (let level = 1; level <= MAX_LEVEL; level++) {
    for (let heat = MIN_HEAT; heat <= MAX_HEAT; heat++) {
      for (const easy of [false, true]) {
        let prev = -1
        for (let i = 0; i < 400; i++) {
          const at = `rocket L${level} heat ${heat}${easy ? ' easy' : ''} #${i}`
          let r
          try { r = makeRound(level, heat, rng, prev, easy) } catch (e) { add(`${at}: ${(e as Error).message}`); break }
          if (r.target === prev) add(`${at}: same target twice in a row (${r.target})`)
          prev = r.target
          if (r.rocks.length !== ROCKS_PER_ROUND) add(`${at}: ${r.rocks.length} rocks`)
          if (r.target < 0 || r.target > 100) add(`${at}: target ${r.target} cannot be spoken`)
          const hits = r.rocks.filter(f => f.value === r.target).length
          if (hits !== r.matches || hits < 2) add(`${at}: ${hits} rocks make ${r.target}, expected ${r.matches}`)
          // Two different rocks never look the same, unless both are the answer (L1/L2 repeat the answer).
          const keys = r.rocks.filter(f => f.value !== r.target).map(faceKey)
          if (new Set(keys).size !== keys.length) add(`${at}: two distractor rocks look the same`)
          for (const f of r.rocks) {
            if (f.dots !== undefined) {
              if (f.dots !== f.value || f.dots < 1 || f.dots > 20) add(`${at}: bad dots rock ${f.dots}`)
              if (level !== 2) add(`${at}: dots outside level two`)
              continue
            }
            const v = evaluate(f.text)
            if (v !== f.value) add(`${at}: "${f.text}" is ${v}, not ${f.value}`)
            if (f.text.length > 5) add(`${at}: "${f.text}" is too long for a rock`)
            if (f.value < 0) add(`${at}: negative value on "${f.text}"`)
            if (/−/.test(f.text) && Number(f.text.split('−')[0]) > 20) add(`${at}: difference above twenty "${f.text}"`)
            if (/\+/.test(f.text) && level <= 4 && f.value > (level === 3 ? 10 : 20)) add(`${at}: sum too big "${f.text}"`)
            if (/[+−×]/.test(f.text) && level <= 2) add(`${at}: expression before level three "${f.text}"`)
            if (/×/.test(f.text) && level !== 5) add(`${at}: times fact before level five "${f.text}"`)
          }
          if (level === 1 && r.rocks.some(f => f.value > 20)) add(`${at}: numeral above twenty`)
        }
      }
    }
  }

  // Drift physics: rocks never overlap and stay inside the field, at phone, iPad and laptop sizes.
  for (const [W, H] of [[340, 420], [600, 380], [1180, 560], [1440, 650], [375, 520], [667, 203], [568, 200]]) {
    const r = rockRadius(W, H)
    if (2 * r < 88) add(`rocket physics ${W}x${H}: rocks are ${2 * r} px, below 88`)
    for (let seed = 1; seed <= 20; seed++) {
      const prng = seeded(seed * 7919)
      const bodies = spawn(ROCKS_PER_ROUND, r, W, H, prng, 60)
      if (minEdgeGap(bodies) < GAP - 0.5) add(`rocket physics ${W}x${H} seed ${seed}: spawned rocks overlap (${minEdgeGap(bodies).toFixed(1)})`)
      let worst = Infinity
      for (let f = 0; f < 3000; f++) {
        if (f === 1000) bodies[0].active = false
        if (f === 1500) bodies[1].moving = false
        step(bodies, 1 / 60, W, H, 60)
        worst = Math.min(worst, minEdgeGap(bodies))
        for (const b of bodies) {
          if (!b.active) continue
          if (b.x < b.r - 0.01 || b.x > W - b.r + 0.01 || b.y < b.r - 0.01 || b.y > H - b.r + 0.01) {
            add(`rocket physics ${W}x${H} seed ${seed}: a rock left the field`)
            f = 3000
            break
          }
        }
      }
      // A crowded phone field may squeeze rocks closer than GAP for a frame, but they never overlap.
      if (worst < 0) add(`rocket physics ${W}x${H} seed ${seed}: rocks overlapped by ${(-worst).toFixed(1)} px`)
    }
  }

  // Scoring: one point per round cleared on the first try, so the score is never above the number of rounds.
  for (let s = 0; s <= ROUNDS_PER_GAME; s++) {
    const st = starsFor(s)
    if (st < 1 || st > 3) add(`rocket stars for ${s}: ${st}`)
  }
  if (starsFor(ROUNDS_PER_GAME) !== 3) add('rocket: a perfect game is not three stars')
  if (starsFor(0) !== 1) add('rocket: a finished game is not at least one star')
  return problems
}
