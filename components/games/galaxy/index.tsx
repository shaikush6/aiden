'use client';

// Galaxy Command, overhauled for the 🎮 GAMES shell. One round = one mission (shell level n = zone n).
// The canvas fills the stage; the ship flies ahead of the finger (or follows the mouse, or the arrow keys)
// and shoots by itself; Space / Enter / 💥 fires the charged super shot; 1 to 4 pick a blaster. The boss is
// guarded by a math shield: shoot the pod with the right answer. There is no game over.
//
// Logic lives in lib/games/galaxy (pure, tested headlessly); this file wires input, drawing, sound and the
// shell together. Per-frame things (positions, the boss bar, the super charge) never touch React state.
import { useCallback, useEffect, useRef, useState, useSyncExternalStore } from 'react';
import { AnimatePresence } from 'framer-motion';
import type { GameProps } from '@/lib/games/types';
import { say, lineClip } from '@/lib/reading-quest/audio';
import { numberName } from '@/lib/number-land/words';
import { sfx } from '@/lib/sfx';
import { LINES } from '@/lib/games/lines/galaxy';
import { Engine, type GalaxyEvent } from '@/lib/games/galaxy/engine';
import { ZONES } from '@/lib/games/galaxy/levels';
import { weaponsFor } from '@/lib/games/galaxy/weapons';
import { H, MAX_LIVES, worldWidth, type Question, type WeaponId, type ZoneOutcome } from '@/lib/games/galaxy/types';
import { applyOutcome, loadPrefs, loadSave, persistPrefs, persistSave } from '@/lib/games/galaxy/save';
import { useGameLoop, useHeldKeys, useKeys, useReducedMotion, useStageSize } from '../hooks';
import { render } from './render';
import { SoundFX } from './audio';
import MissionMap from './MissionMap';
import Controls from './Controls';

/** How far ahead of a finger the ship flies (CSS px), so the hand never covers it. Mouse gets a little. */
const TOUCH_AHEAD = 90;
const MOUSE_AHEAD = 36;

/** The sum on the boss as number-word clips ("seven plus five"). */
function sumClips(q: Question) {
  const op = q.op === '+' ? lineClip('plus', 'word') : q.op === '-' ? lineClip('minus', 'word') : lineClip(LINES.times);
  return [lineClip(numberName(q.a), 'word'), op, lineClip(numberName(q.b), 'word')];
}

function headlineFor(o: ZoneOutcome): string {
  if (!o.cleared) return 'GREAT FLYING!';
  if (o.finalZone) return 'GALAXY SAVED!';
  return `${ZONES[o.zoneIndex].name} CLEAR!`;
}

interface Layout { scale: number; ox: number; oy: number }

/** Logical point → screen point (for the shell's sparkle burst). */
function toClient(el: HTMLElement, L: Layout, x: number, y: number) {
  const r = el.getBoundingClientRect();
  return { x: r.left + L.ox + x * L.scale, y: r.top + L.oy + y * L.scale };
}

/** Screen point → logical point. */
function toLogical(el: HTMLElement, L: Layout, clientX: number, clientY: number) {
  const r = el.getBoundingClientRect();
  return { x: (clientX - r.left - L.ox) / L.scale, y: (clientY - r.top - L.oy) / L.scale };
}

// A precise pointer (mouse/trackpad) means a keyboard is likely: show the key badges then.
const finePointerQuery = '(hover: hover) and (pointer: fine)';
function subscribeFine(cb: () => void) {
  const mq = window.matchMedia(finePointerQuery);
  mq.addEventListener('change', cb);
  return () => mq.removeEventListener('change', cb);
}
const getFine = () => window.matchMedia(finePointerQuery).matches;
const getFineServer = () => false;

