'use client';

// Timeouts that stop while the game is paused and pick up where they left off, all cleared on unmount.
// (A mismatched pair must not flip back, and the peek must not end, behind the pause sheet.)
import { useCallback, useEffect, useMemo, useRef } from 'react';

interface Item { fn: () => void; remaining: number; start: number; handle: ReturnType<typeof setTimeout> | null }

export function usePausableTimers(paused: boolean) {
  const items = useRef(new Map<number, Item>());
  const pausedRef = useRef(paused);
  const nextId = useRef(1);

  const arm = useCallback((id: number) => {
    const it = items.current.get(id);
    if (!it || it.handle) return;
    it.start = performance.now();
    it.handle = setTimeout(() => { items.current.delete(id); it.fn(); }, it.remaining);
  }, []);

  useEffect(() => {
    pausedRef.current = paused;
    const map = items.current;
    if (paused) {
      map.forEach(it => {
        if (!it.handle) return;
        clearTimeout(it.handle);
        it.handle = null;
        it.remaining = Math.max(0, it.remaining - (performance.now() - it.start));
      });
    } else {
      map.forEach((_, id) => arm(id));
    }
  }, [paused, arm]);

  useEffect(() => {
    const map = items.current;
    return () => { map.forEach(it => { if (it.handle) clearTimeout(it.handle); }); map.clear(); };
  }, []);

  const after = useCallback((ms: number, fn: () => void) => {
    const id = nextId.current++;
    items.current.set(id, { fn, remaining: ms, start: 0, handle: null });
    if (!pausedRef.current) arm(id);
    return id;
  }, [arm]);

  const cancel = useCallback((id: number) => {
    const it = items.current.get(id);
    if (it?.handle) clearTimeout(it.handle);
    items.current.delete(id);
  }, []);

  return useMemo(() => ({ after, cancel }), [after, cancel]);
}
