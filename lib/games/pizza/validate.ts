// Checks for Pizza Pals (wired into `npm run quest:check`): every order the generator can make fits the
// level's rules and can be spoken with registered lines, the pizza's spots never overlap, the check and
// the "show me" fix are right, and whole rounds always end (with at least one star).
import { collectQuestLines } from '../../reading-quest/allowlist.ts'
import { checkScript } from '../../reading-quest/script.ts'
import { numberName } from '../../number-land/words.ts'
import { EXTRA, LINES } from '../lines/pizza.ts'
import {
  CUSTOMERS_PER_ROUND, MAX_ORDER_TOTAL, MAX_PIECES, PHRASE_MAX, PIZZA_LEVELS, generateOrder, makeRng, orderPhrase,
  orderTotal, pickBins, type Heat,
} from './orders.ts'
import { SLOTS, SLOT_COUNT, checkOrder, fixSteps } from './pizza.ts'
import { initPizza, pizzaReducer, ringOutcome, roundStars, type PizzaState } from './game.ts'
import { TOPPING, TOPPINGS } from './toppings.ts'

/** Levels in the registry (lib/games/registry.ts); kept here so this check runs without the React side. */
const REGISTRY_LEVELS = 5

function checkLines(out: string[]) {
  const all = [...Object.values(LINES), ...EXTRA]
  const seen = new Set<string>()
  for (const l of all) {
    if (seen.has(l)) out.push(`pizza: duplicate line "${l}"`)
    seen.add(l)
    if (/\d/.test(l)) out.push(`pizza: line has a digit: "${l}"`)
    if (/[/[\]]/.test(l)) out.push(`pizza: line has a / or [ character: "${l}"`)
    if (/\bsays?\s+[a-z]/i.test(l)) out.push(`pizza: line uses "say X": "${l}"`)
    if (l.length > 90) out.push(`pizza: line too long: "${l}"`)
    checkScript(l).forEach(p => out.push(`pizza: "${l}": ${p}`))
  }
  if (!LINES.pitch) out.push('pizza: missing the pitch line')
  // Every phrase the game composes must be registered.
  for (const t of TOPPINGS) {
    if (!EXTRA.includes(t.plural)) out.push(`pizza: plural "${t.plural}" not in EXTRA`)
    for (let n = 1; n <= PHRASE_MAX; n++) if (!EXTRA.includes(orderPhrase(t.id, n))) out.push(`pizza: phrase "${orderPhrase(t.id, n)}" not in EXTRA`)
  }
  // Spoken numbers (counting pieces aloud, amounts above five) use the allowlisted number words.
  const words = new Set(collectQuestLines().filter(q => q.kind === 'word').map(q => q.text))
  for (let n = 1; n <= MAX_PIECES; n++) if (!words.has(numberName(n))) out.push(`pizza: number word "${numberName(n)}" is not allowlisted`)
  // Every game line reaches the voice allowlist.
  const lines = new Set(collectQuestLines().filter(q => q.kind === 'line').map(q => q.text))
  for (const l of all) if (!lines.has(l)) out.push(`pizza: line not in the voice allowlist: "${l}"`)
}

function checkSlots(out: string[]) {
  if (SLOTS.length !== SLOT_COUNT) out.push('pizza: wrong number of spots')
  if (SLOT_COUNT < MAX_PIECES) out.push('pizza: fewer spots than the piece cap')
  // Pieces are drawn about 0.22 pizza-radii wide; spots must sit inside the sauce and not overlap much.
  let minD = Infinity
  for (let i = 0; i < SLOTS.length; i++) {
    if (Math.hypot(SLOTS[i].x, SLOTS[i].y) > 0.78) out.push(`pizza: spot ${i} is on the crust`)
    for (let j = i + 1; j < SLOTS.length; j++) minD = Math.min(minD, Math.hypot(SLOTS[i].x - SLOTS[j].x, SLOTS[i].y - SLOTS[j].y))
  }
  if (minD < 0.2) out.push(`pizza: spots too close together (${minD.toFixed(3)})`)
}

function checkOrders(out: string[]) {
  if (PIZZA_LEVELS.length !== REGISTRY_LEVELS) out.push(`pizza: ${PIZZA_LEVELS.length} levels but the registry says ${REGISTRY_LEVELS}`)
  PIZZA_LEVELS.forEach((spec, li) => {
    const level = li + 1
    for (let seed = 1; seed <= 300; seed++) {
      const rng = makeRng(seed * 7919 + level)
      const bins = pickBins(level, rng)
      if (bins.length !== spec.bins || new Set(bins).size !== bins.length) out.push(`pizza L${level}: bad bins ${bins.join(',')}`)
      if (bins.length > 6) out.push(`pizza L${level}: more bins than number keys`)
      for (const heat of [0, 1, 2] as Heat[]) {
        const o = generateOrder(level, heat, rng, bins, null)
        const where = `pizza L${level} heat ${heat} seed ${seed}`
        if (o.lines.length !== spec.lines[heat]) out.push(`${where}: ${o.lines.length} lines, wanted ${spec.lines[heat]}`)
        if (new Set(o.lines.map(l => l.topping)).size !== o.lines.length) out.push(`${where}: a topping twice`)
        if (orderTotal(o) > MAX_ORDER_TOTAL) out.push(`${where}: order too big`)
        for (const l of o.lines) {
          if (!bins.includes(l.topping)) out.push(`${where}: ${l.topping} is not in a bin`)
          if (spec.decodable && !TOPPING[l.topping].decodable) out.push(`${where}: ${l.topping} is not a reading word`)
          if (spec.ticket === 'sum') {
            if (l.a === undefined || l.b === undefined || l.a + l.b !== l.n) out.push(`${where}: sum does not add up`)
            else {
              if (l.a < spec.minN[heat] || l.a > spec.maxN[heat] || l.b < spec.minN[heat] || l.b > spec.maxN[heat]) out.push(`${where}: sum part out of range`)
              if (l.b > PHRASE_MAX) out.push(`${where}: second part cannot be spoken`)
            }
          } else {
            if (l.n < spec.minN[heat] || l.n > spec.maxN[heat]) out.push(`${where}: amount ${l.n} out of range`)
            if (l.n > PHRASE_MAX) out.push(`${where}: amount ${l.n} cannot be spoken`)
          }
        }
      }
    }
  })
}

