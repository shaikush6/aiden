// Letter Lagoon painter: draws one frame of the lagoon (sky, water, seaweed, bubbles, fish, boat, hook) on a
// canvas whose transform is already set to the logical 800 × 500 space. No allocation-heavy work per frame:
// gradients are made once per context and reused.
import {
  H, HOOK_REST, MAX_DEPTH, SURFACE, W, needed, type Fish, type LagoonState,
} from '@/lib/games/lagoon/engine';

export interface PaintOptions {
  /** Font family for the letters (the app's Nunito). */
  font: string;
  reduced: boolean;
  /** The keyboard was the last input: show where the hook will drop. */
  keyboard: boolean;
}

/** Bright fish colours (body, fin/outline). No red: red means "wrong" to a child. */
const COLORS: [string, string][] = [
  ['#fb923c', '#c2410c'], ['#facc15', '#a16207'], ['#34d399', '#047857'], ['#38bdf8', '#0369a1'],
  ['#a78bfa', '#6d28d9'], ['#f472b6', '#be185d'], ['#a3e635', '#4d7c0f'], ['#2dd4bf', '#0f766e'],
];

const SEAWEED = [
  { x: 40, h: 120, c: '#16a34a' }, { x: 120, h: 80, c: '#22c55e' }, { x: 230, h: 110, c: '#15803d' },
  { x: 380, h: 70, c: '#22c55e' }, { x: 520, h: 120, c: '#16a34a' }, { x: 640, h: 90, c: '#15803d' },
  { x: 760, h: 115, c: '#22c55e' },
];

const PEBBLES = [
  { x: 90, r: 7 }, { x: 170, r: 5 }, { x: 300, r: 9 }, { x: 330, r: 5 }, { x: 460, r: 6 }, { x: 590, r: 8 },
  { x: 700, r: 5 }, { x: 730, r: 7 },
];

const SAND_TOP = 478;

