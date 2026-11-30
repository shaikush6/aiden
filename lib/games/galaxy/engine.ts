// Galaxy Command game logic: pure, no React, no canvas, no audio. The component drives update(dt) and
// draws engine.state; sounds go to an FxSink and game moments go out as events. Every entity array is
// bounded, and the random source can be seeded so a whole round can be simulated in a test.
//
// Changes from the original Laser Blaster engine:
// - the world width follows the stage (setWidth), so the canvas fills the screen;
// - auto-fire (on by default) and a charged super shot;
// - the ship flies to a target point (the component adds the finger offset);
// - no game over: the first wipe-out recharges the ship, the second ends the round with one star;
// - the mothership is protected by a math shield (three answer pods; the right one drops the shield);
// - silent adaptivity: spawn rate and speed ease after hits and tighten after clean waves.
import {
  H, MAX_LIVES, MAX_PARTICLES, MAX_BULLETS, MAX_ENEMIES, RECHARGE_LIVES, NO_FX,
  type Bullet, type Enemy, type Boss, type Powerup, type Particle, type Popup, type Pod, type Question,
  type Star, type Banner, type Ship, type InputState, type GameMode, type SuperWave,
  type WeaponId, type EnemyKind, type PowerKind, type ZoneOutcome, type FxSink,
} from './types.ts';
import { getWeapon, WEAPONS } from './weapons.ts';
import { ZONES, ENEMY_STATS, type ZoneDef } from './levels.ts';
import { makeQuestion, type Heat } from './math.ts';

const SHIP_R = 20;
const SHIP_SPEED = 320;
const POD_R = 38;
const INTRO_TIME = 2.8;
const CLEAR_TIME = 2.8;
const WIPE_TIME = 2.2;
const SHIELD_DOWN_TIME = 7;
const MISS_COOLDOWN = 1.6;  // a second wrong choice only counts after this long (auto-fire keeps shooting)
const POD_DIM_TIME = 2.2;   // a wrongly chosen pod lets bullets pass for this long
/** Lock-on: a pod is chosen after this much steady fire, so sliding past a pod on the way never picks it. */
export const LOCK_ON = 3;
const LOCK_DRAIN = 1.6;     // per second
const REVEAL_ASSIST = 3;    // seconds after the answer is shown before it glides into the ship's lane
const IDLE_ASSIST = 14;     // seconds with no choice at all before the same help
export const POD_ARM_TIME = 1.2;
const SUPER_DAMAGE = 6;

export type GalaxyEvent =
  | { type: 'launch' }
  | { type: 'progress'; done: number; total: number }
  | { type: 'boss'; q: Question }
  | { type: 'question'; q: Question }
  | { type: 'right'; x: number; y: number; firstTry: boolean }
  | { type: 'wrong'; x: number; y: number; reveal: boolean }
  | { type: 'shieldDown' }
  | { type: 'superReady' }
  | { type: 'recharge' }
  | { type: 'cleared'; outcome: ZoneOutcome }
  | { type: 'wiped'; outcome: ZoneOutcome }
  | { type: 'finished'; outcome: ZoneOutcome };

export interface EngineOptions {
  zoneIndex: number;
  weapon: WeaponId;
  unlocked: WeaponId[];
  autoFire?: boolean;
  /** Start a little gentler (the last attempt at this zone ended in a wipe-out). */
  ease?: boolean;
  width?: number;
  fx?: FxSink;
  rng?: () => number;
  onEvent?: (e: GalaxyEvent) => void;
}

export interface EngineState {
  mode: GameMode;
  t: number;
  w: number;
  zoneIndex: number;
  zone: ZoneDef;
  introT: number;
  wave: number;
  toSpawn: number;
  spawnCooldown: number;
  waveDamage: number;
  ship: Ship;
  weapon: WeaponId;
  unlocked: WeaponId[];
  autoFire: boolean;
  bullets: Bullet[];
  enemies: Enemy[];
  boss: Boss | null;
  minionCooldown: number;
  // math shield
  question: Question | null;
  pods: Pod[];
  shieldUp: boolean;
  shieldT: number;
  allowance: number;      // boss HP that may still be removed in this shield-down window
  qMisses: number;
  qLastMiss: number;
  qRevealed: boolean;
  qRevealT: number;
  qAssisted: boolean;
  qIdle: number;
  easyNext: boolean;
  asked: number;
  firstTry: number;
  rightStreak: number;
  missStreak: number;
  mathHeat: Heat;
  answered: number;
  // the rest
  powerups: Powerup[];
  particles: Particle[];
  popups: Popup[];
  starLayers: Star[][];
  banner: Banner | null;
  score: number;
  lives: number;
  streak: number;
  damageTaken: number;
  recentHits: number[];
  fireCooldown: number;
  rapidUntil: number;
  beamOn: boolean;
  beamEndX: number;
  shake: number;
  superCharge: number;
  superWave: SuperWave | null;
  recharge: number;
  recharged: boolean;
  spawnMul: number;
  speedMul: number;
  endT: number;
  outcome: ZoneOutcome | null;
  idSeq: number;
}

export class Engine {
  state: EngineState;
  input: InputState = { up: false, down: false, left: false, right: false, target: null, firing: false };
  private fx: FxSink;
  private rng: () => number;
  private emit: (e: GalaxyEvent) => void;

