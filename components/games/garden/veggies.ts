// The veggies of Garden Grid (index = the number used by the pure logic in lib/games/garden).
export const VEGGIES = [
  { emoji: '🥕', name: 'carrot' },
  { emoji: '🍅', name: 'tomato' },
  { emoji: '🌽', name: 'corn' },
  { emoji: '🥦', name: 'broccoli' },
] as const

/** Flowers that pop up around the bed when a garden is complete. */
export const FLOWERS = ['🌸', '🌼', '🌻', '🌷', '🌼', '🌸', '🌷', '🌻'] as const

/** Logical layout sizes (scaled to fit the stage). Every touch target stays at least 64 px on a phone. */
export const LAYOUT = {
  pad: 22,
  gap: 10,
  /** Extra space for the fence between the 2 × 2 beds. */
  fence: 20,
  /** Basket button size. */
  button: 104,
  buttonGap: 10,
  basketPad: 12,
  /** Space between the bed and the basket, and around everything. */
  between: 28,
  margin: 16,
} as const

export const cellSize = (size: number) => (size === 3 ? 140 : 112)

/** Left (or top) offset of column (or row) k inside the bed. */
export function plotOffset(k: number, size: number, beds: boolean): number {
  const c = cellSize(size)
  return LAYOUT.pad + k * (c + LAYOUT.gap) + (beds && k >= 2 ? LAYOUT.fence : 0)
}

export function bedSide(size: number, beds: boolean): number {
  return plotOffset(size - 1, size, beds) + cellSize(size) + LAYOUT.pad
}

/** The basket's long side for n veggies plus the dig button. */
export function basketLength(n: number): number {
  const items = n + 1
  return items * LAYOUT.button + (items - 1) * LAYOUT.buttonGap + LAYOUT.basketPad * 2
}

export const basketDepth = () => LAYOUT.button + LAYOUT.basketPad * 2
