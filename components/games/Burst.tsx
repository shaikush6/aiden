'use client';

// One shared sparkle layer for every game: a single canvas over the screen, at most 120 particles,
// animating only while particles are alive (no idle frames).
import { forwardRef, useCallback, useEffect, useImperativeHandle, useRef } from 'react';

export interface BurstHandle { burst(x: number, y: number, color?: string): void }

interface P { x: number; y: number; vx: number; vy: number; life: number; color: string; size: number }

const COLORS = ['#fde047', '#f472b6', '#34d399', '#60a5fa', '#fb923c', '#a78bfa'];
const MAX = 120;

const Burst = forwardRef<BurstHandle, { disabled?: boolean }>(function Burst({ disabled }, ref) {
  const canvas = useRef<HTMLCanvasElement | null>(null);
  const parts = useRef<P[]>([]);
  const raf = useRef(0);

  const frame = useCallback(() => {
    const c = canvas.current;
    const ctx = c?.getContext('2d');
    if (!c || !ctx) return;
    const dpr = Math.min(2, window.devicePixelRatio || 1);
    if (c.width !== window.innerWidth * dpr) { c.width = window.innerWidth * dpr; c.height = window.innerHeight * dpr; }
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.clearRect(0, 0, window.innerWidth, window.innerHeight);
    parts.current = parts.current.filter(p => p.life > 0);
    for (const p of parts.current) {
      p.x += p.vx; p.y += p.vy; p.vy += 0.25; p.life -= 0.025;
      ctx.globalAlpha = Math.max(0, p.life);
      ctx.fillStyle = p.color;
      ctx.beginPath();
      ctx.arc(p.x, p.y, p.size, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.globalAlpha = 1;
    raf.current = parts.current.length ? requestAnimationFrame(frame) : 0;
  }, []);

  useImperativeHandle(ref, () => ({
    burst(x, y, color) {
      if (disabled) return;
      for (let i = 0; i < 14 && parts.current.length < MAX; i++) {
        const a = (Math.PI * 2 * i) / 14 + Math.random() * 0.4;
        const speed = 3 + Math.random() * 4;
        parts.current.push({ x, y, vx: Math.cos(a) * speed, vy: Math.sin(a) * speed - 2, life: 1, color: color ?? COLORS[i % COLORS.length], size: 3 + Math.random() * 4 });
      }
      if (!raf.current) raf.current = requestAnimationFrame(frame);
    },
  }), [disabled, frame]);

  useEffect(() => () => { cancelAnimationFrame(raf.current); parts.current = []; }, []);

  return <canvas ref={canvas} className="pointer-events-none fixed inset-0 w-full h-full z-[80]" aria-hidden />;
});

export default Burst;
