'use client';

// ❓ Brain Quiz: pick a kind of question (or 🎲 MIX), then five questions with pictures, spoken aloud,
// answers in a new order every time. Level 1 is the old age-5 set, level 2 the age-6 set, level 3 harder
// generated number questions; inside a round the difficulty follows how he is doing.
import { useCallback, useEffect, useRef, useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import { LINES } from '@/lib/games/lines/quiz';
import { CATS, type PickId } from '@/lib/games/quiz/things';
import { headline, newRound, nextQuestion, record, roundStars, ROUND_LENGTH, type Asked, type Outcome, type RoundState } from '@/lib/games/quiz/round';
import type { GameProps } from '@/lib/games/types';
import { useSayOnMount } from '@/components/reading-quest/ui';
import { useStageSize } from '../hooks';
import Picker, { rememberPick } from './Picker';
import Question from './Question';

/** True while the keyboard was the last thing used (shows the yellow focus ring); a tap or click hides it. */
function useKeyboardMode() {
  const [kbd, setKbd] = useState(false);
  useEffect(() => {
    const key = () => setKbd(true);
    const pointer = () => setKbd(false);
    window.addEventListener('keydown', key);
    window.addEventListener('pointerdown', pointer);
    return () => { window.removeEventListener('keydown', key); window.removeEventListener('pointerdown', pointer); };
  }, []);
  return kbd;
}

function PickScreen({ onPick, paused, kbd }: { onPick: (id: PickId) => void; paused: boolean; kbd: boolean }) {
  useSayOnMount(LINES.pick);
  return <Picker onPick={onPick} paused={paused} kbd={kbd} />;
}

export default function Game({ level, paused, api, onFinish }: GameProps) {
  const lv = Math.max(1, Math.min(3, level));
  const { ref, height } = useStageSize<HTMLDivElement>();
  const kbd = useKeyboardMode();
  const [st, setSt] = useState<RoundState | null>(null);
  const [asked, setAsked] = useState<Asked | null>(null);
  const finished = useRef(false);

  useEffect(() => {
    api.setProgress(0, ROUND_LENGTH);
    api.setScore(0);
    api.setInstruction(LINES.pick);
  }, [api]);

  const pick = (id: PickId) => {
    if (st) return;
    rememberPick(id);
    const s = newRound(lv, id);
    setSt(s);
    setAsked(nextQuestion(s, Math.random));
  };

  const answered = useCallback((outcome: Outcome) => {
    if (!st || !asked || finished.current) return;
    const s = record(st, asked, outcome);
    api.setProgress(s.done, ROUND_LENGTH);
    api.setScore(s.score);
    if (s.done >= ROUND_LENGTH) {
      finished.current = true;
      const stars = roundStars(s);
      onFinish({ score: s.score, stars, headline: headline(stars) });
      return;
    }
    setSt(s);
    setAsked(nextQuestion(s, Math.random));
  }, [st, asked, api, onFinish]);

  const intro = st && st.done === 0 ? CATS.find(c => c.id === st.pick)?.say : undefined;

  return (
    <div ref={ref} className="h-full w-full overflow-hidden">
      <AnimatePresence mode="wait">
        {!st || !asked ? (
          <motion.div key="pick" className="h-full w-full" exit={{ opacity: 0, x: -40 }} transition={{ duration: 0.25 }}>
            <PickScreen onPick={pick} paused={paused} kbd={kbd} />
          </motion.div>
        ) : (
          <motion.div key={asked.key} className="h-full w-full"
            initial={{ opacity: 0, x: 40 }} animate={{ opacity: 1, x: 0 }} exit={{ opacity: 0, x: -40 }} transition={{ duration: 0.25 }}>
            <Question asked={asked} intro={intro} paused={paused} api={api} baseScore={st.score}
              compact={height > 0 && height < 480} chips={!height || height >= 340} kbd={kbd} onDone={answered} />
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}