  constructor(o: EngineOptions) {
    this.fx = o.fx ?? NO_FX;
    this.rng = o.rng ?? Math.random;
    this.emit = o.onEvent ?? (() => {});
    const zone = ZONES[o.zoneIndex];
    const w = o.width ?? 800;
    this.state = {
      mode: 'intro', t: 0, w, zoneIndex: o.zoneIndex, zone, introT: INTRO_TIME,
      wave: 0, toSpawn: zone.enemiesPerWave, spawnCooldown: 1.0, waveDamage: 0,
      ship: { x: 110, y: H / 2, tilt: 0, invuln: 0, shield: false },
      weapon: o.unlocked.includes(o.weapon) ? o.weapon : 'blaster',
      unlocked: [...o.unlocked],
      autoFire: o.autoFire ?? true,
      bullets: [], enemies: [], boss: null, minionCooldown: 4,
      question: null, pods: [], shieldUp: false, shieldT: 0, allowance: 0,
      qMisses: 0, qLastMiss: -99, qRevealed: false, qRevealT: 0, qAssisted: false, qIdle: 0, easyNext: false,
      asked: 0, firstTry: 0, rightStreak: 0, missStreak: 0, mathHeat: 0, answered: 0,
      powerups: [], particles: [], popups: [], starLayers: this.makeStars(w), banner: null,
      score: 0, lives: MAX_LIVES, streak: 0, damageTaken: 0, recentHits: [],
      fireCooldown: 0, rapidUntil: 0, beamOn: false, beamEndX: w, shake: 0,
      superCharge: 0.35, superWave: null, recharge: 0, recharged: false,
      spawnMul: o.ease ? 1.15 : 1, speedMul: o.ease ? 0.9 : 1,
      endT: 0, outcome: null, idSeq: 0,
    };
  }

  // ---------- controls from the component ----------

  /** The world width changed (the stage was resized). */
  setWidth(w: number) {
    const s = this.state;
    if (w === s.w) return;
    const k = w / s.w;
    s.w = w;
    for (const layer of s.starLayers) for (const st of layer) st.x *= k;
    for (const p of s.pods) p.x = this.podX;
    if (s.boss && s.boss.lungeT <= 0) s.boss.x = Math.min(s.boss.x, this.homeX);
    s.ship.x = Math.min(s.ship.x, this.shipMaxX);
  }

  setWeapon(id: WeaponId) {
    const s = this.state;
    if (s.unlocked.includes(id) && s.weapon !== id) {
      s.weapon = id;
      this.fx.play('click');
    }
  }

  setAutoFire(on: boolean) { this.state.autoFire = on; }

  /** Tap or key during the mission map: go now. */
  skipIntro() { if (this.state.mode === 'intro') this.state.introT = 0; }

  /** The super shot (Space / Enter / the 💥 button). True when it fired. */
  superShot(): boolean {
    const s = this.state;
    if ((s.mode !== 'flying' && s.mode !== 'boss') || s.superCharge < 1 || s.superWave) return false;
    s.superCharge = 0;
    s.superWave = { x: s.ship.x + 20, hit: new Set(), bossHit: false };
    s.shake = 7;
    this.fx.play('super');
    return true;
  }

  get mult() { return Math.min(5, 1 + Math.floor(this.state.streak / 5)); }
  get podX() { return this.state.w - 290; }
  get homeX() { return this.state.w - 130; }
  get shipMaxX() {
    const s = this.state;
    const free = s.w * 0.55;
    return s.mode === 'boss' && s.shieldUp ? Math.min(free, this.podX - 110) : free;
  }
  get totalSteps() { return this.state.zone.waves + 1; }

  // ---------- the frame ----------

  update(dt: number) {
    const s = this.state;
    dt = Math.max(0, Math.min(dt, 0.033));
    s.t += dt;
    if (s.banner && (s.banner.t -= dt) <= 0) s.banner = null;
    if (s.shake > 0) s.shake = Math.max(0, s.shake - dt * 18);
    this.updateStars(dt);
    this.updateParticles(dt);
    this.updatePopups(dt);

    if (s.mode === 'done') return;
    if (s.mode === 'intro') {
      s.ship.y = H / 2 + Math.sin(s.t * 2) * 10;
      if ((s.introT -= dt) <= 0) this.launch();
      return;
    }
    if (s.mode === 'cleared') {
      if (s.outcome?.cleared && this.rng() < dt * 3) this.firework();
      this.exhaust(dt);
      if ((s.endT -= dt) <= 0 && s.outcome) {
        s.mode = 'done';
        this.emit({ type: 'finished', outcome: s.outcome });
      }
      return;
    }

    this.updateShip(dt);
    this.updateFiring(dt);
    this.updateBullets(dt);
    this.updateSuperWave(dt);
    this.updateEnemies(dt);
    this.updateSpawning(dt);
    if (s.boss) this.updateBoss(dt);
    this.updatePods(dt);
    this.updatePowerups(dt);
    this.collide();
    if (s.recharge > 0) s.recharge = Math.max(0, s.recharge - dt);
    this.charge(dt / 12);
  }

  private launch() {
    const s = this.state;
    s.mode = 'flying';
    s.banner = { text: s.zone.name, sub: s.zone.sub, t: 2.2, max: 2.2 };
    this.emit({ type: 'launch' });
    this.emit({ type: 'progress', done: 0, total: this.totalSteps });
  }

