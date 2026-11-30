// Checks for Galaxy Command: level data, weapons, math shields, spoken lines, the save format, and whole
// rounds simulated headlessly by a bot (every zone can be cleared in 1 to 3 minutes, and a round where the
// player does nothing still ends, with a star, instead of a game over).
import { Engine, starsFor, type GalaxyEvent } from './engine.ts';
import { ZONES, ENEMY_STATS } from './levels.ts';
import { WEAPONS, weaponsFor } from './weapons.ts';
import { makeQuestion, fitsTier, type Heat, type MathTier } from './math.ts';
import { parseSave, applyOutcome, SAVE_KEY } from './save.ts';
import { MAX_PARTICLES, MAX_BULLETS, MAX_ENEMIES, H, type WeaponId, type ZoneOutcome } from './types.ts';
import { LINES, EXTRA } from '../lines/galaxy.ts';

/** The shell's level count for this game (lib/games/registry.ts). */
const SHELL_LEVELS = 6;

function seeded(seed: number): () => number {
  let s = seed >>> 0 || 1;
  return () => { s = (s * 1664525 + 1013904223) >>> 0; return s / 2 ** 32; };
}

function checkZones(out: string[]) {
  if (ZONES.length !== SHELL_LEVELS) out.push(`galaxy: ${ZONES.length} zones but the shell has ${SHELL_LEVELS} levels`);
  const tiers: MathTier[] = ['add10', 'addsub20', 'doubles', 'times'];
  ZONES.forEach((z, i) => {
    const at = `galaxy zone ${i + 1}`;
    if (!z.name || !z.emoji) out.push(`${at}: missing name or emoji`);
    if (z.waves < 1 || z.waves > 5) out.push(`${at}: waves ${z.waves} out of range`);
    if (z.enemiesPerWave < 3 || z.enemiesPerWave > 14) out.push(`${at}: enemiesPerWave ${z.enemiesPerWave} out of range`);
    if (z.spawnEvery < 0.8 || z.spawnEvery > 3) out.push(`${at}: spawnEvery ${z.spawnEvery} out of range`);
    if (z.speed <= 0 || z.speed > 2) out.push(`${at}: speed ${z.speed} out of range`);
    if (!z.mix.length || z.mix.some(([k, w]) => !(k in ENEMY_STATS) || w <= 0)) out.push(`${at}: bad enemy mix`);
    if (z.bossHp <= 0) out.push(`${at}: bossHp must be positive`);
    if (z.questions < 1 || z.questions > 5) out.push(`${at}: questions ${z.questions} out of range`);
    if (!tiers.includes(z.math)) out.push(`${at}: unknown math tier ${z.math}`);
    if (!Object.values(LINES).includes(z.intro as never)) out.push(`${at}: intro line is not in LINES`);
    if (i > 0 && z.bossHp < ZONES[i - 1].bossHp) out.push(`${at}: boss is weaker than the zone before`);
  });
}

function checkWeapons(out: string[]) {
  if (WEAPONS[0].unlockAfterZone !== -1) out.push('galaxy: the first weapon must be unlocked from the start');
  WEAPONS.forEach(w => {
    if (w.unlockAfterZone >= ZONES.length - 1) out.push(`galaxy weapon ${w.id}: unlocks after the last zone`);
    if (w.kind !== 'beam' && (w.fireRate <= 0 || w.speed <= 0)) out.push(`galaxy weapon ${w.id}: bad fire rate or speed`);
    if (w.damage <= 0) out.push(`galaxy weapon ${w.id}: damage must be positive`);
  });
  if (weaponsFor(0, ['blaster']).join() !== 'blaster') out.push('galaxy: zone 1 should start with the blaster only');
  if (weaponsFor(3, ['blaster']).length !== 4) out.push('galaxy: zone 4 should have every weapon');
}

