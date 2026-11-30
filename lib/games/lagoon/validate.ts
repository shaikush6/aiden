// Letter Lagoon checks: every word is a real picture word with fishable letters, every level can be finished
// by a perfect, a clumsy and a typing player (headless simulation), the next letter is never missing for long,
// and the lines are speakable. Returns a list of problems (empty = all good).
import { UNKNOWN_PHONEME } from '../../reading-quest/phonemes.ts'
import { seededRandom } from './random.ts'
import { LINES, EXTRA } from '../lines/lagoon.ts'
import {
  LEVEL_CFG, MAX_FISH, W, aimFish, createLagoon, dropStraight, needed, panelLayout, startAssist, startWord, step, typeLetter,
  type Fish, type LagoonState,
} from './engine.ts'
import { DIGRAPHS, LOOK_ALIKE, TIER_WORDS, lagoonWord, pickRound, tierWords, type Tier } from './words.ts'

const ROUND_WORDS = 5
const DT = 1 / 30
/** The next letter may be off screen at most this long (it is always swimming in). */
const MAX_MISSING = 2.2

type Player = 'perfect' | 'clumsy' | 'typist' | 'keys'

interface SimResult { seconds: number; wrong: number; maxMissing: number; maxFish: number; problems: string[] }

function nearestNeeded(s: LagoonState): Fish | null {
  const next = needed(s)
  let best: Fish | null = null
  for (const f of s.fish) {
    if (!f.active || f.state !== 'swim' || f.label !== next || f.x < 40 || f.x > W - 40) continue
    if (!best || Math.abs(f.x - s.boatX) < Math.abs(best.x - s.boatX)) best = f
  }
  return best
}

/** Play one whole round headlessly with a simple player, the way the component drives the engine. */
export function simulateRound(level: number, seed: number, player: Player): SimResult {
  const cfg = LEVEL_CFG[level - 1]
  const rand = seededRandom(seed)
  const words = pickRound(cfg.tier, ROUND_WORDS, rand)
  const s = createLagoon(cfg, seededRandom(seed * 7 + 3))
  const problems: string[] = []
  let t = 0
  let wrong = 0
  let maxMissing = 0
  let maxFish = 0
  let think = 0
  for (let wi = 0; wi < words.length; wi++) {
    startWord(s, words[wi].units.map(u => u.label))
    let slotMisses = 0
    let missing = 0
    const startT = t
    while (s.wordActive) {
      t += DT
      if (t - startT > 120) { problems.push(`level ${level} seed ${seed} ${player}: stuck on "${words[wi].word.text}"`); return { seconds: t, wrong, maxMissing, maxFish, problems } }
      think -= DT
      let left = false
      let right = false
      if (s.hook.phase === 'idle' && !s.assist && think <= 0) {
        const target = nearestNeeded(s)
        if (player === 'perfect' && target) { aimFish(s, target.id); think = 0.4 }
        if (player === 'typist' && target) { typeLetter(s, target.label[0]); think = 0.6 }
        if (player === 'clumsy') {
          const others = s.fish.filter(f => f.active && f.state === 'swim' && f.label !== needed(s) && f.x > 40 && f.x < W - 40)
          if (others.length && rand() < 0.45) { aimFish(s, others[Math.floor(rand() * others.length)].id); think = 0.5 }
          else if (target) { aimFish(s, target.id); think = 0.5 }
        }
        if (player === 'keys' && target) {
          const lead = target.x + target.vx * 0.5
          if (Math.abs(lead - s.boatX) < 14) { dropStraight(s); think = 0.3 }
          else if (lead < s.boatX) left = true
          else right = true
        }
      }
      step(s, DT, { left, right })
      for (const ev of s.events) {
        if (ev.type === 'miss') {
          wrong++
          slotMisses++
          if (slotMisses >= 2) startAssist(s)
        }
        if (ev.type === 'land') slotMisses = 0
      }
      // Invariants.
      let n = 0
      for (const f of s.fish) if (f.active) n++
      maxFish = Math.max(maxFish, n)
      const next = needed(s)
      if (next && s.hook.carry < 0) {
        const there = s.fish.some(f => f.active && f.state === 'swim' && f.label === next && f.x > -60 && f.x < W + 60)
        missing = there ? 0 : missing + DT
        maxMissing = Math.max(maxMissing, missing)
      } else missing = 0
      const labels = s.fish.filter(f => f.active && f.state === 'swim' && f.x > 0 && f.x < W).map(f => f.label)
      if (next && labels.length && !labels.includes(next) && missing > MAX_MISSING) {
        problems.push(`level ${level} seed ${seed} ${player}: "${next}" missing for ${missing.toFixed(1)} s`)
        return { seconds: t, wrong, maxMissing, maxFish, problems }
      }
    }
    if (s.filled !== s.units.length) problems.push(`level ${level} seed ${seed}: word "${words[wi].word.text}" not filled`)
    t += 2.4 // celebration between words
    for (let k = 0; k < 72; k++) step(s, DT, { left: false, right: false })
  }
  return { seconds: t, wrong, maxMissing, maxFish, problems }
}

