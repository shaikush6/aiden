// Checks for Beaver Bridge (to be run by `npm run quest:check`). Every level and heat is generated many times:
// each river must be solvable with its own tray, every accepted log must keep it solvable, a random player
// must always finish, the tray must fit on screen with big targets, and the lines must be speakable.
import {
  ANIMALS, HEAT_MAX, LEVELS, LOG_COLORS, MAX_LOG, ROUND_RIVERS, adapt, finish, generateRiver, judge, leftToFill, slotsLeft,
  starsFor, stockLeft, stockOf, type Rand, type River,
} from './logic.ts'
import { HIT_MIN, LANDSCAPE, PORTRAIT, ROW_H, gapBox, layoutTray } from './layout.ts'
import { EXTRA, LINES, PRAISE } from '../lines/bridge.ts'

function seeded(seed: number): Rand {
  let s = seed >>> 0 || 1
  return () => {
    s = (s * 1664525 + 1013904223) >>> 0
    return s / 2 ** 32
  }
}

const sum = (a: readonly number[]) => a.reduce((s, n) => s + n, 0)

function checkRiver(r: River, lv: number, at: string, out: string[]) {
  const def = LEVELS[lv - 1]
  if (r.gap < def.gap[0] || r.gap > def.gap[1]) out.push(`${at}: gap ${r.gap} outside ${def.gap.join('..')}`)
  if (r.tray.some(t => t.len < 1 || t.len > MAX_LOG)) out.push(`${at}: tray log out of range`)
  if (new Set(r.tray.map(t => t.id)).size !== r.tray.length) out.push(`${at}: tray ids repeat`)
  if (def.noSingle && r.tray.some(t => t.len === r.gap)) out.push(`${at}: a single log fills the whole gap`)
  if (def.stock && (r.tray.length !== 6 || r.tray.some(t => t.count !== 1))) out.push(`${at}: stock tray must be six logs, each once`)
  if (def.pre !== (r.pre.length === 1)) out.push(`${at}: pre-placed log mismatch`)
  const stock = stockOf(r.tray)
  // The planted solution really solves it.
  if (sum(r.solution) + sum(r.pre) !== r.gap) out.push(`${at}: planted solution does not add up`)
  if (r.logs !== null && r.solution.length !== r.logs) out.push(`${at}: planted solution has the wrong number of logs`)
  const need = [...stock]
  for (const l of r.solution) { need[l]--; if (need[l] < 0) out.push(`${at}: planted solution uses a log the tray lacks`) }
  // The finder agrees.
  const f = finish(leftToFill(r, []), slotsLeft(r, []), stock)
  if (!f) out.push(`${at}: unsolvable`)
  // Layout: fits, targets big enough, inside the dock.
  for (const frame of [LANDSCAPE, PORTRAIT]) {
    const g = gapBox(frame, r.gap)
    if (g.left < frame.minBank - 1 || g.right > frame.w - frame.minBank + 1) out.push(`${at}: gap does not fit`)
    const t = layoutTray(frame, r.tray, g.unit)
    if (t.rows > frame.maxRows) out.push(`${at}: tray needs ${t.rows} rows`)
    if (t.unit < 14) out.push(`${at}: tray logs too small (${t.unit})`)
    for (const s of t.spots) {
      if (s.hit < HIT_MIN) out.push(`${at}: target under ${HIT_MIN}px`)
      if (s.x < 0 || s.x + s.hit > frame.w) out.push(`${at}: tray log off screen`)
      if (s.y < frame.trayTop - 1 || s.y + ROW_H > frame.h + 1) out.push(`${at}: tray row outside the dock`)
    }
  }
}

