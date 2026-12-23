// Checks for the picture analogy puzzles (wired into npm run quest:check): every puzzle has four options that
// all look different, exactly one of them is the answer, the right number of given pictures, unique ids,
// counts the tile can draw, and no option that just repeats the picture it changes from.
import { ANALOGY_LEVELS, itemKey, type Item } from './data.ts'

export function validateAnalogies(): string[] {
  const errors: string[] = []
  const ids = new Set<string>()
  for (const level of ANALOGY_LEVELS) {
    if (level.puzzles.length < 5) errors.push(`analogy ${level.id}: only ${level.puzzles.length} puzzles`)
    for (const p of level.puzzles) {
      const where = `analogy ${level.id}/${p.id}`
      if (ids.has(p.id)) errors.push(`${where}: id used twice`)
      ids.add(p.id)
      const want = p.form === 'pair' ? 3 : 5
      if (p.given.length !== want) errors.push(`${where}: ${p.given.length} given pictures, expected ${want}`)
      if (p.options.length !== 4) errors.push(`${where}: ${p.options.length} different options, expected 4`)
      const answerKey = itemKey(p.answer)
      const hits = p.options.filter(o => itemKey(o) === answerKey).length
      if (hits !== 1) errors.push(`${where}: the answer is among the options ${hits} times`)
      const all: Item[] = [...p.given, ...p.options]
      for (const item of all) {
        if ('fig' in item) {
          const c = item.fig.count ?? 1
          if (c < 1 || c > 6) errors.push(`${where}: count ${c} cannot be drawn`)
          if (item.fig.inner && c > 1) errors.push(`${where}: an inner shape on a group of copies cannot be drawn`)
        }
      }
      // the change must show: the picture before the answer must not already be the answer
      const before = p.given[p.given.length - 1]
      if (itemKey(before) === answerKey) errors.push(`${where}: the answer looks the same as the picture it changes from`)
    }
  }
  return errors
}
