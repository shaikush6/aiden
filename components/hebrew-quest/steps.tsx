'use client';

import { useRef, useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import { sfx } from '@/lib/sfx';
import { hebSay, hebWord } from '@/lib/hebrew-quest/audio';
import { HL, HEB_RETRY, SIGN_TIP, SOUND_SAY, SOUND_SHOW, bubblesLine, pickLine } from '@/lib/hebrew-quest/lines';
import { SIGNS, sentenceWords } from '@/lib/hebrew-quest/nikud';
import type { HStep } from '@/lib/hebrew-quest/plan';
import { meetHebSign } from '@/lib/hebrew-quest/progress';
import { ChoiceCard } from '@/components/reading-quest/ui';
import { EarButton, HEB_FONT, HebButton, HebGuide, HebText, tapWord, useHebAnswer, useHebSayOnMount, wordClip, type StepResult } from './ui';

type P<K extends HStep['kind']> = { step: Extract<HStep, { kind: K }>; onDone: (r: StepResult) => void };

const Card = ({ children }: { children: React.ReactNode }) => (
  <div className="bg-white/90 dark:bg-slate-800/90 rounded-[2rem] shadow-xl px-5 py-6 w-full max-w-3xl flex flex-col items-center gap-4">{children}</div>
);

// ---------- meet a sign ----------

export function MeetSign({ step, onDone }: P<'meet'>) {
  const info = SIGNS[step.sign];
  const tip = SIGN_TIP[step.sign];
  useHebSayOnMount(tip);
  return (
    <div className="flex flex-col items-center gap-5">
      <HebGuide text={tip} onReplay={() => void hebSay(tip)} />
      <Card>
        <span className="text-6xl" aria-hidden>{info.emoji}</span>
        <HebText text={info.show} size="xl" onTap={() => void hebSay(tip)} />
        <HebText text={info.name} size="md" className="text-violet-600 dark:text-violet-300" />
        {info.sound && <span className="font-black text-2xl text-slate-500" dir="rtl" style={HEB_FONT}>עוֹשֶׂה {SOUND_SHOW[info.sound]}</span>}
      </Card>
      <p className="font-black text-lg text-slate-600 dark:text-slate-300" dir="rtl" style={HEB_FONT}>{HL.meetTap}</p>
      <div className="flex flex-wrap justify-center gap-3" dir="rtl">
        {step.examples.map(e => (
          <motion.button key={e} type="button" whileTap={{ scale: 0.9 }} onClick={tapWord(e)}
            className="bg-amber-100 dark:bg-slate-700 border-4 border-b-8 border-amber-300 rounded-3xl px-6 py-3 shadow">
            <HebText text={e} size="md" />
          </motion.button>
        ))}
      </div>
      <HebButton onClick={() => { meetHebSign(step.sign); onDone({ firstTry: true }); }}>{HL.gotIt}</HebButton>
    </div>
  );
}

// ---------- hear a syllable, pick it ----------

export function HearPick({ step, onDone }: P<'hearPick'>) {
  const { right, wrong, busy, stateFor } = useHebAnswer(onDone);
  const play = () => void hebWord(step.target);
  useHebSayOnMount(HL.hearPick, wordClip(step.target));
  return (
    <div className="flex flex-col items-center gap-7">
      <HebGuide text={HL.hearPick} onReplay={() => void hebSay(HL.hearPick, wordClip(step.target))} />
      <EarButton onClick={play} />
      <div className="flex flex-wrap justify-center gap-5" dir="rtl">
        {step.options.map(o => (
          <ChoiceCard key={o} label={o} state={stateFor(o, step.target)} disabled={busy}
            onClick={() => (o === step.target ? right() : wrong(o, () => hebWord(step.target)))}>
            <HebText text={o} size="lg" />
          </ChoiceCard>
        ))}
      </div>
    </div>
  );
}

// ---------- which sound does it make? ----------

export function Sort({ step, onDone }: P<'sort'>) {
  const { right, wrong, busy, stateFor } = useHebAnswer(onDone);
  useHebSayOnMount(HL.sort);
  return (
    <div className="flex flex-col items-center gap-7">
      <HebGuide text={HL.sort} onReplay={() => void hebSay(HL.sort)} />
      <Card><HebText text={step.syllable} size="xl" /></Card>
      <div className="flex flex-wrap justify-center gap-5" dir="rtl">
        {step.options.map(s => (
          <ChoiceCard key={s} label={SOUND_SAY[s]} state={stateFor(s, step.answer)} disabled={busy}
            onClick={() => (s === step.answer ? right(() => hebWord(step.syllable)) : wrong(s, () => hebWord(step.syllable)))}>
            <span className="flex flex-col items-center gap-1">
              <HebText text={SOUND_SHOW[s]} size="lg" />
              <span className="text-2xl" aria-hidden>🔊</span>
            </span>
          </ChoiceCard>
        ))}
      </div>
    </div>
  );
}

// ---------- build a syllable: letter, then vowel ----------

export function Build({ step, onDone }: P<'build'>) {
  const [letter, setLetter] = useState<string | null>(null);
  const [wrongLetter, setWrongLetter] = useState<string | null>(null);
  const missedLetter = useRef(false);
  const { right, wrong, busy, stateFor } = useHebAnswer(r => onDone({ firstTry: r.firstTry && !missedLetter.current }));
  useHebSayOnMount(HL.buildLetter, wordClip(step.target));

  const pickLetter = (l: string) => {
    if (l === step.letter) {
      sfx.pop();
      setLetter(l);
      void hebSay(HL.buildVowel);
    } else {
      sfx.wrong();
      missedLetter.current = true;
      setWrongLetter(l);
      void hebSay(pickLine(HEB_RETRY), wordClip(step.target)).then(() => setWrongLetter(null));
    }
  };

  return (
    <div className="flex flex-col items-center gap-6">
      <HebGuide text={letter ? HL.buildVowel : HL.buildLetter} onReplay={() => void hebWord(step.target)} />
      <EarButton onClick={() => void hebWord(step.target)} />
      <Card>
        <HebText text={letter ?? '?'} size="xl" />
      </Card>
      {!letter ? (
        <div className="flex flex-wrap justify-center gap-5" dir="rtl">
          {step.letters.map(l => (
            <ChoiceCard key={l} label={l} state={wrongLetter === l ? 'wrong' : 'idle'} disabled={Boolean(wrongLetter)} onClick={() => pickLetter(l)}>
              <HebText text={l} size="lg" />
            </ChoiceCard>
          ))}
        </div>
      ) : (
        <div className="flex flex-wrap justify-center gap-5" dir="rtl">
          {step.signs.map(g => (
            <ChoiceCard key={g} label={SIGNS[g].name} state={stateFor(g, step.sign)} disabled={busy}
              onClick={() => (SIGNS[g].sound === SIGNS[step.sign].sound ? right(() => hebWord(step.target)) : wrong(g, () => hebWord(step.target)))}>
              <span className="flex flex-col items-center gap-1">
                <HebText text={SIGNS[g].show} size="lg" />
                <HebText text={SIGNS[g].name} size="sm" className="text-violet-600 dark:text-violet-300" />
              </span>
            </ChoiceCard>
          ))}
        </div>
      )}
    </div>
  );
}
// ---------- blend a word, syllable by syllable ----------

export function Blend({ step, onDone }: P<'blend'>) {
  const [heard, setHeard] = useState<Set<number>>(new Set());
  const [joined, setJoined] = useState(false);
  const { right, wrong, busy, stateFor } = useHebAnswer(onDone);
  useHebSayOnMount(HL.blend);

  const tap = (i: number) => { setHeard(h => new Set(h).add(i)); void hebWord(step.syllables[i].text); };
  const join = async () => { setJoined(true); await hebSay(wordClip(step.word.he), HL.blendPick); };

  return (
    <div className="flex flex-col items-center gap-6">
      <HebGuide text={joined ? HL.blendPick : HL.blend} onReplay={() => void hebSay(joined ? HL.blendPick : HL.blend)} />
      <Card>
        <div className="flex flex-wrap justify-center gap-2" dir="rtl">
          {step.syllables.map((s, i) => (
            <motion.button key={`${s.text}-${i}`} type="button" whileTap={{ scale: 0.9 }} onClick={() => tap(i)}
              className={`rounded-2xl border-4 border-b-8 px-4 py-2 shadow transition-colors ${heard.has(i) ? 'bg-emerald-50 border-emerald-300 dark:bg-emerald-900/30' : 'bg-sky-50 border-sky-300 dark:bg-slate-700'}`}>
              <HebText text={s.text} size="lg" />
            </motion.button>
          ))}
        </div>
        {joined && <HebText text={step.word.he} size="xl" onTap={tapWord(step.word.he)} className="text-emerald-700 dark:text-emerald-300" />}
      </Card>
      {!joined ? (
        <HebButton onClick={() => void join()} color={heard.size === step.syllables.length ? 'bg-emerald-500 border-emerald-700' : 'bg-sky-500 border-sky-700'}>
          🔗 קְרָא אֶת כׇּל הַמִּלָּה
        </HebButton>
      ) : (
        <div className="flex flex-wrap justify-center gap-5">
          {step.options.map(o => (
            <ChoiceCard key={o} label={o} state={stateFor(o, step.word.emoji)} disabled={busy}
              onClick={() => (o === step.word.emoji ? right() : wrong(o, () => hebWord(step.word.he)))}>
              <span className="text-7xl">{o}</span>
            </ChoiceCard>
          ))}
        </div>
      )}
    </div>
  );
}

// ---------- read a word, pick its picture ----------

export function ReadPick({ step, onDone }: P<'readPick'>) {
  const helped = useRef(false);
  const { right, wrong, busy, stateFor } = useHebAnswer(r => onDone({ firstTry: r.firstTry && !helped.current }));
  useHebSayOnMount(HL.readPick);
  return (
    <div className="flex flex-col items-center gap-6">
      <HebGuide text={HL.readPick} onReplay={() => void hebSay(HL.readPick)} />
      <Card>
        <HebText text={step.word.he} size="xl" />
        <button type="button" onClick={() => { helped.current = true; void hebWord(step.word.he); }}
          className="text-sm font-bold text-slate-500 underline" dir="rtl" style={HEB_FONT}>🔊 עֶזְרָה</button>
      </Card>
      <div className="flex flex-wrap justify-center gap-5">
        {step.options.map(o => (
          <ChoiceCard key={o} label={o} state={stateFor(o, step.word.emoji)} disabled={busy}
            onClick={() => (o === step.word.emoji ? right(() => hebWord(step.word.he)) : wrong(o, () => hebWord(step.word.he)))}>
            <span className="text-7xl">{o}</span>
          </ChoiceCard>
        ))}
      </div>
    </div>
  );
}

// ---------- speed reading: picture, two words ----------

export function Rocket({ step, onDone }: P<'rocket'>) {
  const [round, setRound] = useState(0);
  const [flash, setFlash] = useState<string | null>(null);
  const missed = useRef(false);
  useHebSayOnMount(HL.rocket);
  const r = step.rounds[round];

  const pickWord = (w: string) => {
    if (flash) return;
    if (w === r.word.he) {
      sfx.correct();
      void hebWord(w);
      if (round + 1 >= step.rounds.length) { sfx.fanfare(); setTimeout(() => onDone({ firstTry: !missed.current }), 700); }
      else setTimeout(() => setRound(round + 1), 450);
      setFlash(w);
      setTimeout(() => setFlash(null), 450);
    } else {
      sfx.wrong();
      missed.current = true;
      setFlash(`x${w}`);
      setTimeout(() => setFlash(null), 600);
    }
  };

  return (
    <div className="flex flex-col items-center gap-6">
      <HebGuide text={HL.rocket} onReplay={() => void hebSay(HL.rocket)} />
      <div className="flex gap-2" aria-label={`${round + 1} / ${step.rounds.length}`}>
        {step.rounds.map((_, i) => <span key={i} className={`w-4 h-4 rounded-full ${i < round ? 'bg-emerald-400' : i === round ? 'bg-amber-400' : 'bg-white/60'}`} />)}
      </div>
      <AnimatePresence mode="wait">
        <motion.span key={round} initial={{ scale: 0, rotate: -20 }} animate={{ scale: 1, rotate: 0 }} exit={{ scale: 0 }} className="text-9xl">🚀{r.word.emoji}</motion.span>
      </AnimatePresence>
      <div className="flex flex-wrap justify-center gap-5" dir="rtl">
        {r.options.map(o => (
          <ChoiceCard key={`${round}-${o}`} label={o} state={flash === o ? 'right' : flash === `x${o}` ? 'wrong' : 'idle'} onClick={() => pickWord(o)}>
            <HebText text={o} size="md" />
          </ChoiceCard>
        ))}
      </div>
    </div>
  );
}

// ---------- pop the bubbles with one sound ----------

export function Bubbles({ step, onDone }: P<'bubbles'>) {
  const [popped, setPopped] = useState<Set<number>>(new Set());
  const [shake, setShake] = useState<number | null>(null);
  const missed = useRef(false);
  const line = bubblesLine(step.sound);
  useHebSayOnMount(line);
  const total = step.bubbles.filter(b => b.sound === step.sound).length;

  const tap = (i: number) => {
    const b = step.bubbles[i];
    if (popped.has(i)) return;
    if (b.sound === step.sound) {
      sfx.pop();
      void hebWord(b.text);
      const next = new Set(popped).add(i);
      setPopped(next);
      if (next.size === total) { sfx.fanfare(); setTimeout(() => onDone({ firstTry: !missed.current }), 900); }
    } else {
      sfx.wrong();
      missed.current = true;
      setShake(i);
      void hebWord(b.text);
      setTimeout(() => setShake(null), 500);
    }
  };

  return (
    <div className="flex flex-col items-center gap-6">
      <HebGuide text={line} onReplay={() => void hebSay(line)} />
      <div className="grid grid-cols-3 sm:grid-cols-4 gap-4" dir="rtl">
        {step.bubbles.map((b, i) => (
          <motion.button key={`${b.text}-${i}`} type="button" onClick={() => tap(i)}
            animate={popped.has(i) ? { scale: [1, 1.3, 0], opacity: [1, 1, 0] } : shake === i ? { x: [0, -8, 8, -4, 4, 0] } : { y: [0, -6, 0] }}
            transition={popped.has(i) ? { duration: 0.4 } : shake === i ? { duration: 0.4 } : { duration: 2 + (i % 3) * 0.4, repeat: Infinity }}
            className="w-24 h-24 rounded-full bg-gradient-to-br from-sky-200 to-cyan-300 border-4 border-white shadow-lg flex items-center justify-center"
            aria-label={b.text}>
            <HebText text={b.text} size="md" />
          </motion.button>
        ))}
      </div>
    </div>
  );
}

// ---------- read a sentence, pick its picture ----------

export function SentencePick({ step, onDone }: P<'sentence'>) {
  const helped = useRef(false);
  const { right, wrong, busy, stateFor } = useHebAnswer(r => onDone({ firstTry: r.firstTry && !helped.current }));
  const s = step.sentence;
  useHebSayOnMount(HL.sentence);
  return (
    <div className="flex flex-col items-center gap-6">
      <HebGuide text={HL.sentence} onReplay={() => void hebSay(HL.sentence)} />
      <Card>
        <div className="flex flex-wrap justify-center gap-x-4" dir="rtl">
          {sentenceWords(s.he).map((w, i) => <HebText key={`${w}-${i}`} text={w} size="lg" onTap={tapWord(w)} />)}
        </div>
        <button type="button" onClick={() => { helped.current = true; void hebSay(s.he); }}
          className="text-sm font-bold text-slate-500 underline" dir="rtl" style={HEB_FONT}>🔊 {HL.readPage}</button>
      </Card>
      <div className="flex flex-wrap justify-center gap-5">
        {step.options.map(o => (
          <ChoiceCard key={o} label={o} state={stateFor(o, s.pic)} disabled={busy}
            onClick={() => (o === s.pic ? right(() => hebSay(s.he)) : wrong(o, () => hebSay(s.he)))}>
            <span className="text-6xl">{o}</span>
          </ChoiceCard>
        ))}
      </div>
    </div>
  );
}

// ---------- a story: pages, then questions ----------

export function Story({ step, onDone }: P<'story'>) {
  const { story } = step;
  const [page, setPage] = useState(0);
  const [question, setQuestion] = useState<number | null>(null);
  useHebSayOnMount(HL.story);

  if (question !== null) {
    const q = story.questions[question];
    return (
      <StoryQuestion key={question} ask={q.ask} options={q.options} answer={q.answer}
        onDone={() => (question + 1 < story.questions.length ? setQuestion(question + 1) : onDone({ firstTry: true }))} />
    );
  }

  const p = story.pages[page];
  const last = page === story.pages.length - 1;
  return (
    <div className="flex flex-col items-center gap-5">
      <HebText text={story.title} size="md" className="text-violet-700 dark:text-violet-300" />
      <Card>
        <AnimatePresence mode="wait">
          <motion.div key={page} initial={{ opacity: 0, x: -30 }} animate={{ opacity: 1, x: 0 }} exit={{ opacity: 0, x: 30 }} className="flex flex-col items-center gap-4">
            <span className="text-8xl">{p.pic}</span>
            <div className="flex flex-wrap justify-center gap-x-4" dir="rtl">
              {sentenceWords(p.he).map((w, i) => <HebText key={`${w}-${i}`} text={w} size="lg" onTap={tapWord(w)} />)}
            </div>
          </motion.div>
        </AnimatePresence>
        <button type="button" onClick={() => void hebSay(p.he)} className="text-sm font-bold text-slate-500 underline" dir="rtl" style={HEB_FONT}>🔊 {HL.readPage}</button>
      </Card>
      <div className="flex gap-3" dir="rtl">
        {page > 0 && <HebButton onClick={() => setPage(page - 1)} color="bg-slate-400 border-slate-600">→</HebButton>}
        <HebButton onClick={() => { if (last) { setQuestion(0); void hebSay(HL.storyQuestion); } else setPage(page + 1); }}>
          {last ? '❓' : '←'}
        </HebButton>
      </div>
      <p className="font-black text-slate-500">{page + 1} / {story.pages.length}</p>
    </div>
  );
}

function StoryQuestion({ ask, options, answer, onDone }: { ask: string; options: string[]; answer: number; onDone: () => void }) {
  const { right, wrong, busy, stateFor } = useHebAnswer(() => onDone());
  useHebSayOnMount(ask);
  const correct = options[answer];
  return (
    <div className="flex flex-col items-center gap-6">
      <HebGuide text={ask} onReplay={() => void hebSay(ask)} />
      <div className="flex flex-wrap justify-center gap-5" dir="rtl">
        {options.map(o => (
          <ChoiceCard key={o} label={o} state={stateFor(o, correct)} disabled={busy}
            onClick={() => (o === correct ? right(() => hebWord(o)) : wrong(o, () => hebWord(correct)))}>
            <HebText text={o} size="md" />
          </ChoiceCard>
        ))}
      </div>
    </div>
  );
}

export function HebStepView({ step, onDone }: { step: HStep; onDone: (r: StepResult) => void }) {
  switch (step.kind) {
    case 'meet': return <MeetSign step={step} onDone={onDone} />;
    case 'hearPick': return <HearPick step={step} onDone={onDone} />;
    case 'sort': return <Sort step={step} onDone={onDone} />;
    case 'build': return <Build step={step} onDone={onDone} />;
    case 'blend': return <Blend step={step} onDone={onDone} />;
    case 'readPick': return <ReadPick step={step} onDone={onDone} />;
    case 'rocket': return <Rocket step={step} onDone={onDone} />;
    case 'bubbles': return <Bubbles step={step} onDone={onDone} />;
    case 'sentence': return <SentencePick step={step} onDone={onDone} />;
    case 'story': return <Story step={step} onDone={onDone} />;
  }
}