  private charge(amount: number) {
    const s = this.state;
    if (s.superCharge >= 1) return;
    s.superCharge = Math.min(1, s.superCharge + amount);
    if (s.superCharge >= 1) {
      this.addPopup(s.ship.x, s.ship.y - 40, 'SUPER READY! 💥', '#fde047');
      this.emit({ type: 'superReady' });
    }
  }

  // ---------- ship & firing ----------

  private updateShip(dt: number) {
    const s = this.state;
    const inp = this.input;
    const dx = (inp.right ? 1 : 0) - (inp.left ? 1 : 0);
    const dy = (inp.down ? 1 : 0) - (inp.up ? 1 : 0);
    const maxX = this.shipMaxX;
    if (dx || dy) {
      s.ship.x += dx * SHIP_SPEED * dt;
      s.ship.y += dy * SHIP_SPEED * dt;
      s.ship.tilt += (dy * 0.35 - s.ship.tilt) * Math.min(1, dt * 8);
    } else if (inp.target) {
      const tx = clamp(inp.target.x, 50, maxX);
      const ty = clamp(inp.target.y, 44, H - 44);
      const k = Math.min(1, dt * 11);
      const before = s.ship.y;
      s.ship.x += (tx - s.ship.x) * k;
      s.ship.y += (ty - s.ship.y) * k;
      s.ship.tilt += ((s.ship.y - before) / Math.max(dt, 0.001) * 0.0012 - s.ship.tilt) * Math.min(1, dt * 8);
    } else {
      s.ship.tilt += (0 - s.ship.tilt) * Math.min(1, dt * 6);
    }
    s.ship.x = clamp(s.ship.x, 50, maxX);
    s.ship.y = clamp(s.ship.y, 44, H - 44);
    if (s.ship.invuln > 0) s.ship.invuln -= dt;
    this.exhaust(dt);
  }

  private exhaust(dt: number) {
    const s = this.state;
    if (this.rng() < dt * 40) {
      this.spawnParticle(s.ship.x - 26, s.ship.y + rand(this.rng, -4, 4), rand(this.rng, -160, -90), rand(this.rng, -15, 15),
        rand(this.rng, 0.25, 0.5), rand(this.rng, 2.5, 5), this.rng() < 0.5 ? '#fb923c' : '#facc15', false);
    }
  }

  private updateFiring(dt: number) {
    const s = this.state;
    const w = getWeapon(s.weapon);
    const held = s.autoFire || this.input.firing;

    if (w.kind === 'beam') {
      const target = this.beamTarget();
      s.beamEndX = target.x;
      // Auto-fire only switches the beam on when something is in its lane (no endless drone).
      const on = s.autoFire ? target.kind !== 'none' : this.input.firing;
      if (on !== s.beamOn) {
        s.beamOn = on;
        if (on) this.fx.startBeam(); else this.fx.stopBeam();
      }
      if (s.beamOn) this.applyBeam(dt, target);
      return;
    }
    if (s.beamOn) { s.beamOn = false; this.fx.stopBeam(); }

    s.fireCooldown -= dt;
    if (held && s.fireCooldown <= 0) {
      const rapid = s.t < s.rapidUntil;
      s.fireCooldown = w.fireRate * (rapid ? 0.5 : 1);
      for (const a of w.kind === 'spread' ? [-0.24, 0, 0.24] : [0]) {
        if (s.bullets.length >= MAX_BULLETS) s.bullets.shift();
        s.bullets.push({
          x: s.ship.x + 28, y: s.ship.y, vx: Math.cos(a) * w.speed, vy: Math.sin(a) * w.speed,
          damage: w.damage, r: w.kind === 'orb' ? 13 : 5, weapon: s.weapon, splash: w.splash, aim: a === 0,
        });
      }
      this.fx.fire(s.weapon);
      for (let i = 0; i < 3; i++) {
        this.spawnParticle(s.ship.x + 30, s.ship.y, rand(this.rng, 60, 220), rand(this.rng, -60, 60),
          rand(this.rng, 0.06, 0.14), rand(this.rng, 2, 4), w.color, true);
      }
    }
  }

  /** What the rainbow beam would hit first along the ship's lane. */
  private beamTarget(): { kind: 'none' | 'enemy' | 'pod' | 'boss'; x: number; enemy?: Enemy; pod?: Pod } {
    const s = this.state;
    const sx = s.ship.x + 28;
    const sy = s.ship.y;
    let best: { kind: 'none' | 'enemy' | 'pod' | 'boss'; x: number; enemy?: Enemy; pod?: Pod } = { kind: 'none', x: s.w };
    for (const e of s.enemies) {
      if (e.hp > 0 && e.x > sx && e.x < s.w + 10 && Math.abs(e.y - sy) < e.r + 10 && e.x < best.x) best = { kind: 'enemy', x: e.x, enemy: e };
    }
    if (s.shieldUp) {
      for (const p of s.pods) {
        if (p.dim <= 0 && p.arm <= 0 && p.x > sx && Math.abs(p.y - sy) < p.r + 6 && p.x - p.r < best.x) best = { kind: 'pod', x: p.x - p.r, pod: p };
      }
    }
    const b = s.boss;
    if (b && b.x > sx && b.x - b.r < s.w && Math.abs(b.y - sy) < b.r * 0.6 + 10 && b.x - b.r * 0.8 < best.x) {
      best = { kind: 'boss', x: b.x - b.r * 0.8 };
    }
    return best;
  }

