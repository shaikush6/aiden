'use client';

// Planet Sorter drawings: the planets, the evidence each card shows (true relative size, moons, thermometer),
// and the guide band above the row (a solar-system map for distance, a start → end picture for the others).
import { useId } from 'react';
import type { Planet } from '@/lib/solar-data';
import { PLANETS } from '@/lib/solar-data';
import { heatShown, mapShown, moonDots, sizeShown, type Criterion } from '@/lib/games/sorter/logic';

/** Mars and Neptune get softer colours here (no red on screen; Neptune must not look like Earth). */
const COLOR: Record<string, string> = { mars: '#E8693F', neptune: '#4F6BED' };
const colorOf = (p: Planet) => COLOR[p.id] ?? p.color;

export const titleCase = (name: string) => name.charAt(0) + name.slice(1).toLowerCase();

/** How far Saturn's rings reach, in planet radii. */
export const RING = 1.35;

/** One planet, drawn as a shaded ball (Saturn with its rings, Jupiter with bands, Earth with land). */
export function PlanetArt({ planet, d }: { planet: Planet; d: number }) {
  const gid = useId().replace(/:/g, '');
  const c = colorOf(planet);
  const r = d / 2;
  // Saturn's rings reach 1.35 radii out, so its box is wider than tall (the card leaves room for it).
  const halfW = (planet.id === 'saturn' ? r * RING : r) + 3;
  const halfH = r + 3;
  return (
    <svg width={halfW * 2} height={halfH * 2} viewBox={`${-halfW} ${-halfH} ${halfW * 2} ${halfH * 2}`} aria-hidden style={{ overflow: 'visible', display: 'block' }}>
      <defs>
        <radialGradient id={`g${gid}`} cx="35%" cy="32%" r="75%">
          <stop offset="0%" stopColor={planet.glowColor} />
          <stop offset="55%" stopColor={c} />
          <stop offset="100%" stopColor="#0f172a" stopOpacity={0.85} />
        </radialGradient>
        <clipPath id={`c${gid}`}><circle r={r} /></clipPath>
      </defs>
      {planet.id === 'saturn' && (
        <ellipse rx={r * RING} ry={r * 0.36} fill="none" stroke="#FDE68A" strokeOpacity={0.55} strokeWidth={Math.max(2, r * 0.18)} />
      )}
      <circle r={r} fill={`url(#g${gid})`} />
      <g clipPath={`url(#c${gid})`} opacity={0.35}>
        {planet.id === 'jupiter' && [-0.5, -0.15, 0.25, 0.55].map(k => (
          <rect key={k} x={-r} y={k * r} width={d} height={r * 0.14} fill="#7c2d12" />
        ))}
        {planet.id === 'earth' && (
          <path d={`M ${-r * 0.5} ${-r * 0.4} q ${r * 0.4} ${-r * 0.3} ${r * 0.6} ${r * 0.1} q ${-r * 0.1} ${r * 0.5} ${-r * 0.5} ${r * 0.4} z`} fill="#22c55e" />
        )}
        {planet.id === 'mars' && <circle cx={r * 0.3} cy={r * 0.2} r={r * 0.2} fill="#7c2d12" />}
      </g>
      {planet.id === 'saturn' && (
        <path d={`M ${-r * RING} 0 A ${r * RING} ${r * 0.36} 0 0 0 ${r * RING} 0`} fill="none" stroke="#FDE68A" strokeOpacity={0.8} strokeWidth={Math.max(2, r * 0.18)} />
      )}
    </svg>
  );
}

