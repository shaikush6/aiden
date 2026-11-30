'use client';

// Shared building blocks for the 🎮 GAMES tab. Every hook cleans up after itself (timers, frames,
// listeners), so leaving a game mid-round never leaves anything running.
import { useCallback, useEffect, useMemo, useRef, useState, type PointerEvent as ReactPointerEvent } from 'react';

/** after(ms, fn): a timeout that is cleared automatically when the component unmounts. */
export function useTimers() {
  const ids = useRef(new Set<ReturnType<typeof setTimeout>>());
  useEffect(() => {
    const set = ids.current;
    return () => { set.forEach(clearTimeout); set.clear(); };
  }, []);
  const after = useCallback((ms: number, fn: () => void) => {
    const id = setTimeout(() => { ids.current.delete(id); fn(); }, ms);
    ids.current.add(id);
    return id;
  }, []);
  const cancel = useCallback((id: ReturnType<typeof setTimeout>) => { clearTimeout(id); ids.current.delete(id); }, []);
  const cancelAll = useCallback(() => { ids.current.forEach(clearTimeout); ids.current.clear(); }, []);
  // One stable object, so a game can list `timers` as an effect dependency without re-running it every render.
  return useMemo(() => ({ after, cancel, cancelAll }), [after, cancel, cancelAll]);
}

/**
 * The game loop: calls step(dt) once per frame with dt in seconds (clamped to 50 ms so a hiccup never
 * teleports anything). Stops while paused and on unmount. Keep per-frame state in refs, not React state.
 */
