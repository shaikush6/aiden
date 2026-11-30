// The Marble Meadow round controller: holes, shots, help, sounds, speech and painting. It holds all the
// per-frame state outside React; the component only feeds it frames and input and shows the small HUD.
import { lineClip, say } from '@/lib/reading-quest/audio';
import { numberName } from '@/lib/number-land/words';
import { sfx } from '@/lib/sfx';
import { LINES, targetLine } from '@/lib/games/lines/marble';
import { BALL_R, W, newPlay, powerForDistance, previewPath, shoot, step } from '@/lib/games/marble/physics';
import { ASSIST_AFTER, holePoints, nextHeat, roundStars, rulesFor, type Heat } from '@/lib/games/marble/round';
import { nextGoal, shotSearch } from '@/lib/games/marble/solve';
import type { Hole, LevelRules, MarbleEvent, PlayState, Shot, Vec } from '@/lib/games/marble/types';
import type { RoundResult, ShellApi } from '@/lib/games/types';
import { drawScene, paintBackground, type Particle, type Ring } from './draw';

/** Pull lengths in logical px: below MIN a release cancels; at MAX the shot is full power. */
const PULL_MIN = 14;
const PULL_MAX = 170;
/** A press that moves less than this many screen px is a tap (aim at that spot), not a pull. */
const TAP_PX = 12;
/** Keyboard power: five steps. */
const POWER_STEPS = [0.2, 0.4, 0.6, 0.8, 1];
const MAX_PARTICLES = 90;
const IDLE_HINT = 6;

type Phase = 'aim' | 'roll' | 'sunk' | 'glide' | 'done';

export interface Hud { idx: number; strokes: number; target: number; canGo: boolean }

export interface ControllerOptions {
  level: number;
  holes: Hole[];
  api: ShellApi;
  onHud: (hud: Hud) => void;
  onBanner: (text: string, sub: string, ms: number) => void;
  onFinish: (result: RoundResult) => void;
  /** Where the canvas is on screen (for sparkle bursts). */
  canvasRect: () => DOMRect | null;
  reduced: () => boolean;
}

const TIP_LINE: Record<NonNullable<Hole['tip']>, string> = {
  bank: LINES.bank, gates: LINES.gates, pond: LINES.pond, mushroom: LINES.mushroom, sand: LINES.sand, moving: LINES.moving,
};

const deg = (r: number) => (r * 180) / Math.PI;

type Speech = string | ReturnType<typeof lineClip>;

export class MarbleController {
  private o: ControllerOptions;
  private idx = 0;
  private hole: Hole;
  private rules: LevelRules;
  private play: PlayState;
  private phase: Phase = 'aim';
  private phaseT = 0;
  private strokes = 0;
  private misses = 0;
  private points: number[] = [];
  private sinks = 0;
  private heat: Heat = 0;
  private streak = { good: 0, bad: 0 };
  private aim: Shot | null = null;
  private drag: { id: number; sx: number; sy: number; x: number; y: number; cx: number; cy: number; live: boolean } | null = null;
  private hint: { shot: Shot; pts: Vec[]; t: number } | null = null;
  private search: ReturnType<typeof shotSearch> | null = null;
  private preview: { key: string; pts: Vec[]; end: string } | null = null;
  private idle = 0;
  private demo = 0;
  private clock = 0;
  private spin = 0;
  private particles: Particle[] = [];
  private rings: Ring[] = [];
  private squash: number[] = [];
  private gateWobble: number[] = [];
  private burrowWobble = 0;
  private mole: number | null = null;
  private saidSplash = false;
  private saidOrder = false;
  private closeCount = 0;
  private lastBounce = 0;
  private glideFrom: Vec = { x: 0, y: 0 };
  private keyboard = false;
  private bgKey = '';
  private finished = false;
  private events: MarbleEvent[] = [];
  private canGo = false;

  constructor(o: ControllerOptions) {
    this.o = o;
    this.hole = o.holes[0];
    this.rules = rulesFor(o.level, 0);
    this.play = newPlay(this.hole);
  }

  /** Start the round (the first hole). */
  start() {
    this.o.api.setGuideVisible(false);
    this.o.api.setScore(0);
    this.beginHole(0);
  }

  // ---- holes --------------------------------------------------------------------------------------