  private applyBeam(dt: number, target: ReturnType<Engine['beamTarget']>) {
    const s = this.state;
    const w = getWeapon('rainbow');
    if (target.kind !== 'none' && this.rng() < dt * 30) {
      this.spawnParticle(target.x, s.ship.y + rand(this.rng, -10, 10), rand(this.rng, -60, 60), rand(this.rng, -90, 90),
        rand(this.rng, 0.15, 0.35), rand(this.rng, 2, 4), rainbowColor(s.t * 4 + this.rng()), true);
    }
    if (target.kind === 'enemy' && target.enemy) this.damageEnemy(target.enemy, w.damage * dt, false);
    else if (target.kind === 'pod' && target.pod) this.chargePod(target.pod, dt * 7); else if (target.kind === 'boss') {
      if (s.shieldUp) { if (this.rng() < dt * 8) this.deflect(target.x, s.ship.y); }
      else this.damageBoss(w.damage * dt);
    }
  }

  // ---------- bullets & the super wave ----------

  private updateBullets(dt: number) {
    const s = this.state;
    s.bullets = s.bullets.filter(b => {
      b.x += b.vx * dt;
      b.y += b.vy * dt;
      return b.x < s.w + 30 && b.y > -20 && b.y < H + 20;
    });
  }

  private updateSuperWave(dt: number) {
    const s = this.state;
    const wv = s.superWave;
    if (!wv) return;
    wv.x += 720 * dt;
    for (const e of s.enemies) {
      if (e.hp > 0 && !wv.hit.has(e.id) && Math.abs(e.x - wv.x) < e.r + 30) {
        wv.hit.add(e.id);
        this.damageEnemy(e, SUPER_DAMAGE, true);
      }
    }
    const b = s.boss;
    if (b && !wv.bossHit && Math.abs(b.x - wv.x) < b.r) {
      wv.bossHit = true;
      if (s.shieldUp) { for (let i = 0; i < 4; i++) this.deflect(b.x - b.r, b.y + rand(this.rng, -40, 40)); }
      else this.damageBoss(Math.max(1, s.allowance * 0.6));
    }
    if (wv.x > s.w + 80) s.superWave = null;
  }

  // ---------- enemies & waves ----------

  private updateSpawning(dt: number) {
    const s = this.state;
    if (s.mode === 'boss') {
      // A few small rocks keep the boss fight lively (and give the super shot something to do).
      s.minionCooldown -= dt;
      if (s.minionCooldown <= 0) {
        s.minionCooldown = rand(this.rng, 4, 6) * s.spawnMul;
        if (s.enemies.length < 3) this.spawnEnemy(this.rng() < 0.6 ? 'rocky' : 'jelly');
      }
      return;
    }
    if (s.mode !== 'flying') return;
    if (s.toSpawn > 0) {
      s.spawnCooldown -= dt;
      if (s.spawnCooldown <= 0) {
        s.spawnCooldown = s.zone.spawnEvery * s.spawnMul * rand(this.rng, 0.75, 1.25);
        s.toSpawn--;
        this.spawnEnemy(pickWeighted(s.zone.mix, this.rng));
      }
    } else if (s.enemies.length === 0) {
      s.wave++;
      // A clean wave makes the next one a touch quicker (silent, within bounds).
      if (s.waveDamage === 0) {
        s.spawnMul = Math.max(0.85, s.spawnMul - 0.05);
        s.speedMul = Math.min(1.12, s.speedMul + 0.04);
      }
      s.waveDamage = 0;
      this.emit({ type: 'progress', done: s.wave, total: this.totalSteps });
      if (s.wave >= s.zone.waves) this.startBoss();
      else {
        s.toSpawn = s.zone.enemiesPerWave;
        s.spawnCooldown = 1.6;
        s.banner = { text: `WAVE ${s.wave + 1}`, sub: 'Here they come!', t: 1.6, max: 1.6 };
        if (s.powerups.length === 0) this.spawnPowerup();
      }
    }
  }

  private spawnEnemy(kind: EnemyKind) {
    const s = this.state;
    if (s.enemies.length >= MAX_ENEMIES) return;
    const st = ENEMY_STATS[kind];
    const baseY = rand(this.rng, 60, H - 60);
    s.enemies.push({
      id: ++s.idSeq, kind, x: s.w + 40, y: baseY, baseY,
      speed: st.speed * s.zone.speed * s.speedMul, hp: st.hp, maxHp: st.hp, r: st.r,
      rot: rand(this.rng, 0, Math.PI * 2), rotSpd: rand(this.rng, -1.2, 1.2),
      wobbleAmp: st.wobbleAmp, wobbleSpd: st.wobbleSpd, phase: rand(this.rng, 0, Math.PI * 2),
      seed: this.rng() * 1000, flash: 0, worth: st.worth,
    });
  }

  private updateEnemies(dt: number) {
    const s = this.state;
    s.enemies = s.enemies.filter(e => {
      e.x -= e.speed * dt;
      e.rot += e.rotSpd * dt;
      e.y = clamp(e.baseY + Math.sin(s.t * e.wobbleSpd + e.phase) * e.wobbleAmp, 40, H - 40);
      if (e.flash > 0) e.flash -= dt;
      if (e.x < -50) { s.streak = 0; return false; } // escaped: no penalty, the combo just resets
      return true;
    });
  }

  // ---------- the boss and its math shield ----------

