// Checks the Reading Quest curriculum for words or sentences that use sounds not yet taught.
// Usage: npm run quest:check
import { summary, validateCurriculum, validatePlans } from '../lib/reading-quest/validate.ts'
import { numberLandSummary, validateNumberLand } from '../lib/number-land/validate.ts'
import { validateProfiles } from '../lib/profile/validate.ts'
import { hebrewSummary, validateHebrew } from '../lib/hebrew-quest/validate.ts'
import { validateGames } from '../lib/games/validate.ts'
import { validateBridge } from '../lib/games/bridge/validate.ts'
import { validateDaynight } from '../lib/games/daynight/validate.ts'
import { validateGalaxy } from '../lib/games/galaxy/validate.ts'
import { validateGarden } from '../lib/games/garden/validate.ts'
import { validateLagoon } from '../lib/games/lagoon/validate.ts'
import { validateMarble } from '../lib/games/marble/validate.ts'
import { validateMemory } from '../lib/games/memory/validate.ts'
import { validateOrbits } from '../lib/games/orbits/validate.ts'
import { validatePizza } from '../lib/games/pizza/validate.ts'
import { validateQuiz } from '../lib/games/quiz/validate.ts'
import { validateRobo } from '../lib/games/robo/validate.ts'
import { validateRocket } from '../lib/games/rocket/validate.ts'
import { validateSorter } from '../lib/games/sorter/validate.ts'
import { validateStars } from '../lib/games/stars/validate.ts'
import { validateAnalogies } from '../lib/analogy/validate.ts'

const errors = [...validateCurriculum(), ...validatePlans(), ...validateNumberLand(), ...validateProfiles(), ...validateHebrew(),
  ...validateGames({ bridge: validateBridge, daynight: validateDaynight, galaxy: validateGalaxy, garden: validateGarden, lagoon: validateLagoon, marble: validateMarble, memory: validateMemory, orbits: validateOrbits, pizza: validatePizza, quiz: validateQuiz, robo: validateRobo, rocket: validateRocket, sorter: validateSorter, stars: validateStars }), ...validateAnalogies()]
const s = summary()
console.log(`Levels: ${s.levels} · practice words: ${s.practiceWords} · sounds taught: ${s.sounds}`)
const nl = numberLandSummary()
console.log(`Block Buddy Land: ${nl.levels} levels in ${nl.towns} towns · ${nl.lessons} lessons · ${nl.numberWords} number words`)
const he = hebrewSummary()
console.log(`Hebrew quest: ${he.levels} levels in ${he.worlds} worlds · ${he.signs} signs and rules · ${he.words} words · ${he.stories} stories`)
console.log('Games: 14 games, each with its own checker')
if (errors.length) {
  console.error(`\n${errors.length} problem(s):`)
  errors.forEach(e => console.error('  ✗ ' + e))
  process.exit(1)
}
console.log('✓ Every word, sentence and story is decodable at its level, and every Block Buddy Land, Hebrew quest and game activity is valid.')
