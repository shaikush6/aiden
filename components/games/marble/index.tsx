'use client';

// ⛳ Marble Meadow: top-down mini-golf. Pull back anywhere and let go to roll the marble into the burrow,
// banking off logs, around ponds, off mushrooms and through number gates. Five holes a round; after
// many shots the burrow's magnet helps, so every hole ends and every round earns at least one star.
// The round itself lives in MarbleController (outside React); this component wires the canvas, the
// input and the small HUD under the meadow.
import { useEffect, useRef, useState, type PointerEvent as ReactPointerEvent } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import { H, W } from '@/lib/games/marble/physics';
import { pickHoles } from '@/lib/games/marble/round';
import type { Vec } from '@/lib/games/marble/types';
import type { GameProps } from '@/lib/games/types';
import { fitScale, seededRandom, useGameLoop, useHeldKeys, useKeys, useReducedMotion, useStageSize, useTimers } from '../hooks';
import { MarbleController, type Hud } from './controller';

export default function Game({ level, paused, api, onFinish }: GameProps) {
  const [holes] = useState(() => pickHoles(level, seededRandom(Math.floor(Math.random() * 1e9))));
  const [hud, setHud] = useState<Hud>({ idx: 0, strokes: 0, target: holes[0].target, canGo: false });
  const [banner, setBanner] = useState<{ id: number; text: string; sub: string } | null>(null);
  const { ref: stageRef, width, height } = useStageSize<HTMLDivElement>();
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const bgRef = useRef<HTMLCanvasElement | null>(null);
  const ctrlRef = useRef<MarbleController | null>(null);
  const viewRef = useRef({ scale: 1, font: 'sans-serif' });
  const held = useHeldKeys(!paused);
  const reduced = useReducedMotion();
  const reducedRef = useRef(reduced);
  const onFinishRef = useRef(onFinish);
  const { after } = useTimers();

  const scale = fitScale(width, height, W, H);
  const cssW = Math.floor(W * scale);
  const cssH = Math.floor(H * scale);

  useEffect(() => { reducedRef.current = reduced; onFinishRef.current = onFinish; });

  // One controller per round (the shell mounts a fresh game for every round).
  useEffect(() => {
    let bannerId = 0;
    const ctrl = new MarbleController({
      level,
      holes,
      api,
      onHud: setHud,
      onBanner: (text, sub, ms) => {
        const id = ++bannerId;
        setBanner({ id, text, sub });
        after(ms, () => setBanner(b => (b && b.id === id ? null : b)));
      },
      onFinish: r => onFinishRef.current(r),
      canvasRect: () => canvasRef.current?.getBoundingClientRect() ?? null,
      reduced: () => reducedRef.current,
    });
    ctrlRef.current = ctrl;
    viewRef.current.font = getComputedStyle(document.body).fontFamily || 'sans-serif';
    bgRef.current = document.createElement('canvas');
    ctrl.start();
    const canvas = canvasRef.current;
    return () => {
      ctrlRef.current = null;
      // Free canvas memory right away (iPad Safari holds on to it otherwise).
      for (const c of [canvas, bgRef.current]) if (c) { c.width = 0; c.height = 0; }
      bgRef.current = null;
    };
  }, [level, holes, api, after]);

  // Size the canvas for the stage, device pixels capped at 2.
  useEffect(() => {
    const c = canvasRef.current;
    if (!c || !cssW || !cssH) return;
    const dpr = Math.min(2, window.devicePixelRatio || 1);
    c.width = Math.round(cssW * dpr);
    c.height = Math.round(cssH * dpr);
    viewRef.current.scale = (cssW / W) * dpr;
    ctrlRef.current?.resized();
  }, [cssW, cssH]);

  // A pause drops any pull in progress.
  useEffect(() => { if (paused) ctrlRef.current?.pointerCancel(); }, [paused]);

  useGameLoop(dt => {
    const ctrl = ctrlRef.current;
    const canvas = canvasRef.current;
    if (!ctrl) return;
    const keys = held.current;
    ctrl.frame(dt, (keys.has('ArrowRight') ? 1 : 0) - (keys.has('ArrowLeft') ? 1 : 0));
    if (canvas && bgRef.current) ctrl.paint(canvas, bgRef.current, viewRef.current.scale, viewRef.current.font);
  }, paused);

  // ---- input --------------------------------------------------------------------------------------

  const toLogical = (e: ReactPointerEvent): Vec => {
    const rect = canvasRef.current?.getBoundingClientRect();
    if (!rect || !rect.width) return { x: 0, y: 0 };
    const s = rect.width / W;
    return { x: (e.clientX - rect.left) / s, y: (e.clientY - rect.top) / s };
  };

  const onPointerDown = (e: ReactPointerEvent<HTMLDivElement>) => {
    if (paused || !ctrlRef.current) return;
    e.currentTarget.setPointerCapture?.(e.pointerId);
    ctrlRef.current.pointerDown(e.pointerId, toLogical(e), e.clientX, e.clientY);
  };
  const onPointerMove = (e: ReactPointerEvent<HTMLDivElement>) => ctrlRef.current?.pointerMove(e.pointerId, toLogical(e), e.clientX, e.clientY);
  const onPointerUp = (e: ReactPointerEvent<HTMLDivElement>) => ctrlRef.current?.pointerUp(e.pointerId);
  const onPointerCancel = () => ctrlRef.current?.pointerCancel();

  useKeys({
    ArrowLeft: e => ctrlRef.current?.turnKey(-1, e.repeat),
    ArrowRight: e => ctrlRef.current?.turnKey(1, e.repeat),
    ArrowUp: () => ctrlRef.current?.powerKey(1),
    ArrowDown: () => ctrlRef.current?.powerKey(-1),
    ' ': () => ctrlRef.current?.go(),
    Enter: () => ctrlRef.current?.go(),
  }, !paused);

  // ---- view ---------------------------------------------------------------------------------------

  return (
    <div className="h-full w-full flex flex-col select-none" style={{ touchAction: 'none', WebkitTouchCallout: 'none' }}>
      <div
        ref={stageRef}
        className="relative flex-1 min-h-0 overflow-hidden"
        style={{ touchAction: 'none' }}
        onPointerDown={onPointerDown}
        onPointerMove={onPointerMove}
        onPointerUp={onPointerUp}
        onPointerCancel={onPointerCancel}
        onLostPointerCapture={onPointerCancel}
        onContextMenu={e => e.preventDefault()}
      >
        <canvas
          ref={canvasRef}
          role="img"
          aria-label={`Marble Meadow, hole ${hud.idx + 1}. Pull back and let go, or aim with the arrow keys and roll with Space.`}
          className="absolute rounded-3xl shadow-2xl"
          style={{ width: cssW, height: cssH, left: Math.max(0, (width - cssW) / 2), top: Math.max(0, (height - cssH) / 2) }}
        />
        <AnimatePresence>
          {banner && (
            <motion.div
              key={banner.id}
              className="pointer-events-none absolute inset-0 flex flex-col items-center justify-center gap-2"
              initial={{ opacity: 0, scale: reduced ? 1 : 0.6 }}
              animate={{ opacity: 1, scale: 1 }}
              exit={{ opacity: 0 }}
              transition={{ type: 'spring', stiffness: 300, damping: 18 }}
            >
              <span className="rounded-3xl bg-slate-900/70 px-6 py-2 text-4xl sm:text-6xl font-black text-yellow-300 drop-shadow-lg">{banner.text}</span>
              {banner.sub && <span className="rounded-2xl bg-slate-900/60 px-4 py-1 text-3xl sm:text-4xl font-black text-white">{banner.sub}</span>}
            </motion.div>
          )}
        </AnimatePresence>
      </div>
      <div className="shrink-0 flex items-center justify-between gap-3 px-3 sm:px-6 py-2">
        <div className="flex items-center gap-2 sm:gap-3 font-black text-2xl sm:text-3xl">
          <span className="rounded-2xl bg-white/15 px-2 sm:px-3 py-2" aria-label={`Target: ${hud.target} shots`}>🎯 {hud.target}</span>
          <span className="flex items-center rounded-2xl bg-white/15 px-2 sm:px-3 py-2" aria-label={`${hud.strokes} shots so far`}>
            <span aria-hidden className="inline-block w-6 h-6 rounded-full bg-gradient-to-br from-sky-100 via-sky-400 to-sky-800 mr-2" />
            {hud.strokes}
          </span>
        </div>
        <motion.button
          type="button"
          onClick={() => ctrlRef.current?.go()}
          disabled={!hud.canGo}
          aria-label="Roll the marble"
          whileTap={hud.canGo ? { scale: 0.94, y: 4 } : undefined}
          className={`min-h-16 min-w-20 sm:min-w-36 shrink-0 rounded-3xl border-b-8 px-4 sm:px-6 py-2 font-black text-2xl shadow-xl outline-none focus-visible:ring-4 focus-visible:ring-yellow-300
            ${hud.canGo ? 'bg-emerald-500 border-emerald-700 text-white' : 'bg-white/10 border-white/10 text-white/40'}`}
        >
          <span aria-hidden>⛳</span><span className="hidden min-[400px]:inline"> ROLL!</span>
        </motion.button>
      </div>
    </div>
  );
}
