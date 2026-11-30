// Marble Meadow painting. Everything is drawn in the logical 800 × 500 space (the caller sets the scale).
// The still parts of a hole (grass, hedge, sand, ponds, fixed logs, flowers) are painted once into an
// offscreen canvas; the moving parts are painted every frame on top.
import { BALL_R, FIELD, H, POST_R, W, logPose } from '@/lib/games/marble/physics';
import type { Blob, Hole, Log, PlayState, Shot, Vec } from '@/lib/games/marble/types';
import { seededRandom } from '../hooks';

export interface Particle { x: number; y: number; vx: number; vy: number; life: number; color: string; size: number; kind: 'dot' | 'leaf' }
export interface Ring { x: number; y: number; t: number; color: string; max: number }

export interface SceneView {
  hole: Hole
  play: PlayState
  cupR: number
  holeNo: number
  /** Seconds since the round started (for waving flags, shimmering ponds). */
  clock: number
  font: string
  aim: Shot | null
  preview: { pts: Vec[]; end: string } | null
  drag: { sx: number; sy: number; x: number; y: number } | null
  hint: { shot: Shot; pts: Vec[]; t: number } | null
  /** 0..1 while the "pull back" hand demo is showing. */
  handDemo: number
  keyboard: boolean
  particles: Particle[]
  rings: Ring[]
  squash: number[]
  gateWobble: number[]
  burrowWobble: number
  mole: number | null
  /** How far the marble has rolled (spins the swirl). */
  spin: number
  reduced: boolean
}

const rad = (d: number) => (d * Math.PI) / 180

function ellipsePath(ctx: CanvasRenderingContext2D, b: Blob, grow = 0) {
  ctx.beginPath();
  ctx.ellipse(b.x, b.y, Math.max(1, b.rx + grow), Math.max(1, b.ry + grow), rad(b.a ?? 0), 0, Math.PI * 2);
}

function roundRect(ctx: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, r: number) {
  ctx.beginPath();
  ctx.roundRect(x, y, w, h, r);
}