  private startBoss() {
    const s = this.state;
    s.mode = 'boss';
    s.banner = { text: 'BOSS TIME! 👾', sub: 'Shoot the right answer!', t: 2.4, max: 2.4 };
    s.boss = { x: s.w + 90, y: H / 2, hp: s.zone.bossHp, maxHp: s.zone.bossHp, r: 58, t: 0, flash: 0, lungeT: 0, nextLunge: 5 };
    s.minionCooldown = 6;
    // Shielded (no damage) while it glides in; the first question appears when it arrives.
    s.shieldUp = true;
    s.question = null;
    s.pods = [];
    this.fx.play('levelup');
  }

  private raiseShield(first = false) {
    const s = this.state;
    const b = s.boss;
    if (!b) return;
    s.shieldUp = true;
    s.shieldT = 0;
    s.allowance = 0;
    const q = makeQuestion(s.zone.math, s.mathHeat, this.rng, s.question, s.easyNext);
    s.easyNext = false;
    s.question = q;
    s.qMisses = 0;
    s.qRevealed = false;
    s.qRevealT = 0;
    s.qAssisted = false;
    s.qIdle = 0;
    s.qLastMiss = -99;
    const lanes = [H * 0.2, H * 0.47, H * 0.74]; // leaves room for the sum along the bottom
    s.pods = q.options.map((value, i) => ({
      value, right: value === q.answer, x: this.podX, y: lanes[i], targetY: lanes[i], r: POD_R,
      t: this.rng() * Math.PI * 2, wobble: 0, dim: 0, arm: POD_ARM_TIME, charge: 0, flash: 0,
    }));
    if (!first) this.fx.play('shieldUp');
    this.emit(first ? { type: 'boss', q } : { type: 'question', q });
  }

  /** Fire landing on a pod builds its lock-on; a full lock-on chooses it. */
  private chargePod(p: Pod, amount: number) {
    if (p.dim > 0 || p.arm > 0) return;
    p.charge += amount;
    p.flash = 0.08;
    if (p.charge >= LOCK_ON) { p.charge = 0; this.choosePod(p); }
  }

  private choosePod(p: Pod) {
    const s = this.state;
    if (!s.shieldUp || !s.question || p.dim > 0) return;
    s.qIdle = 0;
    if (p.right) {
      const firstTry = s.qMisses === 0 && !s.qAssisted;
      s.asked++;
      s.answered++;
      if (firstTry) {
        s.firstTry++;
        s.missStreak = 0;
        if (++s.rightStreak >= 3) { s.rightStreak = 0; s.mathHeat = Math.min(2, s.mathHeat + 1) as Heat; }
      } else s.rightStreak = 0;
      const gained = (firstTry ? 100 : 50) * this.mult;
      s.score += gained;
      this.addPopup(p.x, p.y - p.r - 6, `+${gained}`, '#fde047');
      this.emit({ type: 'right', x: p.x, y: p.y, firstTry });
      for (const pod of s.pods) this.explodeAt(pod.x, pod.y, pod.right ? 'ufo' : 'icy');
      s.pods = [];
      s.shieldUp = false;
      s.shieldT = SHIELD_DOWN_TIME;
      this.fx.play('shieldDown');
      const b = s.boss!;
      const per = b.maxHp / s.zone.questions;
      // The window's allowance: one share of the boss (all that is left on the last share). The answer itself
      // knocks off a third of it; if the fight drags on, the answer finishes the boss outright.
      s.allowance = b.hp - per < 0.5 ? b.hp : per;
      if (s.answered >= s.zone.questions + 2) { s.allowance = b.hp; this.damageBoss(b.hp); }
      else this.damageBoss(s.allowance * 0.4);
      return;
    }
    // Wrong pod: it wobbles (amber) and boings; bullets pass through it for a moment.
    p.wobble = 0.45;
    p.dim = POD_DIM_TIME;
    this.fx.play('boing');
    if (s.qRevealed || s.t - s.qLastMiss < MISS_COOLDOWN) return;
    s.qLastMiss = s.t;
    s.qMisses++;
    s.rightStreak = 0;
    if (++s.missStreak >= 2) { s.missStreak = 0; s.mathHeat = Math.max(0, s.mathHeat - 1) as Heat; s.easyNext = true; }
    if (s.qMisses >= 2) s.qRevealed = true;
    for (const pod of s.pods) pod.charge = 0;
    this.emit({ type: 'wrong', x: p.x, y: p.y, reveal: s.qRevealed });
  }

  private updatePods(dt: number) {
    const s = this.state;
    if (!s.boss) return;
    if (s.shieldUp) {
      s.qIdle += dt;
      if (s.qRevealed) s.qRevealT += dt;
      if (!s.qAssisted && (s.qRevealT >= REVEAL_ASSIST || s.qIdle >= IDLE_ASSIST)) this.assist();
    }
    for (const p of s.pods) {
      p.t += dt;
      p.y += (p.targetY - p.y) * Math.min(1, dt * 4);
      p.charge = Math.max(0, p.charge - LOCK_DRAIN * dt);
      if (p.wobble > 0) p.wobble = Math.max(0, p.wobble - dt);
      if (p.dim > 0) p.dim = Math.max(0, p.dim - dt);
      if (p.arm > 0) p.arm = Math.max(0, p.arm - dt);
      if (p.flash > 0) p.flash = Math.max(0, p.flash - dt);
    }
    if (!s.shieldUp) {
      s.shieldT -= dt;
      if (s.question && (s.shieldT <= 0 || s.allowance <= 1e-6)) this.raiseShield();
    }
  }