  private beginHole(i: number) {
    const hole = this.o.holes[i];
    this.idx = i;
    this.hole = hole;
    this.rules = rulesFor(this.o.level, this.heat);
    this.play = newPlay(hole);
    this.phase = 'aim';
    this.phaseT = 0;
    this.strokes = 0;
    this.misses = 0;
    this.aim = null;
    this.drag = null;
    this.hint = null;
    this.search = null;
    this.preview = null;
    this.idle = 0;
    this.demo = this.o.level === 1 && i === 0 ? 1 : 0;
    this.squash = (hole.bumpers ?? []).map(() => 0);
    this.gateWobble = (hole.gates ?? []).map(() => 0);
    this.burrowWobble = 0;
    this.mole = null;
    this.saidSplash = false;
    this.saidOrder = false;
    this.closeCount = 0;
    this.bgKey = '';
    this.o.api.setProgress(i, this.o.holes.length);
    this.setCanGo(false, true);
    this.o.onBanner(`HOLE ${i + 1}`, `🎯 ${hole.target}`, 1500);
    // Say what this hole is about and its target ("Can you do it in two?").
    const first = i === 0 && this.o.level === 1;
    const text = hole.tip ? TIP_LINE[hole.tip] : LINES.intro;
    const speak = () => { void say(...(first ? [LINES.intro, LINES.howTo] : [text]), targetLine(hole.target)); };
    this.o.api.setInstruction(first ? LINES.howTo : text, speak);
    speak();
  }

  private hud(): Hud {
    return { idx: this.idx, strokes: this.strokes, target: this.hole.target, canGo: this.canGo };
  }

  private setCanGo(v: boolean, force = false) {
    if (v === this.canGo && !force) return;
    this.canGo = v;
    this.o.onHud(this.hud());
  }

  private total() {
    return this.points.reduce((a, b) => a + b, 0);
  }

  private nextHole() {
    if (this.idx + 1 < this.o.holes.length) { this.beginHole(this.idx + 1); return; }
    this.phase = 'done';
    if (this.finished) return;
    this.finished = true;
    const stars = roundStars(this.points);
    this.o.onFinish({ score: this.total(), stars, headline: stars === 3 ? 'MARBLE MASTER!' : 'MEADOW DONE!' });
  }

  // ---- shots --------------------------------------------------------------------------------------

  private fire(shot: Shot) {
    if (this.phase !== 'aim' || this.finished) return;
    this.strokes++;
    shoot(this.play, shot);
    this.phase = 'roll';
    this.aim = null;
    this.hint = null;
    this.search = null;
    this.preview = null;
    this.idle = 0;
    this.demo = 0;
    sfx.whoosh();
    this.canGo = false;
    this.o.onHud(this.hud());
  }

  private ensureAim(): Shot {
    this.keyboard = true;
    this.idle = 0;
    this.demo = 0;
    if (!this.aim) {
      if (this.hint) this.aim = { ...this.hint.shot };
      else {
        const g = nextGoal(this.hole, this.play);
        this.aim = { angle: deg(Math.atan2(g.y - this.play.ball.y, g.x - this.play.ball.x)), power: 0.6 };
      }
      this.setCanGo(true);
    }
    return this.aim;
  }

  private spawn(x: number, y: number, n: number, colors: string[], kind: Particle['kind'], speed: number) {
    if (this.o.reduced()) return;
    for (let i = 0; i < n && this.particles.length < MAX_PARTICLES; i++) {
      const a = Math.random() * Math.PI * 2;
      const v = speed * (0.4 + Math.random() * 0.8);
      this.particles.push({ x, y, vx: Math.cos(a) * v, vy: Math.sin(a) * v - speed * 0.5, life: 1, color: colors[i % colors.length], size: 2 + Math.random() * 3, kind });
    }
  }

