'use client';

import { useState } from 'react';
import type { GameDef } from '@/lib/games/types';
import GameShell from './GameShell';
import GamesHub from './GamesHub';

/** The 🎮 GAMES tab: the hub, and the game being played (full screen, on top). */
export default function GamesTab() {
  const [playing, setPlaying] = useState<{ game: GameDef; daily: boolean } | null>(null);
  return (
    <div className="px-2 sm:px-4 pb-8">
      <GamesHub onPlay={(game, daily) => setPlaying({ game, daily })} />
      {playing && <GameShell key={playing.game.id} game={playing.game} daily={playing.daily} onExit={() => setPlaying(null)} />}
    </div>
  );
}