  /** The help step after the answer was shown: the right pod swaps into the ship's lane ("watch this"). */
  private assist() {
    const s = this.state;
    s.qAssisted = true;
    s.qRevealed = true;
    const right = s.pods.find(p => p.right);
    if (!right) return;
    let near = right;
    for (const p of s.pods) if (Math.abs(p.targetY - s.ship.y) < Math.abs(near.targetY - s.ship.y)) near = p;
    if (near !== right) [near.targetY, right.targetY] = [right.targetY, near.targetY];
    for (const p of s.pods) if (!p.right) p.dim = Math.max(p.dim, 1.2);
  }

  private updateBoss(dt: number) {
    const s = this.state;
    const b = s.boss!;
    b.t += dt;
    if (b.flash > 0) b.flash -= dt;
    const home = this.homeX;
    if (b.x > home && b.lungeT <= 0) {
      b.x = Math.max(home, b.x - 140 * dt);
      if (b.x <= home && !s.question) this.raiseShield(true);
    }
    // Behind its shield the mothership hovers near the middle; with the shield down it swoops about.
    const amp = s.shieldUp ? 50 : H / 2 - 130;
    b.y += (H / 2 + Math.sin(b.t * 0.9) * amp - b.y) * Math.min(1, dt * 3);
    if (b.lungeT > 0) {
      b.lungeT -= dt;
      const k = b.lungeT / 1.6;
      b.x = home - Math.sin((1 - k) * Math.PI) * 220;
      if (b.lungeT <= 0) b.x = home;
    } else if (!s.shieldUp) {
      b.nextLunge -= dt;
      if (b.nextLunge <= 0) { b.nextLunge = rand(this.rng, 4.5, 7); b.lungeT = 1.6; }
    }
  }

  private damageBoss(damage: number) {
    const s = this.state;
    const b = s.boss;
    if (!b || b.hp <= 0 || s.shieldUp) return;
    const d = Math.min(damage, s.allowance);
    if (d <= 0) return;
    b.hp -= d;
    s.allowance -= d;
    b.flash = 0.12;
    if (b.hp <= 1e-6) {
      b.hp = 0;
      const gained = 200 * this.mult;
      s.score += gained;
      this.addPopup(b.x, b.y, `+${gained}`, '#fde047');
      for (let i = 0; i < 4; i++) this.explodeAt(b.x + rand(this.rng, -40, 40), b.y + rand(this.rng, -30, 30), 'ufo');
      this.fx.play('fanfare');
      s.shake = 8;
      s.boss = null;
      s.pods = [];
      s.question = null;
      this.emit({ type: 'progress', done: this.totalSteps, total: this.totalSteps });
      this.endRound(true);
    }
  }

  private deflect(x: number, y: number) {
    for (let i = 0; i < 6; i++) {
      const a = Math.PI * 0.5 + rand(this.rng, 0, Math.PI);
      this.spawnParticle(x, y, Math.cos(a) * 160, Math.sin(a) * 160, rand(this.rng, 0.15, 0.3), rand(this.rng, 2, 3), '#67e8f9', true);
    }
  }

  // ---------- power-ups ----------

  private spawnPowerup() {
    const s = this.state;
    const kinds: PowerKind[] = ['rapid', 'shield', 'heart', 'star'];
    const kind = s.lives < 3 && this.rng() < 0.5 ? 'heart' : kinds[Math.floor(this.rng() * kinds.length)];
    s.powerups.push({ kind, x: s.w + 30, y: rand(this.rng, 80, H - 80), t: rand(this.rng, 0, Math.PI * 2) });
  }

  private updatePowerups(dt: number) {
    const s = this.state;
    s.powerups = s.powerups.filter(p => { p.x -= 55 * dt; p.t += dt; return p.x > -40; });
  }

  private collectPowerup(kind: PowerKind, x: number, y: number) {
    const s = this.state;
    this.fx.play('powerup');
    switch (kind) {
      case 'rapid': s.rapidUntil = s.t + 8; this.addPopup(x, y, 'SUPER SPEED! ⚡', '#fde047'); break;
      case 'shield': s.ship.shield = true; this.addPopup(x, y, 'SHIELD ON! 🛡️', '#22d3ee'); break;
      case 'heart': s.lives = Math.min(MAX_LIVES, s.lives + 1); this.addPopup(x, y, '+1 ❤️', '#f9a8d4'); break;
      case 'star': {
        const gained = 100 * this.mult;
        s.score += gained;
        this.addPopup(x, y, `+${gained} 🌟`, '#fde047');
        this.firework();
        break;
      }
    }
  }

  // ---------- collisions & damage ----------