  private sink() {
    const last = this.idx === this.o.holes.length - 1;
    const { api } = this.o;
    this.phase = 'sunk';
    this.phaseT = 0;
    this.mole = 0;
    this.sinks++;
    const pts = holePoints(this.strokes, this.hole.target);
    this.points.push(pts);
    api.setScore(this.total());
    api.setProgress(this.idx + 1, this.o.holes.length);
    api.celebrate(this.strokes <= this.hole.target);
    const rect = this.o.canvasRect();
    if (rect) {
      const s = rect.width / W;
      api.burst(rect.left + this.hole.cup.x * s, rect.top + this.hole.cup.y * s);
    }
    sfx.correct();
    if (this.strokes === 1) sfx.combo();
    this.rings.push({ x: this.hole.cup.x, y: this.hole.cup.y, t: 0, color: '#fde047', max: 70 });
    this.spawn(this.hole.cup.x, this.hole.cup.y, 26, ['#86efac', '#4ade80', '#fde047', '#bbf7d0'], 'leaf', 220);
    // Praise out loud at most every second hole (a hole in one and the last hole always get a line).
    if (last) void say(LINES.done);
    else if (this.strokes === 1) void say(LINES.holeInOne);
    else if (this.sinks % 2 === 0) void say(this.strokes <= this.hole.target ? LINES.niceShot : LINES.sunk);
    this.o.onBanner(this.strokes === 1 ? 'HOLE IN ONE!' : 'IN THE BURROW!', '⭐'.repeat(pts), 1700);
    this.heat = nextHeat(this.heat, this.streak, this.strokes, this.hole.target);
  }

  /** The marble stopped (or splashed) without going in: help a little more each time. */
  private shotEnded(splashed: boolean) {
    this.phase = 'aim';
    this.misses++;
    this.idle = 0;
    this.preview = null;
    const { play, hole, rules } = this;
    if (this.strokes >= ASSIST_AFTER) {
      // So many tries: the burrow pulls the marble all the way in.
      play.open = true;
      play.magnet = true;
      this.phase = 'glide';
      this.phaseT = 0;
      this.glideFrom = { x: play.ball.x, y: play.ball.y };
      sfx.sparkle();
      return;
    }
    if (this.strokes >= rules.magnetAfter && !play.magnet) {
      play.magnet = true;
      if (!play.open) { play.open = true; play.nextGate = hole.gates?.length ?? 0; }
      sfx.sparkle();
      void say(LINES.magnet);
    } else if (!splashed && play.open && Math.hypot(play.ball.x - hole.cup.x, play.ball.y - hole.cup.y) < rules.cupR + 55) {
      this.burrowWobble = 1;
      if (this.closeCount++ % 2 === 0) void say(LINES.close);
    }
    // Two misses: find a good shot from here and show it ("Watch this.").
    if (this.misses >= 2 && this.misses % 2 === 0 && !play.magnet) this.search = shotSearch(hole, rules, play);
  }

  private handleEvents(events: MarbleEvent[]) {
    const speech: Speech[] = [];
    for (const e of events) {
      switch (e.k) {
        case 'bounce':
          if (this.clock - this.lastBounce > 0.07) { sfx.bounce(); this.lastBounce = this.clock; }
          this.rings.push({ x: e.x, y: e.y, t: 0, color: 'rgba(255,255,255,0.9)', max: 18 });
          break;
        case 'bumper':
          sfx.bounce();
          sfx.pop();
          this.squash[e.i] = 1;
          this.rings.push({ x: e.x, y: e.y, t: 0, color: '#d8b4fe', max: 40 });
          break;
        case 'splash':
          sfx.thud();
          for (let k = 0; k < 3; k++) this.rings.push({ x: e.x, y: e.y, t: -k * 0.25, color: '#bfdbfe', max: 46 });
          this.spawn(e.x, e.y, 14, ['#bfdbfe', '#93c5fd', '#e0f2fe'], 'dot', 160);
          if (!this.saidSplash) { this.saidSplash = true; speech.push(LINES.splash); }
          this.shotEnded(true);
          break;
        case 'gate': {
          const g = this.hole.gates?.[e.i];
          if (!g) break;
          if (e.ok) {
            sfx.place();
            this.rings.push({ x: (g.x1 + g.x2) / 2, y: (g.y1 + g.y2) / 2, t: 0, color: '#6ee7b7', max: 50 });
            speech.push(lineClip(numberName(g.n), 'word'));
          } else {
            sfx.wrong();
            this.gateWobble[e.i] = 1;
            if (!this.saidOrder) { this.saidOrder = true; speech.push(LINES.smallerFirst); }
          }
          break;
        }
        case 'open':
          sfx.sparkle();
          speech.push(LINES.open);
          break;
        case 'sunk':
          this.sink();
          break;
        case 'rest':
          this.shotEnded(false);
          break;
      }
    }
    if (speech.length && this.phase !== 'sunk') void say(...speech);
  }

  // ---- frames -------------------------------------------------------------------------------------

