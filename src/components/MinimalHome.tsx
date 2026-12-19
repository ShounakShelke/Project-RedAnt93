import React, { useMemo, useRef, useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import {
  Briefcase,
  Coffee,
  Flame,
  LayoutGrid,
  Maximize2,
  Minimize2,
  Monitor,
  Moon,
  Pause,
  Play,
  RotateCcw,
  Search,
  Sun,
  Timer,
  X,
} from 'lucide-react';
import type { PomodoroState } from './CenterClockWidget';
import type { ExamItem, HomePreferences, MindNote, ModalType, Theme, TodoItem } from '../types';

interface MinimalHomeProps {
  now: Date;
  theme: Theme;
  prefs: HomePreferences;
  dailyPct: number;
  streakCount: number;
  pomodoro: PomodoroState;
  isBrowserFullscreen: boolean;
  todos: TodoItem[];
  notes: MindNote[];
  exams: ExamItem[];
  onChangeMode: (mode: 'chill' | 'work') => void;
  onToggleTheme: () => void;
  onToggleBrowserFullscreen: () => void;
  onOpenLockScreen: () => void;
  onOpenPureClockFS: () => void;
  onOpenModal: (modal: ModalType) => void;
  onTogglePomo: () => void;
  onResetPomo: () => void;
}

interface SearchTarget {
  id: string;
  title: string;
  subtitle: string;
  action: () => void;
}

const STUDIO_SHORTCUTS: Array<{
  id: ModalType;
  title: string;
  subtitle: string;
  keywords: string;
}> = [
  { id: 'todos', title: "Today's Todos", subtitle: 'Tasks & quick links', keywords: 'todo task plan checklist' },
  { id: 'reminders', title: 'Reminders', subtitle: 'Timed study alerts', keywords: 'remind alarm alert notification' },
  { id: 'journal', title: 'Daily Journal', subtitle: 'Morning & night log', keywords: 'journal diary mood note' },
  { id: 'vocab', title: 'Daily Vocab', subtitle: 'Hourly flashcard widget', keywords: 'vocab word language daily' },
  { id: 'skills', title: 'Daily Skills', subtitle: 'Target progress tracker', keywords: 'skill target reading writing listening speaking' },
  { id: 'quiz', title: 'Flashcards Studio', subtitle: 'Spaced repetition practice', keywords: 'flashcard quiz srs deck german english' },
  { id: 'lab', title: 'Writing & Speaking Lab', subtitle: 'Drafts & exam prompts', keywords: 'writing speaking essay ielts goethe' },
  { id: 'mocks', title: 'Mock Exams & Timers', subtitle: 'Timed exam sections', keywords: 'mock exam test timer ielts goethe' },
  { id: 'dsa', title: 'Python DSA Lab', subtitle: 'Algorithms & code notes', keywords: 'dsa python leetcode algo code' },
  { id: 'mldl', title: 'ML / LLM Hub', subtitle: 'Models, papers & tracks', keywords: 'ml dl llm ai machine learning deep learning' },
  { id: 'research', title: 'Research Studio', subtitle: 'Papers & internships', keywords: 'research paper internship venue' },
  { id: 'semester', title: 'Semester Tracker', subtitle: 'Courses, credits & deadlines', keywords: 'semester course class grade' },
  { id: 'notes', title: 'Notes Vault', subtitle: 'Structured mind notes', keywords: 'notes mind vault markdown' },
  { id: 'resources', title: 'Resources', subtitle: 'Curated links & tools', keywords: 'resource link bookmark tool' },
  { id: 'log', title: 'History & Analytics', subtitle: 'Archives & weekly totals', keywords: 'analytics history archive log stats' },
  { id: 'google', title: 'Google Sync', subtitle: 'Tasks & Calendar bridge', keywords: 'google calendar tasks sync phone' },
  { id: 'widgets', title: 'Widget Store', subtitle: 'Manage desktop widgets', keywords: 'widget store layout visibility' },
  { id: 'settings', title: 'Settings', subtitle: 'Theme, sync, clock & goals', keywords: 'settings config preferences sync backup' },
];

export const MinimalHome: React.FC<MinimalHomeProps> = ({
  now,
  theme,
  prefs,
  dailyPct,
  streakCount,
  pomodoro,
  isBrowserFullscreen,
  todos,
  notes,
  exams,
  onChangeMode,
  onToggleTheme,
  onToggleBrowserFullscreen,
  onOpenLockScreen,
  onOpenPureClockFS,
  onOpenModal,
  onTogglePomo,
  onResetPomo,
}) => {
  const [query, setQuery] = useState('');
  const [searchFocused, setSearchFocused] = useState(false);
  const inputRef = useRef<HTMLInputElement>(null);

  const rawHours = now.getHours();
  const displayHours = prefs.clock24h
    ? String(rawHours).padStart(2, '0')
    : String(rawHours % 12 || 12);
  const displayMinutes = String(now.getMinutes()).padStart(2, '0');
  const displaySeconds = String(now.getSeconds()).padStart(2, '0');
  const ampm = rawHours >= 12 ? 'PM' : 'AM';

  const dateStr = now.toLocaleDateString('en-US', {
    weekday: 'long',
    month: 'long',
    day: 'numeric',
  });

  const nextExam = useMemo(() => {
    const todayMs = new Date(now.getFullYear(), now.getMonth(), now.getDate()).getTime();
    const upcoming = exams
      .map((exam) => {
        const d = new Date(`${exam.exam_date}T00:00:00`);
        const days = Math.ceil((d.getTime() - todayMs) / (1000 * 60 * 60 * 24));
        return { ...exam, days };
      })
      .filter((e) => Number.isFinite(e.days) && e.days >= 0)
      .sort((a, b) => a.days - b.days);
    return upcoming[0] ?? null;
  }, [exams, now]);

  const searchResults = useMemo<SearchTarget[]>(() => {
    const q = query.trim().toLowerCase();
    if (!q) return [];

    const out: SearchTarget[] = [];

    for (const s of STUDIO_SHORTCUTS) {
      if (
        s.title.toLowerCase().includes(q) ||
        s.subtitle.toLowerCase().includes(q) ||
        s.keywords.includes(q)
      ) {
        out.push({
          id: `studio-${s.id}`,
          title: s.title,
          subtitle: s.subtitle,
          action: () => onOpenModal(s.id),
        });
      }
    }

    if ('focus mode timer pomodoro'.includes(q)) {
      out.push({
        id: 'action-focus',
        title: 'Focus Mode (Fullscreen Clock)',
        subtitle: 'Distraction-free timer & focus note',
        action: onOpenPureClockFS,
      });
    }

    if ('lock screen lockscreen'.includes(q)) {
      out.push({
        id: 'action-lockscreen',
        title: 'Lock Screen',
        subtitle: '24/7 password-protected lock screen',
        action: onOpenLockScreen,
      });
    }

    for (const t of todos) {
      if (t.title.toLowerCase().includes(q)) {
        out.push({
          id: `todo-${t.id}`,
          title: t.title,
          subtitle: t.done ? 'Todo · Completed' : 'Todo · Pending',
          action: () => onOpenModal('todos'),
        });
      }
    }

    for (const n of notes) {
      if (n.title.toLowerCase().includes(q) || n.content.toLowerCase().includes(q)) {
        out.push({
          id: `note-${n.id}`,
          title: n.title,
          subtitle: `Note · ${n.category}`,
          action: () => onOpenModal('notes'),
        });
      }
    }

    return out.slice(0, 6);
  }, [query, todos, notes, onOpenModal, onOpenPureClockFS, onOpenLockScreen]);

  const handleSearchSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const q = query.trim();
    if (!q) return;
    if (searchResults.length > 0) {
      searchResults[0].action();
      setQuery('');
      setSearchFocused(false);
      inputRef.current?.blur();
      return;
    }
    window.open(`https://www.google.com/search?q=${encodeURIComponent(q)}`, '_blank', 'noopener,noreferrer');
    setQuery('');
    setSearchFocused(false);
    inputRef.current?.blur();
  };

  const pomoMin = String(Math.floor(pomodoro.secondsLeft / 60)).padStart(2, '0');
  const pomoSec = String(pomodoro.secondsLeft % 60).padStart(2, '0');

  return (
    <div className="relative flex min-h-screen flex-col justify-between px-4 pb-28 pt-5 sm:px-7 sm:pt-6">
      {/* Top Minimal Corner Controls (BetterTab-inspired) */}
      <div className="relative z-30 flex items-center justify-between gap-3">
        {/* Top-Left: Chill / Work Mode Switcher Pill */}
        <div
          className="glass flex items-center gap-1 rounded-full p-1"
          role="group"
          aria-label="Workspace mode"
        >
          {(['chill', 'work'] as const).map((mode) => {
            const active = prefs.homeMode === mode;
            return (
              <button
                key={mode}
                type="button"
                onClick={() => onChangeMode(mode)}
                className={`relative flex items-center gap-1.5 rounded-full px-3.5 py-1.5 text-[12px] font-semibold transition-colors ${
                  active
                    ? theme === 'dark'
                      ? 'text-[#090d16]'
                      : 'text-white'
                    : 'text-[var(--ink-2)] hover:text-[var(--ink)]'
                }`}
              >
                {active && (
                  <motion.span
                    layoutId="home-mode-pill"
                    transition={{ type: 'spring', stiffness: 420, damping: 32 }}
                    className={`absolute inset-0 rounded-full ${
                      theme === 'dark'
                        ? 'bg-[#f4f7fc] shadow-[0_2px_14px_rgba(244,247,252,0.35)]'
                        : 'bg-[#3d1c4f] shadow-[0_2px_12px_rgba(61,28,79,0.28)]'
                    }`}
                  />
                )}
                <span className="relative z-10 flex items-center gap-1.5">
                  {mode === 'chill' ? (
                    <Coffee className="h-3.5 w-3.5" />
                  ) : (
                    <Briefcase className="h-3.5 w-3.5" />
                  )}
                  <span className="capitalize">{mode}</span>
                </span>
              </button>
            );
          })}
        </div>

        {/* Top-Right: Fullscreen, Lock Screen, Apps Grid, Theme Toggle */}
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={onToggleBrowserFullscreen}
            title={
              isBrowserFullscreen
                ? 'Exit Fullscreen (like Fn+F11)'
                : 'Take Over Fullscreen (hide browser like Fn+F11)'
            }
            aria-label={isBrowserFullscreen ? 'Exit Fullscreen' : 'Enter Fullscreen'}
            className={`glass grid h-10 w-10 place-items-center rounded-full text-[var(--ink)] transition-all hover:scale-105 hover:border-[var(--border-active)] ${
              isBrowserFullscreen ? 'border-[var(--accent)] text-[var(--accent)]' : ''
            }`}
          >
            {isBrowserFullscreen ? (
              <Minimize2 className="h-[17px] w-[17px]" />
            ) : (
              <Maximize2 className="h-[17px] w-[17px]" />
            )}
          </button>

          <button
            type="button"
            onClick={onOpenLockScreen}
            title="Lock Screen (24/7 focus lock)"
            aria-label="Open Lock Screen"
            className="glass grid h-10 w-10 place-items-center rounded-full text-[var(--ink)] transition-all hover:scale-105 hover:border-[var(--border-active)]"
          >
            <Monitor className="h-[17px] w-[17px]" />
          </button>

          <button
            type="button"
            onClick={() => onOpenModal('apps')}
            title="All Studios & Widgets"
            aria-label="Open Studios Launcher"
            className="glass grid h-10 w-10 place-items-center rounded-full text-[var(--ink)] transition-all hover:scale-105 hover:border-[var(--border-active)]"
          >
            <LayoutGrid className="h-[17px] w-[17px]" />
          </button>

          <button
            type="button"
            onClick={onToggleTheme}
            title={
              theme === 'dark'
                ? 'Switch to Solar Berry (Light)'
                : 'Switch to Cyber Midnight (Dark)'
            }
            aria-label="Toggle theme"
            className="glass grid h-10 w-10 place-items-center rounded-full text-[var(--ink)] transition-all hover:scale-105 hover:border-[var(--border-active)]"
          >
            {theme === 'dark' ? (
              <Moon className="h-[17px] w-[17px] text-[#8ceaef]" />
            ) : (
              <Sun className="h-[17px] w-[17px] text-[#cf386d]" />
            )}
          </button>
        </div>
      </div>

      {/* Center Minimal Hero Clock */}
      <div className="pointer-events-none relative z-10 flex flex-1 flex-col items-center justify-center py-6 text-center">
        <motion.div
          initial={{ opacity: 0, y: 14 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.65, ease: [0.22, 1, 0.36, 1] }}
          className="pointer-events-auto flex flex-col items-center"
        >
          <div className="mb-1 text-[clamp(15px,1.5vw,21px)] font-medium tracking-wide text-[var(--ink)]/90">
            {dateStr}
          </div>

          <button
            type="button"
            onClick={onOpenPureClockFS}
            title="Click for distraction-free Focus Clock"
            className="group relative flex items-baseline justify-center leading-none focus:outline-none"
            style={{
              opacity: prefs.clockOpacity,
              transform: `scale(${prefs.clockScale})`,
              transformOrigin: 'center center',
            }}
          >
            <span
              className="font-display text-[clamp(96px,22vw,260px)] font-bold tracking-[-0.045em] tabular-nums text-[var(--ink)] transition-opacity duration-300 group-hover:opacity-100"
              style={{
                textShadow:
                  theme === 'dark'
                    ? '0 12px 48px rgba(46, 74, 209, 0.32), 0 0 80px rgba(140, 234, 239, 0.14)'
                    : '0 12px 40px rgba(61, 28, 79, 0.16)',
              }}
            >
              {displayHours}:{displayMinutes}
            </span>
            {prefs.showSeconds && (
              <span className="ml-2 font-mono text-[clamp(22px,4vw,48px)] font-semibold text-[var(--accent)]">
                {displaySeconds}
              </span>
            )}
            {!prefs.clock24h && !prefs.showSeconds && (
              <span className="ml-2 self-end pb-[clamp(12px,2.8vw,34px)] font-mono text-[clamp(14px,1.8vw,22px)] font-semibold tracking-wider text-[var(--ink-2)]">
                {ampm}
              </span>
            )}
          </button>

          {/* Subtle Contextual Status Row (Work mode or running Pomodoro or Exam chip) */}
          <AnimatePresence>
            {(prefs.homeMode === 'work' || pomodoro.running || (prefs.showExamsChip && nextExam)) && (
              <motion.div
                initial={{ opacity: 0, y: 10 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: 8 }}
                transition={{ duration: 0.28 }}
                className="mt-5 flex flex-wrap items-center justify-center gap-2"
              >
                {(prefs.homeMode === 'work' || pomodoro.running) && (
                  <div className="glass flex items-center gap-2 rounded-full px-3.5 py-1.5 text-xs">
                    <Timer
                      className={`h-3.5 w-3.5 text-[var(--accent)] ${
                        pomodoro.running ? 'animate-pulse' : ''
                      }`}
                    />
                    <span className="font-mono font-semibold tabular-nums text-[var(--ink)]">
                      {pomoMin}:{pomoSec}
                    </span>
                    <button
                      type="button"
                      onClick={onTogglePomo}
                      className="rounded-full bg-[var(--surface-sub)] p-1 text-[var(--ink)] transition hover:bg-[var(--accent-soft)] hover:text-[var(--accent)]"
                      title={pomodoro.running ? 'Pause Pomodoro' : 'Start Pomodoro'}
                    >
                      {pomodoro.running ? (
                        <Pause className="h-3 w-3" />
                      ) : (
                        <Play className="h-3 w-3" />
                      )}
                    </button>
                    <button
                      type="button"
                      onClick={onResetPomo}
                      className="rounded-full bg-[var(--surface-sub)] p-1 text-[var(--ink-2)] transition hover:text-[var(--ink)]"
                      title="Reset Pomodoro"
                    >
                      <RotateCcw className="h-3 w-3" />
                    </button>
                  </div>
                )}

                {prefs.homeMode === 'work' && (
                  <button
                    type="button"
                    onClick={() => onOpenModal('skills')}
                    className="glass flex items-center gap-2 rounded-full px-3.5 py-1.5 text-xs transition hover:border-[var(--border-active)]"
                  >
                    <Flame className="h-3.5 w-3.5 text-orange-400" />
                    <span className="font-mono font-semibold text-[var(--ink)]">
                      {streakCount}d
                    </span>
                    <span className="h-3 w-[1px] bg-[var(--border-outer)]" />
                    <span className="font-mono font-semibold text-[var(--accent)]">
                      {dailyPct}%
                    </span>
                  </button>
                )}

                {prefs.showExamsChip && nextExam && (
                  <button
                    type="button"
                    onClick={() => onOpenModal('mocks')}
                    className="glass flex items-center gap-2 rounded-full px-3.5 py-1.5 text-xs transition hover:border-[var(--border-active)]"
                  >
                    <span className="h-1.5 w-1.5 rounded-full bg-[var(--accent)]" />
                    <span className="font-medium text-[var(--ink)]">{nextExam.name}</span>
                    <span className="font-mono font-semibold text-[var(--accent)]">
                      {nextExam.days}d
                    </span>
                  </button>
                )}
              </motion.div>
            )}
          </AnimatePresence>
        </motion.div>
      </div>

      {/* Bottom Search Pill (Right above the Dock, BetterTab-inspired) */}
      <div className="relative z-30 mx-auto w-full max-w-[340px]">
        <AnimatePresence>
          {searchFocused && query.trim().length > 0 && (
            <motion.div
              initial={{ opacity: 0, y: 10, scale: 0.97 }}
              animate={{ opacity: 1, y: 0, scale: 1 }}
              exit={{ opacity: 0, y: 8, scale: 0.97 }}
              transition={{ duration: 0.18 }}
              className="glass mb-2 overflow-hidden rounded-2xl p-1.5 shadow-2xl"
            >
              {searchResults.length > 0 ? (
                <div className="flex flex-col gap-0.5">
                  {searchResults.map((res) => (
                    <button
                      key={res.id}
                      type="button"
                      onMouseDown={(e) => {
                        e.preventDefault();
                        res.action();
                        setQuery('');
                        setSearchFocused(false);
                      }}
                      className="flex flex-col rounded-xl px-3 py-2 text-left transition hover:bg-[var(--surface-sub)]"
                    >
                      <span className="text-xs font-semibold text-[var(--ink)]">{res.title}</span>
                      <span className="text-[10.5px] text-[var(--ink-3)]">{res.subtitle}</span>
                    </button>
                  ))}
                </div>
              ) : (
                <button
                  type="button"
                  onMouseDown={(e) => {
                    e.preventDefault();
                    window.open(
                      `https://www.google.com/search?q=${encodeURIComponent(query.trim())}`,
                      '_blank',
                      'noopener,noreferrer'
                    );
                    setQuery('');
                    setSearchFocused(false);
                  }}
                  className="flex w-full items-center gap-2 rounded-xl px-3 py-2 text-left text-xs text-[var(--ink-2)] transition hover:bg-[var(--surface-sub)] hover:text-[var(--ink)]"
                >
                  <Search className="h-3.5 w-3.5 text-[var(--accent)]" />
                  <span className="truncate">Search Google for &ldquo;{query.trim()}&rdquo;</span>
                </button>
              )}
            </motion.div>
          )}
        </AnimatePresence>

        <form onSubmit={handleSearchSubmit} className="relative">
          <input
            ref={inputRef}
            type="text"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            onFocus={() => setSearchFocused(true)}
            onBlur={() => setTimeout(() => setSearchFocused(false), 120)}
            placeholder="Search"
            aria-label="Search studios, todos, notes, or Google"
            className="glass w-full rounded-full py-2.5 pl-5 pr-11 text-[13px] font-medium text-[var(--ink)] placeholder:text-[var(--ink-2)] focus:border-[var(--border-active)] focus:outline-none"
          />
          {query ? (
            <button
              type="button"
              onClick={() => setQuery('')}
              aria-label="Clear search"
              className="absolute right-3.5 top-1/2 -translate-y-1/2 text-[var(--ink-2)] transition hover:text-[var(--ink)]"
            >
              <X className="h-4 w-4" />
            </button>
          ) : (
            <button
              type="submit"
              aria-label="Submit search"
              className="absolute right-3.5 top-1/2 -translate-y-1/2 text-[var(--ink-2)] transition hover:text-[var(--ink)]"
            >
              <Search className="h-4 w-4" />
            </button>
          )}
        </form>
      </div>
    </div>
  );
};
