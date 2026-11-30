'use client';

// Timeouts that freeze while the game is paused and are all cleared on unmount.
import { useCallback, useEffect, useMemo, useRef } from 'react';

interface Item { fn: () => void; remaining: number; start: number; id: ReturnType<typeof setTimeout> | null }

export function usePausableTimers(paused: boolean) {
  const items = useRef(new Map<number, Item>());
  const pausedRef = useRef(paused);
  const seq = useRef(0);

  const arm = useCallback((key: number, it: Item) => {
    it.start = performance.now();
    it.id = setTimeout(() => { items.current.delete(key); it.fn(); }, it.remaining);
  }, []);

  useEffect(() => {
    pausedRef.current = paused;
    const now = performance.now();
    items.current.forEach((it, key) => {
      if (paused && it.id) {
        clearTimeout(it.id);
        it.id = null;
        it.remaining = Math.max(0, it.remaining - (now - it.start));
      } else if (!paused && !it.id) arm(key, it);
    });
  }, [paused, arm]);

  useEffect(() => {
    const map = items.current;
    return () => { map.forEach(it => { if (it.id) clearTimeout(it.id); }); map.clear(); };
  }, []);

  const after = useCallback((ms: number, fn: () => void) => {
    const key = ++seq.current;
    const it: Item = { fn, remaining: ms, start: 0, id: null };
    items.current.set(key, it);
    if (!pausedRef.current) arm(key, it);
    return key;
  }, [arm]);

  const cancel = useCallback((key: number) => {
    const it = items.current.get(key);
    if (it?.id) clearTimeout(it.id);
    items.current.delete(key);
  }, []);

  /** A promise that resolves after ms of unpaused time (never, if the game unmounts first). */
  const wait = useCallback((ms: number) => new Promise<void>(resolve => { after(ms, resolve); }), [after]);

  return useMemo(() => ({ after, cancel, wait }), [after, cancel, wait]);
}
