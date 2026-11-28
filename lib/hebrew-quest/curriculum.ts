// The Hebrew reading quest: nine worlds that teach every vowel sign (נִקּוּד) and reading rule, in the
// order Israeli first grade teaches them, with only words he can already read at each step.
//
// Every word is written twice: in Hebrew with full nikud, and as its plain pronunciation (`tr`).
// `npm run quest:check` parses the Hebrew and proves it reads exactly as `tr` says, and that every word,
// sentence and story only uses signs taught so far. `en` is for grown-ups only.
import type { SignId } from './nikud.ts'

export interface HWordDef { he: string; tr: string; emoji: string; en: string }

/** A sentence to read; then pick the picture that matches it. */
export interface HSentenceDef { he: string; pic: string; alts: [string, string] }

export interface HStoryQuestion {
  /** Read aloud by the teacher. */
  ask: string
  /** Words he reads to answer. */
  options: [string, string, string]
  answer: 0 | 1 | 2
}

export interface HStoryDef { title: string; pages: { he: string; pic: string }[]; questions: HStoryQuestion[] }

export interface HLevelDef {
  id: string
  title: string
  icon: string
  /** Signs and rules introduced here (each gets a lesson first). */
  teach: SignId[]
  words: HWordDef[]
  sentences: HSentenceDef[]
  story?: HStoryDef
  boss?: boolean
}

export interface HWorldDef {
  id: string
  name: string
  emoji: string
  /** Tailwind gradient (light and dark). */
  theme: string
  /** Said when he arrives. */
  intro: string
  /** For grown-ups. */
  skill: string
  levels: HLevelDef[]
}

const W = (he: string, tr: string, emoji: string, en: string): HWordDef => ({ he, tr, emoji, en })

