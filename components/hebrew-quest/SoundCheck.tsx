'use client';

import { useState } from 'react';
import { stopAudio } from '@/lib/audio-player';
import { playSequence } from '@/lib/audio-player';
import { hebClip, type HebKind } from '@/lib/hebrew-quest/audio';
import { HEB_LEVELS } from '@/lib/hebrew-quest/curriculum';
import { HL, SIGN_TIP } from '@/lib/hebrew-quest/lines';
import { SIGNS, readAs, readWord, type SignId } from '@/lib/hebrew-quest/nikud';
import { allPracticeSyllables } from '@/lib/hebrew-quest/plan';
import { HEB_VOICES, type HebVoice } from '@/lib/hebrew-quest/progress';
import { HEB_FONT } from './ui';

/**
 * Admin only: every syllable, word and sentence the Hebrew quest says, with a play button, so a
 * Hebrew speaker can listen through and catch a wrong pronunciation before Aiden hears it.
 */
export default function SoundCheck({ onBack }: { onBack: () => void }) {
  const [voice, setVoice] = useState<HebVoice>('danit');
  const [tab, setTab] = useState<'signs' | 'syllables' | 'words' | 'sentences'>('words');
  const play = (text: string, kind: HebKind) => { stopAudio(); void playSequence([hebClip(text, kind, voice)]); };

  const syllables = allPracticeSyllables();
  const bySign = new Map<SignId, typeof syllables>()
  syllables.forEach(s => bySign.set(s.sign, [...(bySign.get(s.sign) ?? []), s]));

  return (
    <div className="flex flex-col gap-4 bg-white dark:bg-slate-900 rounded-[2rem] p-4 shadow-inner" style={HEB_FONT}>
      <div className="flex flex-wrap items-center gap-3">
        <button type="button" onClick={() => { stopAudio(); onBack(); }} className="rounded-xl px-4 py-2 bg-slate-800 text-white font-black">✖</button>
        <h2 className="text-2xl font-black flex-1" dir="rtl">🔍 {HL.checkTitle}</h2>
        {HEB_VOICES.map(v => (
          <button key={v.id} type="button" onClick={() => setVoice(v.id)}
            className={`rounded-xl px-3 py-1.5 font-black ${voice === v.id ? 'bg-violet-600 text-white' : 'bg-slate-100 dark:bg-slate-800'}`} dir="rtl">
            {v.emoji} {v.label}
          </button>
        ))}
      </div>
      <p className="text-sm text-slate-600 dark:text-slate-300">
        Admin only. Tap ▶ to hear each item in the chosen voice. If something sounds wrong, tell Claude the item (and what it should sound like).
        Each clip is made once on first play (a little ElevenLabs credit), then cached.
      </p>
      <div className="flex gap-2">
        {(['words', 'syllables', 'signs', 'sentences'] as const).map(t => (
          <button key={t} type="button" onClick={() => setTab(t)} className={`rounded-xl px-3 py-1.5 font-bold text-sm ${tab === t ? 'bg-indigo-600 text-white' : 'bg-slate-100 dark:bg-slate-800'}`}>{t}</button>
        ))}
      </div>

      {tab === 'signs' && (
        <ul className="flex flex-col gap-2" dir="rtl">
          {(Object.keys(SIGNS) as SignId[]).map(id => (
            <li key={id} className="flex items-start gap-3 border-b border-slate-200 dark:border-slate-700 pb-2">
              <button type="button" onClick={() => play(SIGN_TIP[id], 'line')} className="shrink-0 rounded-lg bg-emerald-500 text-white px-3 py-1 font-black">▶</button>
              <span className="text-3xl w-16 text-center">{SIGNS[id].show}</span>
              <span className="text-base">{SIGN_TIP[id]}</span>
            </li>
          ))}
        </ul>
      )}

      {tab === 'syllables' && (
        <div className="flex flex-col gap-3" dir="rtl">
          {[...bySign.entries()].map(([sign, list]) => (
            <div key={sign}>
              <p className="font-black text-violet-700 dark:text-violet-300">{SIGNS[sign].name}</p>
              <div className="flex flex-wrap gap-2">
                {list.map(s => (
                  <button key={s.text} type="button" onClick={() => play(s.text, 'word')} className="rounded-xl border-2 border-slate-200 dark:border-slate-600 px-3 py-1 flex flex-col items-center">
                    <span className="text-3xl">{s.text}</span>
                    <span className="text-xs text-slate-500" dir="ltr">{s.say}</span>
                  </button>
                ))}
              </div>
            </div>
          ))}
        </div>
      )}

      {tab === 'words' && (
        <div className="flex flex-col gap-3" dir="rtl">
          {HEB_LEVELS.map(level => (
            <div key={level.id}>
              <p className="font-black text-violet-700 dark:text-violet-300">{level.id} · {level.title}</p>
              <div className="flex flex-wrap gap-2">
                {level.words.map(w => (
                  <button key={w.he} type="button" onClick={() => play(w.he, 'word')} className="rounded-xl border-2 border-slate-200 dark:border-slate-600 px-3 py-1 flex flex-col items-center min-w-[6rem]">
                    <span className="text-3xl">{w.he}</span>
                    <span className="text-xs text-slate-500" dir="ltr">{w.emoji} {w.tr} · {w.en}</span>
                    <span className="text-xs text-slate-400" dir="ltr">{(readAs(w.he, w.tr) ?? readWord(w.he)).syllables.map(x => x.sound).join('·')}</span>
                  </button>
                ))}
              </div>
            </div>
          ))}
        </div>
      )}

      {tab === 'sentences' && (
        <ul className="flex flex-col gap-2" dir="rtl">
          {HEB_LEVELS.flatMap(level => [
            ...level.sentences.map(s => ({ key: `${level.id}-${s.he}`, text: s.he, level: level.id })),
            ...(level.story?.pages.map(p => ({ key: `${level.id}-p-${p.he}`, text: p.he, level: level.id })) ?? []),
          ]).map(item => (
            <li key={item.key} className="flex items-center gap-3 border-b border-slate-200 dark:border-slate-700 pb-2">
              <button type="button" onClick={() => play(item.text, 'line')} className="shrink-0 rounded-lg bg-emerald-500 text-white px-3 py-1 font-black">▶</button>
              <span className="text-2xl">{item.text}</span>
              <span className="text-xs text-slate-400 mr-auto" dir="ltr">{item.level}</span>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
