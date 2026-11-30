// The 30 meadow holes (6 per level; a round plays 5 of them) and each level's rules.
// Every hole carries a known good solution that validateMarble() replays through the real physics.
import type { Hole, LevelRules } from './types.ts'

export const LEVEL_RULES: LevelRules[] = [
  { cupR: 28, capture: 430, previewBounces: Infinity, previewTail: 0, magnetAfter: 5 },
  { cupR: 25, capture: 410, previewBounces: Infinity, previewTail: 0, magnetAfter: 6 },
  { cupR: 23, capture: 390, previewBounces: 1, previewTail: 110, magnetAfter: 6 },
  { cupR: 23, capture: 390, previewBounces: 1, previewTail: 110, magnetAfter: 6 },
  { cupR: 22, capture: 380, previewBounces: 1, previewTail: 80, magnetAfter: 6 },
]

export const HOLES_PER_ROUND = 5

/** Holes by level (index 0 = level 1). */
export const HOLES: Hole[][] = [
  // Level 1: open meadow, straight shots, big burrow, the whole path previewed.
  [
    { start: { x: 150, y: 250 }, cup: { x: 620, y: 250 }, target: 2, logs: [], solution: [{ angle: 0, power: 0.643 }] },
    { start: { x: 130, y: 390 }, cup: { x: 640, y: 140 }, target: 2, logs: [], solution: [{ angle: 334, power: 0.786 }] },
    { start: { x: 400, y: 410 }, cup: { x: 400, y: 110 }, target: 2, logs: [], solution: [{ angle: 270, power: 0.429 }] },
    { start: { x: 670, y: 390 }, cup: { x: 170, y: 150 }, target: 2, logs: [], solution: [{ angle: 206, power: 0.786 }] },
    { start: { x: 120, y: 130 }, cup: { x: 660, y: 370 }, target: 2, logs: [{ x: 430, y: 110, w: 130, h: 24 }], solution: [{ angle: 24, power: 0.857 }] },
    { start: { x: 690, y: 250 }, cup: { x: 200, y: 280 }, target: 2, logs: [{ x: 450, y: 410, w: 150, h: 24 }], solution: [{ angle: 176, power: 0.714 }] },
  ],
  // Level 2: one log to go around, or one bank shot.
  [
    { start: { x: 160, y: 380 }, cup: { x: 640, y: 380 }, target: 2, tip: 'bank', logs: [{ x: 400, y: 315, w: 320, h: 26, a: 90 }], solution: [{ angle: 302, power: 1 }, { angle: 52, power: 0.143 }] },
    { start: { x: 400, y: 400 }, cup: { x: 400, y: 110 }, target: 2, logs: [{ x: 400, y: 250, w: 420, h: 26 }], solution: [{ angle: 338, power: 1 }, { angle: 184, power: 0.071 }] },
    { start: { x: 160, y: 140 }, cup: { x: 650, y: 130 }, target: 2, tip: 'bank', logs: [{ x: 480, y: 180, w: 310, h: 26, a: 90 }], solution: [{ angle: 52, power: 1 }, { angle: 280, power: 0.071 }] },
    { start: { x: 150, y: 330 }, cup: { x: 610, y: 120 }, target: 2, tip: 'bank', logs: [{ x: 380, y: 150, w: 220, h: 26, a: 90 }, { x: 620, y: 330, w: 150, h: 26, a: -45 }], solution: [{ angle: 0, power: 0.929 }] },
    { start: { x: 170, y: 140 }, cup: { x: 640, y: 370 }, target: 2, logs: [{ x: 410, y: 250, w: 340, h: 26, a: -55 }], solution: [{ angle: 352, power: 1 }, { angle: 70, power: 0.071 }] },
    { start: { x: 150, y: 140 }, cup: { x: 650, y: 140 }, target: 2, tip: 'bank', logs: [{ x: 400, y: 170, w: 300, h: 26, a: 90 }], solution: [{ angle: 54, power: 1 }, { angle: 302, power: 0.071 }] },
  ],
  // Level 3: ponds (a splash brings the marble back), preview shows the first bounce only.
  [
    { start: { x: 150, y: 250 }, cup: { x: 650, y: 250 }, target: 2, tip: 'pond', logs: [], ponds: [{ x: 400, y: 250, rx: 110, ry: 130 }], solution: [{ angle: 44, power: 0.929 }] },
    { start: { x: 150, y: 380 }, cup: { x: 650, y: 130 }, target: 2, tip: 'pond', logs: [], ponds: [{ x: 400, y: 135, rx: 60, ry: 112 }, { x: 400, y: 395, rx: 60, ry: 92 }], solution: [{ angle: 334, power: 0.786 }] },
    { start: { x: 150, y: 250 }, cup: { x: 630, y: 250 }, target: 2, tip: 'pond', logs: [{ x: 710, y: 250, w: 220, h: 26, a: 90 }], ponds: [{ x: 490, y: 250, rx: 70, ry: 95 }], solution: [{ angle: 44, power: 0.929 }] },
    { start: { x: 150, y: 400 }, cup: { x: 650, y: 400 }, target: 3, tip: 'bank', logs: [{ x: 400, y: 330, w: 290, h: 26, a: 90 }], ponds: [{ x: 570, y: 165, rx: 85, ry: 65 }], solution: [{ angle: 300, power: 1 }, { angle: 46, power: 0.214 }] },
    { start: { x: 150, y: 120 }, cup: { x: 650, y: 120 }, target: 2, tip: 'bank', logs: [], ponds: [{ x: 400, y: 140, rx: 140, ry: 105 }], solution: [{ angle: 56, power: 1 }, { angle: 304, power: 0.143 }] },
    { start: { x: 110, y: 250 }, cup: { x: 690, y: 250 }, target: 2, tip: 'pond', logs: [{ x: 400, y: 250, w: 90, h: 26, a: 90 }], ponds: [{ x: 400, y: 95, rx: 250, ry: 68 }, { x: 400, y: 405, rx: 250, ry: 68 }], solution: [{ angle: 12, power: 0.786 }, { angle: 262, power: 0.143 }] },
  ],
  // Level 4: bumper mushrooms (an extra bounce) and sand (slows the marble).
  [
    { start: { x: 150, y: 400 }, cup: { x: 650, y: 400 }, target: 2, tip: 'mushroom', logs: [{ x: 400, y: 300, w: 350, h: 26, a: 90 }], bumpers: [{ x: 560, y: 95, r: 28 }, { x: 250, y: 95, r: 28 }], solution: [{ angle: 302, power: 1 }, { angle: 54, power: 0.214 }] },
    { start: { x: 150, y: 250 }, cup: { x: 610, y: 250 }, target: 2, tip: 'sand', logs: [], sand: [{ x: 520, y: 250, rx: 130, ry: 120 }], solution: [{ angle: 0, power: 1 }, { angle: 0, power: 0.214 }] },
    { start: { x: 150, y: 400 }, cup: { x: 600, y: 250 }, target: 2, tip: 'mushroom', logs: [], bumpers: [{ x: 600, y: 340, r: 26 }, { x: 520, y: 300, r: 26 }, { x: 680, y: 300, r: 26 }, { x: 520, y: 200, r: 26 }, { x: 680, y: 200, r: 26 }], solution: [{ angle: 336, power: 0.643 }] },
    { start: { x: 140, y: 250 }, cup: { x: 660, y: 250 }, target: 2, tip: 'mushroom', logs: [], bumpers: [{ x: 400, y: 250, r: 32 }, { x: 490, y: 160, r: 28 }, { x: 490, y: 340, r: 28 }], solution: [{ angle: 12, power: 0.95 }, { angle: 90, power: 0.222 }] },
    { start: { x: 150, y: 110 }, cup: { x: 650, y: 390 }, target: 2, tip: 'sand', logs: [{ x: 430, y: 210, w: 330, h: 26 }], sand: [{ x: 640, y: 260, rx: 95, ry: 70 }], solution: [{ angle: 50, power: 0.857 }, { angle: 32, power: 0.071 }] },
    { start: { x: 130, y: 250 }, cup: { x: 670, y: 250 }, target: 2, tip: 'mushroom', logs: [], ponds: [{ x: 400, y: 250, rx: 95, ry: 95 }], bumpers: [{ x: 400, y: 75, r: 26 }, { x: 400, y: 425, r: 26 }], solution: [{ angle: 26, power: 1 }, { angle: 248, power: 0.143 }] },
  ],
  // Level 5: moving logs, number gates in counting order, two-bounce shots.
  [
    { start: { x: 150, y: 250 }, cup: { x: 650, y: 250 }, target: 2, tip: 'moving', logs: [
      { x: 400, y: 99, w: 142, h: 26, a: 90 }, { x: 400, y: 401, w: 142, h: 26, a: 90 },
      { x: 400, y: 210, w: 80, h: 24, a: 90, move: { dx: 0, dy: 80, period: 3.6 } },
    ], solution: [{ angle: 16, power: 0.714, at: 0 }] },
    { start: { x: 140, y: 400 }, cup: { x: 160, y: 110 }, target: 3, tip: 'gates', logs: [{ x: 400, y: 250, w: 360, h: 26 }], gates: [
      { n: 1, x1: 620, y1: 330, x2: 620, y2: 450 }, { n: 2, x1: 320, y1: 60, x2: 320, y2: 180 },
    ], solution: [{ angle: 20, power: 1 }, { angle: 346, power: 1 }, { angle: 186, power: 0.071 }] },
    { start: { x: 400, y: 420 }, cup: { x: 400, y: 120 }, target: 3, tip: 'gates', logs: [], gates: [
      { n: 3, x1: 600, y1: 200, x2: 720, y2: 200 }, { n: 5, x1: 80, y1: 300, x2: 200, y2: 300 },
    ], solution: [{ angle: 324, power: 1 }, { angle: 214, power: 1 }, { angle: 312, power: 0.357 }] },
    { start: { x: 120, y: 300 }, cup: { x: 690, y: 400 }, target: 3, tip: 'bank', logs: [{ x: 600, y: 366, w: 212, h: 26, a: 90 }, { x: 638, y: 260, w: 104, h: 26 }, { x: 330, y: 330, w: 200, h: 26, a: 90 }], solution: [{ angle: 318, power: 1 }, { angle: 26, power: 0.571 }] },
    { start: { x: 140, y: 250 }, cup: { x: 660, y: 250 }, target: 3, tip: 'gates', logs: [
      { x: 400, y: 175, w: 120, h: 24, a: 90, move: { dx: 0, dy: 150, period: 4.4 } },
    ], gates: [
      { n: 2, x1: 300, y1: 40, x2: 300, y2: 160 }, { n: 4, x1: 500, y1: 340, x2: 500, y2: 460 },
    ], solution: [{ angle: 312, power: 0.929, at: 0 }, { angle: 126, power: 0.786, at: 2.6 }, { angle: 30, power: 0.286, at: 5 }] },
    { start: { x: 110, y: 250 }, cup: { x: 690, y: 250 }, target: 3, tip: 'moving', logs: [
      { x: 280, y: 170, w: 110, h: 24, a: 90, move: { dx: 0, dy: 160, period: 3.8 } },
      { x: 520, y: 330, w: 110, h: 24, a: 90, move: { dx: 0, dy: -160, period: 3.8 } },
    ], ponds: [{ x: 400, y: 60, rx: 120, ry: 40 }, { x: 400, y: 440, rx: 120, ry: 40 }], solution: [{ angle: 2, power: 1, at: 1.6 }] },
  ],
]