  /** One animation frame: `turn` is -1, 0 or 1 while an arrow key is held. */
  frame(dt: number, turn: number) {
    if (this.phase === 'done') return;
    this.clock += dt;

    if (this.phase === 'aim') {
      if (turn && !this.drag) {
        const aim = this.ensureAim();
        aim.angle = (aim.angle + turn * 80 * dt + 360) % 360;
      }
      if (!this.drag) this.idle += dt;
      if (this.idle > IDLE_HINT && !this.aim) this.demo = Math.min(1, this.demo + dt * 2);
    } else {
      this.demo = 0;
    }

    if (this.phase === 'aim' || this.phase === 'roll') {
      const events = this.events;
      events.length = 0;
      const ball = this.play.ball;
      const wasMoving = ball.moving;
      const bx = ball.x;
      const by = ball.y;
      step(this.hole, this.rules, this.play, dt, events);
      if (wasMoving) this.spin += Math.hypot(this.play.ball.x - bx, this.play.ball.y - by) / BALL_R;
      if (events.length) this.handleEvents(events);
    }

    // The helper shot is searched a little each frame so nothing stutters.
    if (this.search && this.phase === 'aim') {
      const found = this.search.run();
      if (found) {
        this.search = null;
        const path = previewPath(this.hole, this.rules, this.play, found.shot, Infinity, 0);
        this.hint = { shot: found.shot, pts: path.pts, t: 0 };
        void say(LINES.watch);
      }
    }
    if (this.hint) this.hint.t += dt;

    if (this.phase === 'glide') {
      this.phaseT += dt;
      const k = Math.min(1, this.phaseT / 0.9);
      const e = k * k * (3 - 2 * k);
      this.play.ball.x = this.glideFrom.x + (this.hole.cup.x - this.glideFrom.x) * e;
      this.play.ball.y = this.glideFrom.y + (this.hole.cup.y - this.glideFrom.y) * e;
      this.spin += dt * 8;
      if (k >= 1) { this.play.sunk = true; this.sink(); }
    } else if (this.phase === 'sunk') {
      this.phaseT += dt;
      this.mole = this.phaseT;
      if (this.phaseT > (this.idx === this.o.holes.length - 1 ? 2.6 : 2.1)) this.nextHole();
    }

    this.updateEffects(dt);
    this.updatePreview();
  }

  private updateEffects(dt: number) {
    let n = 0;
    for (const p of this.particles) {
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      p.vy += 320 * dt;
      p.life -= dt * 1.1;
      if (p.life > 0) this.particles[n++] = p;
    }
    this.particles.length = n;
    n = 0;
    for (const ring of this.rings) { ring.t += dt * 2; if (ring.t < 1) this.rings[n++] = ring; }
    this.rings.length = n;
    for (let i = 0; i < this.squash.length; i++) this.squash[i] = Math.max(0, this.squash[i] - dt * 3);
    for (let i = 0; i < this.gateWobble.length; i++) this.gateWobble[i] = Math.max(0, this.gateWobble[i] - dt * 2.5);
    this.burrowWobble = Math.max(0, this.burrowWobble - dt * 2.5);
  }

  /** The dotted aiming line, recomputed only when something it depends on changed. */
  private updatePreview() {
    if (!this.aim || this.phase !== 'aim') { this.preview = null; return; }
    const moving = this.hole.logs.some(l => l.move);
    const b = this.play.ball;
    const key = `${this.aim.angle.toFixed(1)}|${this.aim.power.toFixed(3)}|${b.x.toFixed(1)},${b.y.toFixed(1)}|${moving ? this.play.t.toFixed(2) : ''}|${this.rules.cupR}`;
    if (this.preview?.key === key) return;
    const p = previewPath(this.hole, this.rules, this.play, this.aim);
    this.preview = { key, pts: p.pts, end: p.end };
  }