export default function Game({ level, paused, api, onFinish }: GameProps) {
  const zoneIndex = Math.max(0, Math.min(ZONES.length - 1, level - 1));
  const { ref: stageRef, width: stageW, height: stageH } = useStageSize<HTMLDivElement>();
  const reduced = useReducedMotion();
  const showKeys = useSyncExternalStore(subscribeFine, getFine, getFineServer);

  // Read once per round (the game is only ever rendered on the client, after PLAY is tapped).
  const [save] = useState(loadSave);
  const [prefs] = useState(loadPrefs);
  const [unlocked] = useState(() => weaponsFor(zoneIndex, save.unlocked));
  const [weapon, setWeapon] = useState<WeaponId>(() => unlocked[unlocked.length - 1] ?? 'blaster');
  const [autoFire, setAutoFire] = useState(prefs.autoFire);
  const [lives, setLives] = useState(MAX_LIVES);
  const [intro, setIntro] = useState(true);
  const [bossOn, setBossOn] = useState(false);

  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const engineRef = useRef<Engine | null>(null);
  const fxRef = useRef<SoundFX | null>(null);
  const bossBarRef = useRef<HTMLDivElement | null>(null);
  const superRef = useRef<HTMLButtonElement | null>(null);
  const layout = useRef<Layout>({ scale: 1, ox: 0, oy: 0 });
  const pointer = useRef<{ id: number; down: boolean } | null>(null);
  const shown = useRef({ score: -1, lives: MAX_LIVES, charge: -1, boss: -1 });
  const finished = useRef(false);
  const held = useHeldKeys(!paused);

  // Latest props for the engine's event handler (it is created once per round).
  const apiRef = useRef(api);
  const onFinishRef = useRef(onFinish);
  useEffect(() => { apiRef.current = api; onFinishRef.current = onFinish; });

  const handleEvent = useCallback((e: GalaxyEvent) => {
    const a = apiRef.current;
    switch (e.type) {
      case 'launch':
        setIntro(false);
        a.setInstruction(LINES.howTo);
        break;
      case 'progress':
        a.setProgress(e.done, e.total);
        break;
      case 'boss': {
        setBossOn(true);
        const q = e.q;
        // The boss arriving is a natural break, so the voice reads the first sum.
        void say(LINES.bossTime, ...sumClips(q));
        a.setInstruction(LINES.shoot, () => void say(LINES.shoot, ...sumClips(q)));
        break;
      }
      case 'question': {
        const q = e.q;
        a.setInstruction(LINES.shoot, () => void say(LINES.shoot, ...sumClips(q)));
        break;
      }
      case 'right': {
        sfx.correct();
        a.celebrate(e.firstTry);
        const el = stageRef.current;
        if (el) {
          const pt = toClient(el, layout.current, e.x, e.y);
          a.burst(pt.x, pt.y, '#fde047');
        }
        break;
      }
      case 'wrong':
        sfx.wrong();
        break;
      case 'superReady':
        sfx.sparkle();
        break;
      case 'recharge':
        void say(LINES.recharge);
        break;
      case 'cleared':
        setBossOn(false);
        void say(e.outcome.finalZone ? LINES.galaxySaved : e.outcome.unlockedWeapon ? LINES.newBlaster : LINES.zoneClear);
        break;
      case 'wiped':
        setBossOn(false);
        void say(LINES.greatFlying);
        break;
      case 'finished': {
        if (finished.current) return;
        finished.current = true;
        const o = e.outcome;
        const eng = engineRef.current;
        // Re-read right before writing, so a profile sync that happened mid-round is never overwritten.
        persistSave(applyOutcome(loadSave(), o, eng ? eng.state.unlocked : []));
        const p = loadPrefs();
        const ease = [...p.ease];
        ease[o.zoneIndex] = o.cleared ? 0 : 1;
        persistPrefs({ ...p, ease });
        onFinishRef.current({ score: o.score, stars: o.stars, headline: headlineFor(o) });
        break;
      }
    }
  }, [stageRef]);

  // One engine and one sound box per round; both are dropped on unmount.
  useEffect(() => {
    const fx = new SoundFX();
    fx.init();
    fxRef.current = fx;
    engineRef.current = new Engine({
      zoneIndex, weapon, unlocked, autoFire, ease: !!prefs.ease[zoneIndex], fx, onEvent: handleEvent,
      width: worldWidth(stageRef.current?.clientWidth ?? 0, stageRef.current?.clientHeight ?? 0),
    });
    apiRef.current.setGuideVisible(false);
    void say(ZONES[zoneIndex].intro);
    return () => {
      fx.dispose();
      fxRef.current = null;
      engineRef.current = null;
    };
    // Created once per round on purpose; later changes go through setWeapon / setAutoFire.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Size the canvas to the stage: the world is H tall and as wide as the stage's shape allows.
  useEffect(() => {
    const canvas = canvasRef.current;
    const eng = engineRef.current;
    if (!canvas || !eng || !stageW || !stageH) return;
    const w = worldWidth(stageW, stageH);
    const scale = Math.min(stageW / w, stageH / H);
    const cssW = w * scale;
    const cssH = H * scale;
    layout.current = { scale, ox: (stageW - cssW) / 2, oy: (stageH - cssH) / 2 };
    const dpr = Math.min(2, window.devicePixelRatio || 1);
    canvas.style.width = `${cssW}px`;
    canvas.style.height = `${cssH}px`;
    canvas.style.left = `${layout.current.ox}px`;
    canvas.style.top = `${layout.current.oy}px`;
    canvas.width = Math.round(cssW * dpr);
    canvas.height = Math.round(cssH * dpr);
    const ctx = canvas.getContext('2d');
    if (!ctx) return;
    ctx.setTransform(scale * dpr, 0, 0, scale * dpr, 0, 0);
    eng.setWidth(w);
    render(ctx, eng.state, reduced); // draw now too, so a resize while paused is not blank
  }, [stageW, stageH, reduced]);

  // Pausing silences the beam (it restarts by itself when play resumes).
  useEffect(() => {
    if (!paused) return;
    fxRef.current?.stopBeam();
    const eng = engineRef.current;
    if (eng) eng.state.beamOn = false;
    pointer.current = null;
  }, [paused]);

  useGameLoop(dt => {
    const eng = engineRef.current;
    const ctx = canvasRef.current?.getContext('2d');
    if (!eng || !ctx) return;
    const h = held.current;
    const inp = eng.input;
    inp.up = h.has('ArrowUp') || h.has('w') || h.has('W');
    inp.down = h.has('ArrowDown') || h.has('s') || h.has('S');
    inp.left = h.has('ArrowLeft') || h.has('a') || h.has('A');
    inp.right = h.has('ArrowRight') || h.has('d') || h.has('D');
    // Arrow keys take over from the pointer until it moves again.
    if (inp.up || inp.down || inp.left || inp.right) inp.target = null;
    inp.firing = !!pointer.current?.down || h.has(' ');
    eng.update(dt);
    render(ctx, eng.state, reduced);

    // HUD sync: React state only when something actually changed; per-frame bars through refs.
    const s = eng.state;
    const seen = shown.current;
    if (s.score !== seen.score) { seen.score = s.score; apiRef.current.setScore(s.score); }
    if (s.lives !== seen.lives) { seen.lives = s.lives; setLives(s.lives); }
    const charge = Math.round(s.superCharge * 50) / 50;
    if (charge !== seen.charge && superRef.current) {
      seen.charge = charge;
      superRef.current.style.background = `conic-gradient(#fde047 ${charge}turn, rgba(255,255,255,0.18) 0)`;
      superRef.current.dataset.ready = charge >= 1 ? '1' : '0';
    }
    const bossFrac = s.boss ? Math.round((s.boss.hp / s.boss.maxHp) * 100) : -1;
    if (bossFrac !== seen.boss && bossBarRef.current) {
      seen.boss = bossFrac;
      bossBarRef.current.style.width = `${Math.max(0, bossFrac)}%`;
    }
  }, paused);

  // ---------- input ----------

  const steer = (e: React.PointerEvent) => {
    const eng = engineRef.current;
    const el = stageRef.current;
    if (!eng || !el) return;
    const p = toLogical(el, layout.current, e.clientX, e.clientY);
    const ahead = (e.pointerType === 'mouse' ? MOUSE_AHEAD : TOUCH_AHEAD) / layout.current.scale;
    eng.input.target = { x: p.x + Math.min(120, Math.max(40, ahead)), y: p.y };
  };

  const onPointerDown = (e: React.PointerEvent<HTMLDivElement>) => {
    fxRef.current?.resume();
    const eng = engineRef.current;
    if (!eng || paused) return;
    if (eng.state.mode === 'intro') { eng.skipIntro(); return; }
    e.currentTarget.setPointerCapture?.(e.pointerId);
    pointer.current = { id: e.pointerId, down: true };
    steer(e);
  };
  const onPointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    if (paused) return;
    // A mouse or trackpad steers just by moving (no click needed); a finger steers while touching.
    if (e.pointerType === 'mouse' || pointer.current?.id === e.pointerId) steer(e);
  };
  const onPointerEnd = (e: React.PointerEvent<HTMLDivElement>) => {
    if (pointer.current?.id !== e.pointerId) return;
    pointer.current = null;
    // A lifted finger leaves the ship where it is.
    if (e.pointerType !== 'mouse' && engineRef.current) engineRef.current.input.target = null;
  };

  const chooseWeapon = (id: WeaponId) => {
    if (!unlocked.includes(id)) return;
    engineRef.current?.setWeapon(id);
    setWeapon(id);
  };

  const fireSuper = () => {
    fxRef.current?.resume();
    const eng = engineRef.current;
    if (!eng || paused) return;
    if (eng.state.mode === 'intro') { eng.skipIntro(); return; }
    eng.superShot();
  };

  const toggleAutoFire = () => {
    const next = !autoFire;
    setAutoFire(next);
    engineRef.current?.setAutoFire(next);
    persistPrefs({ ...loadPrefs(), autoFire: next });
  };

  useKeys({
    ' ': () => { fxRef.current?.resume(); if (engineRef.current?.state.mode === 'intro') engineRef.current.skipIntro(); else if (autoFire) fireSuper(); },
    Enter: fireSuper,
    '1': () => chooseWeapon('blaster'),
    '2': () => chooseWeapon('spread'),
    '3': () => chooseWeapon('plasma'),
    '4': () => chooseWeapon('rainbow'),
  }, !paused);

  return (
    <div className="h-full w-full flex flex-col select-none overflow-hidden" style={{ touchAction: 'none' }}>
      <div
        ref={stageRef}
        className="relative flex-1 min-h-0 bg-slate-950"
        style={{ touchAction: 'none' }}
        onPointerDown={onPointerDown}
        onPointerMove={onPointerMove}
        onPointerUp={onPointerEnd}
        onPointerCancel={onPointerEnd}
        onContextMenu={e => e.preventDefault()}
      >
        <canvas ref={canvasRef} className="absolute block" aria-label="Galaxy Command game" />

        {/* top overlay: hearts, boss bar, auto-fire switch */}
        <div className="absolute inset-x-0 top-0 p-2 sm:p-3 flex items-start justify-between gap-2 pointer-events-none">
          <div className="text-3xl leading-none drop-shadow-lg whitespace-nowrap" aria-label={`${lives} hearts`}>
            {'❤️'.repeat(Math.max(0, lives))}<span className="opacity-30">{'🤍'.repeat(Math.max(0, MAX_LIVES - lives))}</span>
          </div>
          {bossOn && (
            <div className="flex-1 max-w-sm mt-1 flex items-center gap-2" aria-label="Mothership">
              <span className="text-3xl" aria-hidden>👾</span>
              <div className="flex-1 h-5 bg-black/50 rounded-full border-2 border-lime-300/60 overflow-hidden">
                <div ref={bossBarRef} className="h-full bg-gradient-to-r from-lime-300 to-emerald-400 transition-[width] duration-150" style={{ width: '100%' }} />
              </div>
            </div>
          )}
          <button
            type="button"
            tabIndex={-1}
            onPointerDown={e => { e.preventDefault(); e.stopPropagation(); }}
            onClick={toggleAutoFire}
            aria-pressed={autoFire}
            aria-label={autoFire ? 'Auto fire is on' : 'Auto fire is off'}
            className={`pointer-events-auto w-16 h-16 rounded-2xl border-4 border-b-8 text-base font-black leading-tight flex flex-col items-center justify-center
              ${autoFire ? 'bg-emerald-500/80 border-emerald-300' : 'bg-white/10 border-white/20 text-white/80'}`}
          >
            <span className="text-2xl leading-none" aria-hidden>{autoFire ? '🔁' : '✋'}</span>
            <span>AUTO</span>
          </button>
        </div>

        <AnimatePresence>
          {intro && <MissionMap key="map" zoneIndex={zoneIndex} zoneStars={save.zoneStars} reduced={reduced} />}
        </AnimatePresence>
      </div>
      <Controls
        ref={superRef}
        weapon={weapon}
        unlocked={unlocked}
        showKeys={showKeys}
        autoFire={autoFire}
        onWeapon={chooseWeapon}
        onSuper={fireSuper}
      />
    </div>
  );
}