export const HEB_WORLDS: HWorldDef[] = [
  {
    id: 'hw1', name: 'חוֹף הָאָ', emoji: '🏖️',
    theme: 'from-amber-200 via-yellow-100 to-orange-200 dark:from-amber-950 dark:via-slate-900 dark:to-slate-950',
    intro: 'בָּרוּךְ הַבָּא לְחוֹף הָאָ! כָּאן נִפְגֹּשׁ אֶת הַקָּמָץ וְאֶת הַפַּתָּח, וְשְׁנֵיהֶם עוֹשִׂים אָ.',
    skill: 'Kamatz and patach (the "a" sound), final letters, and a silent ה or א at the end of a word.',
    levels: [
      {
        id: 'h1-1', title: 'הַקָּמָץ', icon: '⛱️', teach: ['kamatz', 'finals'],
        words: [
          W('דָּג', 'dag', '🐟', 'fish'), W('יָם', 'yam', '🌊', 'sea'), W('שָׁר', 'shar', '🎤', 'sings'),
          W('רָץ', 'rats', '🏃', 'runs'), W('חָג', 'chag', '🎉', 'holiday'), W('גָּמָל', 'gamal', '🐪', 'camel'),
          W('נָחָשׁ', 'nachash', '🐍', 'snake'), W('קָם', 'kam', '🌅', 'gets up'),
        ],
        sentences: [
          { he: 'גָּמָל רָץ', pic: '🐪💨', alts: ['🐟💨', '🐍😴'] },
          { he: 'דָּג שָׁר', pic: '🐟🎤', alts: ['🐪🎤', '🐟😴'] },
        ],
      },
      {
        id: 'h1-2', title: 'הַפַּתָּח', icon: '➖', teach: ['patach'],
        words: [
          W('גַּן', 'gan', '🌷', 'garden'), W('חַם', 'cham', '🔥', 'hot'), W('פַּח', 'pach', '🗑️', 'trash can'),
          W('כַּד', 'kad', '🏺', 'jug'), W('סַל', 'sal', '🧺', 'basket'), W('קַר', 'kar', '🥶', 'cold'),
          W('גַּמָּד', 'gamad', '🧙', 'dwarf'), W('פַּחַד', 'pachad', '😱', 'fear'), W('נַחַל', 'nachal', '🏞️', 'stream'),
        ],
        sentences: [
          { he: 'דָּג בַּיָּם', pic: '🐟🌊', alts: ['🐟🌷', '🐪🌊'] },
          { he: 'גַּמָּד בַּגַּן', pic: '🧙🌷', alts: ['🧙🌊', '🐍🌷'] },
          { he: 'חַם בַּגַּן', pic: '🥵🌷', alts: ['🥶🌷', '🥵🌊'] },
        ],
      },
      {
        id: 'h1-3', title: 'אוֹת שְׁקֵטָה', icon: '🤫', teach: ['silentEnd'],
        words: [
          W('מָה', 'ma', '❓', 'what'), W('אַבָּא', 'aba', '👨', 'dad'), W('סַבָּא', 'saba', '👴', 'grandpa'),
          W('חַלָּה', 'chala', '🍞', 'challah'), W('מַפָּה', 'mapa', '🗺️', 'map'), W('פָּרָה', 'para', '🐄', 'cow'),
          W('בָּא', 'ba', '🚶', 'comes'), W('שָׁנָה', 'shana', '📅', 'year'),
        ],
        sentences: [
          { he: 'אַבָּא בָּא', pic: '👨🚶', alts: ['👴🚶', '👨😴'] },
          { he: 'סַבָּא שָׁר', pic: '👴🎤', alts: ['👨🎤', '👴😴'] },
          { he: 'פָּרָה בַּגַּן', pic: '🐄🌷', alts: ['🐄🌊', '🐪🌷'] },
        ],
      },
      {
        id: 'h1-4', title: 'הַגָּמָל רָץ לַיָּם', icon: '🐪', teach: [], boss: true,
        words: [W('לַיָּם', 'layam', '🌊', 'to the sea'), W('הַגָּמָל', 'hagamal', '🐪', 'the camel'), W('חַלָּה', 'chala', '🍞', 'challah'), W('סַל', 'sal', '🧺', 'basket')],
        sentences: [
          { he: 'חַלָּה בַּסַּל', pic: '🍞🧺', alts: ['🍞🏺', '🐟🧺'] },
          { he: 'סַבָּא בַּגַּן', pic: '👴🌷', alts: ['👴🌊', '🐄🌷'] },
        ],
        story: {
          title: 'הַגָּמָל רָץ לַיָּם',
          pages: [
            { he: 'גָּמָל רָץ.', pic: '🐪💨' },
            { he: 'גָּמָל רָץ לַיָּם.', pic: '🐪🌊' },
            { he: 'חַם! חַם!', pic: '🥵☀️' },
            { he: 'הַגָּמָל בַּיָּם!', pic: '🐪🌊😎' },
          ],
          questions: [
            { ask: 'מִי רָץ?', options: ['גָּמָל', 'דָּג', 'נָחָשׁ'], answer: 0 },
            { ask: 'לְאָן הַגָּמָל רָץ?', options: ['לַיָּם', 'לַגַּן', 'לַחַג'], answer: 0 },
          ],
        },
      },
    ],
  },

  {
    id: 'hw2', name: 'אִי הַצְּלִילִים', emoji: '🏝️',
    theme: 'from-teal-200 via-cyan-100 to-sky-200 dark:from-teal-950 dark:via-slate-900 dark:to-slate-950',
    intro: 'בָּרוּךְ הַבָּא לְאִי הַצְּלִילִים! כָּאן יֵשׁ אוֹתִיּוֹת עִם שְׁנֵי צְלִילִים, וְגַם שִׁין וְשִׂין.',
    skill: 'Letters with two sounds (בּ/ב, כּ/כ, פּ/פ: b/v, k/ch, p/f) and shin/sin (שׁ/שׂ).',
    levels: [
      {
        id: 'h2-1', title: 'בּ ב · כּ כ · פּ פ', icon: '🎭', teach: ['twoSounds'],
        words: [
          W('חָלָב', 'chalav', '🥛', 'milk'), W('זָהָב', 'zahav', '🪙', 'gold'), W('כַּף', 'kaf', '🥄', 'spoon'),
          W('דַּף', 'daf', '📄', 'page'), W('אַף', 'af', '👃', 'nose'), W('כָּתַב', 'katav', '✍️', 'wrote'),
          W('כָּנָף', 'kanaf', '🪽', 'wing'), W('עָנָף', 'anaf', '🌿', 'branch'), W('עָף', 'af', '🕊️', 'flies'),
        ],
        sentences: [
          { he: 'חָלָב בַּכַּד', pic: '🥛🏺', alts: ['🥛🧺', '🍞🏺'] },
          { he: 'כַּף זָהָב', pic: '🥄🪙', alts: ['🥄🌿', '👃🪙'] },
        ],
      },
      {
        id: 'h2-2', title: 'שִׁין וְשִׂין', icon: '🐍', teach: ['sin'],
        words: [
          W('שָׂם', 'sam', '🫳', 'puts'), W('שָׂפָה', 'safa', '👄', 'lip'), W('שַׂק', 'sak', '🎒', 'sack'),
          W('עָשָׂה', 'asa', '🛠️', 'made'), W('שַׁבָּת', 'shabat', '🕯️', 'Shabbat'), W('נָחָשׁ', 'nachash', '🐍', 'snake'),
        ],
        sentences: [
          { he: 'אַבָּא שָׂם כַּף', pic: '👨🥄', alts: ['👨🪙', '👴🥄'] },
          { he: 'שַׂק זָהָב', pic: '🎒🪙', alts: ['🎒🥛', '🧺🪙'] },
        ],
      },
      {
        id: 'h2-3', title: 'זָהָב בַּשַּׂק', icon: '🪙', teach: [], boss: true,
        words: [W('בַּשַּׂק', 'basak', '🎒', 'in the sack'), W('זָהָב', 'zahav', '🪙', 'gold'), W('כָּנָף', 'kanaf', '🪽', 'wing'), W('חָלָב', 'chalav', '🥛', 'milk')],
        sentences: [{ he: 'סַבָּא שָׂם חָלָב', pic: '👴🥛', alts: ['👴🪙', '👨🌿'] }],
        story: {
          title: 'זָהָב בַּשַּׂק',
          pages: [
            { he: 'סַבָּא בָּא.', pic: '👴🚶' },
            { he: 'סַבָּא שָׂם שַׂק.', pic: '👴🎒' },
            { he: 'מָה בַּשַּׂק?', pic: '❓🎒' },
            { he: 'זָהָב! זָהָב בַּשַּׂק!', pic: '🪙🎒🤩' },
          ],
          questions: [
            { ask: 'מִי בָּא?', options: ['סַבָּא', 'אַבָּא', 'גָּמָל'], answer: 0 },
            { ask: 'מָה בַּשַּׂק?', options: ['זָהָב', 'חָלָב', 'דָּג'], answer: 0 },
          ],
        },
      },
    ],
  },

  {
    id: 'hw3', name: 'יַעַר הָאִי', emoji: '🌲',
    theme: 'from-lime-200 via-green-100 to-emerald-200 dark:from-emerald-950 dark:via-slate-900 dark:to-slate-950',
    intro: 'בָּרוּךְ הַבָּא לַיַּעַר! כָּאן נִפְגֹּשׁ אֶת הַחִירִיק, נְקֻדָּה אַחַת קְטַנָּה שֶׁעוֹשָׂה אִי.',
    skill: 'Chirik ("i"), chirik male (with a silent yod), and yod with a vowel (בַּיִת).',
    levels: [
      {
        id: 'h3-1', title: 'הַחִירִיק', icon: '🔴', teach: ['chirik'],
        words: [
          W('עִם', 'im', '🤝', 'with'), W('אִמָּא', 'ima', '👩', 'mom'), W('כִּתָּה', 'kita', '🏫', 'class'),
          W('מִטָּה', 'mita', '🛏️', 'bed'), W('חִטָּה', 'chita', '🌾', 'wheat'), W('גִּנָּה', 'gina', '🌻', 'garden'),
          W('כִּנָּר', 'kinar', '🎻', 'violinist'),
        ],
        sentences: [
          { he: 'אִמָּא בַּגִּנָּה', pic: '👩🌻', alts: ['👩🛏️', '👨🌻'] },
          { he: 'סַבָּא בַּמִּטָּה', pic: '👴🛏️', alts: ['👴🌻', '👩🛏️'] },
        ],
      },
      {
        id: 'h3-2', title: 'חִירִיק מָלֵא', icon: '🎈', teach: ['chirikMale'],
        words: [
          W('מִי', 'mi', '🙋', 'who'), W('עִיר', 'ir', '🏙️', 'city'), W('שִׁיר', 'shir', '🎵', 'song'),
          W('סִיר', 'sir', '🍲', 'pot'), W('תִּיק', 'tik', '🎒', 'bag'), W('פִּיל', 'pil', '🐘', 'elephant'),
          W('מִיץ', 'mits', '🧃', 'juice'), W('תִּירָס', 'tiras', '🌽', 'corn'), W('דָּגִים', 'dagim', '🐠', 'fish (many)'),
        ],
        sentences: [
          { he: 'פִּיל בָּעִיר', pic: '🐘🏙️', alts: ['🐘🌊', '🐟🏙️'] },
          { he: 'מִיץ בַּתִּיק', pic: '🧃🎒', alts: ['🧃🍲', '🌽🎒'] },
          { he: 'דָּגִים בַּיָּם', pic: '🐠🌊', alts: ['🐠🍲', '🐘🌊'] },
        ],
      },
      {
        id: 'h3-3', title: 'בַּיִת', icon: '🏠', teach: [],
        words: [
          W('בַּיִת', 'bayit', '🏠', 'house'), W('זַיִת', 'zayit', '🫒', 'olive'), W('עַיִן', 'ayin', '👁️', 'eye'),
          W('מַיִם', 'mayim', '💧', 'water'), W('תַּיִשׁ', 'tayish', '🐐', 'billy goat'), W('קַיִץ', 'kayits', '☀️', 'summer'),
        ],
        sentences: [
          { he: 'מַיִם בַּסִּיר', pic: '💧🍲', alts: ['💧🎒', '🫒🍲'] },
          { he: 'תַּיִשׁ בַּבַּיִת', pic: '🐐🏠', alts: ['🐐🌊', '🐘🏠'] },
        ],
      },
      {
        id: 'h3-4', title: 'הַפִּיל בָּעִיר', icon: '🐘', teach: [], boss: true,
        words: [W('לָעִיר', 'lair', '🏙️', 'to the city'), W('הַפִּיל', 'hapil', '🐘', 'the elephant'), W('לַגִּנָּה', 'lagina', '🌻', 'to the garden'), W('בַּמַּיִם', 'bamayim', '💧', 'in the water')],
        sentences: [{ he: 'אִמָּא שָׁרָה שִׁיר', pic: '👩🎵', alts: ['👨🎵', '👩😴'] }],
        story: {
          title: 'הַפִּיל בָּעִיר',
          pages: [
            { he: 'פִּיל בָּא לָעִיר.', pic: '🐘🏙️' },
            { he: 'הַפִּיל שָׁר שִׁיר.', pic: '🐘🎵' },
            { he: 'הַפִּיל רָץ לַגִּנָּה.', pic: '🐘🌻' },
            { he: 'בַּגִּנָּה מַיִם. הַפִּיל בַּמַּיִם!', pic: '🐘💧😄' },
          ],
          questions: [
            { ask: 'לְאָן בָּא הַפִּיל?', options: ['לָעִיר', 'לַיָּם', 'לַגַּן'], answer: 0 },
            { ask: 'מָה שָׁר הַפִּיל?', options: ['שִׁיר', 'סִיר', 'תִּיק'], answer: 0 },
          ],
        },
      },
    ],
  },

  {
    id: 'hw4', name: 'הַר הָאוֹ', emoji: '⛰️',
    theme: 'from-sky-200 via-indigo-100 to-violet-200 dark:from-indigo-950 dark:via-slate-900 dark:to-slate-950',
    intro: 'בָּרוּךְ הַבָּא לְהַר הָאוֹ! כָּאן נִפְגֹּשׁ אֶת הַחוֹלָם, נְקֻדָּה לְמַעְלָה שֶׁעוֹשָׂה אוֹ.',
    skill: 'Cholam ("o"): the dot above (חוֹלָם חָסֵר) and vav with a dot (חוֹלָם מָלֵא).',
    levels: [
      {
        id: 'h4-1', title: 'הַחוֹלָם', icon: '🎩', teach: ['cholam'],
        words: [
          W('לֹא', 'lo', '❌', 'no'), W('פֹּה', 'po', '👇', 'here'), W('דֹּב', 'dov', '🐻', 'bear'),
          W('חֹם', 'chom', '🌡️', 'heat'), W('קֹר', 'kor', '❄️', 'cold'), W('רֹאשׁ', 'rosh', '🙂', 'head'),
          W('תֹּף', 'tof', '🥁', 'drum'), W('חֹר', 'chor', '🕳️', 'hole'),
        ],
        sentences: [
          { he: 'דֹּב פֹּה', pic: '🐻👇', alts: ['🐘👇', '🐻🏙️'] },
          { he: 'דֹּב בַּחֹר', pic: '🐻🕳️', alts: ['🐻🌊', '🐍🕳️'] },
        ],
      },
      {
        id: 'h4-2', title: 'חוֹלָם מָלֵא', icon: '🧍', teach: ['cholamMale'],
        words: [
          W('שָׁלוֹם', 'shalom', '👋', 'hello'), W('קוֹף', 'kof', '🐒', 'monkey'), W('יוֹם', 'yom', '☀️', 'day'),
          W('אוֹר', 'or', '💡', 'light'), W('חוֹל', 'chol', '🏖️', 'sand'), W('טוֹב', 'tov', '👍', 'good'),
          W('שָׁעוֹן', 'shaon', '⏰', 'clock'), W('חַלּוֹן', 'chalon', '🪟', 'window'), W('בַּלּוֹן', 'balon', '🎈', 'balloon'),
          W('לִימוֹן', 'limon', '🍋', 'lemon'), W('צִיפּוֹר', 'tsipor', '🐦', 'bird'), W('עִפָּרוֹן', 'iparon', '✏️', 'pencil'),
        ],
        sentences: [
          { he: 'קוֹף בַּחַלּוֹן', pic: '🐒🪟', alts: ['🐒🌊', '🐦🪟'] },
          { he: 'צִיפּוֹר עַל בַּלּוֹן', pic: '🐦🎈', alts: ['🐦🍋', '🐒🎈'] },
          { he: 'יוֹם טוֹב!', pic: '☀️👍', alts: ['🌧️👎', '❄️👍'] },
        ],
      },
      {
        id: 'h4-3', title: 'רוֹבּוֹט וְשׁוֹקוֹ', icon: '🤖', teach: [],
        words: [
          W('כּוֹס', 'kos', '🥛', 'cup'), W('אוֹטוֹ', 'oto', '🚗', 'car'), W('רוֹבּוֹט', 'robot', '🤖', 'robot'),
          W('שׁוֹקוֹ', 'shoko', '🍫', 'chocolate milk'), W('גִּיטָרָה', 'gitara', '🎸', 'guitar'), W('מוֹנִית', 'monit', '🚕', 'taxi'),
          W('גָּדוֹל', 'gadol', '🐳', 'big'),
        ],
        sentences: [
          { he: 'רוֹבּוֹט גָּדוֹל', pic: '🤖⬆️', alts: ['🚗⬆️', '🤖⬇️'] },
          { he: 'שׁוֹקוֹ בַּכּוֹס', pic: '🍫🥛', alts: ['🍋🥛', '🍫🎒'] },
        ],
      },
      {
        id: 'h4-4', title: 'הַקּוֹף וְהַבַּלּוֹן', icon: '🐒', teach: [], boss: true,
        words: [W('הַבַּלּוֹן', 'habalon', '🎈', 'the balloon'), W('לַקּוֹף', 'lakof', '🐒', 'to the monkey'), W('בַּחַלּוֹן', 'bachalon', '🪟', 'in the window'), W('עָף', 'af', '🕊️', 'flies')],
        sentences: [{ he: 'אוֹר בַּחַלּוֹן', pic: '💡🪟', alts: ['💡🎈', '🐒🪟'] }],
        story: {
          title: 'הַקּוֹף וְהַבַּלּוֹן',
          pages: [
            { he: 'יוֹם טוֹב. אוֹר בַּחַלּוֹן.', pic: '☀️🪟' },
            { he: 'קוֹף בָּא. לַקּוֹף בַּלּוֹן.', pic: '🐒🎈' },
            { he: 'הַבַּלּוֹן עָף!', pic: '🎈🕊️' },
            { he: 'לֹא! לֹא! הַקּוֹף רָץ.', pic: '🐒🏃' },
          ],
          questions: [
            { ask: 'מָה יֵשׁ לַקּוֹף?', options: ['בַּלּוֹן', 'שָׁעוֹן', 'לִימוֹן'], answer: 0 },
            { ask: 'מָה עָף?', options: ['הַבַּלּוֹן', 'הַקּוֹף', 'הַחַלּוֹן'], answer: 0 },
          ],
        },
      },
    ],
  },

  {
    id: 'hw5', name: 'נְהַר הָאוּ', emoji: '🏞️',
    theme: 'from-cyan-200 via-sky-100 to-blue-200 dark:from-cyan-950 dark:via-slate-900 dark:to-slate-950',
    intro: 'בָּרוּךְ הַבָּא לִנְהַר הָאוּ! כָּאן נִפְגֹּשׁ אֶת הַשּׁוּרוּק וְאֶת הַקֻּבּוּץ, וּשְׁנֵיהֶם עוֹשִׂים אוּ.',
    skill: 'Shuruk (vav with a dot inside) and kubutz (three slanted dots), both "u".',
    levels: [
      {
        id: 'h5-1', title: 'הַשּׁוּרוּק', icon: '🫃', teach: ['shuruk'],
        words: [
          W('סוּס', 'sus', '🐴', 'horse'), W('תּוּת', 'tut', '🍓', 'strawberry'), W('שׁוּק', 'shuk', '🛒', 'market'),
          W('חוּם', 'chum', '🟤', 'brown'), W('זוּג', 'zug', '🧦', 'pair'), W('חוּט', 'chut', '🧵', 'thread'),
          W('כַּדּוּר', 'kadur', '⚽', 'ball'), W('תַּפּוּז', 'tapuz', '🍊', 'orange'), W('עוּגָה', 'uga', '🎂', 'cake'),
          W('שׁוּעָל', 'shual', '🦊', 'fox'),
        ],
        sentences: [
          { he: 'סוּס חוּם', pic: '🐴🟤', alts: ['🐴⚪', '🐒🟤'] },
          { he: 'עוּגָה עִם תּוּת', pic: '🎂🍓', alts: ['🎂🍋', '🍞🍓'] },
          { he: 'שׁוּעָל בַּשּׁוּק', pic: '🦊🛒', alts: ['🦊🌊', '🐴🛒'] },
        ],
      },
      {
        id: 'h5-2', title: 'הַקֻּבּוּץ', icon: '↘️', teach: ['kubutz'],
        words: [
          W('דֻּבִּי', 'dubi', '🧸', 'teddy bear'), W('סֻכָּר', 'sukar', '🍬', 'sugar'), W('סֻלָּם', 'sulam', '🪜', 'ladder'),
          W('כֻּלָּם', 'kulam', '👨‍👩‍👦', 'everyone'), W('תֻּכִּי', 'tuki', '🦜', 'parrot'), W('קֻבִּיָּה', 'kubiya', '🧊', 'cube'),
        ],
        sentences: [
          { he: 'תֻּכִּי עַל סֻלָּם', pic: '🦜🪜', alts: ['🦜🎒', '🦊🪜'] },
          { he: 'דֻּבִּי בַּתִּיק', pic: '🧸🎒', alts: ['🧸🛏️', '🦜🎒'] },
        ],
      },
      {
        id: 'h5-3', title: 'סוּכָּה וּפוּרִים', icon: '🎭', teach: [],
        words: [
          W('סוּכָּה', 'suka', '🛖', 'sukkah'), W('פּוּרִים', 'purim', '🎭', 'Purim'), W('בּוּבָּה', 'buba', '🪆', 'doll'),
          W('אוֹפַנַּיִם', 'ofanayim', '🚲', 'bicycle'), W('גּוּר', 'gur', '🐶', 'puppy'),
        ],
        sentences: [
          { he: 'בּוּבָּה בַּסּוּכָּה', pic: '🪆🛖', alts: ['🪆🌊', '🧸🛖'] },
          { he: 'גּוּר עַל אוֹפַנַּיִם', pic: '🐶🚲', alts: ['🐶🛏️', '🦊🚲'] },
        ],
      },
      {
        id: 'h5-4', title: 'הַשּׁוּעָל בַּשּׁוּק', icon: '🦊', teach: [], boss: true,
        words: [W('לַשּׁוּק', 'lashuk', '🛒', 'to the market'), W('הַשּׁוּעָל', 'hashual', '🦊', 'the fox'), W('קָנָה', 'kana', '🛍️', 'bought'), W('תַּפּוּז', 'tapuz', '🍊', 'orange')],
        sentences: [{ he: 'כֻּלָּם בַּשּׁוּק', pic: '👨‍👩‍👦🛒', alts: ['👨‍👩‍👦🌊', '🦊🛒'] }],
        story: {
          title: 'הַשּׁוּעָל בַּשּׁוּק',
          pages: [
            { he: 'שׁוּעָל בָּא לַשּׁוּק.', pic: '🦊🛒' },
            { he: 'בַּשּׁוּק תּוּת! בַּשּׁוּק תַּפּוּז!', pic: '🍓🍊' },
            { he: 'הַשּׁוּעָל קָנָה עוּגָה.', pic: '🦊🎂' },
            { he: 'עוּגָה עִם תּוּת. מָה טוֹב!', pic: '🎂🍓😋' },
          ],
          questions: [
            { ask: 'לְאָן בָּא הַשּׁוּעָל?', options: ['לַשּׁוּק', 'לַגַּן', 'לַיָּם'], answer: 0 },
            { ask: 'מָה קָנָה הַשּׁוּעָל?', options: ['עוּגָה', 'סוּס', 'סֻלָּם'], answer: 0 },
          ],
        },
      },
    ],
  },

  {
    id: 'hw6', name: 'גַּן הָאֶה', emoji: '🌻',
    theme: 'from-rose-200 via-pink-100 to-fuchsia-200 dark:from-rose-950 dark:via-slate-900 dark:to-slate-950',
    intro: 'בָּרוּךְ הַבָּא לְגַן הָאֶה! כָּאן נִפְגֹּשׁ אֶת הַצֵּירֵה וְאֶת הַסֶּגּוֹל, וּשְׁנֵיהֶם עוֹשִׂים אֶה.',
    skill: 'Tsere (two dots), tsere male (with yod, "ei") and segol (three dots), the "e" sound.',
    levels: [
      {
        id: 'h6-1', title: 'הַצֵּירֵה', icon: '👀', teach: ['tsere'],
        words: [
          W('לֵב', 'lev', '❤️', 'heart'), W('שֵׁן', 'shen', '🦷', 'tooth'), W('נֵר', 'ner', '🕯️', 'candle'),
          W('עֵץ', 'ets', '🌳', 'tree'), W('תֵּה', 'te', '🍵', 'tea'), W('פֵּה', 'pe', '👄', 'mouth'),
          W('כֵּן', 'ken', '✅', 'yes'), W('שֵׁם', 'shem', '🏷️', 'name'), W('כִּסֵּא', 'kise', '🪑', 'chair'),
        ],
        sentences: [
          { he: 'נֵר עַל כִּסֵּא', pic: '🕯️🪑', alts: ['🕯️🌳', '🍵🪑'] },
          { he: 'תֵּה בַּכּוֹס', pic: '🍵🥛', alts: ['🍵🎒', '🍫🥛'] },
        ],
      },
      {
        id: 'h6-2', title: 'צֵירֵה מָלֵא', icon: '👁️', teach: ['tsereMale'],
        words: [
          W('בֵּיצָה', 'beitsa', '🥚', 'egg'), W('אֵיפֹה', 'eifo', '🤷', 'where'), W('עֵינַיִם', 'einayim', '👀', 'eyes'),
          W('קֵיטָנָה', 'keitana', '🏕️', 'day camp'), W('זֵיתִים', 'zeitim', '🫒', 'olives'), W('תֵּיבָה', 'teiva', '📦', 'box'),
        ],
        sentences: [
          { he: 'בֵּיצָה בַּתֵּיבָה', pic: '🥚📦', alts: ['🥚🍲', '🫒📦'] },
          { he: 'אֵיפֹה הַדֻּבִּי?', pic: '🤷🧸', alts: ['🤷🐴', '👍🧸'] },
        ],
      },
      {
        id: 'h6-3', title: 'הַסֶּגּוֹל', icon: '🔺', teach: ['segol'],
        words: [
          W('כֶּלֶב', 'kelev', '🐶', 'dog'), W('יֶלֶד', 'yeled', '👦', 'boy'), W('דֶּשֶׁא', 'deshe', '🌱', 'grass'),
          W('גֶּשֶׁם', 'geshem', '🌧️', 'rain'), W('שֶׁמֶשׁ', 'shemesh', '☀️', 'sun'), W('אֶבֶן', 'even', '🪨', 'stone'),
          W('גֶּזֶר', 'gezer', '🥕', 'carrot'), W('דֶּלֶת', 'delet', '🚪', 'door'), W('סֵפֶר', 'sefer', '📖', 'book'),
          W('לֶחֶם', 'lechem', '🍞', 'bread'), W('שֶׁלֶג', 'sheleg', '❄️', 'snow'), W('אֹהֶל', 'ohel', '⛺', 'tent'),
        ],
        sentences: [
          { he: 'כֶּלֶב בַּגֶּשֶׁם', pic: '🐶🌧️', alts: ['🐶☀️', '👦🌧️'] },
          { he: 'יֶלֶד עִם סֵפֶר', pic: '👦📖', alts: ['👦🥕', '🐶📖'] },
          { he: 'שֶׁלֶג עַל עֵץ', pic: '❄️🌳', alts: ['❄️🚪', '🌧️🌳'] },
        ],
      },
      {
        id: 'h6-4', title: 'הַיֶּלֶד וְהַכֶּלֶב', icon: '🐶', teach: [], boss: true,
        words: [W('הַיֶּלֶד', 'hayeled', '👦', 'the boy'), W('הַכֶּלֶב', 'hakelev', '🐶', 'the dog'), W('לַבַּיִת', 'labayit', '🏠', 'home'), W('גֶּשֶׁם', 'geshem', '🌧️', 'rain')],
        sentences: [{ he: 'לֶחֶם עִם בֵּיצָה', pic: '🍞🥚', alts: ['🍞🍓', '🥕🥚'] }],
        story: {
          title: 'הַיֶּלֶד וְהַכֶּלֶב',
          pages: [
            { he: 'יֶלֶד בַּגַּן. כֶּלֶב בַּגַּן.', pic: '👦🐶🌷' },
            { he: 'גֶּשֶׁם! גֶּשֶׁם!', pic: '🌧️' },
            { he: 'הַיֶּלֶד רָץ לַבַּיִת. הַכֶּלֶב רָץ לַבַּיִת.', pic: '👦🐶🏠' },
            { he: 'בַּבַּיִת חַם. מָה טוֹב!', pic: '🏠😊' },
          ],
          questions: [
            { ask: 'מִי בַּגַּן?', options: ['יֶלֶד', 'סוּס', 'פִּיל'], answer: 0 },
            { ask: 'לְאָן רָץ הַכֶּלֶב?', options: ['לַבַּיִת', 'לַשּׁוּק', 'לַיָּם'], answer: 0 },
          ],
        },
      },
    ],
  },

  {
    id: 'hw7', name: 'מְעָרַת הַשְּׁוָא', emoji: '🦇',
    theme: 'from-slate-300 via-violet-200 to-indigo-200 dark:from-slate-800 dark:via-slate-900 dark:to-slate-950',
    intro: 'בָּרוּךְ הַבָּא לִמְעָרַת הַשְּׁוָא! שְׁתֵּי נְקֻדּוֹת קְטַנּוֹת: לִפְעָמִים הֵן שׁוֹתְקוֹת, וְלִפְעָמִים הֵן זָזוֹת.',
    skill: 'Shva: silent in the middle of a word (יַלְדָּה), and the start-of-word shva (מְכוֹנִית, גְּלִידָה).',
    levels: [
      {
        id: 'h7-1', title: 'שְׁוָא נָח', icon: '😴', teach: ['shvaNach'],
        words: [
          W('יַלְדָּה', 'yalda', '👧', 'girl'), W('סַבְתָּא', 'savta', '👵', 'grandma'), W('מִטְרִיָּה', 'mitriya', '☂️', 'umbrella'),
          W('שֻׁלְחָן', 'shulchan', '🍽️', 'table'), W('מִכְתָּב', 'michtav', '✉️', 'letter'), W('מֶלֶךְ', 'melech', '👑', 'king'),
          W('פַּרְפַּר', 'parpar', '🦋', 'butterfly'), W('אַרְנָב', 'arnav', '🐰', 'rabbit'), W('מַחְשֵׁב', 'machshev', '💻', 'computer'),
          W('קַרְנַף', 'karnaf', '🦏', 'rhino'),
        ],
        sentences: [
          { he: 'יַלְדָּה עִם מִטְרִיָּה', pic: '👧☂️', alts: ['👧🦋', '👵☂️'] },
          { he: 'אַרְנָב עַל שֻׁלְחָן', pic: '🐰🍽️', alts: ['🐰🌳', '🦋🍽️'] },
          { he: 'סַבְתָּא כָּתְבָה מִכְתָּב', pic: '👵✉️', alts: ['👵💻', '👧✉️'] },
        ],
      },
      {
        id: 'h7-2', title: 'שְׁוָא נָע', icon: '🏃', teach: ['shvaNa'],
        words: [
          W('מְכוֹנִית', 'mechonit', '🚗', 'car'), W('סְבִיבוֹן', 'sevivon', '🪀', 'dreidel'), W('כְּבִישׁ', 'kvish', '🛣️', 'road'),
          W('דְּבוֹרָה', 'dvora', '🐝', 'bee'), W('זְאֵב', 'zeev', '🐺', 'wolf'), W('נְמָלָה', 'nemala', '🐜', 'ant'),
          W('לְבָנָה', 'levana', '🌕', 'moon'), W('בְּרֵכָה', 'brecha', '🏊', 'pool'), W('גְּלִידָה', 'glida', '🍦', 'ice cream'),
          W('סְפִינָה', 'sfina', '🚢', 'ship'),
        ],
        sentences: [
          { he: 'מְכוֹנִית עַל כְּבִישׁ', pic: '🚗🛣️', alts: ['🚗🏊', '🚢🛣️'] },
          { he: 'דְּבוֹרָה עַל גְּלִידָה', pic: '🐝🍦', alts: ['🐜🍦', '🐝🌕'] },
        ],
      },
      {
        id: 'h7-3', title: 'הַגְּלִידָה שֶׁל סַבְתָּא', icon: '🍦', teach: [], boss: true,
        words: [W('וְסַבְתָּא', 'vesavta', '👵', 'and grandma'), W('רוֹצָה', 'rotsa', '🙏', 'wants'), W('קָנְתָּה', 'kanta', '🛍️', 'bought'), W('גְּלִידָה', 'glida', '🍦', 'ice cream')],
        sentences: [{ he: 'מֶלֶךְ בַּסְּפִינָה', pic: '👑🚢', alts: ['👑🚗', '🐺🚢'] }],
        story: {
          title: 'הַגְּלִידָה שֶׁל סַבְתָּא',
          pages: [
            { he: 'יַלְדָּה וְסַבְתָּא בַּגַּן.', pic: '👧👵🌷' },
            { he: 'חַם! הַיַּלְדָּה רוֹצָה גְּלִידָה.', pic: '🥵🍦' },
            { he: 'סַבְתָּא קָנְתָּה גְּלִידָה.', pic: '👵🍦' },
            { he: 'גְּלִידָה עִם תּוּת. מָה טוֹב!', pic: '🍦🍓😋' },
          ],
          questions: [
            { ask: 'מִי בַּגַּן?', options: ['יַלְדָּה', 'מֶלֶךְ', 'אַרְנָב'], answer: 0 },
            { ask: 'מָה קָנְתָּה סַבְתָּא?', options: ['גְּלִידָה', 'מְכוֹנִית', 'סְפִינָה'], answer: 0 },
          ],
        },
      },
    ],
  },

  {
    id: 'hw8', name: 'שְׁבִילֵי הַסּוֹדוֹת', emoji: '🗝️',
    theme: 'from-orange-200 via-amber-100 to-yellow-200 dark:from-orange-950 dark:via-slate-900 dark:to-slate-950',
    intro: 'בָּרוּךְ הַבָּא לְשְׁבִילֵי הַסּוֹדוֹת! כָּאן נִפְגֹּשׁ אֶת הַחֲטָפִים, אֶת הַפַּתָּח הַגְּנוּבָה, וְאֶת הַקָּמָץ הַקָּטָן.',
    skill: 'Chataf vowels (ֲ ֱ ֳ), patach gnuva (רוּחַ, ru-ach) and kamatz katan (כׇּל, kol).',
    levels: [
      {
        id: 'h8-1', title: 'חֲטַף פַּתָּח', icon: '⚡', teach: ['chatafPatach'],
        words: [
          W('אֲנִי', 'ani', '🙋', 'I'), W('חֲתוּל', 'chatul', '🐱', 'cat'), W('אֲוִירוֹן', 'aviron', '✈️', 'airplane'),
          W('עֲנָנִים', 'ananim', '☁️', 'clouds'), W('חֲלוֹם', 'chalom', '💭', 'dream'), W('חֲמוֹר', 'chamor', '🫏', 'donkey'),
          W('עֲגָלָה', 'agala', '🛒', 'cart'), W('חֲנוּת', 'chanut', '🏪', 'shop'), W('עֲטַלֵּף', 'atalef', '🦇', 'bat'),
        ],
        sentences: [
          { he: 'חֲתוּל עַל עֲגָלָה', pic: '🐱🛒', alts: ['🐱☁️', '🫏🛒'] },
          { he: 'אֲוִירוֹן בָּעֲנָנִים', pic: '✈️☁️', alts: ['✈️🏪', '🦇☁️'] },
        ],
      },
      {
        id: 'h8-2', title: 'חֲטַף סֶגּוֹל, חֲטַף קָמָץ', icon: '🌰', teach: ['chatafSegol', 'chatafKamatz'],
        words: [
          W('אֱמֶת', 'emet', '✅', 'truth'), W('אֱגוֹז', 'egoz', '🌰', 'nut'), W('אֳנִיָּה', 'oniya', '🚢', 'ship'),
          W('חֳדָשִׁים', 'chodashim', '🗓️', 'months'), W('חֲמוֹר', 'chamor', '🫏', 'donkey'),
        ],
        sentences: [
          { he: 'אֱגוֹז בָּאֳנִיָּה', pic: '🌰🚢', alts: ['🌰✈️', '🐱🚢'] },
        ],
      },
      {
        id: 'h8-3', title: 'פַּתָּח גְּנוּבָה', icon: '🦹', teach: ['patachGnuva'],
        words: [
          W('תַּפּוּחַ', 'tapuach', '🍎', 'apple'), W('רוּחַ', 'ruach', '💨', 'wind'), W('יָרֵחַ', 'yareach', '🌙', 'moon'),
          W('לוּחַ', 'luach', '📋', 'board'), W('מֹחַ', 'moach', '🧠', 'brain'), W('שָׂמֵחַ', 'sameach', '😊', 'happy'),
          W('מַפְתֵּחַ', 'mafteach', '🔑', 'key'),
        ],
        sentences: [
          { he: 'תַּפּוּחַ עַל עֵץ', pic: '🍎🌳', alts: ['🍎🍽️', '🍋🌳'] },
          { he: 'יֶלֶד שָׂמֵחַ', pic: '👦😊', alts: ['👦😢', '🐶😊'] },
        ],
      },
      {
        id: 'h8-4', title: 'קָמָץ קָטָן', icon: '🐭', teach: ['kamatzKatan'],
        words: [
          W('כׇּל', 'kol', '💯', 'all'), W('חׇכְמָה', 'chochma', '🦉', 'wisdom'), W('תׇּכְנִית', 'tochnit', '📺', 'program'),
          W('אׇזְנַיִם', 'oznayim', '👂', 'ears'), W('צׇהֳרַיִם', 'tsohorayim', '🕛', 'noon'),
        ],
        sentences: [{ he: 'כׇּל הַדָּגִים בַּיָּם', pic: '🐠🐠🌊', alts: ['🐠🐠🍲', '🐱🐱🌊'] }],
      },
      {
        id: 'h8-5', title: 'הַחֲתוּל וְהַיָּרֵחַ', icon: '🐱', teach: [], boss: true,
        words: [W('לַיְלָה', 'layla', '🌃', 'night'), W('הַגַּג', 'hagag', '🏠', 'the roof'), W('רָעֵב', 'raev', '😋', 'hungry'), W('הוּא', 'hu', '👉', 'he')],
        sentences: [{ he: 'חֲמוֹר רָעֵב', pic: '🫏😋', alts: ['🫏😴', '🐱😋'] }],
        story: {
          title: 'הַחֲתוּל וְהַיָּרֵחַ',
          pages: [
            { he: 'לַיְלָה. הַיָּרֵחַ גָּדוֹל.', pic: '🌃🌕' },
            { he: 'חֲתוּל עַל הַגַּג.', pic: '🐱🏠' },
            { he: 'רוּחַ! הַחֲתוּל קַר.', pic: '💨🐱🥶' },
            { he: 'הַחֲתוּל רָץ לַבַּיִת. שָׁם חַם. הוּא שָׂמֵחַ.', pic: '🐱🏠😊' },
          ],
          questions: [
            { ask: 'מִי עַל הַגַּג?', options: ['חֲתוּל', 'אֲוִירוֹן', 'חֲמוֹר'], answer: 0 },
            { ask: 'אֵיךְ הַחֲתוּל בַּסּוֹף?', options: ['שָׂמֵחַ', 'קַר', 'רָעֵב'], answer: 0 },
          ],
        },
      },
    ],
  },

  {
    id: 'hw9', name: 'סִפְרִיַּת הַסִּפּוּרִים', emoji: '📚',
    theme: 'from-fuchsia-200 via-purple-100 to-violet-200 dark:from-fuchsia-950 dark:via-slate-900 dark:to-slate-950',
    intro: 'בָּרוּךְ הַבָּא לַסִּפְרִיָּה! עַכְשָׁו אַתָּה יוֹדֵעַ אֶת כׇּל הַנִּקּוּד. בּוֹא נִקְרָא סִפּוּרִים שְׁלֵמִים!',
    skill: 'Reading whole stories with every vowel sign and rule.',
    levels: [
      {
        id: 'h9-1', title: 'הַדֻּבִּי שֶׁל רוֹנִי', icon: '🧸', teach: [],
        words: [W('לְרוֹנִי', 'leroni', '🧒', 'Roni has'), W('יֵשׁ', 'yesh', '✋', 'there is'), W('בַּלַּיְלָה', 'balayla', '🌃', 'at night'), W('אוֹהֵב', 'ohev', '❤️', 'loves'), W('בַּמִּטָּה', 'bamita', '🛏️', 'in bed')],
        sentences: [{ he: 'הַדֻּבִּי גָּדוֹל וְחוּם', pic: '🧸🟤', alts: ['🧸⚪', '🐶🟤'] }],
        story: {
          title: 'הַדֻּבִּי שֶׁל רוֹנִי',
          pages: [
            { he: 'לְרוֹנִי יֵשׁ דֻּבִּי.', pic: '🧒🧸' },
            { he: 'הַדֻּבִּי גָּדוֹל וְחוּם.', pic: '🧸🟤' },
            { he: 'בַּלַּיְלָה הַדֻּבִּי בַּמִּטָּה.', pic: '🌃🛏️🧸' },
            { he: 'רוֹנִי אוֹהֵב אֶת הַדֻּבִּי.', pic: '🧒❤️🧸' },
          ],
          questions: [
            { ask: 'מָה יֵשׁ לְרוֹנִי?', options: ['דֻּבִּי', 'כֶּלֶב', 'סוּס'], answer: 0 },
            { ask: 'אֵיפֹה הַדֻּבִּי בַּלַּיְלָה?', options: ['בַּמִּטָּה', 'בַּגַּן', 'בַּיָּם'], answer: 0 },
          ],
        },
      },
      {
        id: 'h9-2', title: 'יוֹם הֻלֶּדֶת', icon: '🎂', teach: [],
        words: [W('הֻלֶּדֶת', 'huledet', '🎂', 'birthday'), W('נֵרוֹת', 'nerot', '🕯️', 'candles'), W('שָׁרִים', 'sharim', '🎵', 'sing'), W('גְּדוֹלָה', 'gdola', '⬆️', 'big')],
        sentences: [{ he: 'עוּגָה עִם נֵרוֹת', pic: '🎂🕯️', alts: ['🎂🍓', '🍞🕯️'] }],
        story: {
          title: 'יוֹם הֻלֶּדֶת',
          pages: [
            { he: 'הַיּוֹם יוֹם הֻלֶּדֶת שֶׁל נֹעָה.', pic: '👧🎂' },
            { he: 'יֵשׁ עוּגָה גְּדוֹלָה עִם נֵרוֹת.', pic: '🎂🕯️' },
            { he: 'כֻּלָּם שָׁרִים שִׁיר.', pic: '👨‍👩‍👦🎵' },
            { he: 'נֹעָה מְכַבָּה אֶת הַנֵּרוֹת. הִיא שְׂמֵחָה!', pic: '👧🕯️😊' },
          ],
          questions: [
            { ask: 'שֶׁל מִי יוֹם הַהֻלֶּדֶת?', options: ['נֹעָה', 'רוֹנִי', 'סַבָּא'], answer: 0 },
            { ask: 'מָה יֵשׁ עַל הָעוּגָה?', options: ['נֵרוֹת', 'תַּפּוּחִים', 'סְפָרִים'], answer: 0 },
          ],
        },
      },
      {
        id: 'h9-3', title: 'הַטִּיּוּל לַיָּם', icon: '🏰', teach: [], boss: true,
        words: [W('אֲנַחְנוּ', 'anachnu', '👨‍👩‍👦', 'we'), W('בּוֹנִים', 'bonim', '🧱', 'build'), W('אַרְמוֹן', 'armon', '🏰', 'castle'), W('גַּלִּים', 'galim', '🌊', 'waves'), W('בַּבֹּקֶר', 'baboker', '🌅', 'in the morning')],
        sentences: [{ he: 'אַרְמוֹן מֵחוֹל', pic: '🏰🏖️', alts: ['🏰❄️', '🚗🏖️'] }],
        story: {
          title: 'הַטִּיּוּל לַיָּם',
          pages: [
            { he: 'בַּבֹּקֶר אַבָּא אָמַר: הַיּוֹם נוֹסְעִים לַיָּם!', pic: '🌅👨🚗' },
            { he: 'בַּיָּם יֵשׁ גַּלִּים גְּדוֹלִים.', pic: '🌊🌊' },
            { he: 'אֲנַחְנוּ בּוֹנִים אַרְמוֹן מֵחוֹל.', pic: '🏰🏖️' },
            { he: 'בָּעֶרֶב חוֹזְרִים לַבַּיִת. אֵיזֶה יוֹם יָפֶה!', pic: '🌇🏠😊' },
          ],
          questions: [
            { ask: 'לְאָן נוֹסְעִים?', options: ['לַיָּם', 'לַשּׁוּק', 'לָעִיר'], answer: 0 },
            { ask: 'מָה בּוֹנִים מֵחוֹל?', options: ['אַרְמוֹן', 'מְכוֹנִית', 'סְפִינָה'], answer: 0 },
          ],
        },
      },
    ],
  },
]

export const HEB_LEVELS: (HLevelDef & { world: number })[] = HEB_WORLDS.flatMap((w, world) => w.levels.map(l => ({ ...l, world })))

export const hebLevelIndex = (id: string): number => HEB_LEVELS.findIndex(l => l.id === id)

/** The signs taught up to and including level `index`. */
export function hebTaughtAt(index: number): Set<string> {
  const out = new Set<string>()
  for (let i = 0; i <= index && i < HEB_LEVELS.length; i++) HEB_LEVELS[i].teach.forEach(s => out.add(s))
  return out
}

/** Every word met up to and including level `index` (for wrong-answer pictures and review). */
export function hebBankAt(index: number): HWordDef[] {
  const seen = new Map<string, HWordDef>()
  for (let i = 0; i <= index && i < HEB_LEVELS.length; i++) HEB_LEVELS[i].words.forEach(w => { if (!seen.has(w.he)) seen.set(w.he, w) })
  return [...seen.values()]
}