  /** Paint the frame. `bg` is a reusable offscreen canvas for the still parts of the hole. */
  paint(canvas: HTMLCanvasElement, bg: HTMLCanvasElement, scale: number, font: string) {
    const ctx = canvas.getContext('2d');
    if (!ctx || !canvas.width) return;
    const bgKey = `${this.idx}|${canvas.width}x${canvas.height}`;
    if (this.bgKey !== bgKey) {
      bg.width = canvas.width;
      bg.height = canvas.height;
      const b = bg.getContext('2d');
      if (b) {
        b.setTransform(scale, 0, 0, scale, 0, 0);
        paintBackground(b, this.hole, this.o.level * 100 + this.idx * 7 + 1);
      }
      this.bgKey = bgKey;
    }
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.drawImage(bg, 0, 0);
    ctx.setTransform(scale, 0, 0, scale, 0, 0);
    drawScene(ctx, {
      hole: this.hole, play: this.play, cupR: this.rules.cupR, holeNo: this.idx + 1, clock: this.clock, font,
      aim: this.aim, preview: this.preview, drag: this.drag?.live ? this.drag : null, hint: this.hint,
      handDemo: this.demo, keyboard: this.keyboard, particles: this.particles, rings: this.rings, squash: this.squash,
      gateWobble: this.gateWobble, burrowWobble: this.burrowWobble, mole: this.mole, spin: this.spin, reduced: this.o.reduced(),
    });
  }

  /** The canvas was resized: repaint the still meadow on the next frame. */
  resized() {
    this.bgKey = '';
  }

  // ---- input (points are in logical 800 × 500 space; client coords only tell a tap from a pull) ----

  pointerDown(id: number, p: Vec, clientX: number, clientY: number) {
    if (this.phase !== 'aim' || this.drag) return;
    this.drag = { id, sx: p.x, sy: p.y, x: p.x, y: p.y, cx: clientX, cy: clientY, live: false };
    this.keyboard = false;
    this.idle = 0;
    this.demo = 0;
  }

  pointerMove(id: number, p: Vec, clientX: number, clientY: number) {
    const d = this.drag;
    if (!d || d.id !== id) return;
    d.x = p.x;
    d.y = p.y;
    if (!d.live && Math.hypot(clientX - d.cx, clientY - d.cy) > TAP_PX) d.live = true;
    if (!d.live) return;
    const px = d.sx - d.x;
    const py = d.sy - d.y;
    const len = Math.hypot(px, py);
    // Pull back: the shot goes the other way, longer pull = more power.
    this.aim = len >= PULL_MIN ? { angle: deg(Math.atan2(py, px)), power: Math.min(1, (len - PULL_MIN) / (PULL_MAX - PULL_MIN)) } : null;
    this.setCanGo(!!this.aim);
  }

  pointerUp(id: number) {
    const d = this.drag;
    if (!d || d.id !== id) return;
    this.drag = null;
    if (this.phase !== 'aim') return;
    if (d.live) {
      // A pull: let go to shoot; a pull brought back to where it started cancels.
      if (this.aim && Math.hypot(d.sx - d.x, d.sy - d.y) >= PULL_MIN) this.fire(this.aim);
      else { this.aim = null; this.setCanGo(false); }
      return;
    }
    // A tap: on the marble it rolls the current aim; anywhere else it aims at that spot (tap-tap play).
    const b = this.play.ball;
    const dist = Math.hypot(d.sx - b.x, d.sy - b.y);
    if (this.aim && dist < 34) { this.fire(this.aim); return; }
    if (dist < 16) { this.demo = 1; return; }
    sfx.pop();
    this.aim = { angle: deg(Math.atan2(d.sy - b.y, d.sx - b.x)), power: Math.max(0.05, powerForDistance(dist)) };
    this.setCanGo(true);
  }

  pointerCancel() {
    if (!this.drag) return;
    const live = this.drag.live;
    this.drag = null;
    if (live && this.phase === 'aim') { this.aim = null; this.setCanGo(false); }
  }

  /** The ROLL button, Space or Enter: roll the current aim (or show an aim first). */
  go() {
    if (this.phase !== 'aim') return;
    if (this.aim) this.fire(this.aim);
    else this.ensureAim();
  }

  /** ←/→ pressed: a small turn now; holding the key keeps turning (see frame). */
  turnKey(dir: number, repeat: boolean) {
    if (this.phase !== 'aim') return;
    const aim = this.ensureAim();
    if (!repeat) aim.angle = (aim.angle + dir * 1.5 + 360) % 360;
  }

  /** ↑/↓: power in five steps. */
  powerKey(dir: number) {
    if (this.phase !== 'aim') return;
    const aim = this.ensureAim();
    const next = dir > 0 ? POWER_STEPS.find(p => p > aim.power + 0.01) : [...POWER_STEPS].reverse().find(p => p < aim.power - 0.01);
    if (next !== undefined) { aim.power = next; sfx.tick(); }
  }
}
