'use client';

// One painted log: a rounded bar in its length's colour, bark stripes, tree rings at the end, and its numeral.
import { LOG_COLORS } from '@/lib/games/bridge/logic';

export function LogArt({ len, width, height, notches = false, pinned = false }: {
  len: number; width: number; height: number; notches?: boolean; pinned?: boolean;
}) {
  const c = LOG_COLORS[len] ?? LOG_COLORS[1];
  const unit = width / len;
  const font = Math.round(Math.min(height * 0.78, 48));
  return (
    <div
      className="relative rounded-[14px] overflow-visible"
      style={{
        width, height,
        background: `linear-gradient(180deg, rgba(255,255,255,0.45) 0%, rgba(255,255,255,0) 30%, rgba(0,0,0,0) 62%, rgba(0,0,0,0.22) 100%), ${c.fill}`,
        boxShadow: `inset 0 -5px 0 ${c.edge}, 0 4px 0 rgba(0,0,0,0.18)`,
        border: `3px solid ${c.edge}`,
      }}
    >
      {/* bark stripes */}
      <div className="absolute inset-0 rounded-[11px] opacity-25 pointer-events-none"
        style={{ backgroundImage: `repeating-linear-gradient(100deg, transparent 0 14px, ${c.edge} 14px 16px, transparent 16px 31px)` }} />
      {/* unit notches */}
      {notches && Array.from({ length: len - 1 }, (_, i) => (
        <div key={i} className="absolute top-1 bottom-1.5 w-[3px] rounded-full pointer-events-none" style={{ left: unit * (i + 1) - 1.5, background: c.edge, opacity: 0.55 }} />
      ))}
      {/* tree rings at the right end */}
      {width >= 34 && (
        <div className="absolute top-1/2 -translate-y-1/2 rounded-full pointer-events-none"
          style={{ right: 3, width: Math.min(14, height * 0.3), height: height * 0.62, background: `radial-gradient(ellipse at center, ${c.fill} 0 25%, ${c.edge} 26% 34%, ${c.fill} 35% 55%, ${c.edge} 56% 66%, transparent 67%)`, opacity: 0.8 }} />
      )}
      {pinned && <span className="absolute -top-4 left-1/2 -translate-x-1/2 text-2xl leading-none pointer-events-none" aria-hidden>📌</span>}
      <span className="absolute inset-0 flex items-center justify-center font-black pointer-events-none leading-none"
        style={{ fontSize: font, color: c.ink, textShadow: c.ink === '#ffffff' ? '0 2px 0 rgba(0,0,0,0.35)' : '0 2px 0 rgba(255,255,255,0.6)' }}>
        {len}
      </span>
    </div>
  );
}
