// Every game in the 🎮 GAMES tab. The hub, the Space tab, the sticker book and the voice allowlist all read this list.
import type { GameDef, Shelf } from './types.ts'
import { loadSave } from './galaxy/save.ts'
import { LINES as galaxyLines } from './lines/galaxy.ts'
import { LINES as rocketLines } from './lines/rocket.ts'
import { LINES as lagoonLines } from './lines/lagoon.ts'
import { LINES as marbleLines } from './lines/marble.ts'
import { LINES as roboLines } from './lines/robo.ts'
import { LINES as gardenLines } from './lines/garden.ts'
import { LINES as memoryLines } from './lines/memory.ts'
import { LINES as sorterLines } from './lines/sorter.ts'
import { LINES as quizLines } from './lines/quiz.ts'
import { LINES as bridgeLines } from './lines/bridge.ts'
import { LINES as pizzaLines } from './lines/pizza.ts'
import { LINES as starsLines } from './lines/stars.ts'
import { LINES as orbitsLines } from './lines/orbits.ts'
import { LINES as daynightLines } from './lines/daynight.ts'

/** Galaxy Command keeps its own save (zones, weapons, high score); the hub shows its best score from there. */
function blasterBest(): number {
  try { return loadSave().highScore } catch { return 0 }
}

export const GAMES: GameDef[] = [
  {
    id: 'galaxy', title: 'Galaxy Command', emoji: '🚀', shelf: 'action', levels: 6, pitch: galaxyLines.pitch,
    stickers: ['🛸', '☄️', '🌌'], space: true,
    externalBest: () => blasterBest(),
    load: () => import('@/components/games/galaxy'),
  },
  {
    id: 'rocket', title: 'Rocket Count', emoji: '☄️', shelf: 'action', levels: 5, pitch: rocketLines.pitch,
    stickers: ['🚀', '💥', '🏅'], space: true,
    load: () => import('@/components/games/rocket'),
  },
  {
    id: 'lagoon', title: 'Letter Lagoon', emoji: '🎣', shelf: 'action', levels: 5, pitch: lagoonLines.pitch,
    stickers: ['🐟', '🐠', '🐳'], space: false,
    load: () => import('@/components/games/lagoon'),
  },
  {
    id: 'marble', title: 'Marble Meadow', emoji: '⛳', shelf: 'action', levels: 5, pitch: marbleLines.pitch,
    stickers: ['🔵', '🐇', '🏆'], space: false,
    load: () => import('@/components/games/marble'),
  },
  {
    id: 'robo', title: 'Robo Route', emoji: '🤖', shelf: 'think', levels: 6, pitch: roboLines.pitch,
    stickers: ['🔋', '🤖', '🛰️'], space: false,
    load: () => import('@/components/games/robo'),
  },
  {
    id: 'garden', title: 'Garden Grid', emoji: '🥕', shelf: 'think', levels: 5, pitch: gardenLines.pitch,
    stickers: ['🌱', '🥕', '🌻'], space: false,
    load: () => import('@/components/games/garden'),
  },
  {
    id: 'memory', title: 'Space Memory', emoji: '🧠', shelf: 'think', levels: 5, pitch: memoryLines.pitch,
    stickers: ['🃏', '🪐', '👑'], space: true,
    load: () => import('@/components/games/memory'),
  },
  {
    id: 'sorter', title: 'Planet Sorter', emoji: '📏', shelf: 'think', levels: 4, pitch: sorterLines.pitch,
    stickers: ['🪐', '📏', '🌟'], space: true,
    load: () => import('@/components/games/sorter'),
  },
  {
    id: 'quiz', title: 'Brain Quiz', emoji: '❓', shelf: 'think', levels: 3, pitch: quizLines.pitch,
    stickers: ['💡', '🧠', '🎓'], space: false,
    load: () => import('@/components/games/quiz'),
  },
  {
    id: 'bridge', title: 'Beaver Bridge', emoji: '🦫', shelf: 'make', levels: 6, pitch: bridgeLines.pitch,
    stickers: ['🪵', '🦫', '🌉'], space: false,
    load: () => import('@/components/games/bridge'),
  },
  {
    id: 'pizza', title: 'Pizza Pals', emoji: '🍕', shelf: 'make', levels: 5, pitch: pizzaLines.pitch,
    stickers: ['🍅', '🍕', '👨\u200d🍳'], space: false,
    load: () => import('@/components/games/pizza'),
  },
  {
    id: 'stars', title: 'Star Connect', emoji: '⭐', shelf: 'make', levels: 4, pitch: starsLines.pitch,
    stickers: ['✨', '⭐', '🌠'], space: true,
    load: () => import('@/components/games/stars'),
  },
  {
    id: 'orbits', title: 'Orbit Builder', emoji: '🪐', shelf: 'make', levels: 4, pitch: orbitsLines.pitch,
    stickers: ['☀️', '🪐', '🌍'], space: true,
    load: () => import('@/components/games/orbits'),
  },
  {
    id: 'daynight', title: 'Day and Night', emoji: '🌍', shelf: 'lab', levels: 3, pitch: daynightLines.pitch,
    stickers: ['🌞', '🌙', '🌏'], space: true,
    load: () => import('@/components/games/daynight'),
  },
]

export const SHELVES: { id: Shelf; label: string; emoji: string; tint: string }[] = [
  { id: 'action', label: 'ACTION', emoji: '⚡', tint: 'from-rose-400 to-orange-500' },
  { id: 'think', label: 'THINK', emoji: '🧩', tint: 'from-sky-400 to-indigo-500' },
  { id: 'make', label: 'MAKE', emoji: '🎨', tint: 'from-emerald-400 to-teal-500' },
  { id: 'lab', label: 'LAB', emoji: '🧪', tint: 'from-amber-400 to-orange-500' },
]

const BY_ID = new Map(GAMES.map(g => [g.id, g]))
export const gameById = (id: string): GameDef | undefined => BY_ID.get(id)