function checkPizza(out: string[]) {
  // A random mess always gets fixed by the "show me" moves, and the check agrees.
  for (let seed = 1; seed <= 200; seed++) {
    const level = (seed % PIZZA_LEVELS.length) + 1
    const s0 = initPizza(level, seed)
    const rng = makeRng(seed)
    let s: PizzaState = s0
    const n = Math.floor(rng() * 14)
    for (let i = 0; i < n; i++) s = pizzaReducer(s, { type: 'add', topping: s.bins[Math.floor(rng() * s.bins.length)] })
    for (const step of fixSteps(s.order, s.pieces)) {
      s = { ...s, phase: 'reveal' }
      s = pizzaReducer(s, step.type === 'add' ? { type: 'add', topping: step.topping, auto: true } : { type: 'remove', id: step.id, auto: true })
    }
    if (!checkOrder(s.order, s.pieces).ok) out.push(`pizza seed ${seed}: the fix does not make the ordered pizza`)
    if (new Set(s.pieces.map(p => p.slot)).size !== s.pieces.length) out.push(`pizza seed ${seed}: two pieces on one spot`)
  }
}

/** Plays a round with a bot: 'perfect' always right, 'fixer' wrong once then right, 'lost' wrong twice. */
function playRound(level: number, seed: number, bot: 'perfect' | 'fixer' | 'lost'): PizzaState {
  let s = initPizza(level, seed)
  for (let guard = 0; guard < 200 && s.phase !== 'done'; guard++) {
    if (s.phase === 'serve') { s = pizzaReducer(s, { type: 'next' }); continue }
    if (s.phase === 'reveal') {
      for (const step of fixSteps(s.order, s.pieces)) {
        s = pizzaReducer(s, step.type === 'add' ? { type: 'add', topping: step.topping, auto: true } : { type: 'remove', id: step.id, auto: true })
      }
      s = pizzaReducer(s, { type: 'revealDone' })
      continue
    }
    // cook: build the pizza (wrong on purpose for the first rings of the clumsy bots)
    const wrongNow = (bot === 'fixer' && s.misses === 0) || (bot === 'lost' && s.misses < 2)
    for (const step of fixSteps(s.order, s.pieces)) {
      s = pizzaReducer(s, step.type === 'add' ? { type: 'add', topping: step.topping } : { type: 'remove', id: step.id })
    }
    if (wrongNow) s = pizzaReducer(s, { type: 'add', topping: s.order.lines[0].topping })
    if (ringOutcome(s) === 'empty') throw new Error('empty pizza')
    s = pizzaReducer(s, { type: 'ring', patience: true })
  }
  return s
}

function checkRounds(out: string[]) {
  for (let level = 1; level <= PIZZA_LEVELS.length; level++) {
    for (let seed = 1; seed <= 40; seed++) {
      const p = playRound(level, seed, 'perfect')
      const bonus = PIZZA_LEVELS[level - 1].patience ? 1 : 0
      if (p.phase !== 'done' || p.served !== CUSTOMERS_PER_ROUND) out.push(`pizza L${level} seed ${seed}: perfect round did not finish`)
      if (p.coins !== CUSTOMERS_PER_ROUND * (2 + bonus)) out.push(`pizza L${level} seed ${seed}: perfect round scored ${p.coins}`)
      if (roundStars(p.firstTry) !== 3) out.push(`pizza L${level} seed ${seed}: perfect round is not 3 stars`)
      const f = playRound(level, seed, 'fixer')
      if (f.phase !== 'done' || f.coins !== CUSTOMERS_PER_ROUND || roundStars(f.firstTry) !== 1) out.push(`pizza L${level} seed ${seed}: fix-it round went wrong`)
      const l = playRound(level, seed, 'lost')
      if (l.phase !== 'done' || l.coins !== CUSTOMERS_PER_ROUND || roundStars(l.firstTry) < 1) out.push(`pizza L${level} seed ${seed}: shown-answer round went wrong`)
      if (l.heat !== 0) out.push(`pizza L${level} seed ${seed}: misses did not make it easier`)
    }
  }
  if (roundStars(3) !== 2 || roundStars(2) !== 1 || roundStars(5) !== 3) out.push('pizza: star thresholds are off')
}

export function validatePizza(): string[] {
  const out: string[] = []
  try {
    checkLines(out)
    checkSlots(out)
    checkOrders(out)
    checkPizza(out)
    checkRounds(out)
  } catch (e) {
    out.push(`pizza: validator crashed: ${(e as Error).message}`)
  }
  return out
}