  private collide() {
    const s = this.state;
    s.bullets = s.bullets.filter(b => {
      for (const e of s.enemies) {
        if (e.hp > 0 && dist2(b.x, b.y, e.x, e.y) < sq(b.r + e.r)) {
          this.impact(b, e.x, e.y);
          this.damageEnemy(e, b.damage, true);
          if (b.splash > 0) this.splash(e.x, e.y, b.splash, b.damage);
          return false;
        }
      }
      if (s.shieldUp && b.aim) {
        for (const p of s.pods) {
          if (p.dim <= 0 && p.arm <= 0 && dist2(b.x, b.y, p.x, p.y) < sq(b.r + p.r)) {
            this.impact(b, b.x, b.y);
            this.chargePod(p, Math.min(b.damage, 1.5));
            return false;
          }
        }
      }
      const boss = s.boss;
      if (boss && dist2(b.x, b.y, boss.x, boss.y) < sq(b.r + boss.r)) {
        if (s.shieldUp) this.deflect(b.x, b.y);
        else {
          this.impact(b, b.x, b.y);
          this.damageBoss(b.damage);
          if (b.splash > 0) this.splash(b.x, b.y, b.splash, b.damage);
        }
        return false;
      }
      return true;
    });
    s.enemies = s.enemies.filter(e => e.hp > 0);
    if (s.mode !== 'flying' && s.mode !== 'boss') return;

    const ship = s.ship;
    if (ship.invuln <= 0) {
      for (const e of s.enemies) {
        if (dist2(ship.x, ship.y, e.x, e.y) < sq(SHIP_R + e.r - 6)) {
          this.explodeAt(e.x, e.y, e.kind);
          e.hp = 0;
          this.hurtShip();
          break;
        }
      }
      s.enemies = s.enemies.filter(e => e.hp > 0);
      if (s.boss && ship.invuln <= 0 && dist2(ship.x, ship.y, s.boss.x, s.boss.y) < sq(SHIP_R + s.boss.r - 10)) this.hurtShip();
    }
    s.powerups = s.powerups.filter(p => {
      if (dist2(ship.x, ship.y, p.x, p.y) < sq(SHIP_R + 28)) { this.collectPowerup(p.kind, p.x, p.y); return false; }
      return true;
    });
  }

  private impact(b: Bullet, x: number, y: number) {
    const w = getWeapon(b.weapon);
    for (let i = 0; i < 4; i++) {
      this.spawnParticle(x, y, rand(this.rng, -140, 140), rand(this.rng, -140, 140), rand(this.rng, 0.1, 0.3), rand(this.rng, 2, 4), w.color, true);
    }
  }

  private splash(x: number, y: number, radius: number, damage: number) {
    const s = this.state;
    for (const e of s.enemies) {
      if (e.hp > 0 && dist2(x, y, e.x, e.y) < sq(radius + e.r)) this.damageEnemy(e, damage, true);
    }
    for (let i = 0; i < 16; i++) {
      const a = (i / 16) * Math.PI * 2;
      this.spawnParticle(x, y, Math.cos(a) * 260, Math.sin(a) * 260, 0.3, 3.5, '#c084fc', true);
    }
  }

  private damageEnemy(e: Enemy, damage: number, thump: boolean) {
    if (e.hp <= 0) return;
    const s = this.state;
    e.hp -= damage;
    e.flash = 0.1;
    if (e.hp <= 0) {
      this.explodeAt(e.x, e.y, e.kind);
      s.streak++;
      const gained = e.worth * this.mult;
      s.score += gained;
      this.addPopup(e.x, e.y - e.r, `+${gained}`, '#fde047');
      this.fx.play('explode');
      this.charge(0.07);
      if (this.rng() < 0.1 && s.powerups.length === 0) this.spawnPowerup();
    } else if (thump) this.fx.play('hit');
  }

  private hurtShip() {
    const s = this.state;
    if (s.recharge > 0) return;
    if (s.ship.shield) {
      s.ship.shield = false;
      s.ship.invuln = 1.5;
      this.addPopup(s.ship.x, s.ship.y - 30, 'SHIELD! 🛡️', '#22d3ee');
      this.fx.play('hit');
      return;
    }
    s.lives--;
    s.streak = 0;
    s.damageTaken++;
    s.waveDamage++;
    s.ship.invuln = 1.6;
    s.shake = 6;
    this.fx.play('hurt');
    // Two hits close together: quietly ease off.
    s.recentHits = s.recentHits.filter(t => s.t - t < 8);
    s.recentHits.push(s.t);
    if (s.recentHits.length >= 2) {
      s.spawnMul = Math.min(1.35, s.spawnMul + 0.08);
      s.speedMul = Math.max(0.8, s.speedMul - 0.05);
      s.recentHits = [];
    }
    if (s.lives > 0) return;
    if (!s.recharged) {
      // No game over: the first wipe-out recharges the ship in a bubble.
      s.recharged = true;
      s.recharge = 2;
      s.lives = RECHARGE_LIVES;
      s.ship.invuln = 2.6;
      s.spawnMul = Math.min(1.5, s.spawnMul * 1.15);
      s.speedMul = Math.max(0.75, s.speedMul * 0.9);
      s.banner = { text: 'RECHARGING! 🔋', sub: 'Keep going!', t: 2, max: 2 };
      this.fx.play('recharge');
      this.emit({ type: 'recharge' });
      return;
    }
    s.lives = 0;
    this.endRound(false);
  }

  private endRound(cleared: boolean) {
    const s = this.state;
    s.mode = 'cleared';
    if (s.beamOn) { s.beamOn = false; }
    this.fx.stopBeam();
    s.superWave = null;
    s.endT = cleared ? CLEAR_TIME : WIPE_TIME;
    let unlockedWeapon: WeaponId | null = null;
    if (cleared) {
      for (const w of WEAPONS) {
        if (w.unlockAfterZone === s.zoneIndex && !s.unlocked.includes(w.id)) {
          s.unlocked = [...s.unlocked, w.id];
          unlockedWeapon = w.id;
        }
      }
    }
    const outcome: ZoneOutcome = {
      zoneIndex: s.zoneIndex, cleared, stars: starsFor(cleared, s.recharged, s.damageTaken, s.asked, s.firstTry),
      score: s.score, unlockedWeapon, finalZone: s.zoneIndex >= ZONES.length - 1,
      asked: s.asked, firstTry: s.firstTry, damageTaken: s.damageTaken,
    };
    s.outcome = outcome;
    const sub = unlockedWeapon ? `NEW BLASTER! ${getWeapon(unlockedWeapon).emoji}` : 'Great flying!';
    if (cleared) s.banner = { text: 'ZONE CLEAR! 🎉', sub, t: CLEAR_TIME, max: CLEAR_TIME };
    else s.banner = { text: 'GREAT FLYING! 💫', sub: 'Mission over', t: WIPE_TIME, max: WIPE_TIME };
    this.emit(cleared ? { type: 'cleared', outcome } : { type: 'wiped', outcome });
  }