/** A child tapping random logs: every accepted log keeps the bridge finishable, and he always gets there. */
// It keeps the tray the way the game does (a count per tray log, null = unlimited) and reads the stock
// through stockLeft, the same path the game uses, so a bad conversion there shows up here.
function randomPlayer(r: River, rng: Rand, at: string, out: string[]) {
  const counts: Record<string, number | null> = Object.fromEntries(r.tray.map(t => [t.id, t.count]))
  const placed: number[] = []
  for (let step = 0; step < 200; step++) {
    const rem = leftToFill(r, placed)
    if (rem === 0) return
    const stock = stockLeft(r.tray, counts)
    const options = r.tray.filter(t => stock[t.len] > 0)
    const good = options.filter(t => { const v = judge(r, placed, stock, t.len).kind; return v === 'fits' || v === 'partial' })
    if (!good.length) { out.push(`${at}: dead end at ${placed.join('+')} (no log fits)`); return }
    const pick = options[Math.floor(rng() * options.length)]
    const v = judge(r, placed, stock, pick.len)
    if (v.kind === 'fits' || v.kind === 'partial') {
      placed.push(pick.len)
      const c = counts[pick.id]
      if (c !== null) counts[pick.id] = c - 1
      stock[pick.len]--
      if (v.kind === 'partial' && !finish(leftToFill(r, placed), slotsLeft(r, placed), stock)) out.push(`${at}: accepted a log that leads nowhere`)
      if (v.kind === 'fits' && (leftToFill(r, placed) !== 0 || (r.logs !== null && placed.length !== r.logs))) out.push(`${at}: "fits" but not done`)
    } else if (v.kind === 'tooLong' && pick.len <= rem) out.push(`${at}: called ${pick.len} too long for ${rem}`)
  }
  out.push(`${at}: random player never finished`)
}

/** Problems with Beaver Bridge (empty when all is well). */
export function validateBridge(): string[] {
  const out: string[] = []
  for (let lv = 1; lv <= LEVELS.length; lv++) {
    for (let heat = 0; heat <= HEAT_MAX; heat++) {
      for (let seed = 1; seed <= 150; seed++) {
        const rng = seeded(lv * 100_000 + heat * 1000 + seed)
        const r = generateRiver(lv, heat, rng, { easy: seed % 7 === 0, avoid: seed % 20 })
        const at = `bridge L${lv} heat ${heat} seed ${seed}`
        checkRiver(r, lv, at, out)
        randomPlayer(r, rng, at, out)
        if (out.length > 30) return out
      }
    }
  }
  // Every gap in every level's range can actually come up.
  LEVELS.forEach((def, i) => {
    const seen = new Set<number>()
    for (let seed = 1; seed <= 2000; seed++) seen.add(generateRiver(i + 1, seed % (HEAT_MAX + 1), seeded(seed)).gap)
    for (let g = def.gap[0]; g <= def.gap[1]; g++) if (!seen.has(g)) out.push(`bridge L${i + 1}: gap ${g} never comes up`)
  })
  // Rounds, stars, heat.
  if (ANIMALS.length < ROUND_RIVERS) out.push('bridge: fewer animals than rivers')
  for (let n = 0; n <= ROUND_RIVERS; n++) { const s = starsFor(n); if (s < 1 || s > 3) out.push(`bridge: stars ${s} for ${n}`) }
  if (starsFor(ROUND_RIVERS) !== 3 || starsFor(0) !== 1) out.push('bridge: star rule is off')
  let h = { heat: 1, streak: 0, easyNext: false }
  for (let i = 0; i < 20; i++) h = adapt(h, 'first')
  if (h.heat !== HEAT_MAX) out.push('bridge: heat never reaches the top')
  for (let i = 0; i < 20; i++) h = adapt(h, 'shown')
  if (h.heat !== 0 || !h.easyNext) out.push('bridge: heat never comes down')
  for (let len = 1; len <= MAX_LOG; len++) if (!LOG_COLORS[len]) out.push(`bridge: no colour for log ${len}`)
  // Lines: speakable, no digits, no script markers.
  const lines = [...Object.values(LINES), ...PRAISE, ...EXTRA]
  for (const l of lines) {
    if (!l.trim()) out.push('bridge: empty line')
    if (/\d/.test(l)) out.push(`bridge line has a digit: ${l}`)
    if (/[/[\]]/.test(l)) out.push(`bridge line has a script marker: ${l}`)
    if (/\bsays? [a-z]+\b/i.test(l)) out.push(`bridge line has "say X": ${l}`)
  }
  for (const p of PRAISE) if (!(Object.values(LINES) as string[]).includes(p)) out.push(`bridge praise not in LINES: ${p}`)
  return out
}
