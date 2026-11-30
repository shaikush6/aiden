// Checks for Star Connect (pure, no React): every picture is drawable (stars far apart, inside the box,
// lines clear of other stars), every level's numbers count correctly, and the lines are speakable.
import { EXTRA, LINES } from '../lines/stars.ts'
import {
  HIT, LEVEL_MODES, LINE_CLEAR, MIN_GAP, MODE_LINE, PICTURES_PER_ROUND, distToSegment, modeFor, nextFocus, pickPicture,
  segments, sequenceFor, starAt, tabOrder, type Rand,
} from './logic.ts'
import { BOX, PICTURES } from './pictures.ts'

function seeded(seed: number): Rand {
  let s = seed >>> 0 || 1
  return () => {
    s = (s * 1664525 + 1013904223) >>> 0
    return s / 2 ** 32
  }
}

function lineProblems(lines: string[]): string[] {
  const out: string[] = []
  for (const l of lines) {
    if (!l.trim()) out.push('stars: empty line')
    if (/\d/.test(l)) out.push(`stars: line has a digit: "${l}"`)
    if (/[/[\]]/.test(l)) out.push(`stars: line has a / or [ character: "${l}"`)
    if (/\bsays?\s+[a-z]/i.test(l)) out.push(`stars: line uses "say/says X": "${l}"`)
  }
  return out
}

export function validateStars(): string[] {
  const errors: string[] = []
  const err = (m: string) => errors.push(`stars: ${m}`)

  errors.push(...lineProblems([...Object.values(LINES), ...EXTRA]))
  if (!LINES.pitch) err('missing pitch line')
  for (const m of Object.values(MODE_LINE)) if (!(m in LINES)) err(`mode line ${m} missing`)

  // Pictures.
  const ids = new Set<string>()
  if (PICTURES.length < 12) err(`only ${PICTURES.length} pictures (12 wanted so a session does not repeat)`)
  for (const p of PICTURES) {
    const at = `picture ${p.id}`
    if (ids.has(p.id)) err(`${at}: duplicate id`)
    ids.add(p.id)
    if (!EXTRA.includes(p.made)) err(`${at}: no finished line`)
    const n = p.stars.length
    if (n < 5 || n > 10) err(`${at}: ${n} stars (5 to 10 wanted)`)
    if (p.closeTo !== undefined && (p.closeTo < 0 || p.closeTo >= n - 2)) err(`${at}: bad closeTo ${p.closeTo}`)
    p.stars.forEach((s, i) => {
      if (s.x < 40 || s.x > BOX.w - 40 || s.y < 30 || s.y > BOX.h - 20) err(`${at}: star ${i + 1} too close to the edge (${s.x}, ${s.y})`)
      for (let j = i + 1; j < n; j++) {
        const d = Math.hypot(s.x - p.stars[j].x, s.y - p.stars[j].y)
        if (d < MIN_GAP) err(`${at}: stars ${i + 1} and ${j + 1} only ${Math.round(d)} apart`)
      }
    })
    for (const [a, b] of segments(p)) {
      p.stars.forEach((s, k) => {
        if (k === a || k === b) return
        const d = distToSegment(s, p.stars[a], p.stars[b])
        if (d < LINE_CLEAR) err(`${at}: line ${a + 1}-${b + 1} passes ${Math.round(d)} from star ${k + 1}`)
      })
    }
    // Every star can be hit at its centre, and the keyboard reaches every star.
    p.stars.forEach((s, i) => { if (starAt(p.stars, s, HIT) !== i) err(`${at}: star ${i + 1} cannot be hit`) })
    if (tabOrder(p.stars).length !== n) err(`${at}: tab order misses stars`)
    const reached = new Set<number>([0])
    const queue = [0]
    while (queue.length) {
      const f = queue.shift() as number
      for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
        const t = nextFocus(p.stars, f, dx, dy)
        if (!reached.has(t)) { reached.add(t); queue.push(t) }
      }
    }
    if (reached.size !== n) err(`${at}: arrow keys reach only ${reached.size} of ${n} stars`)
  }

  // Numbers: every level, mode, heat and picture size counts correctly and stays speakable (1 to 100).
  for (let level = 1; level <= LEVEL_MODES.length; level++) {
    for (const mode of LEVEL_MODES[level - 1]) {
      const step = { ones: 1, onesTo20: 1, twos: 2, tens: 10, fives: 5, back: -1 }[mode]
      for (const heat of [-1, 0, 1]) {
        const rand = seeded(level * 97 + heat + 5)
        for (let n = 5; n <= 10; n++) {
          for (let k = 0; k < 40; k++) {
            const seq = sequenceFor(mode, n, heat, rand)
            const at = `level ${level} ${mode} heat ${heat} n ${n}`
            if (seq.length !== n) err(`${at}: ${seq.length} numbers`)
            seq.forEach((v, i) => {
              if (!Number.isInteger(v) || v < 1 || v > 100) err(`${at}: number ${v} out of range`)
              if (i > 0 && v - seq[i - 1] !== step) err(`${at}: step ${v - seq[i - 1]} instead of ${step}`)
            })
            if (level === 1 && seq[0] !== 1) err(`${at}: level one must start at one`)
            if (level <= 2 && seq.some(v => v > 20)) err(`${at}: past twenty`)
            if (mode === 'twos' && seq.some(v => v % 2)) err(`${at}: odd number when counting by twos`)
          }
        }
      }
    }
    for (let i = 0; i < PICTURES_PER_ROUND; i++) {
      if (!LEVEL_MODES[level - 1].includes(modeFor(level, i, 1))) err(`level ${level}: wrong mode`)
    }
  }

  // Pictures picked in a round never repeat.
  const rand = seeded(42)
  for (let r = 0; r < 50; r++) {
    const seen: string[] = []
    for (let i = 0; i < PICTURES_PER_ROUND; i++) {
      const p = pickPicture((r % 3) - 1, seen, rand)
      if (seen.includes(p.id)) err(`round ${r}: picture ${p.id} twice`)
      seen.push(p.id)
    }
  }
  return errors
}
