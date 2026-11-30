'use client';

// The painted world behind the bridge: sky, sun, drifting clouds, hills, two grassy banks, the flowing
// river and the wooden dock where the logs wait. CSS only; the motion stops when reduced motion is asked for.
import { memo } from 'react';
import type { Frame } from '@/lib/games/bridge/layout';

const KEYFRAMES = `
@keyframes bb-wave { from { transform: translateX(0); } to { transform: translateX(-50%); } }
@keyframes bb-cloud { from { transform: translateX(-160px); } to { transform: translateX(1160px); } }
@keyframes bb-glint { 0%, 100% { opacity: 0.15; } 50% { opacity: 0.5; } }
`;

function Wave({ y, color, duration, height, reduced, opacity = 1 }: { y: number; color: string; duration: number; height: number; reduced: boolean; opacity?: number }) {
  // Two copies of one wave side by side; sliding by half its width loops seamlessly.
  const d = `M0 ${height / 2} ${Array.from({ length: 16 }, (_, i) => `Q ${i * 100 + 25} 0 ${i * 100 + 50} ${height / 2} T ${i * 100 + 100} ${height / 2}`).join(' ')} V ${height} H 0 Z`;
  return (
    <div className="absolute left-0 right-0 overflow-hidden pointer-events-none" style={{ top: y, height, opacity }}>
      <svg width={3200} height={height} viewBox={`0 0 1600 ${height}`} preserveAspectRatio="none" className="absolute left-0 top-0"
        style={{ width: 3200, animation: reduced ? undefined : `bb-wave ${duration}s linear infinite` }}>
        <path d={d} fill={color} />
        <path d={d} fill={color} transform="translate(1600 0)" />
      </svg>
    </div>
  );
}

function Bank({ side, frame, edge }: { side: 'left' | 'right'; frame: Frame; edge: number }) {
  const left = side === 'left' ? 0 : edge;
  const width = side === 'left' ? edge : frame.w - edge;
  const radius = side === 'left' ? '0 26px 18px 0' : '26px 0 0 18px';
  return (
    <div className="absolute pointer-events-none" style={{ left, width, top: frame.deckY, height: frame.riverBottom - frame.deckY + 6 }}>
      <div className="absolute inset-0" style={{ borderRadius: radius, background: 'linear-gradient(180deg, #a16207 0%, #854d0e 55%, #713f12 100%)', boxShadow: 'inset 0 -10px 0 rgba(0,0,0,0.15)' }} />
      {/* pebbles */}
      <div className="absolute inset-0 opacity-30" style={{ borderRadius: radius, backgroundImage: 'radial-gradient(circle at 20% 40%, #fde68a 0 4px, transparent 5px), radial-gradient(circle at 70% 70%, #fde68a 0 3px, transparent 4px), radial-gradient(circle at 45% 85%, #fef3c7 0 5px, transparent 6px)', backgroundSize: '90px 70px' }} />
      {/* grass lip */}
      <div className="absolute left-0 right-0 -top-2 h-6" style={{ borderRadius: side === 'left' ? '0 18px 10px 0' : '18px 0 0 10px', background: 'linear-gradient(180deg, #86efac, #22c55e)', boxShadow: '0 3px 0 #15803d' }} />
    </div>
  );
}

