// Galaxy Command's own save. Same key and shape as the original Laser Blaster save
// (components/space/laser-blaster/types.ts), so old progress carries over, the hub keeps reading
// highScore from it and profile sync (lib/profile/client.ts) keeps working unchanged.
import type { WeaponId, ZoneOutcome } from './types.ts';

export interface SaveData {
  highScore: number;
  unlocked: WeaponId[];
  zoneStars: number[]; // best stars per zone
}

export const SAVE_KEY = 'aiden-laser-blaster-v2';

const WEAPON_IDS: WeaponId[] = ['blaster', 'spread', 'plasma', 'rainbow'];

/** Parse a stored save (any junk becomes the defaults). Pure, so it can be tested. */
export function parseSave(raw: string | null): SaveData {
  try {
    if (raw) {
      const d = JSON.parse(raw) as Partial<SaveData>;
      const unlocked = Array.isArray(d.unlocked) ? d.unlocked.filter((w): w is WeaponId => WEAPON_IDS.includes(w)) : [];
      return {
        highScore: typeof d.highScore === 'number' && d.highScore > 0 ? d.highScore : 0,
        unlocked: unlocked.length ? unlocked : ['blaster'],
        zoneStars: Array.isArray(d.zoneStars) ? d.zoneStars.map(n => (typeof n === 'number' ? n : 0)) : [],
      };
    }
  } catch { /* corrupt save: fall through to defaults */ }
  return { highScore: 0, unlocked: ['blaster'], zoneStars: [] };
}

export function loadSave(): SaveData {
  try { return parseSave(localStorage.getItem(SAVE_KEY)); } catch { return parseSave(null); }
}

export function persistSave(data: SaveData) {
  try { localStorage.setItem(SAVE_KEY, JSON.stringify(data)); } catch { /* storage unavailable */ }
}

/** Fold a finished round into the save. Only grows: best score, best stars, unlocked weapons. */
export function applyOutcome(save: SaveData, o: ZoneOutcome, unlocked: WeaponId[]): SaveData {
  const zoneStars = [...save.zoneStars];
  if (o.cleared) zoneStars[o.zoneIndex] = Math.max(zoneStars[o.zoneIndex] || 0, o.stars);
  for (let i = 0; i < zoneStars.length; i++) if (typeof zoneStars[i] !== 'number') zoneStars[i] = 0;
  const weapons = WEAPON_IDS.filter(w => save.unlocked.includes(w) || (o.cleared && unlocked.includes(w)));
  return { highScore: Math.max(save.highScore, o.score), unlocked: weapons.length ? weapons : ['blaster'], zoneStars };
}

// ---------- small per-device preferences (a separate key, so the shared save shape never changes) ----------

export interface GalaxyPrefs {
  /** Auto-fire on (default) or off (older players hold to shoot). */
  autoFire: boolean;
  /** Per zone: 1 when the last attempt ended in a wipe-out, so the next attempt is a little gentler. */
  ease: number[];
}

export const PREFS_KEY = 'aiden-galaxy-prefs-v1';

export function loadPrefs(): GalaxyPrefs {
  try {
    const raw = localStorage.getItem(PREFS_KEY);
    if (raw) {
      const d = JSON.parse(raw) as Partial<GalaxyPrefs>;
      return { autoFire: d.autoFire !== false, ease: Array.isArray(d.ease) ? d.ease.map(n => (n ? 1 : 0)) : [] };
    }
  } catch { /* fall through */ }
  return { autoFire: true, ease: [] };
}

export function persistPrefs(p: GalaxyPrefs) {
  try { localStorage.setItem(PREFS_KEY, JSON.stringify(p)); } catch { /* storage unavailable */ }
}
