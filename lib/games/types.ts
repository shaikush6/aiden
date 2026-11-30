// The contract every game in the 🎮 GAMES tab follows. A game is a React component that plays ONE round
// inside GameShell (which owns the title screen, HUD, pause, exit and results), and calls onFinish once.
import type { ComponentType } from 'react'

/** Hub shelves: grouped by how a game feels, not by school subject. */
export type Shelf = 'action' | 'think' | 'make' | 'space' | 'lab'

export interface GameDef {
  id: string
  title: string
  emoji: string
  shelf: Shelf
  /** Number of levels (1..6). Level n+1 unlocks when level n is finished with 2+ stars. */
  levels: number
  /** Said on the title screen. Must be one of the game's registered lines. */
  pitch: string
  /** The three stickers: 🥉 first finished round, 🥈 three stars on any level, 🥇 three stars on the top level. */
  stickers: [string, string, string]
  /** Also shown in the Space tab. */
  space?: boolean
  /** A best score kept elsewhere (Galaxy Command keeps its own save). */
  externalBest?: () => number
  load: () => Promise<{ default: ComponentType<GameProps> }>
}

/** What a game tells the shell when its round ends. Stars 1..3 (a finished round is always at least 1). */
export interface RoundResult {
  score: number
  stars: 1 | 2 | 3
  /** Big positive headline on the results screen, e.g. "BRIDGE BUILT!". Shown, not spoken. */
  headline: string
}

/** HUD controls the shell gives every game. All calls are cheap and safe to make often. */
export interface ShellApi {
  /** Progress pips: steps done out of total (max 10 shown). */
  setProgress(done: number, total: number): void
  /** A shrinking time bar instead of pips (0..1), or null to hide it. */
  setTimeLeft(fraction: number | null): void
  /** The score shown in the HUD. */
  setScore(score: number): void
  /** A right answer: flying star, streak and combo banner (first try) or streak reset. */
  celebrate(firstTry: boolean): void
  /** The current instruction (shown in the guide strip; R or 🔊 repeats it). Spoken text must be registered lines. */
  setInstruction(text: string | null, speak?: () => void): void
  /** Show or hide the guide strip (action games hide it while playing). */
  setGuideVisible(visible: boolean): void
  /** A burst of sparkles at a screen point (clientX, clientY), e.g. where a right answer landed. */
  burst(x: number, y: number, color?: string): void
}

export interface GameProps {
  /** The level being played, 1-based. */
  level: number
  /** True while the shell's pause sheet is open (or the tab is hidden): freeze loops and timers. */
  paused: boolean
  api: ShellApi
  onFinish: (result: RoundResult) => void
}
