// Canvas drawing for Day and Night (no React). The Earth's surface turns; the Sun and the night shadow stay put.
// Everything is placed with the same functions the game judges with (lib/games/daynight/model.ts).
import {
  PLACES, SUN_DIR, ZONES, placeAngle, placeById, shadeAt, sunAltitude, timeOfDay, TIME_LABEL, type Goal, type Place,
} from '@/lib/games/daynight/model';

const rad = (d: number) => (d * Math.PI) / 180;
const EMOJI_FONT = '"Apple Color Emoji","Segoe UI Emoji","Noto Color Emoji",sans-serif';

/** Where things are on the Earth canvas (CSS px). */
export interface EarthGeo { w: number; h: number; ex: number; ey: number; R: number; sunX: number; sunR: number }

export function earthGeo(w: number, h: number): EarthGeo {
  const sunR = Math.max(40, Math.min(h * 0.32, w * 0.2));
  const sunX = -sunR * 0.45;
  const R = Math.max(50, Math.min(h * 0.42, (w - (sunX + sunR) - 40) * 0.46));
  const ex = Math.min(w - R - 16, Math.max(sunX + sunR + R + 36, w * 0.56));
  return { w, h, ex, ey: h / 2, R, sunX, sunR };
}

/** Screen point (CSS px) of a place on the Earth canvas. */
export function placePoint(g: EarthGeo, place: Place, spin: number): { x: number; y: number } {
  const a = rad(placeAngle(place, spin));
  return { x: g.ex + Math.cos(a) * g.R * 0.68, y: g.ey + Math.sin(a) * g.R * 0.68 };
}

/** Make a canvas match its CSS size (device pixels capped at 2). Returns the context, scaled to CSS px. */
export function fitCanvas(c: HTMLCanvasElement): { ctx: CanvasRenderingContext2D; w: number; h: number } | null {
  const w = c.clientWidth;
  const h = c.clientHeight;
  if (!w || !h) return null;
  const dpr = Math.min(2, window.devicePixelRatio || 1);
  const pw = Math.round(w * dpr);
  const ph = Math.round(h * dpr);
  if (c.width !== pw || c.height !== ph) { c.width = pw; c.height = ph; }
  const ctx = c.getContext('2d');
  if (!ctx) return null;
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  return { ctx, w, h };
}

// Land on the turning surface: a blob under each place, plus a few islands (surface angle, distance, size).
const LAND: { a: number; d: number; rx: number; ry: number }[] = [
  ...PLACES.map(p => ({ a: p.at, d: 0.66, rx: 0.2, ry: 0.3 })),
  { a: 45, d: 0.38, rx: 0.16, ry: 0.11 }, { a: 140, d: 0.42, rx: 0.13, ry: 0.09 },
  { a: 225, d: 0.36, rx: 0.15, ry: 0.1 }, { a: 320, d: 0.45, rx: 0.12, ry: 0.08 },
];

export interface EarthScene {
  spin: number
  goals: Goal[]
  /** 0..1 how full the "hold it there" ring is. */
  hold: number
  /** Show the target zone (help after a while). */
  hint: boolean
  time: number
  font: string
}

