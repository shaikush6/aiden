'use client';

import { motion } from 'framer-motion';
import { speakText } from '@/lib/speech';

export type TabId = 'quest' | 'phonics' | 'patterns' | 'math' | 'solar' | 'teacher' | 'hebrew' | 'prep';

interface Tab {
  id: TabId;
  label: string;
  icon: string;
  spokenName: string;
  activeColor: string;
  inactiveColor: string;
}

export const TABS: Tab[] = [
  { id: 'quest', label: 'QUEST', icon: '🦊', spokenName: 'Reading Quest!', activeColor: 'bg-amber-500 text-white', inactiveColor: 'bg-white/80 text-amber-600 dark:bg-slate-700/60 dark:text-amber-400' },
  { id: 'phonics', label: 'READ', icon: '🔤', spokenName: 'Read with me!', activeColor: 'bg-sky-500 text-white', inactiveColor: 'bg-white/80 text-sky-600 dark:bg-slate-700/60 dark:text-sky-400' },
  { id: 'patterns', label: 'PATTERNS', icon: '🔷', spokenName: 'Spot the Pattern!', activeColor: 'bg-purple-500 text-white', inactiveColor: 'bg-white/80 text-purple-600 dark:bg-slate-700/60 dark:text-purple-400' },
  { id: 'math', label: 'NUMBERS', icon: '🔢', spokenName: 'Number Time!', activeColor: 'bg-orange-500 text-white', inactiveColor: 'bg-white/80 text-orange-600 dark:bg-slate-700/60 dark:text-orange-400' },
  { id: 'solar', label: 'SPACE', icon: '🪐', spokenName: 'Space Explorer!', activeColor: 'bg-indigo-600 text-white', inactiveColor: 'bg-white/80 text-indigo-600 dark:bg-slate-700/60 dark:text-indigo-400' },
  { id: 'teacher', label: 'TEACHER', icon: '🎓', spokenName: 'Talk to Mimi!', activeColor: 'bg-emerald-500 text-white', inactiveColor: 'bg-white/80 text-emerald-600 dark:bg-slate-700/60 dark:text-emerald-400' },
  { id: 'hebrew',  label: 'עברית',   icon: '🇮🇱', spokenName: 'עברית!',        activeColor: 'bg-blue-600 text-white',   inactiveColor: 'bg-white/80 text-blue-600 dark:bg-slate-700/60 dark:text-blue-400' },
  // The games hub (Brain Quiz lives inside it). The id stays 'prep' so saved settings keep working.
  { id: 'prep',    label: 'GAMES',   icon: '🎮', spokenName: 'Games!',        activeColor: 'bg-violet-600 text-white', inactiveColor: 'bg-white/80 text-violet-600 dark:bg-slate-700/60 dark:text-violet-400' },
];

interface NavigationProps {
  activeTab: TabId;
  onTabChange: (tab: TabId) => void;
  /** Tabs the admin turned off for everyone. */
  hidden?: readonly TabId[];
  /** The admin still sees hidden tabs, dimmed. */
  showHidden?: boolean;
}

export default function Navigation({ activeTab, onTabChange, hidden = [], showHidden = false }: NavigationProps) {
  const tabs = TABS.filter(t => showHidden || !hidden.includes(t.id));
  const handleTabClick = (tab: Tab) => {
    onTabChange(tab.id);
    speakText(tab.spokenName);
  };

  return (
    <nav className="flex gap-2 p-3 bg-white/30 dark:bg-slate-800/60 backdrop-blur-sm rounded-2xl shadow-lg mx-4 mt-4">
      {tabs.map(tab => (
        <motion.button
          key={tab.id}
          whileTap={{ scale: 0.92 }}
          whileHover={{ scale: 1.05 }}
          onClick={() => handleTabClick(tab)}
          className={`
            flex-1 flex flex-col items-center justify-center gap-1 py-3 px-2 rounded-xl
            font-extrabold text-xs sm:text-sm transition-all duration-200 shadow-sm
            min-h-[64px] select-none
            ${activeTab === tab.id ? tab.activeColor + ' shadow-md' : tab.inactiveColor}
            ${hidden.includes(tab.id) ? 'opacity-40 outline-dashed outline-2 outline-slate-400' : ''}
          `}
          title={hidden.includes(tab.id) ? 'Hidden for everyone else' : undefined}
        >
          <span className="text-2xl leading-none">{tab.icon}</span>
          <span className="leading-none tracking-wide">{tab.label}</span>
        </motion.button>
      ))}
    </nav>
  );
}
