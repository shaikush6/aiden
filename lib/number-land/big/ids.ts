// The names of the big-number question families (kept apart so the curriculum can name them without importing the builders).
export const FAMILY_IDS = [
  'tensRead', 'tensMake', 'chart', 'bigNext', 'bigCompare',
  'add20', 'sub20', 'missing20',
  'addTens', 'subTens', 'add2d1', 'add2d2', 'add2dR', 'sub2d1', 'sub2d2',
  'groups', 'times', 'share', 'divide', 'half',
  'balance', 'missSign', 'pattern', 'bigRiddle', 'teaser',
  'digitRiddle', 'oddOneOut', 'fruits', 'pyramid', 'triangle',
  'coins', 'shop', 'clock', 'shape',
] as const

export type FamilyId = (typeof FAMILY_IDS)[number]

export const isFamilyId = (s: string): s is FamilyId => (FAMILY_IDS as readonly string[]).includes(s)