export function useGameLoop(step: (dt: number) => void, paused: boolean) {
  const stepRef = useRef(step);
  useEffect(() => { stepRef.current = step; });
  useEffect(() => {
    if (paused) return;
    let raf = 0;
    let last = performance.now();
    const tick = (now: number) => {
      const dt = Math.min(0.05, Math.max(0, (now - last) / 1000));
      last = now;
      stepRef.current(dt);
      raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, [paused]);
}

/**
 * Keyboard: map of key (KeyboardEvent.key, e.g. 'ArrowLeft', ' ', 'Enter', '1') to a handler.
 * Listeners are added while `enabled` and removed on unmount. Typing in an input is ignored.
 */
export function useKeys(map: Record<string, (e: KeyboardEvent) => void>, enabled = true) {
  const mapRef = useRef(map);
  useEffect(() => { mapRef.current = map; });
  useEffect(() => {
    if (!enabled) return;
    const onKey = (e: KeyboardEvent) => {
      const t = e.target as HTMLElement | null;
      if (t && (t.tagName === 'INPUT' || t.tagName === 'TEXTAREA' || t.isContentEditable)) return;
      const fn = mapRef.current[e.key] ?? mapRef.current[e.key.toLowerCase()];
      if (fn) { e.preventDefault(); fn(e); }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [enabled]);
}

/** Keys currently held down (for action games), cleared on blur so nothing gets "stuck". */
export function useHeldKeys(enabled = true) {
  const held = useRef(new Set<string>());
  useEffect(() => {
    if (!enabled) return;
    const set = held.current;
    const down = (e: KeyboardEvent) => { set.add(e.key); if (e.key.startsWith('Arrow') || e.key === ' ') e.preventDefault(); };
    const up = (e: KeyboardEvent) => { set.delete(e.key); };
    const clear = () => set.clear();
    window.addEventListener('keydown', down);
    window.addEventListener('keyup', up);
    window.addEventListener('blur', clear);
    return () => { window.removeEventListener('keydown', down); window.removeEventListener('keyup', up); window.removeEventListener('blur', clear); set.clear(); };
  }, [enabled]);
  return held;
}

/** The size of an element (the stage), kept up to date with a ResizeObserver. */
export function useStageSize<T extends HTMLElement>() {
  const ref = useRef<T | null>(null);
  const [size, setSize] = useState({ width: 0, height: 0 });
  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    const ro = new ResizeObserver(entries => {
      const r = entries[0]?.contentRect;
      if (r) setSize({ width: Math.round(r.width), height: Math.round(r.height) });
    });
    ro.observe(el);
    return () => ro.disconnect();
  }, []);
  return { ref, ...size };
}

/** Fit a logical width × height box (e.g. 800 × 500) into the stage, letterboxed. */
export function fitScale(stageW: number, stageH: number, logicalW: number, logicalH: number): number {
  if (!stageW || !stageH) return 1;
  return Math.min(stageW / logicalW, stageH / logicalH);
}

/** True when the device asks for less motion. */
export function useReducedMotion(): boolean {
  const [reduced, setReduced] = useState(false);
  useEffect(() => {
    const mq = window.matchMedia('(prefers-reduced-motion: reduce)');
    const update = () => setReduced(mq.matches);
    update();
    mq.addEventListener('change', update);
    return () => mq.removeEventListener('change', update);
  }, []);
  return reduced;
}

/** True after `ms` with no call to poke(): use it to pulse a hint on the next useful thing. */
export function useIdleHint(ms = 6000, paused = false) {
  const [idle, setIdle] = useState(false);
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const poke = useCallback(() => {
    setIdle(false);
    if (timer.current) clearTimeout(timer.current);
    timer.current = setTimeout(() => setIdle(true), ms);
  }, [ms]);
  useEffect(() => {
    if (timer.current) clearTimeout(timer.current);
    if (!paused) timer.current = setTimeout(() => setIdle(true), ms);
    return () => { if (timer.current) clearTimeout(timer.current); };
  }, [paused, ms]);
  return { idle, poke };
}

/**
 * Drag with the pointer (mouse, trackpad or finger), using pointer capture. The dragged thing should be
 * drawn 40 px above the pointer (DRAG_LIFT) so a finger never hides it. Games must also allow tap-tap
 * (tap the item, then tap the place); this hook only handles the drag half.
 */
export const DRAG_LIFT = 40;

export interface DragState { id: string; x: number; y: number; startX: number; startY: number; moved: boolean }

export function useDrag(onDrop: (id: string, x: number, y: number, moved: boolean) => void) {
  const [drag, setDrag] = useState<DragState | null>(null);
  const dragRef = useRef<DragState | null>(null);
  const onDropRef = useRef(onDrop);
  useEffect(() => { onDropRef.current = onDrop; });

  const start = useCallback((id: string) => (e: ReactPointerEvent<Element>) => {
    (e.currentTarget as Element).setPointerCapture?.(e.pointerId);
    const d = { id, x: e.clientX, y: e.clientY, startX: e.clientX, startY: e.clientY, moved: false };
    dragRef.current = d;
    setDrag(d);
  }, []);

  const move = useCallback((e: ReactPointerEvent<Element>) => {
    const d = dragRef.current;
    if (!d) return;
    const moved = d.moved || Math.hypot(e.clientX - d.startX, e.clientY - d.startY) > 10;
    const next = { ...d, x: e.clientX, y: e.clientY, moved };
    dragRef.current = next;
    setDrag(next);
  }, []);

  const end = useCallback((e: ReactPointerEvent<Element>) => {
    const d = dragRef.current;
    dragRef.current = null;
    setDrag(null);
    if (d) onDropRef.current(d.id, e.clientX, e.clientY - DRAG_LIFT, d.moved);
  }, []);

  const cancel = useCallback(() => { dragRef.current = null; setDrag(null); }, []);

  /** Spread on the draggable element: onPointerDown={handlers(id).onPointerDown} etc. */
  const handlers = useCallback((id: string) => ({
    onPointerDown: start(id),
    onPointerMove: move,
    onPointerUp: end,
    onPointerCancel: cancel,
  }), [start, move, end, cancel]);

  return { drag, handlers };
}

/** The element under a point, among a list of candidate elements (for snapping a drop to the nearest slot). */
export function nearestSlot<T extends { el: HTMLElement | null }>(slots: T[], x: number, y: number, maxDist = 90): T | null {
  let best: T | null = null;
  let bestD = maxDist;
  for (const s of slots) {
    if (!s.el) continue;
    const r = s.el.getBoundingClientRect();
    const cx = Math.max(r.left, Math.min(x, r.right));
    const cy = Math.max(r.top, Math.min(y, r.bottom));
    const d = Math.hypot(x - cx, y - cy);
    if (d < bestD) { bestD = d; best = s; }
  }
  return best;
}

/** A stable random number generator for a round (so a round can be replayed or tested). */
export function seededRandom(seed: number): () => number {
  let s = seed >>> 0 || 1;
  return () => {
    s = (s * 1664525 + 1013904223) >>> 0;
    return s / 2 ** 32;
  };
}
