// Checks for Robo Route (to be run by `npm run quest:check`). Every authored puzzle is solved again by the
// solver and proven to fit its tile budget, and each level's puzzles must teach that level's idea.
import { EXTRA, LINES } from '../lines/robo.ts'
import { ARROWS, hintFor, parseBoard, runProgram, solve, turns, type Tile } from './engine.ts'
import { PUZZLES_PER_ROUND, ROBO_LEVELS } from './levels.ts'
import { analyseLevel, pickPuzzle, startHeat, updateHeat } from './round.ts'

/** The program row shows at most 10 slots (two rows of five). */
export const MAX_SLOTS = 10
const ALLOWED = new Set(['.', 'R', 'B', '#', 'S', 'I', 'K', 'D'])

const count = (rows: string[], ch: string) => rows.join('').split(ch).length - 1

export function validateRobo(): string[] {
  const errors: string[] = []
  if (ROBO_LEVELS.length !== 6) errors.push(`robo: expected 6 levels, found ${ROBO_LEVELS.length}`)

  ROBO_LEVELS.forEach((lv, li) => {
    const at = (i: number, m: string) => errors.push(`robo level ${lv.level} puzzle ${i + 1}: ${m}`)
    if (lv.level !== li + 1) errors.push(`robo: level ${li + 1} is numbered ${lv.level}`)
    if (lv.puzzles.length < 12) errors.push(`robo level ${lv.level}: only ${lv.puzzles.length} puzzles (need 12)`)
    const seen = new Set<string>()

    lv.puzzles.forEach((p, i) => {
      const key = p.rows.join('|')
      if (seen.has(key)) at(i, 'duplicate grid')
      seen.add(key)
      if (p.rows.length !== lv.rows || p.rows.some(r => r.length !== lv.cols)) { at(i, `grid is not ${lv.cols} × ${lv.rows}`); return }
      const bad = [...p.rows.join('')].filter(c => !ALLOWED.has(c))
      if (bad.length) { at(i, `unknown cells "${bad.join('')}"`); return }
      if (count(p.rows, 'R') !== 1 || count(p.rows, 'B') !== 1) { at(i, 'needs exactly one robot and one battery'); return }
      if (count(p.rows, 'S') > 1 || count(p.rows, 'K') > 1) at(i, 'at most one star and one key')
      if ((count(p.rows, 'K') > 0) !== (count(p.rows, 'D') > 0)) at(i, 'a key needs a door and a door needs a key')
      if (count(p.rows, 'S') && lv.level !== 4) at(i, 'stars belong to level 4')
      if ((count(p.rows, 'I') || count(p.rows, 'K')) && lv.level !== 6) at(i, 'ice, keys and doors belong to level 6')

      const b = parseBoard(p)
      const best = solve(b, { repeat: lv.repeat })
      if (!best) { at(i, 'cannot be solved'); return }
      if (runProgram(b, best).outcome !== 'win') at(i, `solver answer ${best.join(' ')} does not win when run`)
      if (best.length < 2) at(i, 'too easy (the battery is one move away)')

      if (lv.live) {
        if (p.tiles !== 0) at(i, 'live levels have no tile budget (tiles: 0)')
      } else {
        if (best.length > p.tiles) at(i, `shortest program has ${best.length} tiles but the budget is ${p.tiles}`)
        if (p.tiles > MAX_SLOTS) at(i, `budget ${p.tiles} is more than the ${MAX_SLOTS} slots on screen`)
        // Following the idle hints from an empty program must always reach the battery within the budget.
        const prog: Tile[] = []
        for (let guard = 0; guard < 20; guard++) {
          const h = hintFor(b, prog, p.tiles, lv.repeat)
          if (!h || h.kind !== 'add') { if (h?.kind !== 'go') at(i, `hints stall at "${prog.join(' ')}"`); break }
          prog.push(h.tile)
        }
        if (runProgram(b, prog).outcome !== 'win' || prog.length > p.tiles) at(i, `following the hints gives "${prog.join(' ')}", which does not win`)
        // A first move that bumps must make the hint point at that tile, to take it away.
        const bumper = ARROWS.find(d => runProgram(b, [d]).outcome === 'bump')
        if (bumper) {
          const h = hintFor(b, [bumper], p.tiles, lv.repeat)
          if (h?.kind !== 'remove' || h.index !== 0) at(i, 'a program that bumps does not hint the tile to take away')
        }
      }

      const t = turns(best)
      switch (lv.level) {
        case 1:
          if (t !== 0 || best.length > 3) at(i, `level 1 is a straight line of 2 or 3 moves (got ${best.join('')})`)
          break
        case 2:
          if (t !== 1 || best.length > 6) at(i, `level 2 has exactly one turn (got ${best.join('')})`)
          if (!count(p.rows, '#')) at(i, 'level 2 has rocks')
          break
        case 3:
          if (p.tiles > 5) at(i, 'level 3 uses at most 5 tiles')
          if (t < 1) at(i, 'level 3 needs a turn')
          break
        case 4: {
          if (!b.star) { at(i, 'level 4 has a star'); break }
          const noStar = solve(parseBoard({ rows: p.rows.map(r => r.replace('S', '.')), tiles: 0 }), { repeat: false })
          if (noStar && noStar.length >= best.length) at(i, 'the star is on the direct way (no detour)')
          if (t < 2) at(i, `level 4 needs two turns (got ${best.join('')})`)
          break
        }
        case 5: {
          const plain = solve(b, { repeat: false })
          if (plain && plain.length <= p.tiles) at(i, `can be done with ${plain.length} arrows in ${p.tiles} slots, so the repeat tile is not needed`)
          if (!best.some(x => x === 'x2' || x === 'x3')) at(i, 'shortest program uses no repeat tile')
          break
        }
        case 6: {
          const ice = count(p.rows, 'I') > 0
          const key = count(p.rows, 'K') > 0
          if (!ice && !key) at(i, 'level 6 has ice or a key and door')
          if (ice && !key && !runProgram(b, best).frames.some(f => f.kind === 'slide')) at(i, 'the ice is never slid on')
          if (key && solve(parseBoard({ rows: p.rows.map(r => r.replace('K', '.')), tiles: 0 }), { repeat: true })) at(i, 'the key is not needed')
          break
        }
      }
    })

    // Every heat path draws a full round of different puzzles.
    const infos = analyseLevel(lv)
    for (const pattern of [[true, true, true, true, true], [false, false, false, false, false], [true, false, true, false, true]]) {
      let h = startHeat()
      const used: number[] = []
      let s = 7
      const rand = () => { s = (s * 1664525 + 1013904223) >>> 0; return s / 2 ** 32 }
      for (let k = 0; k < PUZZLES_PER_ROUND; k++) {
        const pick = pickPuzzle(infos, used, h, rand, PUZZLES_PER_ROUND)
        if (used.includes(pick)) errors.push(`robo level ${lv.level}: the same puzzle was drawn twice in a round`)
        used.push(pick)
        h = updateHeat(h, pattern[k])
      }
      if (infos.some(p => p.hasKey) && !used.some(i => infos[i].hasKey)) errors.push(`robo level ${lv.level}: a round can end without a key and door puzzle`)
    }
  })

  // Lines: allowlist-friendly text.
  const lines = [...Object.values(LINES), ...EXTRA] as string[]
  if (!LINES.pitch) errors.push('robo: the pitch line is missing')
  const dupes = lines.filter((l, i) => lines.indexOf(l) !== i)
  if (dupes.length) errors.push(`robo: duplicate lines ${dupes.join(' | ')}`)
  for (const l of lines) {
    if (!l.trim()) errors.push('robo: an empty line')
    if (/[0-9]/.test(l)) errors.push(`robo line has digits (write numbers as words): "${l}"`)
    if (/[/[]/.test(l)) errors.push(`robo line has a / or [ character: "${l}"`)
    if (/\bsays?\b/i.test(l)) errors.push(`robo line uses "say": "${l}"`)
  }
  return errors
}
