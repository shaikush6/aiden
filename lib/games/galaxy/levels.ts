// The six missions (zones). Shell level n plays ZONES[n - 1].
import type { EnemyKind } from './types.ts';
import type { MathTier } from './math.ts';
import { LINES } from '../lines/galaxy.ts';

export interface ZoneDef {
  name: string;
  emoji: string;
  sub: string;
  /** Spoken over the mission map. */
  intro: string;
  bgTop: string;
  bgBottom: string;
  nebula: string;
  planet: 'earth' | 'moon' | 'mars' | 'belt' | 'jupiter' | 'galaxy';
  waves: number;
  enemiesPerWave: number;
  spawnEvery: number; // seconds between spawns
  speed: number;      // enemy speed multiplier
  mix: [EnemyKind, number][]; // kind + weight
  bossHp: number;
  /** How many math shields the boss should take to beat (right answers). */
  questions: number;
  math: MathTier;
}

export const ZONES: ZoneDef[] = [
  {
    name: 'EARTH ORBIT', emoji: '🌍', sub: 'Blast off, Captain! 🚀', intro: LINES.zone1,
    bgTop: '#0b1437', bgBottom: '#1e1b4b', nebula: 'rgba(99,102,241,0.16)', planet: 'earth',
    waves: 2, enemiesPerWave: 6, spawnEvery: 2.0, speed: 0.8,
    mix: [['rocky', 5], ['jelly', 2]], bossHp: 24, questions: 2, math: 'add10',
  },
  {
    name: 'MOON BASE', emoji: '🌕', sub: 'Watch for space jellies! 👾', intro: LINES.zone2,
    bgTop: '#111827', bgBottom: '#312e81', nebula: 'rgba(148,163,184,0.14)', planet: 'moon',
    waves: 2, enemiesPerWave: 8, spawnEvery: 1.85, speed: 0.95,
    mix: [['rocky', 4], ['jelly', 3], ['ufo', 1]], bossHp: 30, questions: 2, math: 'add10',
  },
  {
    name: 'MARS ZONE', emoji: '🔴', sub: 'The red planet! 🔴', intro: LINES.zone3,
    bgTop: '#1c1017', bgBottom: '#451a03', nebula: 'rgba(239,68,68,0.13)', planet: 'mars',
    waves: 3, enemiesPerWave: 8, spawnEvery: 1.7, speed: 1.05,
    mix: [['rocky', 4], ['icy', 3], ['ufo', 2]], bossHp: 40, questions: 3, math: 'addsub20',
  },
  {
    name: 'ASTEROID BELT', emoji: '🪨', sub: 'Rocks everywhere! ⚠️', intro: LINES.zone4,
    bgTop: '#0c0a09', bgBottom: '#292524', nebula: 'rgba(245,158,11,0.12)', planet: 'belt',
    waves: 3, enemiesPerWave: 9, spawnEvery: 1.5, speed: 1.15,
    mix: [['rocky', 4], ['icy', 4], ['metal', 2], ['jelly', 1]], bossHp: 50, questions: 3, math: 'addsub20',
  },
  {
    name: 'JUPITER STORM', emoji: '🟠', sub: 'The giant planet! 🟠', intro: LINES.zone5,
    bgTop: '#170a02', bgBottom: '#7c2d12', nebula: 'rgba(251,146,60,0.14)', planet: 'jupiter',
    waves: 3, enemiesPerWave: 10, spawnEvery: 1.35, speed: 1.3,
    mix: [['icy', 3], ['metal', 3], ['ufo', 3]], bossHp: 62, questions: 3, math: 'doubles',
  },
  {
    name: 'DEEP SPACE', emoji: '🌌', sub: 'The last mission! 🌌', intro: LINES.zone6,
    bgTop: '#09090b', bgBottom: '#2e1065', nebula: 'rgba(168,85,247,0.18)', planet: 'galaxy',
    waves: 4, enemiesPerWave: 10, spawnEvery: 1.2, speed: 1.45,
    mix: [['icy', 2], ['metal', 4], ['ufo', 4], ['jelly', 1]], bossHp: 76, questions: 4, math: 'times',
  },
];

export const ENEMY_STATS: Record<
  EnemyKind,
  { hp: number; r: number; worth: number; speed: number; wobbleAmp: number; wobbleSpd: number }
> = {
  rocky: { hp: 1, r: 24, worth: 10, speed: 62, wobbleAmp: 8, wobbleSpd: 1.2 },
  icy:   { hp: 2, r: 26, worth: 20, speed: 55, wobbleAmp: 12, wobbleSpd: 1.6 },
  metal: { hp: 3, r: 22, worth: 30, speed: 70, wobbleAmp: 6, wobbleSpd: 1.0 },
  ufo:   { hp: 2, r: 28, worth: 50, speed: 76, wobbleAmp: 60, wobbleSpd: 2.0 },
  jelly: { hp: 1, r: 28, worth: 15, speed: 42, wobbleAmp: 26, wobbleSpd: 3.0 },
};
