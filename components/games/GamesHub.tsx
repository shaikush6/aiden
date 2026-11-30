'use client';

// The 🎮 GAMES hub ("the playground"): today's game, a sticker book, and shelves of game cards grouped by
// how a game feels (action, think, make, lab). Every card is one big button; arrow keys move between cards.
import { useEffect, useRef, useState, useSyncExternalStore, type KeyboardEvent } from 'react';
import { motion } from 'framer-motion';
import { say } from '@/lib/reading-quest/audio';
import { SHARED } from '@/lib/games/lines';
import { GAMES, SHELVES } from '@/lib/games/registry';
import { getGames, getServerGames, statOf, subscribeGames, today, totalStars, type GamesSave } from '@/lib/games/progress';
import type { GameDef } from '@/lib/games/types';
import { useReducedMotion } from './hooks';

const HUB_SPOKE_KEY = 'aiden-games-hub-spoke';

/** Today's game: picked from the date among the five least-played games, the same all day. */
export function dailyGame(save: GamesSave): GameDef {
  const day = today();
  let h = 0;
  for (const c of day) h = (h * 31 + c.charCodeAt(0)) >>> 0;
  const least = [...GAMES].sort((a, b) => statOf(save, a.id).plays - statOf(save, b.id).plays || a.id.localeCompare(b.id)).slice(0, 5);
  return least[h % least.length];
}

const bestStars = (save: GamesSave, g: GameDef): number => Math.max(0, ...Object.values(statOf(save, g.id).stars));

function GameCard({ game, save, onPlay, cardRef }: { game: GameDef; save: GamesSave; onPlay: () => void; cardRef: (el: HTMLButtonElement | null) => void }) {
  const stat = statOf(save, game.id);
  const best = Math.max(stat.best, game.externalBest?.() ?? 0);
  const stars = bestStars(save, game);
  const reduced = useReducedMotion();
  return (
    <motion.button
      ref={cardRef}
      type="button"
      onClick={onPlay}
      whileTap={{ scale: 0.94, y: 4 }}
      whileHover={{ scale: 1.04, y: -3 }}
      className="relative min-h-[200px] rounded-[2rem] bg-white/10 hover:bg-white/15 border-4 border-b-8 border-white/15 shadow-xl flex flex-col items-center justify-center gap-2 p-4 outline-none focus-visible:ring-4 focus-visible:ring-yellow-300"
      aria-label={`${game.title}${best ? `, best ${best}` : ''}`}
    >
      {stat.plays < 2 && <span className="absolute top-3 left-3 bg-yellow-300 text-yellow-950 font-black text-base rounded-full px-3 py-0.5">NEW</span>}
      {best > 0 && <span className="absolute top-3 right-3 font-black text-base text-yellow-300">🏆 {best}</span>}
      <motion.span className="text-7xl leading-none mt-3" animate={reduced ? undefined : { y: [0, -6, 0] }} transition={{ duration: 2.4 + (game.id.length % 3) * 0.3, repeat: Infinity }} aria-hidden>{game.emoji}</motion.span>
      <span className="font-black text-xl text-white text-center leading-tight">{game.title.toUpperCase()}</span>
      <span className="text-2xl leading-none tracking-wider" aria-hidden>
        <span className="text-yellow-300">{'★'.repeat(stars)}</span><span className="text-white/30">{'☆'.repeat(3 - stars)}</span>
      </span>
    </motion.button>
  );
}

