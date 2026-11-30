import type { WeaponId } from './types.ts';

export interface WeaponDef {
  id: WeaponId;
  name: string;
  emoji: string;
  color: string;
  glow: string;
  fireRate: number;  // seconds between shots (ignored by beam)
  damage: number;    // per bolt, or per second for beam
  speed: number;     // bolt speed, units/s
  splash: number;    // splash radius on impact
  kind: 'bolt' | 'spread' | 'orb' | 'beam';
  /** Unlocked by clearing this zone (index); -1 = always. */
  unlockAfterZone: number;
}

export const WEAPONS: WeaponDef[] = [
  { id: 'blaster', name: 'ZAP', emoji: '🔫', color: '#fde047', glow: '#facc15', fireRate: 0.22, damage: 1, speed: 620, splash: 0, kind: 'bolt', unlockAfterZone: -1 },
  { id: 'spread', name: 'TRIPLE', emoji: '🎇', color: '#4ade80', glow: '#22c55e', fireRate: 0.34, damage: 1, speed: 540, splash: 0, kind: 'spread', unlockAfterZone: 0 },
  { id: 'plasma', name: 'PLASMA', emoji: '🟣', color: '#c084fc', glow: '#a855f7', fireRate: 0.62, damage: 3, speed: 340, splash: 95, kind: 'orb', unlockAfterZone: 1 },
  { id: 'rainbow', name: 'RAINBOW', emoji: '🌈', color: '#f472b6', glow: '#ec4899', fireRate: 0, damage: 7, speed: 0, splash: 0, kind: 'beam', unlockAfterZone: 2 },
];

export function getWeapon(id: WeaponId): WeaponDef {
  return WEAPONS.find(w => w.id === id) ?? WEAPONS[0];
}

/**
 * The weapons a player has for a zone: what the save says, plus everything unlocked by the zones before it
 * (reaching level n means zones 1..n-1 were cleared, even if the save came from another device).
 */
export function weaponsFor(zoneIndex: number, saved: WeaponId[]): WeaponId[] {
  return WEAPONS.filter(w => w.unlockAfterZone < zoneIndex || saved.includes(w.id)).map(w => w.id);
}