function checkMath(out: string[]) {
  const tiers: MathTier[] = ['add10', 'addsub20', 'doubles', 'times'];
  const rng = seeded(7);
  for (const tier of tiers) {
    for (const heat of [0, 1, 2] as Heat[]) {
      for (const easy of [false, true]) {
        let prev = null;
        for (let i = 0; i < 400; i++) {
          const q = makeQuestion(tier, heat, rng, prev, easy);
          const at = `galaxy math ${tier}/${heat}${easy ? '/easy' : ''} ${q.a}${q.op}${q.b}`;
          if (!fitsTier(q, tier)) { out.push(`${at}: breaks the tier rules`); break; }
          if (q.options.length !== 3 || new Set(q.options).size !== 3) { out.push(`${at}: needs three different options`); break; }
          if (q.options.filter(o => o === q.answer).length !== 1) { out.push(`${at}: the answer must appear exactly once`); break; }
          if (q.options.some(o => o < 0 || o > 100 || !Number.isInteger(o))) { out.push(`${at}: options must be whole numbers 0 to 100`); break; }
          prev = q;
        }
      }
    }
  }
}

function checkLines(out: string[]) {
  const all = [...Object.values(LINES), ...EXTRA] as string[];
  for (const l of all) {
    if (!l.trim()) out.push('galaxy line: empty line');
    if (/\d/.test(l)) out.push(`galaxy line has digits: "${l}"`);
    if (/[/[]/.test(l)) out.push(`galaxy line has / or [: "${l}"`);
    if (/\bsays? [a-z]+\b/i.test(l)) out.push(`galaxy line uses say/says with a word: "${l}"`);
    if (l.length > 70) out.push(`galaxy line is too long: "${l}"`);
  }
}

function checkSave(out: string[]) {
  if (SAVE_KEY !== 'aiden-laser-blaster-v2') out.push('galaxy save: key changed (the hub and profile sync read the old key)');
  const d = parseSave('{oops');
  if (d.highScore !== 0 || d.unlocked.join() !== 'blaster' || d.zoneStars.length) out.push('galaxy save: junk should give the defaults');
  const old = parseSave(JSON.stringify({ highScore: 420, unlocked: ['blaster', 'spread', 'laser'], zoneStars: [3, 2] }));
  if (old.highScore !== 420 || old.unlocked.join() !== 'blaster,spread' || old.zoneStars.join() !== '3,2') out.push('galaxy save: an old save should load as is');
  const o: ZoneOutcome = { zoneIndex: 2, cleared: true, stars: 2, score: 100, unlockedWeapon: 'rainbow', finalZone: false, asked: 3, firstTry: 2, damageTaken: 1 };
  const next = applyOutcome(old, o, ['blaster', 'spread', 'plasma', 'rainbow']);
  if (next.highScore !== 420 || next.zoneStars[2] !== 2 || next.zoneStars[0] !== 3 || !next.unlocked.includes('rainbow')) out.push('galaxy save: applying a round must only grow the save');
  const wiped = applyOutcome(old, { ...o, cleared: false, stars: 1, score: 999 }, ['blaster', 'spread', 'plasma', 'rainbow']);
  if (wiped.highScore !== 999 || wiped.zoneStars[2] || wiped.unlocked.includes('rainbow')) out.push('galaxy save: a wiped round keeps its score but unlocks nothing');
  if (starsFor(false, false, 0, 3, 3) !== 1) out.push('galaxy stars: a wiped round is one star');
  if (starsFor(true, false, 0, 3, 3) !== 3) out.push('galaxy stars: a perfect round is three stars');
}

type Bot = 'good' | 'wrongFirst' | 'idle';

interface SimResult { outcome: ZoneOutcome | null; seconds: number; events: GalaxyEvent[]; maxParticles: number; maxBullets: number; maxEnemies: number }

/** Play one round headlessly at 60 fps. */
export function simulate(zoneIndex: number, bot: Bot, seed = 1, width = 900, weapon: WeaponId = 'blaster'): SimResult {
  const events: GalaxyEvent[] = [];
  let outcome: ZoneOutcome | null = null;
  const unlocked = weaponsFor(zoneIndex, ['blaster']);
  const eng = new Engine({
    zoneIndex, weapon, unlocked, width, rng: seeded(seed),
    onEvent: e => { events.push(e); if (e.type === 'finished') outcome = e.outcome; },
  });
  const dt = 1 / 60;
  let t = 0;
  let maxParticles = 0, maxBullets = 0, maxEnemies = 0;
  const wrongTried = new Set<string>();
  while (!outcome && t < 400) {
    const s = eng.state;
    if (bot !== 'idle') {
      let ty = H / 2;
      if (s.shieldUp && s.pods.length && s.question) {
        const key = `${s.answered}:${s.question.a}${s.question.op}${s.question.b}`;
        const wrong = s.pods.find(p => !p.right);
        const aim = bot === 'wrongFirst' && !wrongTried.has(key) && wrong ? wrong : s.pods.find(p => p.right)!;
        if (aim === wrong && s.qMisses > 0) wrongTried.add(key);
        ty = aim.y;
      } else if (s.boss) {
        ty = s.boss.y;
      } else {
        // aim at the nearest enemy in front
        let best = Infinity;
        for (const e of s.enemies) if (e.x > s.ship.x && e.x < best) { best = e.x; ty = e.y; }
      }
      eng.input.target = { x: 160, y: ty };
      if (s.superCharge >= 1 && s.enemies.length >= 3) eng.superShot();
    }
    eng.update(dt);
    t += dt;
    maxParticles = Math.max(maxParticles, s.particles.length);
    maxBullets = Math.max(maxBullets, eng.state.bullets.length);
    maxEnemies = Math.max(maxEnemies, eng.state.enemies.length);
  }
  return { outcome, seconds: t, events, maxParticles, maxBullets, maxEnemies };
}

function checkRounds(out: string[]) {
  ZONES.forEach((z, i) => {
    const at = `galaxy zone ${i + 1}`;
    for (const seed of [1, 2, 3]) {
      const r = simulate(i, 'good', seed);
      const o = r.outcome as ZoneOutcome | null;
      if (!o) { out.push(`${at} (seed ${seed}): a good pilot never finished`); continue; }
      if (!o.cleared) out.push(`${at} (seed ${seed}): a good pilot did not clear the zone`);
      if (r.seconds < 40 || r.seconds > 180) out.push(`${at} (seed ${seed}): round took ${Math.round(r.seconds)} s (want 40 to 180)`);
      if (o.asked < z.questions) out.push(`${at} (seed ${seed}): only ${o.asked} math shields (want ${z.questions}+)`);
      if (r.maxParticles > MAX_PARTICLES || r.maxBullets > MAX_BULLETS || r.maxEnemies > MAX_ENEMIES) out.push(`${at}: entity arrays grew past their caps`);
      if (r.events.filter(e => e.type === 'finished').length !== 1) out.push(`${at}: finished must fire exactly once`);
    }
    const w = simulate(i, 'wrongFirst', 4, 900, i >= 1 ? 'spread' : 'blaster');
    const wo = w.outcome as ZoneOutcome | null;
    if (!wo) out.push(`${at}: a pilot who misses first never finished`);
    else {
      if (w.seconds > 180) out.push(`${at}: a pilot who misses first took ${Math.round(w.seconds)} s`);
      if (!w.events.some(e => e.type === 'wrong')) out.push(`${at}: wrong pods never registered`);
      if (wo.cleared && wo.firstTry === wo.asked) out.push(`${at}: misses should cost first-try credit`);
    }
    const idle = simulate(i, 'idle', 5);
    const io = idle.outcome as ZoneOutcome | null;
    if (!io) out.push(`${at}: a round where the player does nothing never ends`);
    else {
      if (io.stars < 1) out.push(`${at}: a finished round must give at least one star`);
      if (idle.seconds > 180) out.push(`${at}: a round where the player does nothing took ${Math.round(idle.seconds)} s`);
    }
    // A narrow phone stage must still work (pods and ship never overlap).
    const narrow = simulate(i, 'good', 6, 640);
    if (!(narrow.outcome as ZoneOutcome | null)?.cleared) out.push(`${at}: could not be cleared on a narrow stage`);
    // Every weapon the zone offers can finish it (the beam and the plasma orb choose pods differently).
    for (const wid of weaponsFor(i, ['blaster']).slice(1)) {
      const r = simulate(i, 'good', 7, 1000, wid);
      const ro = r.outcome as ZoneOutcome | null;
      if (!ro?.cleared) out.push(`${at}: could not be cleared with the ${wid}`);
      else if (ro.firstTry !== ro.asked) out.push(`${at}: aiming right with the ${wid} still cost first-try credit`);
    }
  });
}

export function validateGalaxy(): string[] {
  const out: string[] = [];
  checkZones(out);
  checkWeapons(out);
  checkMath(out);
  checkLines(out);
  checkSave(out);
  checkRounds(out);
  return out;
}