export function createPainter(ctx: CanvasRenderingContext2D) {
  const sky = ctx.createLinearGradient(0, 0, 0, SURFACE);
  sky.addColorStop(0, '#38bdf8');
  sky.addColorStop(1, '#bae6fd');
  const water = ctx.createLinearGradient(0, SURFACE, 0, H);
  water.addColorStop(0, '#0ea5e9');
  water.addColorStop(0.45, '#0369a1');
  water.addColorStop(1, '#0c4a6e');
  const sand = ctx.createLinearGradient(0, SAND_TOP, 0, H);
  sand.addColorStop(0, '#fde68a');
  sand.addColorStop(1, '#d6a756');

  function wavePath(t: number, amp: number, len: number, speed: number, base: number) {
    ctx.moveTo(0, base);
    for (let x = 0; x <= W; x += 20) ctx.lineTo(x, base + Math.sin(x / len + t * speed) * amp);
  }

  function drawFish(f: Fish, t: number, next: string | null, s: LagoonState, o: PaintOptions) {
    const [body, dark] = COLORS[f.color % COLORS.length];
    const dir = f.vx >= 0 ? 1 : -1;
    const grow = f.grow < 1 ? 1 - (1 - f.grow) * (1 - f.grow) : 1;
    const hooked = f.state === 'hooked';
    const wag = o.reduced ? 0 : Math.sin(t * (hooked ? 22 : 8) + f.phase) * (hooked ? 0.35 : 0.18);

    ctx.save();
    ctx.translate(f.x, f.y);
    if (f.state === 'flee') ctx.globalAlpha = 0.85;

    // Hint ring (idle) or assist glow on the fish he needs.
    if (f.state === 'swim' && f.label === next && (s.hint || s.assist)) {
      const pulse = o.reduced ? 0 : Math.sin(t * 6) * 5;
      ctx.beginPath();
      ctx.arc(0, 0, 70 + pulse, 0, Math.PI * 2);
      ctx.strokeStyle = '#fde047';
      ctx.lineWidth = 6;
      ctx.stroke();
      ctx.fillStyle = 'rgba(253, 224, 71, 0.18)';
      ctx.fill();
    }
    if (hooked && !f.good) {
      ctx.beginPath();
      ctx.arc(0, 0, 66, 0, Math.PI * 2);
      ctx.strokeStyle = '#fbbf24';
      ctx.lineWidth = 6;
      ctx.stroke();
    }

    ctx.save();
    ctx.scale(grow, grow);
    if (hooked) ctx.rotate(-Math.PI / 2 + wag);
    else ctx.scale(dir, 1);

    // Tail.
    ctx.save();
    ctx.translate(-50, 0);
    ctx.rotate(hooked ? 0 : wag);
    ctx.beginPath();
    ctx.moveTo(4, 0);
    ctx.lineTo(-34, -28);
    ctx.quadraticCurveTo(-24, 0, -34, 28);
    ctx.closePath();
    ctx.fillStyle = dark;
    ctx.fill();
    ctx.restore();

    // Top fin.
    ctx.beginPath();
    ctx.moveTo(-22, -30);
    ctx.quadraticCurveTo(0, -56, 22, -32);
    ctx.closePath();
    ctx.fillStyle = dark;
    ctx.fill();

    // Body.
    ctx.beginPath();
    ctx.ellipse(0, 0, 58, 37, 0, 0, Math.PI * 2);
    ctx.fillStyle = body;
    ctx.fill();
    ctx.lineWidth = 3;
    ctx.strokeStyle = dark;
    ctx.stroke();

    // Eye.
    ctx.beginPath();
    ctx.arc(40, -10, 8, 0, Math.PI * 2);
    ctx.fillStyle = '#ffffff';
    ctx.fill();
    ctx.beginPath();
    ctx.arc(42, -10, 4, 0, Math.PI * 2);
    ctx.fillStyle = '#0f172a';
    ctx.fill();
    // Smile.
    ctx.beginPath();
    ctx.arc(46, 8, 6, 0.2, Math.PI * 0.8);
    ctx.strokeStyle = dark;
    ctx.lineWidth = 2.5;
    ctx.stroke();
    ctx.restore();

    // The letter disc stays upright and never mirrored.
    ctx.scale(grow, grow);
    const dx = hooked ? 0 : -dir * 6;
    ctx.beginPath();
    ctx.arc(dx, 2, 30, 0, Math.PI * 2);
    ctx.fillStyle = '#ffffff';
    ctx.fill();
    ctx.lineWidth = 3;
    ctx.strokeStyle = dark;
    ctx.stroke();
    ctx.fillStyle = '#0f172a';
    ctx.font = `900 ${f.label.length > 1 ? 34 : 44}px ${o.font}`;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(f.label, dx, 4);
    ctx.restore();
  }

  function drawBoat(s: LagoonState, t: number, o: PaintOptions) {
    const bob = o.reduced ? 0 : Math.sin(t * 2.2) * 3;
    const tipX = s.boatX;
    const tipY = SURFACE - 70 + bob;
    const hx = s.hook.x;
    const hy = s.hook.phase === 'idle' ? HOOK_REST + bob : s.hook.y;

    // Fishing line and hook (drawn first so the boat sits in front of the line).
    ctx.beginPath();
    ctx.moveTo(tipX, tipY);
    ctx.lineTo(hx, hy);
    ctx.strokeStyle = 'rgba(255, 255, 255, 0.85)';
    ctx.lineWidth = 2;
    ctx.stroke();
    ctx.beginPath();
    ctx.arc(hx + 7, hy, 7, 0, Math.PI);
    ctx.strokeStyle = '#e2e8f0';
    ctx.lineWidth = 4;
    ctx.stroke();
    ctx.beginPath();
    ctx.arc(hx, hy - 10, 5, 0, Math.PI * 2);
    ctx.fillStyle = '#fbbf24';
    ctx.fill();

    const cx = s.boatX - 30;
    const top = SURFACE - 22 + bob;
    // Child in the boat (emoji) and the rod.
    ctx.font = `40px ${o.font}`;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText('🧒', cx - 8, top - 22);
    ctx.beginPath();
    ctx.moveTo(cx + 6, top - 10);
    ctx.lineTo(tipX, tipY);
    ctx.strokeStyle = '#78350f';
    ctx.lineWidth = 5;
    ctx.lineCap = 'round';
    ctx.stroke();
    // Hull.
    ctx.beginPath();
    ctx.moveTo(cx - 62, top);
    ctx.lineTo(cx + 62, top);
    ctx.lineTo(cx + 44, top + 32);
    ctx.lineTo(cx - 44, top + 32);
    ctx.closePath();
    ctx.fillStyle = '#f97316';
    ctx.fill();
    ctx.lineWidth = 3;
    ctx.strokeStyle = '#9a3412';
    ctx.stroke();
    ctx.fillStyle = '#ffffff';
    ctx.fillRect(cx - 56, top + 8, 112, 6);
  }

  return function paint(s: LagoonState, o: PaintOptions) {
    const t = s.time;
    const still = o.reduced ? 0 : 1;
    ctx.clearRect(0, 0, W, H);

    // Sky, sun and two slow clouds.
    ctx.fillStyle = sky;
    ctx.fillRect(0, 0, W, SURFACE + 10);
    ctx.beginPath();
    ctx.arc(752, 48, 30, 0, Math.PI * 2);
    ctx.fillStyle = '#fde047';
    ctx.fill();
    ctx.fillStyle = 'rgba(255, 255, 255, 0.9)';
    for (let i = 0; i < 2; i++) {
      const cx = ((i * 430 + t * 8 * still) % (W + 200)) - 100;
      const cy = 150 - i * 16;
      ctx.beginPath();
      ctx.ellipse(cx, cy, 44, 14, 0, 0, Math.PI * 2);
      ctx.ellipse(cx + 26, cy - 8, 26, 14, 0, 0, Math.PI * 2);
      ctx.fill();
    }

    // Water body with a moving wavy top.
    ctx.beginPath();
    wavePath(t, 4, 60, 1.3 * still, SURFACE);
    ctx.lineTo(W, H);
    ctx.lineTo(0, H);
    ctx.closePath();
    ctx.fillStyle = water;
    ctx.fill();

    // Soft light rays.
    ctx.fillStyle = 'rgba(255, 255, 255, 0.05)';
    for (let i = 0; i < 3; i++) {
      const x = 150 + i * 240 + Math.sin(t * 0.4 + i) * 20 * still;
      ctx.beginPath();
      ctx.moveTo(x - 30, SURFACE);
      ctx.lineTo(x + 30, SURFACE);
      ctx.lineTo(x + 90, H);
      ctx.lineTo(x - 10, H);
      ctx.closePath();
      ctx.fill();
    }

    // Sand and pebbles.
    ctx.beginPath();
    ctx.moveTo(0, H);
    for (let x = 0; x <= W; x += 40) ctx.lineTo(x, SAND_TOP + Math.sin(x / 70) * 5);
    ctx.lineTo(W, H);
    ctx.closePath();
    ctx.fillStyle = sand;
    ctx.fill();
    ctx.fillStyle = '#a8a29e';
    for (const p of PEBBLES) {
      ctx.beginPath();
      ctx.ellipse(p.x, H - 10, p.r * 1.4, p.r, 0, 0, Math.PI * 2);
      ctx.fill();
    }

    // Seaweed.
    ctx.lineCap = 'round';
    ctx.lineWidth = 10;
    for (let i = 0; i < SEAWEED.length; i++) {
      const w = SEAWEED[i];
      const sway = Math.sin(t * 1.2 + i) * 16 * still;
      ctx.beginPath();
      ctx.moveTo(w.x, H - 6);
      ctx.quadraticCurveTo(w.x - sway, H - w.h / 2, w.x + sway, H - w.h);
      ctx.strokeStyle = w.c;
      ctx.stroke();
    }

    // Bubbles.
    ctx.lineWidth = 2;
    ctx.strokeStyle = 'rgba(255, 255, 255, 0.6)';
    for (const b of s.bubbles) {
      if (!b.active) continue;
      ctx.beginPath();
      ctx.arc(b.x, b.y, b.r, 0, Math.PI * 2);
      ctx.stroke();
    }

    // Keyboard aim: where Space drops the hook.
    if (o.keyboard && s.hook.phase === 'idle' && s.wordActive) {
      ctx.save();
      ctx.setLineDash([10, 10]);
      ctx.beginPath();
      ctx.moveTo(s.boatX, SURFACE + 8);
      ctx.lineTo(s.boatX, MAX_DEPTH);
      ctx.strokeStyle = 'rgba(253, 224, 71, 0.75)';
      ctx.lineWidth = 4;
      ctx.stroke();
      ctx.restore();
    }

    // Fish (the hooked one last so it is on top).
    const next = needed(s);
    let hooked: Fish | null = null;
    for (const f of s.fish) {
      if (!f.active) continue;
      if (f.state === 'hooked') { hooked = f; continue; }
      drawFish(f, t, next, s, o);
    }

    drawBoat(s, t, o);
    if (hooked) drawFish(hooked, t, next, s, o);

    // Front wave line and splash ripples.
    ctx.beginPath();
    wavePath(t, 5, 45, -1.7 * still, SURFACE + 3);
    ctx.strokeStyle = 'rgba(255, 255, 255, 0.55)';
    ctx.lineWidth = 4;
    ctx.stroke();
    ctx.lineWidth = 3;
    for (const r of s.ripples) {
      if (!r.active) continue;
      ctx.beginPath();
      ctx.ellipse(r.x, SURFACE + 4, 10 + r.t * 70, 4 + r.t * 10, 0, 0, Math.PI * 2);
      ctx.strokeStyle = `rgba(255, 255, 255, ${Math.max(0, 1 - r.t / 0.9)})`;
      ctx.stroke();
    }
  };
}