export function drawEarth(ctx: CanvasRenderingContext2D, g: EarthGeo, s: EarthScene) {
  const { ex, ey, R } = g;
  ctx.clearRect(0, 0, g.w, g.h);

  // Sunlight streaming to the right, then the Sun itself (fixed on the left).
  const beam = ctx.createLinearGradient(g.sunX, 0, ex + R, 0);
  beam.addColorStop(0, 'rgba(253,224,71,0.22)');
  beam.addColorStop(1, 'rgba(253,224,71,0)');
  ctx.fillStyle = beam;
  ctx.fillRect(0, ey - R * 1.05, ex, R * 2.1);
  ctx.save();
  ctx.strokeStyle = 'rgba(253,224,71,0.35)';
  ctx.lineWidth = 4;
  ctx.lineCap = 'round';
  for (let i = -2; i <= 2; i++) {
    const y = ey + i * R * 0.42;
    const x0 = g.sunX + g.sunR + 14;
    ctx.setLineDash([18, 16]);
    ctx.lineDashOffset = -s.time * 40;
    ctx.beginPath(); ctx.moveTo(x0, y); ctx.lineTo(ex - R * Math.sqrt(Math.max(0, 1 - (i * 0.42) ** 2)) - 10, y); ctx.stroke();
  }
  ctx.restore();
  const sun = ctx.createRadialGradient(g.sunX, ey, g.sunR * 0.1, g.sunX, ey, g.sunR);
  sun.addColorStop(0, '#fffbe0');
  sun.addColorStop(0.55, '#fcd34d');
  sun.addColorStop(1, '#f97316');
  ctx.fillStyle = 'rgba(251,191,36,0.2)';
  ctx.beginPath(); ctx.arc(g.sunX, ey, g.sunR * 1.15, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = sun;
  ctx.beginPath(); ctx.arc(g.sunX, ey, g.sunR, 0, Math.PI * 2); ctx.fill();

  // The hint: where the place has to go (a glowing dashed arc just outside the Earth).
  if (s.hint) {
    ctx.save();
    ctx.lineWidth = Math.max(10, R * 0.07);
    ctx.lineCap = 'round';
    ctx.setLineDash([R * 0.08, R * 0.06]);
    ctx.lineDashOffset = -s.time * 30;
    ctx.strokeStyle = `rgba(253,224,71,${0.55 + 0.35 * Math.sin(s.time * 5)})`;
    for (const goal of s.goals) {
      for (const z of ZONES[goal.target]) {
        ctx.beginPath();
        ctx.arc(ex, ey, R * 1.13, rad(SUN_DIR + z.from), rad(SUN_DIR + z.to));
        ctx.stroke();
      }
    }
    ctx.restore();
  }

  // The Earth: ocean, then the turning land and places.
  const ocean = ctx.createRadialGradient(ex - R * 0.3, ey - R * 0.3, R * 0.1, ex, ey, R);
  ocean.addColorStop(0, '#60a5fa');
  ocean.addColorStop(1, '#1d4ed8');
  ctx.fillStyle = ocean;
  ctx.beginPath(); ctx.arc(ex, ey, R, 0, Math.PI * 2); ctx.fill();
  ctx.save();
  ctx.beginPath(); ctx.arc(ex, ey, R, 0, Math.PI * 2); ctx.clip();
  ctx.fillStyle = '#22c55e';
  for (const l of LAND) {
    const a = rad(l.a + s.spin);
    ctx.beginPath();
    ctx.ellipse(ex + Math.cos(a) * R * l.d, ey + Math.sin(a) * R * l.d, R * l.rx, R * l.ry, a, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.fillStyle = '#f8fafc';
  ctx.beginPath(); ctx.arc(ex, ey, R * 0.12, 0, Math.PI * 2); ctx.fill();

  const targets = new Set(s.goals.map(gl => gl.place));
  for (const p of PLACES) {
    const pt = placePoint(g, p, s.spin);
    const big = targets.has(p.id);
    const r = R * (big ? 0.17 : 0.12);
    ctx.fillStyle = big ? 'rgba(255,255,255,0.95)' : 'rgba(255,255,255,0.7)';
    ctx.beginPath(); ctx.arc(pt.x, pt.y, r, 0, Math.PI * 2); ctx.fill();
    ctx.font = `${Math.round(r * 1.25)}px ${EMOJI_FONT}`;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(p.emoji, pt.x, pt.y + r * 0.08);
  }

  // The night shadow: fixed, on the half facing away from the Sun, with a soft edge.
  const sx = Math.cos(rad(SUN_DIR));
  const sy = Math.sin(rad(SUN_DIR));
  const shadow = ctx.createLinearGradient(ex + sx * R, ey + sy * R, ex - sx * R, ey - sy * R);
  for (let k = 0; k <= 20; k++) {
    const t = k / 20;
    shadow.addColorStop(t, `rgba(2,6,23,${shadeAt(1 - 2 * t).toFixed(3)})`);
  }
  ctx.fillStyle = shadow;
  ctx.fillRect(ex - R, ey - R, R * 2, R * 2);
  ctx.restore();

  // Atmosphere rim, then the target rings and the "hold it there" ring on top of the shadow.
  ctx.strokeStyle = 'rgba(147,197,253,0.6)';
  ctx.lineWidth = 3;
  ctx.beginPath(); ctx.arc(ex, ey, R + 2, 0, Math.PI * 2); ctx.stroke();
  for (const goal of s.goals) {
    const pt = placePoint(g, placeById(goal.place), s.spin);
    const r = R * 0.2;
    ctx.lineWidth = Math.max(4, R * 0.025);
    ctx.strokeStyle = '#fde047';
    ctx.beginPath(); ctx.arc(pt.x, pt.y, r, 0, Math.PI * 2); ctx.stroke();
    if (s.hold > 0) {
      ctx.lineWidth = Math.max(7, R * 0.045);
      ctx.strokeStyle = '#34d399';
      ctx.lineCap = 'round';
      ctx.beginPath(); ctx.arc(pt.x, pt.y, r, -Math.PI / 2, -Math.PI / 2 + s.hold * Math.PI * 2); ctx.stroke();
    }
  }

  // Fixed labels: day on the Sun's side, night on the other.
  const fs = Math.max(18, Math.round(R * 0.13));
  ctx.font = `900 ${fs}px ${s.font}`;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'alphabetic';
  ctx.fillStyle = '#fde68a';
  ctx.fillText('DAY', ex + sx * R * 0.55, Math.max(fs + 4, ey - R - 12));
  ctx.fillStyle = '#c7d2fe';
  ctx.fillText('NIGHT', ex - sx * R * 0.55, Math.max(fs + 4, ey - R - 12));
}

// ---------- the window view ----------

type RGB = [number, number, number];
const hex = (h: string): RGB => [1, 3, 5].map(i => parseInt(h.slice(i, i + 2), 16)) as RGB;
const mix = (a: RGB, b: RGB, t: number): RGB => a.map((v, i) => Math.round(v + (b[i] - v) * t)) as RGB;
const css = (c: RGB, alpha = 1) => `rgba(${c[0]},${c[1]},${c[2]},${alpha})`;

/** Sky colours (top, bottom) by the Sun's altitude in degrees. */
const SKY: [number, string, string][] = [
  [-90, '#020617', '#1e1b4b'],
  [-14, '#020617', '#1e1b4b'],
  [-3, '#312e81', '#fb923c'],
  [7, '#f59e0b', '#fde68a'],
  [25, '#0ea5e9', '#bae6fd'],
  [90, '#0284c7', '#7dd3fc'],
];
function sky(alt: number): [RGB, RGB] {
  for (let i = 1; i < SKY.length; i++) {
    const [a1, t1, b1] = SKY[i];
    const [a0, t0, b0] = SKY[i - 1];
    if (alt <= a1) {
      const t = (alt - a0) / (a1 - a0 || 1);
      return [mix(hex(t0), hex(t1), t), mix(hex(b0), hex(b1), t)];
    }
  }
  return [hex(SKY[SKY.length - 1][1]), hex(SKY[SKY.length - 1][2])];
}

const WINDOW_STARS = [[0.12, 0.15], [0.3, 0.3], [0.5, 0.12], [0.62, 0.36], [0.85, 0.18], [0.2, 0.48], [0.9, 0.44], [0.42, 0.5]];

/** What a place sees right now: the sky, the Sun (low and orange, or high), or the Moon and stars. */
export function drawWindow(ctx: CanvasRenderingContext2D, w: number, h: number, place: Place, off: number, font: string) {
  const alt = sunAltitude(off);
  const horizon = h * 0.74;
  const [top, bottom] = sky(alt);
  const g = ctx.createLinearGradient(0, 0, 0, horizon);
  g.addColorStop(0, css(top));
  g.addColorStop(1, css(bottom));
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, w, h);

  const starAlpha = Math.min(1, Math.max(0, (-alt - 2) / 10));
  if (starAlpha > 0) {
    ctx.fillStyle = `rgba(255,255,255,${starAlpha})`;
    for (const [x, y] of WINDOW_STARS) { ctx.beginPath(); ctx.arc(x * w, y * horizon, Math.max(1.5, w * 0.006), 0, Math.PI * 2); ctx.fill(); }
    // The Moon.
    const mx = w * 0.74;
    const my = h * 0.24;
    const mr = Math.min(w, h) * 0.1;
    ctx.fillStyle = `rgba(254,249,195,${starAlpha})`;
    ctx.beginPath(); ctx.arc(mx, my, mr, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = css(top, starAlpha);
    ctx.beginPath(); ctx.arc(mx + mr * 0.45, my - mr * 0.2, mr * 0.85, 0, Math.PI * 2); ctx.fill();
  }

  // The Sun: rises on the left in the morning, high at lunchtime, sets on the right.
  if (alt > -10) {
    const sx = w / 2 - (Math.max(-100, Math.min(100, off)) / 90) * (w * 0.4);
    const sy = horizon - Math.sin(rad(Math.max(-10, alt))) * (horizon - h * 0.16);
    const sr = Math.min(w, h) * 0.11;
    const low = Math.max(0, Math.min(1, 1 - alt / 25));
    ctx.fillStyle = css(mix(hex('#fde047'), hex('#f97316'), low), 0.3);
    ctx.beginPath(); ctx.arc(sx, sy, sr * 1.6, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = css(mix(hex('#fef08a'), hex('#fb923c'), low));
    ctx.beginPath(); ctx.arc(sx, sy, sr, 0, Math.PI * 2); ctx.fill();
  }

  // The ground (darker at night) and the place itself, with its lights on after dark.
  const light = Math.max(0.25, Math.min(1, (alt + 12) / 30));
  ctx.fillStyle = css(mix(hex('#052e16'), hex('#4ade80'), light));
  ctx.beginPath();
  ctx.moveTo(0, horizon);
  ctx.quadraticCurveTo(w * 0.5, horizon - h * 0.06, w, horizon);
  ctx.lineTo(w, h); ctx.lineTo(0, h); ctx.closePath(); ctx.fill();
  const es = Math.round(h * 0.3);
  if (alt < -4) {
    ctx.fillStyle = 'rgba(253,224,71,0.35)';
    ctx.beginPath(); ctx.arc(w / 2, horizon - es * 0.25, es * 0.7, 0, Math.PI * 2); ctx.fill();
  }
  ctx.font = `${es}px ${EMOJI_FONT}`;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(place.emoji, w / 2, horizon - es * 0.2);

  // What time it is there, in words.
  const label = TIME_LABEL[timeOfDay(off)];
  const fs = Math.max(16, Math.round(h * 0.11));
  ctx.font = `900 ${fs}px ${font}`;
  ctx.textAlign = 'left';
  ctx.textBaseline = 'middle';
  const tw = ctx.measureText(label).width;
  ctx.fillStyle = 'rgba(15,23,42,0.7)';
  ctx.beginPath(); ctx.roundRect(8, 8, tw + 20, fs + 14, 12); ctx.fill();
  ctx.fillStyle = '#fff';
  ctx.fillText(label, 18, 8 + (fs + 14) / 2);
}