/** A thermometer: the fill is the planet's warmth (log of kelvin), blue when cold, orange when hot. */
export function Thermometer({ fill, height }: { fill: number; height: number }) {
  const w = 34;
  const bulb = 17;
  const tubeTop = 4;
  const tubeBottom = height - bulb * 2 + 6;
  const level = tubeBottom - fill * (tubeBottom - tubeTop - 6);
  const hue = Math.round(205 - 175 * fill);
  const col = `hsl(${hue} 90% 60%)`;
  return (
    <svg width={w} height={height} viewBox={`0 0 ${w} ${height}`} aria-hidden style={{ display: 'block' }}>
      <rect x={w / 2 - 9} y={tubeTop} width={18} height={tubeBottom - tubeTop + 8} rx={9} fill="#e2e8f0" opacity={0.25} stroke="#fff" strokeOpacity={0.6} strokeWidth={2} />
      <rect x={w / 2 - 5} y={level} width={10} height={tubeBottom - level + 8} rx={5} fill={col} />
      <circle cx={w / 2} cy={height - bulb} r={bulb - 2} fill={col} stroke="#fff" strokeOpacity={0.6} strokeWidth={2} />
    </svg>
  );
}

/** Moons as dots around the planet (up to 12 drawn) and the exact count as a big number. */
export function MoonPlanet({ planet, d }: { planet: Planet; d: number }) {
  const dots = moonDots(planet.moons, d / 2);
  const box = d + 52;
  return (
    <div className="relative" style={{ width: box, height: box }}>
      <div className="absolute" style={{ left: 26, top: 26 }}><PlanetArt planet={planet} d={d} /></div>
      <svg className="absolute inset-0" width={box} height={box} viewBox={`${-box / 2} ${-box / 2} ${box} ${box}`} aria-hidden>
        {dots.map((m, i) => <circle key={i} cx={m.x} cy={m.y} r={6} fill="#f1f5f9" stroke="#94a3b8" strokeWidth={1.5} />)}
      </svg>
    </div>
  );
}

/** What a card shows for the rule being sorted: the evidence the answer comes from. */
export function Evidence({ planet, criterion, maxD, portrait }: { planet: Planet; criterion: Criterion; maxD: number; portrait: boolean }) {
  if (criterion === 'size') {
    const d = Math.max(16, Math.round(maxD * sizeShown(planet)));
    return <PlanetArt planet={planet} d={d} />;
  }
  if (criterion === 'moons') {
    return (
      <div className={`flex items-center ${portrait ? 'flex-row gap-3' : 'flex-col gap-1'}`}>
        <MoonPlanet planet={planet} d={56} />
        <span className="font-black text-[40px] leading-none text-white tabular-nums" aria-label={`${planet.moons} moons`}>{planet.moons}</span>
      </div>
    );
  }
  if (criterion === 'heat') {
    return (
      <div className="flex items-center gap-4">
        <PlanetArt planet={planet} d={64} />
        <Thermometer fill={heatShown(planet)} height={portrait ? Math.min(140, maxD + 10) : 170} />
      </div>
    );
  }
  return <PlanetArt planet={planet} d={72} />;
}

function Arrow({ vertical }: { vertical: boolean }) {
  return (
    <div className={`flex-1 flex items-center justify-center ${vertical ? 'flex-col h-full' : 'w-full'}`} aria-hidden>
      <div className={`${vertical ? 'w-2 flex-1' : 'h-2 flex-1'} rounded-full bg-white/30`} />
      <span className={`text-white/70 font-black text-[40px] leading-none ${vertical ? 'rotate-90' : ''}`}>➜</span>
    </div>
  );
}

function Dot({ d, moons = 0 }: { d: number; moons?: number }) {
  const ring = d / 2 + 10;
  const box = d + 34;
  return (
    <svg width={box} height={box} viewBox={`${-box / 2} ${-box / 2} ${box} ${box}`} aria-hidden>
      <circle r={d / 2} fill="#c4b5fd" />
      {Array.from({ length: moons }, (_, i) => {
        const a = (i / moons) * Math.PI * 2;
        return <circle key={i} cx={Math.cos(a) * ring} cy={Math.sin(a) * ring} r={4} fill="#f1f5f9" />;
      })}
    </svg>
  );
}

