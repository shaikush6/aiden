// Star Connect pictures. Each is drawn in a 600 × 560 box: stars in the order they are joined, and
// `closeTo` (optional) is the star the last one joins back to when the picture is finished.
// The validator keeps every pair of stars at least 96 apart and every line clear of the other stars.

export interface Picture {
  id: string
  /** Said when the picture is finished: "You made a rocket!" */
  made: string
  emoji: string
  stars: { x: number; y: number }[]
  closeTo?: number
}

export const BOX = { w: 600, h: 560 }

/** The five points and five dents of a star shape. */
function starShape(cx: number, cy: number, outer: number, inner: number): { x: number; y: number }[] {
  return Array.from({ length: 10 }, (_, i) => {
    const r = i % 2 === 0 ? outer : inner
    const a = (-90 + i * 36) * (Math.PI / 180)
    return { x: Math.round(cx + r * Math.cos(a)), y: Math.round(cy + r * Math.sin(a)) }
  })
}

const pts = (...xy: number[]) => Array.from({ length: xy.length / 2 }, (_, i) => ({ x: xy[i * 2], y: xy[i * 2 + 1] }))

export const PICTURES: Picture[] = [
  { id: 'rocket', made: 'You made a rocket!', emoji: '🚀', closeTo: 0,
    stars: pts(300, 30, 390, 150, 390, 330, 480, 470, 300, 410, 120, 470, 210, 330, 210, 150) },
  { id: 'dipper', made: 'You made the Big Dipper!', emoji: '🥄', closeTo: 3,
    stars: pts(40, 90, 150, 140, 250, 200, 340, 270, 330, 440, 540, 470, 560, 300) },
  { id: 'fish', made: 'You made a fish!', emoji: '🐟', closeTo: 0,
    stars: pts(40, 280, 220, 150, 400, 200, 560, 420, 560, 140, 400, 360, 220, 410) },
  { id: 'heart', made: 'You made a heart!', emoji: '💛', closeTo: 0,
    stars: pts(300, 500, 150, 360, 70, 220, 150, 80, 300, 170, 450, 80, 530, 220, 450, 360) },
  { id: 'house', made: 'You made a house!', emoji: '🏠', closeTo: 0,
    stars: pts(130, 500, 130, 280, 300, 90, 470, 280, 470, 500, 360, 500, 360, 370, 240, 370, 240, 500) },
  { id: 'boat', made: 'You made a boat!', emoji: '⛵', closeTo: 0,
    stars: pts(170, 470, 60, 340, 290, 340, 290, 50, 440, 250, 540, 340, 440, 470) },
  { id: 'tree', made: 'You made a tree!', emoji: '🌲', closeTo: 0,
    stars: pts(80, 430, 210, 280, 100, 280, 300, 50, 500, 280, 390, 280, 520, 430) },
  { id: 'star', made: 'You made a star!', emoji: '⭐', closeTo: 0,
    stars: starShape(300, 290, 250, 105) },
  { id: 'crown', made: 'You made a crown!', emoji: '👑', closeTo: 0,
    stars: pts(90, 460, 60, 170, 190, 300, 300, 120, 410, 300, 540, 170, 510, 460) },
  { id: 'kite', made: 'You made a kite!', emoji: '🪁', closeTo: 2,
    stars: pts(180, 540, 290, 500, 300, 400, 130, 210, 300, 40, 470, 210) },
  { id: 'cat', made: 'You made a cat!', emoji: '🐱', closeTo: 0,
    stars: pts(300, 500, 130, 400, 100, 250, 140, 60, 240, 170, 360, 170, 460, 60, 500, 250, 470, 400) },
  { id: 'moon', made: 'You made a moon!', emoji: '🌙', closeTo: 0,
    stars: pts(382, 54, 162, 83, 60, 280, 162, 477, 382, 506, 250, 390, 215, 280, 250, 170) },
]