function checkWords(): string[] {
  const out: string[] = []
  const tiers = Object.keys(TIER_WORDS) as Tier[]
  for (const tier of tiers) {
    const seen = new Set<string>()
    for (const text of TIER_WORDS[tier]) {
      if (seen.has(text)) out.push(`lagoon: "${text}" listed twice in ${tier}`)
      seen.add(text)
      const w = lagoonWord(text)
      if (!w) { out.push(`lagoon: "${text}" (${tier}) is not a fishable picture word in the Reading Quest bank`); continue }
      const n = w.units.length
      if (tier === 'cvc' && (n !== 3 || w.units.some(u => u.label.length !== 1) || text.length !== 3)) out.push(`lagoon: "${text}" is not a three-letter word with one letter per sound`)
      if (tier === 'four' && (text.length !== 4 || n < 3)) out.push(`lagoon: "${text}" is not a four-letter word`)
      if (tier === 'long' && (n < 3 || n > 5 || text.length > 6)) out.push(`lagoon: "${text}" needs 3 to 5 boxes and at most 6 letters`)
      if (w.units.map(u => u.label).join('') !== text) out.push(`lagoon: "${text}" boxes do not spell the word`)
      if (w.units.some(u => u.phoneme === UNKNOWN_PHONEME)) out.push(`lagoon: "${text}" has a letter with no recorded sound`)
      const lay = panelLayout(w.units.map(u => u.label))
      if (lay.width > W - 20) out.push(`lagoon: "${text}" boxes are too wide (${lay.width})`)
    }
    if (tierWords(tier).length < ROUND_WORDS * 2) out.push(`lagoon: tier ${tier} has only ${tierWords(tier).length} words`)
  }
  for (const [k, list] of Object.entries(LOOK_ALIKE)) {
    if (list.includes(k)) out.push(`lagoon: look-alike of "${k}" lists itself`)
    if (list.some(l => !/^[a-z]{1,2}$/.test(l))) out.push(`lagoon: bad look-alike for "${k}"`)
  }
  if (DIGRAPHS.some(d => d.length !== 2)) out.push('lagoon: digraph fish must carry two letters')
  return out
}

function checkLines(): string[] {
  const out: string[] = []
  for (const l of [...Object.values(LINES), ...EXTRA]) {
    if (/\d/.test(l)) out.push(`lagoon line has a digit: "${l}"`)
    if (/[/[\]]/.test(l)) out.push(`lagoon line has a / or [ character: "${l}"`)
    if (/\bsays? [a-z]+\b/i.test(l)) out.push(`lagoon line says a plain word: "${l}"`)
    if (l.length > 60) out.push(`lagoon line is too long: "${l}"`)
  }
  return out
}

export function validateLagoon(): string[] {
  const out = [...checkWords(), ...checkLines()]
  if (LEVEL_CFG.length !== 5) out.push(`lagoon: expected 5 levels, found ${LEVEL_CFG.length}`)
  const players: Player[] = ['perfect', 'clumsy', 'typist', 'keys']
  for (let level = 1; level <= LEVEL_CFG.length; level++) {
    for (const player of players) {
      for (let seed = 1; seed <= 6; seed++) {
        const r = simulateRound(level, seed * 101 + level, player)
        out.push(...r.problems)
        if (r.maxFish > MAX_FISH) out.push(`lagoon level ${level}: ${r.maxFish} fish at once`)
        if (r.maxMissing > MAX_MISSING) out.push(`lagoon level ${level} ${player}: next letter missing for ${r.maxMissing.toFixed(1)} s`)
        if (player === 'perfect' && r.seconds > 180) out.push(`lagoon level ${level}: a perfect round takes ${Math.round(r.seconds)} s`)
        if (player === 'perfect' && r.wrong > 0) out.push(`lagoon level ${level}: the perfect player caught a wrong fish`)
        if (player === 'typist' && r.wrong > 0) out.push(`lagoon level ${level}: typing the right letter caught a wrong fish`)
      }
    }
  }
  return out
}
