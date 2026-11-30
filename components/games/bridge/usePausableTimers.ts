'use client';

// Timeouts that freeze while the game is paused and resume with the time they had left.
// Everything pending is cleared on unmount.
import { useCallback, useEffect, useMemo, useRef } from 'react';

interface Job { fn: () => void; left: number; start: number; handle: ReturnType<typeof setTimeout> | null }

export function usePausableTimers(paused: boolean) {
  const jobs = useRef(new Map<number, Job>());
  const seq = useRef(0);
  const pausedRef = useRef(paused);

  const run = useCallback((id: number, job: Job) => {
    job.start = performance.now();
    job.handle = setTimeout(() => { jobs.current.delete(id); job.fn(); }, job.left);
  }, []);

  const after = useCallback((ms: number, fn: () => void) => {
    const id = ++seq.current;
    const job: Job = { fn, left: Math.max(0, ms), start: 0, handle: null };
    jobs.current.set(id, job);
    if (!pausedRef.current) run(id, job);
    return id;
  }, [run]);

  const cancelAll = useCallback(() => {
    jobs.current.forEach(j => { if (j.handle) clearTimeout(j.handle); });
    jobs.current.clear();
  }, []);

  useEffect(() => {
    pausedRef.current = paused;
    const now = performance.now();
    jobs.current.forEach((job, id) => {
      if (paused) {
        if (job.handle) { clearTimeout(job.handle); job.handle = null; job.left = Math.max(0, job.left - (now - job.start)); }
      } else if (!job.handle) run(id, job);
    });
  }, [paused, run]);

  useEffect(() => {
    const map = jobs.current;
    return () => { map.forEach(j => { if (j.handle) clearTimeout(j.handle); }); map.clear(); };
  }, []);

  return useMemo(() => ({ after, cancelAll }), [after, cancelAll]);
}