export default function GamesHub({ onPlay, only, title = '🎮 GAMES' }: { onPlay: (g: GameDef, daily: boolean) => void; only?: (g: GameDef) => boolean; title?: string }) {
  const save = useSyncExternalStore(subscribeGames, getGames, getServerGames);
  const [book, setBook] = useState(false);
  const cards = useRef<(HTMLButtonElement | null)[]>([]);
  const games = only ? GAMES.filter(only) : GAMES;
  const daily = only ? null : dailyGame(save);
  const dailyDone = save.daily.day === today() && save.daily.done;
  const stickerCount = save.stickers.length;

  // "Pick a game!" once a day, the first time the hub opens.
  useEffect(() => {
    if (only) return;
    try {
      if (localStorage.getItem(HUB_SPOKE_KEY) === today()) return;
      localStorage.setItem(HUB_SPOKE_KEY, today());
    } catch { /* fine */ }
    void say(SHARED.pickGame);
  }, [only]);

  const shelves = SHELVES.map(s => ({ ...s, games: games.filter(g => (only ? true : g.shelf === s.id || (s.id === 'make' && g.shelf === 'space'))) }))
    .filter(s => s.games.length);
  const ordered = only ? games : shelves.flatMap(s => s.games);

  // Arrow keys move the focus between cards in reading order.
  const onKey = (e: KeyboardEvent) => {
    const i = cards.current.findIndex(c => c === document.activeElement);
    if (i < 0) return;
    const step = e.key === 'ArrowRight' || e.key === 'ArrowDown' ? 1 : e.key === 'ArrowLeft' || e.key === 'ArrowUp' ? -1 : 0;
    if (!step) return;
    e.preventDefault();
    cards.current[(i + step + ordered.length) % ordered.length]?.focus();
  };

  return (
    <div className="rounded-[2rem] bg-gradient-to-br from-slate-900 via-indigo-950 to-violet-950 p-4 sm:p-6 shadow-inner min-h-[70vh] text-white flex flex-col gap-6" onKeyDown={onKey}>
      <div className="flex flex-wrap items-center gap-3">
        <h2 className="text-4xl font-black flex-1">{title}</h2>
        <span className="font-black text-2xl bg-white/10 rounded-2xl px-4 py-2" aria-label={`${totalStars(save)} stars`}>⭐ {totalStars(save)}</span>
        {!only && (
          <button type="button" onClick={() => setBook(b => !b)} className="font-black text-2xl bg-white/10 hover:bg-white/20 rounded-2xl px-4 py-2 min-h-14 outline-none focus-visible:ring-4 focus-visible:ring-yellow-300" aria-expanded={book}>
            📒 {stickerCount}/{GAMES.length * 3}
          </button>
        )}
      </div>

      {book && (
        <div className="rounded-[2rem] bg-white/10 p-4 grid grid-cols-2 sm:grid-cols-4 lg:grid-cols-7 gap-3">
          {GAMES.map(g => (
            <div key={g.id} className="rounded-2xl bg-white/5 p-3 flex flex-col items-center gap-1">
              <span className="font-black text-base text-white/80 text-center">{g.title}</span>
              <span className="text-4xl flex gap-1">
                {g.stickers.map((s, i) => (
                  <motion.button key={s} type="button" whileTap={{ scale: 1.3 }} onClick={() => save.stickers.includes(`${g.id}:${i + 1}`) && void say(g.pitch)}
                    className={save.stickers.includes(`${g.id}:${i + 1}`) ? '' : 'opacity-20 grayscale'} aria-label={`${g.title} sticker ${i + 1}`}>{s}</motion.button>
                ))}
              </span>
            </div>
          ))}
        </div>
      )}

      {daily && (
        <motion.button type="button" onClick={() => onPlay(daily, true)} whileTap={{ scale: 0.97 }} whileHover={{ scale: 1.01 }}
          className="rounded-[2rem] bg-gradient-to-r from-amber-400 via-orange-500 to-rose-500 border-b-8 border-rose-700 p-5 flex items-center gap-5 shadow-xl text-left outline-none focus-visible:ring-4 focus-visible:ring-yellow-300">
          <span className="text-8xl leading-none" aria-hidden>{daily.emoji}</span>
          <span className="flex-1">
            <span className="block font-black text-lg text-white/90">☀️ TODAY&apos;S GAME</span>
            <span className="block font-black text-3xl sm:text-4xl">{daily.title.toUpperCase()}</span>
            <span className="block font-black text-lg text-white/90">{dailyDone ? '✅ Done today!' : '🎁 Play it for a bonus star'}</span>
          </span>
          <span className="hidden sm:block bg-white text-slate-900 rounded-2xl px-6 py-3 font-black text-2xl">▶</span>
        </motion.button>
      )}

      {only ? (
        <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-4">
          {games.map((g, i) => <GameCard key={g.id} game={g} save={save} onPlay={() => onPlay(g, false)} cardRef={el => { cards.current[i] = el; }} />)}
        </div>
      ) : (
        shelves.map(shelf => (
          <section key={shelf.id}>
            <h3 className={`inline-block font-black text-2xl rounded-2xl px-4 py-1 mb-3 bg-gradient-to-r ${shelf.tint}`}>{shelf.emoji} {shelf.label}</h3>
            <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-5 gap-4">
              {shelf.games.map(g => {
                const i = ordered.indexOf(g);
                return <GameCard key={g.id} game={g} save={save} onPlay={() => onPlay(g, false)} cardRef={el => { cards.current[i] = el; }} />;
              })}
            </div>
          </section>
        ))
      )}
    </div>
  );
}
