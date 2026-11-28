// Checks the Reading Quest curriculum for words or sentences that use sounds not yet taught.
// Usage: npm run quest:check
import { summary, validateCurriculum, validatePlans } from '../lib/reading-quest/validate.ts'
import { numberLandSummary, validateNumberLand } from '../lib/number-land/validate.ts'
import { validateProfiles } from '../lib/profile/validate.ts'
import { hebrewSummary, validateHebrew } from '../lib/hebrew-quest/validate.ts'

const errors = [...validateCurriculum(), ...validatePlans(), ...validateNumberLand(), ...validateProfiles(), ...validateHebrew()]
const s = summary()
console.log(`Levels: ${s.levels} · practice words: ${s.practiceWords} · sounds taught: ${s.sounds}`)
const nl = numberLandSummary()
console.log(`Block Buddy Land: ${nl.levels} levels in ${nl.towns} towns · ${nl.lessons} lessons · ${nl.numberWords} number words`)
const he = hebrewSummary()
console.log(`Hebrew quest: ${he.levels} levels in ${he.worlds} worlds · ${he.signs} signs and rules · ${he.words} words · ${he.stories} stories`)
if (errors.length) {
  console.error(`\n${errors.length} problem(s):`)
  errors.forEach(e => console.error('  ✗ ' + e))
  process.exit(1)
}
console.log('✓ Every word, sentence and story is decodable at its level, and every Block Buddy Land and Hebrew quest activity is valid.')