  // ---------- visual bits ----------

  private explodeAt(x: number, y: number, kind: EnemyKind) {
    const palette = EXPLODE_COLORS[kind];
    for (let i = 0; i < 18; i++) {
      const a = rand(this.rng, 0, Math.PI * 2);
      const sp = rand(this.rng, 40, 260);
      this.spawnParticle(x, y, Math.cos(a) * sp, Math.sin(a) * sp, rand(this.rng, 0.3, 0.7), rand(this.rng, 2, 6), palette[i % palette.length], i % 3 === 0);
    }
  }

  private firework() {
    const s = this.state;
    const x = rand(this.rng, s.w * 0.2, s.w * 0.8);
    const y = rand(this.rng, H * 0.15, H * 0.6);
    const color = rainbowColor(this.rng() * 6);
    for (let i = 0; i < 24; i++) {
      const a = (i / 24) * Math.PI * 2;
      const sp = rand(this.rng, 90, 220);
      this.spawnParticle(x, y, Math.cos(a) * sp, Math.sin(a) * sp, rand(this.rng, 0.5, 0.9), rand(this.rng, 2, 4), color, true);
    }
  }

  private spawnParticle(x: number, y: number, vx: number, vy: number, life: number, size: number, color: string, spark: boolean) {
    const arr = this.state.particles;
    if (arr.length >= MAX_PARTICLES) arr.splice(0, arr.length - MAX_PARTICLES + 1);
    arr.push({ x, y, vx, vy, life, maxLife: life, size, color, spark });
  }

  private updateParticles(dt: number) {
    this.state.particles = this.state.particles.filter(p => {
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      p.vx *= 1 - dt * 2;
      p.vy *= 1 - dt * 2;
      p.life -= dt;
      return p.life > 0;
    });
  }

  private addPopup(x: number, y: number, text: string, color: string) {
    const arr = this.state.popups;
    if (arr.length > 12) arr.shift();
    arr.push({ x, y, text, color, age: 0 });
  }

  private updatePopups(dt: number) {
    this.state.popups = this.state.popups.filter(p => { p.age += dt; p.y -= 44 * dt; return p.age < 1; });
  }

  private updateStars(dt: number) {
    const s = this.state;
    const speeds = [18, 42, 90];
    s.starLayers.forEach((layer, i) => {
      for (const st of layer) {
        st.x -= speeds[i] * dt * st.speed;
        if (st.x < -4) { st.x = s.w + 4; st.y = this.rng() * H; }
      }
    });
  }

  private makeStars(w: number): Star[][] {
    return [34, 24, 16].map(count => Array.from({ length: count }, () => ({
      x: this.rng() * w, y: this.rng() * H, size: this.rng() * 1.6 + 0.6, speed: this.rng() * 0.5 + 0.75, tw: this.rng() * Math.PI * 2,
    })));
  }
}

// ---------- pure helpers ----------

/** Stars for a round: a wipe-out is 1; otherwise the lower of "how safely he flew" and "math first-try rate". */
export function starsFor(cleared: boolean, recharged: boolean, damage: number, asked: number, firstTry: number): 1 | 2 | 3 {
  if (!cleared) return 1;
  const flying = recharged ? 1 : damage <= 1 ? 3 : damage <= 3 ? 2 : 1;
  const ratio = asked ? firstTry / asked : 1;
  const math = ratio >= 0.9 ? 3 : ratio >= 0.6 ? 2 : 1;
  return Math.min(flying, math) as 1 | 2 | 3;
}

const EXPLODE_COLORS: Record<EnemyKind, string[]> = {
  rocky: ['#94a3b8', '#64748b', '#fb923c'],
  icy: ['#bae6fd', '#7dd3fc', '#e0f2fe'],
  metal: ['#f59e0b', '#fbbf24', '#78716c'],
  ufo: ['#4ade80', '#a3e635', '#fde047'],
  jelly: ['#f0abfc', '#e879f9', '#f5d0fe'],
};

function pickWeighted(mix: [EnemyKind, number][], rng: () => number): EnemyKind {
  const total = mix.reduce((sum, [, w]) => sum + w, 0);
  let roll = rng() * total;
  for (const [kind, w] of mix) {
    roll -= w;
    if (roll <= 0) return kind;
  }
  return mix[0][0];
}

export function rainbowColor(t: number): string {
  return `hsl(${((t * 60) % 360 + 360) % 360}, 95%, 65%)`;
}

const clamp = (v: number, lo: number, hi: number) => Math.max(lo, Math.min(hi, v));
const rand = (rng: () => number, lo: number, hi: number) => lo + rng() * (hi - lo);
const dist2 = (x1: number, y1: number, x2: number, y2: number) => sq(x1 - x2) + sq(y1 - y2);
const sq = (n: number) => n * n;