function drawLog(ctx: CanvasRenderingContext2D, log: Log, at: Vec) {
  ctx.save();
  ctx.translate(at.x, at.y);
  ctx.rotate(rad(log.a ?? 0));
  const hw = log.w / 2;
  const hh = log.h / 2;
  ctx.fillStyle = 'rgba(0,0,0,0.22)';
  roundRect(ctx, -hw + 3, -hh + 5, log.w, log.h, hh);
  ctx.fill();
  ctx.fillStyle = log.move ? '#b4733d' : '#9a6233';
  roundRect(ctx, -hw, -hh, log.w, log.h, hh);
  ctx.fill();
  ctx.strokeStyle = '#6f4321';
  ctx.lineWidth = 2;
  ctx.stroke();
  // Bark lines.
  ctx.strokeStyle = 'rgba(80,45,20,0.55)';
  ctx.lineWidth = 2;
  for (let x = -hw + hh + 10; x < hw - hh - 6; x += 22) {
    ctx.beginPath();
    ctx.moveTo(x, -hh * 0.45);
    ctx.lineTo(x + 12, -hh * 0.45);
    ctx.moveTo(x + 8, hh * 0.35);
    ctx.lineTo(x + 18, hh * 0.35);
    ctx.stroke();
  }
  // Tree-ring ends.
  for (const ex of [-hw + hh, hw - hh]) {
    ctx.fillStyle = '#e2ad72';
    ctx.beginPath();
    ctx.ellipse(ex, 0, hh * 0.55, hh * 0.85, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = '#b07a43';
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.ellipse(ex, 0, hh * 0.28, hh * 0.45, 0, 0, Math.PI * 2);
    ctx.stroke();
  }
  if (log.move) {
    // Little arrows show which way it slides.
    ctx.fillStyle = 'rgba(255,240,200,0.9)';
    for (const s of [-1, 1]) {
      ctx.beginPath();
      ctx.moveTo(s * 10, -hh * 0.6);
      ctx.lineTo(s * 20, 0);
      ctx.lineTo(s * 10, hh * 0.6);
      ctx.fill();
    }
  }
  ctx.restore();
}

/** Grass, hedge, flowers, sand, pond beds and the logs that never move. */
export function paintBackground(ctx: CanvasRenderingContext2D, hole: Hole, seed: number) {
  const rand = seededRandom(seed);
  // Hedge.
  ctx.fillStyle = '#17633a';
  ctx.fillRect(0, 0, W, H);
  // Mowing stripes.
  ctx.save();
  ctx.beginPath();
  ctx.roundRect(FIELD.x0, FIELD.y0, FIELD.x1 - FIELD.x0, FIELD.y1 - FIELD.y0, 18);
  ctx.clip();
  for (let i = -6; i < 20; i++) {
    ctx.fillStyle = i % 2 ? '#5fca5c' : '#55bd52';
    ctx.beginPath();
    const x = i * 56;
    ctx.moveTo(x, 0);
    ctx.lineTo(x + 56, 0);
    ctx.lineTo(x + 56 + 160, H);
    ctx.lineTo(x + 160, H);
    ctx.fill();
  }
  // Flowers and tufts, kept off the important spots.
  const busy = (x: number, y: number) =>
    Math.hypot(x - hole.cup.x, y - hole.cup.y) < 60 || Math.hypot(x - hole.start.x, y - hole.start.y) < 40;
  for (let i = 0; i < 46; i++) {
    const x = FIELD.x0 + 10 + rand() * (FIELD.x1 - FIELD.x0 - 20);
    const y = FIELD.y0 + 10 + rand() * (FIELD.y1 - FIELD.y0 - 20);
    if (busy(x, y)) continue;
    if (i % 3 === 0) {
      const c = ['#fef9c3', '#fbcfe8', '#ffffff', '#ddd6fe'][i % 4];
      ctx.fillStyle = c;
      for (let k = 0; k < 5; k++) {
        ctx.beginPath();
        ctx.arc(x + Math.cos((k * Math.PI * 2) / 5) * 3.2, y + Math.sin((k * Math.PI * 2) / 5) * 3.2, 2.4, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.fillStyle = '#facc15';
      ctx.beginPath();
      ctx.arc(x, y, 2, 0, Math.PI * 2);
      ctx.fill();
    } else {
      ctx.strokeStyle = 'rgba(30,110,40,0.55)';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(x - 4, y + 3); ctx.lineTo(x - 2, y - 4);
      ctx.moveTo(x, y + 3); ctx.lineTo(x + 1, y - 6);
      ctx.moveTo(x + 4, y + 3); ctx.lineTo(x + 5, y - 3);
      ctx.stroke();
    }
  }
  // Sand.
  for (const z of hole.sand ?? []) {
    ellipsePath(ctx, z, 3);
    ctx.fillStyle = '#d9b26a';
    ctx.fill();
    ellipsePath(ctx, z);
    ctx.fillStyle = '#f3d79b';
    ctx.fill();
    ctx.fillStyle = 'rgba(180,140,70,0.45)';
    for (let i = 0; i < 40; i++) {
      const a = rand() * Math.PI * 2;
      const r = Math.sqrt(rand()) * 0.85;
      const lx = Math.cos(a) * z.rx * r;
      const ly = Math.sin(a) * z.ry * r;
      const t = rad(z.a ?? 0);
      ctx.beginPath();
      ctx.arc(z.x + lx * Math.cos(t) - ly * Math.sin(t), z.y + lx * Math.sin(t) + ly * Math.cos(t), 1.6, 0, Math.PI * 2);
      ctx.fill();
    }
  }
  // Pond beds (the water's shimmer is drawn every frame).
  for (const p of hole.ponds ?? []) {
    ellipsePath(ctx, p, 7);
    ctx.fillStyle = '#8b6b3e';
    ctx.fill();
    ellipsePath(ctx, p, 3);
    ctx.fillStyle = '#7dd3fc';
    ctx.fill();
    ellipsePath(ctx, p);
    const g = ctx.createRadialGradient(p.x, p.y, 4, p.x, p.y, Math.max(p.rx, p.ry));
    g.addColorStop(0, '#1d6fb8');
    g.addColorStop(1, '#3fa3e6');
    ctx.fillStyle = g;
    ctx.fill();
    // Lily pads.
    for (let i = 0; i < 2; i++) {
      const a = rand() * Math.PI * 2;
      const lx = p.x + Math.cos(a) * p.rx * 0.5;
      const ly = p.y + Math.sin(a) * p.ry * 0.5;
      ctx.fillStyle = '#4ade80';
      ctx.beginPath();
      ctx.moveTo(lx, ly);
      ctx.arc(lx, ly, 9, a, a + Math.PI * 1.75);
      ctx.fill();
    }
  }
  ctx.restore();
  // Hedge bumps along the inner edge.
  ctx.fillStyle = '#237a45';
  const bump = (x: number, y: number) => { ctx.beginPath(); ctx.arc(x, y, 13, 0, Math.PI * 2); ctx.fill(); };
  for (let x = 14; x < W; x += 22) { bump(x, 14); bump(x, H - 14); }
  for (let y = 36; y < H - 20; y += 22) { bump(14, y); bump(W - 14, y); }
  ctx.fillStyle = 'rgba(255,255,255,0.08)';
  for (let x = 10; x < W; x += 22) { ctx.beginPath(); ctx.arc(x, 9, 5, 0, Math.PI * 2); ctx.fill(); }
  // Fixed logs.
  for (const log of hole.logs) if (!log.move) drawLog(ctx, log, log);
}

function lerpColor(t: number): string {
  // lime → yellow → orange as the shot gets stronger (never red).
  const stops = [[163, 230, 53], [253, 224, 71], [251, 146, 60]];
  const k = Math.max(0, Math.min(1, t)) * 2;
  const i = Math.min(1, Math.floor(k));
  const f = k - i;
  const c = stops[i].map((v, j) => Math.round(v + (stops[i + 1][j] - v) * f));
  return `rgb(${c[0]},${c[1]},${c[2]})`;
}

function arrow(ctx: CanvasRenderingContext2D, from: Vec, angle: number, power: number, color: string, alpha = 1) {
  const len = 34 + power * 96;
  const a = rad(angle);
  const sx = from.x + Math.cos(a) * (BALL_R + 6);
  const sy = from.y + Math.sin(a) * (BALL_R + 6);
  const ex = from.x + Math.cos(a) * (BALL_R + 6 + len);
  const ey = from.y + Math.sin(a) * (BALL_R + 6 + len);
  ctx.save();
  ctx.globalAlpha = alpha;
  ctx.lineCap = 'round';
  ctx.strokeStyle = 'rgba(255,255,255,0.95)';
  ctx.lineWidth = 13;
  ctx.beginPath(); ctx.moveTo(sx, sy); ctx.lineTo(ex, ey); ctx.stroke();
  ctx.strokeStyle = color;
  ctx.lineWidth = 8;
  ctx.beginPath(); ctx.moveTo(sx, sy); ctx.lineTo(ex, ey); ctx.stroke();
  const hx = ex + Math.cos(a) * 16;
  const hy = ey + Math.sin(a) * 16;
  const px = Math.cos(a + Math.PI / 2) * 13;
  const py = Math.sin(a + Math.PI / 2) * 13;
  ctx.beginPath();
  ctx.moveTo(hx, hy);
  ctx.lineTo(ex + px, ey + py);
  ctx.lineTo(ex - px, ey - py);
  ctx.closePath();
  ctx.lineJoin = 'round';
  ctx.strokeStyle = 'rgba(255,255,255,0.95)';
  ctx.lineWidth = 5;
  ctx.stroke();
  ctx.fillStyle = color;
  ctx.fill();
  ctx.restore();
}

function dottedPath(ctx: CanvasRenderingContext2D, pts: Vec[], color: string, gap = 15, r = 3.6) {
  if (pts.length < 2) return;
  ctx.fillStyle = color;
  let carry = gap * 0.6;
  for (let i = 1; i < pts.length; i++) {
    const a = pts[i - 1];
    const b = pts[i];
    const seg = Math.hypot(b.x - a.x, b.y - a.y);
    let d = carry;
    while (d < seg) {
      const f = d / seg;
      ctx.beginPath();
      ctx.arc(a.x + (b.x - a.x) * f, a.y + (b.y - a.y) * f, r, 0, Math.PI * 2);
      ctx.fill();
      d += gap;
    }
    carry = d - seg;
  }
}

function pointAlong(pts: Vec[], f: number): Vec {
  if (pts.length < 2) return pts[0] ?? { x: 0, y: 0 };
  let total = 0;
  for (let i = 1; i < pts.length; i++) total += Math.hypot(pts[i].x - pts[i - 1].x, pts[i].y - pts[i - 1].y);
  let want = total * Math.max(0, Math.min(1, f));
  for (let i = 1; i < pts.length; i++) {
    const seg = Math.hypot(pts[i].x - pts[i - 1].x, pts[i].y - pts[i - 1].y);
    if (want <= seg && seg > 0) {
      const k = want / seg;
      return { x: pts[i - 1].x + (pts[i].x - pts[i - 1].x) * k, y: pts[i - 1].y + (pts[i].y - pts[i - 1].y) * k };
    }
    want -= seg;
  }
  return pts[pts.length - 1];
}

function marble(ctx: CanvasRenderingContext2D, p: Vec, spin: number, alpha = 1) {
  ctx.save();
  ctx.globalAlpha = alpha;
  ctx.fillStyle = 'rgba(0,0,0,0.25)';
  ctx.beginPath();
  ctx.ellipse(p.x + 4, p.y + 6, BALL_R, BALL_R * 0.7, 0, 0, Math.PI * 2);
  ctx.fill();
  const g = ctx.createRadialGradient(p.x - 4, p.y - 5, 2, p.x, p.y, BALL_R);
  g.addColorStop(0, '#f0f9ff');
  g.addColorStop(0.45, '#38bdf8');
  g.addColorStop(1, '#075985');
  ctx.fillStyle = g;
  ctx.beginPath();
  ctx.arc(p.x, p.y, BALL_R, 0, Math.PI * 2);
  ctx.fill();
  // The swirl inside turns as it rolls.
  ctx.save();
  ctx.beginPath();
  ctx.arc(p.x, p.y, BALL_R - 1, 0, Math.PI * 2);
  ctx.clip();
  ctx.strokeStyle = 'rgba(244,114,182,0.9)';
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.arc(p.x + Math.cos(spin) * 3, p.y + Math.sin(spin) * 3, 6, spin, spin + Math.PI * 1.2);
  ctx.stroke();
  ctx.strokeStyle = 'rgba(253,224,71,0.85)';
  ctx.beginPath();
  ctx.arc(p.x - Math.cos(spin) * 3, p.y - Math.sin(spin) * 3, 5, spin + Math.PI, spin + Math.PI * 2.1);
  ctx.stroke();
  ctx.restore();
  ctx.fillStyle = 'rgba(255,255,255,0.9)';
  ctx.beginPath();
  ctx.arc(p.x - 4, p.y - 5, 3, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
}

function burrow(ctx: CanvasRenderingContext2D, v: SceneView) {
  const { cup } = v.hole;
  const r = v.cupR;
  const wob = v.burrowWobble > 0 ? Math.sin(v.burrowWobble * 40) * 4 * v.burrowWobble : 0;
  ctx.save();
  ctx.translate(cup.x + wob, cup.y);
  // Magnet: golden rings drifting inward.
  if (v.play.magnet && v.play.open && !v.play.sunk) {
    for (let i = 0; i < 3; i++) {
      const f = 1 - ((v.clock * 0.6 + i / 3) % 1);
      ctx.strokeStyle = `rgba(253,224,71,${0.15 + 0.5 * (1 - f)})`;
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.arc(0, 0, r + 8 + f * 120, 0, Math.PI * 2);
      ctx.stroke();
    }
  }
  ctx.fillStyle = '#8a5a2e';
  ctx.beginPath(); ctx.ellipse(0, 0, r + 9, r + 7, 0, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = '#a8743f';
  for (let i = 0; i < 10; i++) {
    const a = (i / 10) * Math.PI * 2;
    ctx.beginPath(); ctx.arc(Math.cos(a) * (r + 6), Math.sin(a) * (r + 5), 3, 0, Math.PI * 2); ctx.fill();
  }
  const g = ctx.createRadialGradient(0, 3, 2, 0, 0, r);
  g.addColorStop(0, '#0b0603');
  g.addColorStop(1, '#3a2412');
  ctx.fillStyle = g;
  ctx.beginPath(); ctx.ellipse(0, 0, r, r - 2, 0, 0, Math.PI * 2); ctx.fill();
  if (!v.play.open) {
    // A big leaf covers the burrow until every number gate is passed.
    ctx.fillStyle = '#16a34a';
    ctx.beginPath();
    ctx.ellipse(0, 0, r + 4, r - 4, -0.5, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = '#bbf7d0';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(-(r + 2) * Math.cos(0.5), (r + 2) * Math.sin(0.5));
    ctx.lineTo((r + 2) * Math.cos(0.5), -(r + 2) * Math.sin(0.5));
    ctx.stroke();
  }
  ctx.restore();
  // Flag with the hole number.
  const fx = cup.x + r * 0.6;
  const fy = cup.y - 4;
  ctx.strokeStyle = '#f8fafc';
  ctx.lineWidth = 4;
  ctx.lineCap = 'round';
  ctx.beginPath(); ctx.moveTo(fx, fy); ctx.lineTo(fx, fy - 66); ctx.stroke();
  const wave = v.reduced ? 0 : Math.sin(v.clock * 4) * 4;
  ctx.fillStyle = '#fde047';
  ctx.beginPath();
  ctx.moveTo(fx, fy - 66);
  ctx.quadraticCurveTo(fx + 22, fy - 66 + wave, fx + 46, fy - 54 + wave * 0.5);
  ctx.quadraticCurveTo(fx + 22, fy - 40 + wave, fx, fy - 40);
  ctx.closePath();
  ctx.fill();
  ctx.strokeStyle = '#ca8a04';
  ctx.lineWidth = 2;
  ctx.stroke();
  ctx.fillStyle = '#422006';
  ctx.font = `900 20px ${v.font}`;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(String(v.holeNo), fx + 18, fy - 53 + wave * 0.6);
}

function mushroom(ctx: CanvasRenderingContext2D, x: number, y: number, r: number, squash: number) {
  const s = 1 + squash * 0.25;
  ctx.save();
  ctx.translate(x, y);
  ctx.scale(s, 1 / s);
  ctx.fillStyle = 'rgba(0,0,0,0.22)';
  ctx.beginPath(); ctx.ellipse(4, 7, r, r * 0.8, 0, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = '#fef3c7';
  ctx.beginPath(); ctx.arc(0, 4, r * 0.45, 0, Math.PI * 2); ctx.fill();
  const g = ctx.createRadialGradient(-r * 0.3, -r * 0.3, 2, 0, 0, r);
  g.addColorStop(0, '#e9d5ff');
  g.addColorStop(0.5, '#a855f7');
  g.addColorStop(1, '#6b21a8');
  ctx.fillStyle = g;
  ctx.beginPath(); ctx.arc(0, 0, r, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = '#ffffff';
  for (const [dx, dy, rr] of [[-0.4, -0.35, 0.2], [0.35, -0.2, 0.16], [0, 0.35, 0.18], [-0.45, 0.25, 0.1], [0.45, 0.35, 0.1]]) {
    ctx.beginPath(); ctx.arc(dx * r, dy * r, rr * r, 0, Math.PI * 2); ctx.fill();
  }
  ctx.restore();
}

function gates(ctx: CanvasRenderingContext2D, v: SceneView) {
  const list = v.hole.gates ?? [];
  list.forEach((g, i) => {
    const passed = i < v.play.nextGate;
    const next = i === v.play.nextGate && !v.play.open;
    const wob = v.gateWobble[i] > 0 ? Math.sin(v.gateWobble[i] * 45) * 6 * v.gateWobble[i] : 0;
    const mx = (g.x1 + g.x2) / 2 + wob;
    const my = (g.y1 + g.y2) / 2;
    // Ribbon between the posts.
    ctx.strokeStyle = passed ? 'rgba(52,211,153,0.9)' : next ? 'rgba(253,224,71,0.95)' : 'rgba(255,255,255,0.75)';
    ctx.lineWidth = 5;
    ctx.setLineDash([10, 8]);
    ctx.beginPath(); ctx.moveTo(g.x1, g.y1); ctx.lineTo(g.x2, g.y2); ctx.stroke();
    ctx.setLineDash([]);
    for (const [px, py] of [[g.x1, g.y1], [g.x2, g.y2]]) {
      ctx.fillStyle = 'rgba(0,0,0,0.25)';
      ctx.beginPath(); ctx.arc(px + 3, py + 4, POST_R, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = '#92400e';
      ctx.beginPath(); ctx.arc(px, py, POST_R, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = '#d97706';
      ctx.beginPath(); ctx.arc(px - 2, py - 2, POST_R * 0.5, 0, Math.PI * 2); ctx.fill();
    }
    // The number badge.
    if (next) {
      ctx.fillStyle = 'rgba(253,224,71,0.35)';
      ctx.beginPath(); ctx.arc(mx, my, 34, 0, Math.PI * 2); ctx.fill();
    }
    ctx.fillStyle = passed ? '#34d399' : next ? '#fde047' : v.gateWobble[i] > 0 ? '#fcd34d' : '#ffffff';
    ctx.strokeStyle = passed ? '#047857' : next ? '#a16207' : '#475569';
    ctx.lineWidth = 3;
    ctx.beginPath(); ctx.arc(mx, my, 24, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
    ctx.fillStyle = passed ? '#064e3b' : '#1e293b';
    ctx.font = `900 30px ${v.font}`;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(String(g.n), mx, my + 1);
  });
}

function pondShimmer(ctx: CanvasRenderingContext2D, v: SceneView) {
  for (const [i, p] of (v.hole.ponds ?? []).entries()) {
    ctx.save();
    ellipsePath(ctx, p);
    ctx.clip();
    ctx.strokeStyle = 'rgba(255,255,255,0.45)';
    ctx.lineWidth = 3;
    ctx.lineCap = 'round';
    for (let k = 0; k < 3; k++) {
      const t = v.reduced ? 0.3 : (v.clock * 0.25 + k / 3 + i * 0.17) % 1;
      const x = p.x - p.rx + t * p.rx * 2;
      const y = p.y - p.ry * 0.4 + k * p.ry * 0.35;
      ctx.beginPath();
      ctx.moveTo(x - 14, y);
      ctx.quadraticCurveTo(x, y - 5, x + 14, y);
      ctx.stroke();
    }
    ctx.restore();
  }
}

function hand(ctx: CanvasRenderingContext2D, v: SceneView) {
  if (v.handDemo <= 0) return;
  const b = v.play.ball;
  // Pull away from the goal: the ghost finger drags back, the ghost arrow points forward.
  const goal = v.hole.cup;
  const a = Math.atan2(goal.y - b.y, goal.x - b.x);
  const t = (v.clock * 0.7) % 1;
  const pull = Math.min(1, t / 0.7) * 90;
  const fade = t > 0.85 ? 0 : 1;
  ctx.save();
  ctx.globalAlpha = 0.85 * fade * v.handDemo;
  arrow(ctx, b, (a * 180) / Math.PI, pull / 90 * 0.7, 'rgba(255,255,255,0.8)', 0.6);
  ctx.font = `46px ${v.font}`;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText('👆', b.x - Math.cos(a) * (30 + pull), b.y - Math.sin(a) * (30 + pull) + 20);
  ctx.restore();
}

/** Everything that moves, every frame. */
export function drawScene(ctx: CanvasRenderingContext2D, v: SceneView) {
  const { hole, play } = v;
  pondShimmer(ctx, v);
  burrow(ctx, v);
  gates(ctx, v);
  for (const log of hole.logs) if (log.move) drawLog(ctx, log, logPose(log, play.t));
  hole.bumpers?.forEach((m, i) => mushroom(ctx, m.x, m.y, m.r, v.squash[i] ?? 0));

  // Rings: bounce sparks, splash ripples, sink glow.
  for (const r of v.rings) {
    ctx.strokeStyle = r.color;
    ctx.globalAlpha = Math.max(0, 1 - r.t);
    ctx.lineWidth = 3;
    ctx.beginPath(); ctx.arc(r.x, r.y, 6 + r.t * r.max, 0, Math.PI * 2); ctx.stroke();
  }
  ctx.globalAlpha = 1;

  // The hint: a ghost marble rolls the good path, then a ghost arrow waits at the marble.
  if (v.hint && !play.ball.moving && !play.sunk) {
    dottedPath(ctx, v.hint.pts, 'rgba(253,224,71,0.75)', 18, 3);
    const k = (v.hint.t % 2.2) / 1.8;
    if (k <= 1) marble(ctx, pointAlong(v.hint.pts, k), v.hint.t * 6, 0.55);
    arrow(ctx, play.ball, v.hint.shot.angle, v.hint.shot.power, 'rgba(253,224,71,0.9)', 0.55);
  }

  // Aim: the preview dots, then the arrow on top.
  if (v.aim && !play.ball.moving && !play.sunk) {
    if (v.preview) {
      dottedPath(ctx, v.preview.pts, 'rgba(255,255,255,0.92)');
      const end = v.preview.pts[v.preview.pts.length - 1];
      if (v.preview.end === 'sunk') {
        ctx.strokeStyle = 'rgba(190,242,100,0.95)';
        ctx.lineWidth = 4;
        ctx.beginPath(); ctx.arc(hole.cup.x, hole.cup.y, v.cupR + 12, 0, Math.PI * 2); ctx.stroke();
      } else if (v.preview.end === 'rest' && end) {
        ctx.strokeStyle = 'rgba(255,255,255,0.8)';
        ctx.lineWidth = 3;
        ctx.beginPath(); ctx.arc(end.x, end.y, BALL_R, 0, Math.PI * 2); ctx.stroke();
      } else if (v.preview.end === 'splash' && end) {
        ctx.fillStyle = 'rgba(191,219,254,0.95)';
        ctx.beginPath(); ctx.arc(end.x, end.y, 6, 0, Math.PI * 2); ctx.fill();
      }
    }
    arrow(ctx, play.ball, v.aim.angle, v.aim.power, lerpColor(v.aim.power));
  }

  // The pull itself: a soft band from where the finger went down to where it is now.
  if (v.drag) {
    ctx.strokeStyle = 'rgba(255,255,255,0.5)';
    ctx.lineWidth = 4;
    ctx.setLineDash([6, 8]);
    ctx.beginPath(); ctx.moveTo(v.drag.sx, v.drag.sy); ctx.lineTo(v.drag.x, v.drag.y); ctx.stroke();
    ctx.setLineDash([]);
    ctx.fillStyle = 'rgba(255,255,255,0.35)';
    ctx.beginPath(); ctx.arc(v.drag.sx, v.drag.sy, 14, 0, Math.PI * 2); ctx.fill();
    ctx.beginPath(); ctx.arc(v.drag.x, v.drag.y, 20, 0, Math.PI * 2); ctx.fill();
  }

  if (!play.sunk) {
    if (v.keyboard && !play.ball.moving) {
      ctx.strokeStyle = '#fde047';
      ctx.lineWidth = 4;
      ctx.beginPath(); ctx.arc(play.ball.x, play.ball.y, BALL_R + 9, 0, Math.PI * 2); ctx.stroke();
    }
    marble(ctx, play.ball, v.spin);
  }
  hand(ctx, v);

  // Particles (grass confetti, water drops).
  for (const p of v.particles) {
    ctx.globalAlpha = Math.max(0, Math.min(1, p.life));
    ctx.fillStyle = p.color;
    if (p.kind === 'leaf') {
      ctx.save();
      ctx.translate(p.x, p.y);
      ctx.rotate(p.life * 6);
      ctx.fillRect(-p.size, -p.size / 3, p.size * 2, p.size / 1.5);
      ctx.restore();
    } else {
      ctx.beginPath(); ctx.arc(p.x, p.y, p.size, 0, Math.PI * 2); ctx.fill();
    }
  }
  ctx.globalAlpha = 1;

  // The mole pops up to cheer.
  if (v.mole !== null) {
    const t = v.mole;
    const up = Math.min(1, t / 0.35);
    const bob = t > 0.35 && !v.reduced ? Math.sin((t - 0.35) * 10) * 3 : 0;
    ctx.save();
    ctx.beginPath();
    ctx.rect(hole.cup.x - 60, hole.cup.y - 140, 120, 140);
    ctx.clip();
    ctx.font = `${Math.round(40 + up * 16)}px ${v.font}`;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'bottom';
    ctx.fillText('🐹', hole.cup.x, hole.cup.y + 8 - up * 34 + bob);
    ctx.restore();
    if (t > 0.4) {
      ctx.font = `30px ${v.font}`;
      ctx.textAlign = 'center';
      ctx.fillText('🎉', hole.cup.x + 42, hole.cup.y - 46 - (v.reduced ? 0 : Math.sin(t * 6) * 4));
    }
  }
}