/** The picture of the task, readable without words: small ➜ big, 🔥 ➜ 🧊, no moons ➜ many moons. */
export function DirectionBand({ criterion, ascending, vertical }: { criterion: Criterion; ascending: boolean; vertical: boolean }) {
  let lo: React.ReactNode;
  let hi: React.ReactNode;
  if (criterion === 'size') { lo = <Dot d={18} />; hi = <Dot d={64} />; }
  else if (criterion === 'moons') { lo = <Dot d={30} />; hi = <Dot d={30} moons={8} />; }
  else { lo = <span className="text-[56px] leading-none">🧊</span>; hi = <span className="text-[56px] leading-none">🔥</span>; }
  const [a, b] = ascending ? [lo, hi] : [hi, lo];
  return (
    <div className={`w-full h-full flex items-center gap-4 rounded-[2rem] bg-white/5 border-4 border-white/10 ${vertical ? 'flex-col py-4' : 'flex-row px-6'}`}>
      <div className="shrink-0 flex items-center justify-center">{a}</div>
      <Arrow vertical={vertical} />
      <div className="shrink-0 flex items-center justify-center">{b}</div>
    </div>
  );
}

/**
 * The solar-system map: the Sun at the start end and all eight planets at their real distances (log scale),
 * the ones in this puzzle big and named. With the flipped order the Sun sits at the far end.
 */
export function SolarMap({ ids, sunAtStart, vertical, length, picked }: {
  ids: string[]; sunAtStart: boolean; vertical: boolean; length: number; picked: string | null;
}) {
  const sunR = 46;
  const margin = 70;
  const start = sunR + 30;
  const span = length - start - margin;
  const at = (p: Planet) => {
    const t = mapShown(p);
    return sunAtStart ? start + t * span : length - start - t * span;
  };
  const sunPos = sunAtStart ? 0 : length;
  return (
    <div className="relative w-full h-full rounded-[2rem] bg-white/5 border-4 border-white/10 overflow-hidden" aria-label="Map of the planets and the Sun">
      <div className="absolute rounded-full" style={{
        width: sunR * 2.4, height: sunR * 2.4,
        background: 'radial-gradient(circle, #fde68a 0%, #fbbf24 45%, #f59e0b 70%, transparent 72%)',
        ...(vertical ? { left: '50%', top: sunPos - sunR * 1.2, transform: 'translateX(-50%)' } : { top: '50%', left: sunPos - sunR * 1.2, transform: 'translateY(-50%)' }),
      }} aria-hidden />
      <div className="absolute bg-white/20" style={vertical ? { left: '50%', top: 0, bottom: 0, width: 3 } : { top: '50%', left: 0, right: 0, height: 3 }} aria-hidden />
      {PLANETS.map((p, i) => {
        const inPuzzle = ids.includes(p.id);
        const pos = at(p);
        const d = inPuzzle ? 34 : 12;
        const flipLabel = i % 2 === 1;
        const label = 'absolute left-1/2 -translate-x-1/2 font-black leading-none text-white whitespace-nowrap';
        return (
          <div key={p.id} className="absolute"
            style={vertical
              ? { top: pos, left: '50%', transform: 'translate(-50%, -50%)' }
              : { left: pos, top: '50%', transform: 'translate(-50%, -50%)' }}>
            <span className={`block rounded-full ${picked === p.id ? 'ring-4 ring-yellow-300' : ''}`}
              style={{ width: d, height: d, background: colorOf(p), opacity: inPuzzle ? 1 : 0.35, boxShadow: inPuzzle ? `0 0 14px ${p.glowColor}` : undefined }} />
            {inPuzzle && (
              <span className={`${label} ${vertical ? 'text-base bg-slate-900/70 rounded px-1' : 'text-lg'}`}
                style={!vertical && !flipLabel ? { bottom: '100%', marginBottom: 4 } : { top: '100%', marginTop: 4 }}>
                {titleCase(p.name)}
              </span>
            )}
          </div>
        );
      })}
    </div>
  );
}