function SceneImpl({ frame, gapLeft, gapRight, reduced }: { frame: Frame; gapLeft: number; gapRight: number; reduced: boolean }) {
  const { w, h, deckY, riverBottom } = frame;
  return (
    <div className="absolute inset-0 overflow-hidden rounded-[2rem] pointer-events-none" aria-hidden>
      <style>{KEYFRAMES}</style>
      {/* sky */}
      <div className="absolute inset-0" style={{ background: 'linear-gradient(180deg, #38bdf8 0%, #7dd3fc 35%, #e0f2fe 100%)' }} />
      {/* sun */}
      <div className="absolute rounded-full" style={{ left: 40, top: 26, width: 86, height: 86, background: 'radial-gradient(circle, #fef9c3 0 45%, #fde047 46% 70%, rgba(253,224,71,0) 71%)', boxShadow: '0 0 60px 20px rgba(254,240,138,0.6)' }} />
      {/* clouds */}
      {[{ top: 30, size: 64, dur: 70, delay: -20 }, { top: 90, size: 48, dur: 95, delay: -60 }, { top: 16, size: 40, dur: 120, delay: -95 }].map((c, i) => (
        <span key={i} className="absolute left-0 leading-none" style={{ top: c.top, fontSize: c.size, opacity: 0.95, transform: reduced ? `translateX(${200 + i * 300}px)` : undefined, animation: reduced ? undefined : `bb-cloud ${c.dur}s linear ${c.delay}s infinite` }}>☁️</span>
      ))}
      {/* hills */}
      <div className="absolute rounded-[50%]" style={{ left: -w * 0.1, width: w * 0.65, top: deckY - 90, height: 220, background: 'linear-gradient(180deg, #86efac, #4ade80)' }} />
      <div className="absolute rounded-[50%]" style={{ left: w * 0.42, width: w * 0.75, top: deckY - 120, height: 260, background: 'linear-gradient(180deg, #bbf7d0, #4ade80)' }} />
      <span className="absolute leading-none" style={{ left: w * 0.08, top: deckY - 78, fontSize: 52 }}>🌳</span>
      <span className="absolute leading-none" style={{ left: w * 0.3, top: deckY - 96, fontSize: 44 }}>🌲</span>
      <span className="absolute leading-none" style={{ left: w * 0.6, top: deckY - 112, fontSize: 30 }}>🌼</span>

      {/* river */}
      <div className="absolute" style={{ left: gapLeft - 30, width: gapRight - gapLeft + 60, top: deckY + 10, height: riverBottom - deckY, background: 'linear-gradient(180deg, #38bdf8 0%, #0ea5e9 45%, #0369a1 100%)' }}>
        <div className="absolute inset-0 overflow-hidden">
          <Wave y={0} height={18} color="#7dd3fc" duration={5} reduced={reduced} />
          <Wave y={46} height={14} color="#38bdf8" duration={8} reduced={reduced} opacity={0.6} />
          <Wave y={96} height={12} color="#0284c7" duration={11} reduced={reduced} opacity={0.5} />
          {[0.2, 0.55, 0.8].map((fx, i) => (
            <div key={i} className="absolute h-1.5 rounded-full bg-white" style={{ left: `${fx * 100}%`, top: 30 + i * 32, width: 36, animation: reduced ? undefined : `bb-glint ${2.6 + i}s ease-in-out ${i * 0.7}s infinite`, opacity: 0.3 }} />
          ))}
        </div>
      </div>
      <Bank side="left" frame={frame} edge={gapLeft} />
      <Bank side="right" frame={frame} edge={gapRight} />
      {/* reeds at the water's edge */}
      <span className="absolute leading-none" style={{ left: gapLeft - 30, top: riverBottom - 48, fontSize: 40 }}>🌾</span>
      <span className="absolute leading-none" style={{ left: gapRight - 6, top: riverBottom - 44, fontSize: 36 }}>🌾</span>

      {/* the dock where the logs wait */}
      <div className="absolute left-0 right-0" style={{ top: riverBottom + 2, height: h - riverBottom - 2, background: 'repeating-linear-gradient(180deg, #e7b77d 0 38px, #c98d4f 38px 41px)', boxShadow: 'inset 0 8px 0 rgba(120,53,15,0.35)' }}>
        <div className="absolute inset-0 opacity-20" style={{ backgroundImage: 'repeating-linear-gradient(90deg, transparent 0 180px, #7c2d12 180px 182px)' }} />
      </div>
    </div>
  );
}

const Scene = memo(SceneImpl);
export default Scene;
