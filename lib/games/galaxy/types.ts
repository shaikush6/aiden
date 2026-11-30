// Shared types and constants for Galaxy Command (the overhauled Laser Blaster).
// Logical space: the height is fixed at H; the width follows the stage's shape (see worldWidth), so the
// canvas fills the whole stage instead of sitting in a letterboxed box.
export const H = 500;
export const MIN_W = 640;
export const MAX_W = 1200;

/** World width for a stage of the given size: as wide as the stage's shape allows, within MIN_W..MAX_W. */
export function worldWidth(stageW: number, stageH: number): number {
  if (!stageW || !stageH) return 800;
  return Math.round(Math.max(MIN_W, Math.min(MAX_W, (H * stageW) / stageH)));
}

export type WeaponId = 'blaster' | 'spread' | 'plasma' | 'rainbow';
export type EnemyKind = 'rocky' | 'icy' | 'metal' | 'ufo' | 'jelly';
export type PowerKind = 'rapid' | 'shield' | 'heart' | 'star';
/** intro: mission map; flying: waves; boss: mothership with math shield; cleared: celebration; done: finished. */
export type GameMode = 'intro' | 'flying' | 'boss' | 'cleared' | 'done';

export type FxName =
  | 'explode' | 'bigExplode' | 'hit' | 'hurt' | 'powerup' | 'levelup' | 'fanfare' | 'click'
  | 'boing' | 'shieldDown' | 'shieldUp' | 'super' | 'recharge';

/** Where the engine sends its sounds. The component plugs in Web Audio; tests plug in nothing. */
export interface FxSink {
  play(name: FxName): void;
  fire(weapon: WeaponId): void;
  startBeam(): void;
  stopBeam(): void;
}

export const NO_FX: FxSink = { play() {}, fire() {}, startBeam() {}, stopBeam() {} };

export interface Bullet {
  x: number; y: number; vx: number; vy: number;
  damage: number; r: number; weapon: WeaponId;
  splash: number; // splash radius, 0 = none
  /** Only the middle bolt of a volley can choose an answer pod (the spread's side bolts fly past pods). */
  aim: boolean;
}

export interface Enemy {
  id: number; kind: EnemyKind;
  x: number; y: number; baseY: number; speed: number;
  hp: number; maxHp: number; r: number;
  rot: number; rotSpd: number; wobbleAmp: number; wobbleSpd: number; phase: number; seed: number;
  flash: number; // white flash timer after being hit
  worth: number;
}

export interface Boss {
  x: number; y: number; hp: number; maxHp: number; r: number; t: number;
  flash: number;
  lungeT: number;    // 0 = idle; >0 = mid-lunge
  nextLunge: number; // countdown to next lunge
}

/** A math question shown on the mothership. */
export interface Question {
  a: number;
  b: number;
  op: '+' | '-' | '×';
  answer: number;
  /** Three different answers, in screen order (top, middle, bottom). */
  options: number[];
}

/** One of the three answer pods guarding the mothership. */
export interface Pod {
  value: number;
  right: boolean;
  x: number; y: number; r: number;
  /** The lane it glides to (pods swap lanes when the game helps). */
  targetY: number;
  t: number;      // bob phase
  wobble: number; // amber wobble timer after a wrong hit
  dim: number;    // seconds left during which bullets pass through (after a wrong hit)
  arm: number;    // seconds left while it appears (bullets pass through, so shots already flying never choose it)
  /** Lock-on: hits add to it, it drains over time; a pod counts as chosen at LOCK_ON. */
  charge: number;
  flash: number;
}

export interface Powerup { kind: PowerKind; x: number; y: number; t: number }

export interface Particle {
  x: number; y: number; vx: number; vy: number;
  life: number; maxLife: number; size: number; color: string; spark: boolean;
}

export interface Popup { x: number; y: number; text: string; color: string; age: number }

export interface Star { x: number; y: number; size: number; speed: number; tw: number }

export interface Banner { text: string; sub: string; t: number; max: number }

export interface Ship { x: number; y: number; tilt: number; invuln: number; shield: boolean }

/** The super shot: a wide wave that rolls across the screen. */
export interface SuperWave { x: number; hit: Set<number>; bossHit: boolean }

export interface InputState {
  up: boolean; down: boolean; left: boolean; right: boolean;
  /** Where the ship should fly to (logical coords; the finger offset is already applied), or null. */
  target: { x: number; y: number } | null;
  /** Fire held (only used when auto-fire is off). */
  firing: boolean;
}

/** How a round ended. */
export interface ZoneOutcome {
  zoneIndex: number;
  cleared: boolean; // false = ended by a second wipe-out (still a finished round, 1 star)
  stars: 1 | 2 | 3;
  score: number;
  unlockedWeapon: WeaponId | null;
  finalZone: boolean;
  asked: number;        // math questions answered
  firstTry: number;     // answered right on the first try
  damageTaken: number;
}

export const MAX_LIVES = 5;
export const RECHARGE_LIVES = 3;
export const MAX_PARTICLES = 350;
export const MAX_BULLETS = 120;
export const MAX_ENEMIES = 24;
