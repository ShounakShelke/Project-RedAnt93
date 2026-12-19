import React, { useMemo, useRef, useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import {
  LayoutDashboard,
  LayoutGrid,
  Lock,
  Maximize2,
  Minimize2,
  Moon,
  Pause,
  Play,
  RotateCcw,
  Search,
  Settings2,
  SlidersHorizontal,
  Sparkles,
  Sun,
  Timer,
  Volume2,
  VolumeX,
  X,
} from 'lucide-react';
import type { PomodoroState } from './CenterClockWidget';
import { RedAntLogo } from './RedAntLogo';
import type { ExamItem, HomePreferences, ModalType, Theme } from '../types';

interface MinimalHomeProps {
  now: Date;
  theme: Theme;
  prefs: HomePreferences;
  dailyPct: number;
  streakCount: number;
  pomodoro: PomodoroState;
  isBrowserFullscreen: boolean;
  vantaEnabled: boolean;
  ambientActive: boolean;
  widgetScreenOpen: boolean;
  exams: ExamItem[];
  onUpdatePrefs: (patch: Partial<HomePreferences>) => void;
  onToggleTheme: () => void;
  onToggleVanta: () => void;
  onToggleAmbient: () => void;
  onToggleBrowserFullscreen: () => void;
  onOpenLockScreen: () => void;
  onOpenWidgetScreen: () => void;
  onOpenPureClockFS: () => void;
  onOpenModal: (modal: ModalType) => void;
  onTogglePomo: () => void;
  onResetPomo: () => void;
}

export const MinimalHome: React.FC<MinimalHomeProps> = ({
  now,
  theme,
  prefs,
  dailyPct,
  streakCount,
  pomodoro,
  isBrowserFullscreen,
  vantaEnabled,
  ambientActive,
  widgetScreenOpen,
  exams,
  onUpdatePrefs,
  onToggleTheme,
  onToggleVanta,
  onToggleAmbient,
  onToggleBrowserFullscreen,
  onOpenLockScreen,
  onOpenWidgetScreen,
  onOpenPureClockFS,
  onOpenModal,
  onTogglePomo,
  onResetPomo,
}) => {
  const [query, setQuery] = useState('');
  const [ccOpen, setCcOpen] = useState(false);
  const [activeTopToggle, setActiveTopToggle] = useState<'lock' | 'widgets'>(
    widgetScreenOpen ? 'widgets' : 'lock'
  );
  const inputRef = useRef<HTMLInputElement>(null);
  const swipeStartRef = useRef<{ x: number; y: number } | null>(null);

  const handleTouchStart = (e: React.TouchEvent<HTMLDivElement>) => {
    if (widgetScreenOpen || e.touches.length !== 1) return;
    const target = e.target as HTMLElement | null;
    if (target?.closest('nav, input, textarea, button, a')) return;
    swipeStartRef.current = { x: e.touches[0].clientX, y: e.touches[0].clientY };
  };

  const handleTouchEnd = (e: React.TouchEvent<HTMLDivElement>) => {
    const start = swipeStartRef.current;
    swipeStartRef.current = null;
    if (!start || widgetScreenOpen || e.changedTouches.length !== 1) return;
    const dx = e.changedTouches[0].clientX - start.x;
    const dy = e.changedTouches[0].clientY - start.y;
    // Clear right-to-left horizontal swipe opens Widgets screen
    if (dx < -70 && Math.abs(dy) < 60) {
      setActiveTopToggle('widgets');
      onOpenWidgetScreen();
    }
  };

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

  const handleGoogleSearch = (e: React.FormEvent) => {
    e.preventDefault();
    const q = query.trim();
    if (!q) return;
    window.open(
      `https://www.google.com/search?q=${encodeURIComponent(q)}`,
      '_blank',
      'noopener,noreferrer'
    );
    setQuery('');
    inputRef.current?.blur();
  };

  const pomoMin = String(Math.floor(pomodoro.secondsLeft / 60)).padStart(2, '0');
  const pomoSec = String(pomodoro.secondsLeft % 60).padStart(2, '0');

  return (
    <div
      onTouchStart={handleTouchStart}
      onTouchEnd={handleTouchEnd}
      className="relative flex min-h-screen flex-col justify-between px-4 pb-28 pt-5 sm:px-7 sm:pt-6"
    >
      {/* Top Minimal Corner Controls (macOS Liquid Glass) */}
      <div className="relative z-40 flex items-start justify-between gap-2 sm:gap-3">
        {/* Top-Left: 2-Mode Toggle Pill — Icon-only on Mobile, Icon+Text on Desktop + Brand under toggle */}
        <div className="flex flex-col items-start gap-2">
          <div
            className="liquid-glass flex h-10 items-center gap-1 rounded-full p-1"
            role="group"
            aria-label="Lock Screen and Widgets mode toggle"
          >
            <button
              type="button"
              onClick={() => {
                setActiveTopToggle('lock');
                onOpenLockScreen();
              }}
              title="Lock Screen (Option+L)"
              aria-label="Lock Screen"
              className={`relative flex h-8 items-center justify-center gap-1.5 whitespace-nowrap rounded-full px-2.5 text-[12px] font-semibold transition-colors sm:px-3.5 ${
                activeTopToggle === 'lock'
                  ? theme === 'dark'
                    ? 'text-[#090d16]'
                    : 'text-white'
                  : 'text-[var(--ink-2)] hover:text-[var(--ink)]'
              }`}
            >
              {activeTopToggle === 'lock' && (
                <motion.span
                  layoutId="top-mode-pill"
                  transition={{ type: 'spring', stiffness: 420, damping: 32 }}
                  className={`absolute inset-0 rounded-full ${
                    theme === 'dark'
                      ? 'bg-[var(--accent)] shadow-[0_2px_14px_var(--accent-glow)]'
                      : 'bg-[var(--ink)] shadow-[0_2px_12px_rgba(61,28,79,0.28)]'
                  }`}
                />
              )}
              <span className="relative z-10 flex items-center gap-1.5">
                <Lock className="h-4 w-4 sm:h-3.5 sm:w-3.5" />
                <span className="hidden sm:inline">Lock Screen</span>
              </span>
            </button>

            <button
              type="button"
              onClick={() => {
                setActiveTopToggle('widgets');
                onOpenWidgetScreen();
              }}
              title="Widgets (Option+W)"
              aria-label="Widgets"
              className={`relative flex h-8 items-center justify-center gap-1.5 whitespace-nowrap rounded-full px-2.5 text-[12px] font-semibold transition-colors sm:px-3.5 ${
                activeTopToggle === 'widgets'
                  ? theme === 'dark'
                    ? 'text-[#090d16]'
                    : 'text-white'
                  : 'text-[var(--ink-2)] hover:text-[var(--ink)]'
              }`}
            >
              {activeTopToggle === 'widgets' && (
                <motion.span
                  layoutId="top-mode-pill"
                  transition={{ type: 'spring', stiffness: 420, damping: 32 }}
                  className={`absolute inset-0 rounded-full ${
                    theme === 'dark'
                      ? 'bg-[var(--accent)] shadow-[0_2px_14px_var(--accent-glow)]'
                      : 'bg-[var(--ink)] shadow-[0_2px_12px_rgba(61,28,79,0.28)]'
                  }`}
                />
              )}
              <span className="relative z-10 flex items-center gap-1.5">
                <LayoutDashboard className="h-4 w-4 sm:h-3.5 sm:w-3.5" />
                <span className="hidden sm:inline">Widgets</span>
              </span>
            </button>
          </div>

          <div className="flex items-center gap-1.5 pl-1.5 opacity-90">
            <span className="grid h-5 w-5 place-items-center rounded-md bg-black">
              <RedAntLogo size={13} />
            </span>
            <span className="font-display text-[12px] font-bold tracking-tight text-[var(--ink)]">
              Project RedAnt93
            </span>
          </div>
        </div>

        {/* Top-Right: Fullscreen, Control Center, Apps Grid, Theme Toggle */}
        <div className="relative flex items-center gap-2">
          <button
            type="button"
            onClick={onToggleBrowserFullscreen}
            title={
              isBrowserFullscreen
                ? 'Exit Fullscreen (like Fn+F11)'
                : 'Take Over Fullscreen (hide browser like Fn+F11)'
            }
            aria-label={isBrowserFullscreen ? 'Exit Fullscreen' : 'Enter Fullscreen'}
            className={`liquid-glass grid h-10 w-10 place-items-center rounded-full text-[var(--ink)] transition-all hover:scale-105 hover:border-[var(--border-active)] ${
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
            onClick={() => setCcOpen((v) => !v)}
            title="macOS Control Center"
            aria-label="Open Control Center"
            className={`liquid-glass grid h-10 w-10 place-items-center rounded-full text-[var(--ink)] transition-all hover:scale-105 hover:border-[var(--border-active)] ${
              ccOpen ? 'border-[var(--accent)] text-[var(--accent)]' : ''
            }`}
          >
            <SlidersHorizontal className="h-[17px] w-[17px]" />
          </button>

          <button
            type="button"
            onClick={() => onOpenModal('apps')}
            title="All Studios & Apps"
            aria-label="Open Studios Launcher"
            className="liquid-glass grid h-10 w-10 place-items-center rounded-full text-[var(--ink)] transition-all hover:scale-105 hover:border-[var(--border-active)]"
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
            className="liquid-glass grid h-10 w-10 place-items-center rounded-full text-[var(--ink)] transition-all hover:scale-105 hover:border-[var(--border-active)]"
          >
            {theme === 'dark' ? (
              <Moon className="h-[17px] w-[17px] text-[#8ceaef]" />
            ) : (
              <Sun className="h-[17px] w-[17px] text-[#cf386d]" />
            )}
          </button>

          {/* macOS-style Control Center Popover */}
          <AnimatePresence>
            {ccOpen && (
              <motion.div
                initial={{ opacity: 0, y: -10, scale: 0.95 }}
                animate={{ opacity: 1, y: 0, scale: 1 }}
                exit={{ opacity: 0, y: -8, scale: 0.95 }}
                transition={{ duration: 0.2, ease: [0.22, 1, 0.36, 1] }}
                className="liquid-glass absolute right-0 top-12 z-50 w-[300px] space-y-3 rounded-3xl p-4 shadow-2xl"
              >
                <div className="flex items-center justify-between">
                  <span className="font-display text-sm font-bold text-[var(--ink)]">
                    Control Center
                  </span>
                  <button
                    type="button"
                    onClick={() => setCcOpen(false)}
                    className="rounded-full p-1 text-[var(--ink-2)] hover:text-[var(--ink)]"
                    aria-label="Close Control Center"
                  >
                    <X className="h-3.5 w-3.5" />
                  </button>
                </div>

                {/* Quick Toggles */}
                <div className="grid grid-cols-2 gap-2">
                  <button
                    type="button"
                    onClick={onToggleTheme}
                    className="chip-btn justify-center py-2 text-[11px]"
                  >
                    {theme === 'dark' ? (
                      <Moon className="h-3.5 w-3.5 text-[#8ceaef]" />
                    ) : (
                      <Sun className="h-3.5 w-3.5 text-[#cf386d]" />
                    )}
                    <span>{theme === 'dark' ? 'Midnight' : 'Solar'}</span>
                  </button>

                  <button
                    type="button"
                    onClick={onToggleVanta}
                    className={`chip-btn justify-center py-2 text-[11px] ${
                      vantaEnabled ? 'border-[var(--accent)] text-[var(--accent)]' : ''
                    }`}
                  >
                    <Sparkles className="h-3.5 w-3.5" />
                    <span>{vantaEnabled ? '3D BG ON' : 'Eco BG'}</span>
                  </button>

                  <button
                    type="button"
                    onClick={onToggleAmbient}
                    className={`chip-btn justify-center py-2 text-[11px] ${
                      ambientActive ? 'border-[var(--accent)] text-[var(--accent)]' : ''
                    }`}
                  >
                    {ambientActive ? (
                      <Volume2 className="h-3.5 w-3.5" />
                    ) : (
                      <VolumeX className="h-3.5 w-3.5" />
                    )}
                    <span>{ambientActive ? 'Noise ON' : 'Noise OFF'}</span>
                  </button>

                  <button
                    type="button"
                    onClick={() => onUpdatePrefs({ clock24h: !prefs.clock24h })}
                    className={`chip-btn justify-center py-2 text-[11px] ${
                      prefs.clock24h ? 'accent' : ''
                    }`}
                  >
                    <span>{prefs.clock24h ? '24-Hour' : '12-Hour'}</span>
                  </button>
                </div>

                {/* Live Sliders */}
                <div className="space-y-2.5 rounded-2xl bg-white/10 p-3 text-[11px]">
                  <label className="block space-y-1">
                    <div className="flex justify-between text-[var(--ink-2)]">
                      <span>Clock Size</span>
                      <span className="font-mono">{Math.round(prefs.clockScale * 100)}%</span>
                    </div>
                    <input
                      type="range"
                      min={0.7}
                      max={1.2}
                      step={0.05}
                      value={prefs.clockScale}
                      onChange={(e) => onUpdatePrefs({ clockScale: Number(e.target.value) })}
                      className="w-full accent-[var(--accent)]"
                    />
                  </label>

                  <label className="block space-y-1">
                    <div className="flex justify-between text-[var(--ink-2)]">
                      <span>Dock Size</span>
                      <span className="font-mono">
                        {Math.round((prefs.dockScale ?? 0.95) * 100)}%
                      </span>
                    </div>
                    <input
                      type="range"
                      min={0.75}
                      max={1.25}
                      step={0.05}
                      value={prefs.dockScale ?? 0.95}
                      onChange={(e) => onUpdatePrefs({ dockScale: Number(e.target.value) })}
                      className="w-full accent-[var(--accent)]"
                    />
                  </label>

                  <label className="block space-y-1">
                    <div className="flex justify-between text-[var(--ink-2)]">
                      <span>Clock Fade</span>
                      <span className="font-mono">{Math.round(prefs.clockOpacity * 100)}%</span>
                    </div>
                    <input
                      type="range"
                      min={0.35}
                      max={1}
                      step={0.05}
                      value={prefs.clockOpacity}
                      onChange={(e) => onUpdatePrefs({ clockOpacity: Number(e.target.value) })}
                      className="w-full accent-[var(--accent)]"
                    />
                  </label>

                  <label className="block space-y-1">
                    <div className="flex justify-between text-[var(--ink-2)]">
                      <span>Night Dim</span>
                      <span className="font-mono">{Math.round(prefs.nightDim * 100)}%</span>
                    </div>
                    <input
                      type="range"
                      min={0}
                      max={0.65}
                      step={0.05}
                      value={prefs.nightDim}
                      onChange={(e) => onUpdatePrefs({ nightDim: Number(e.target.value) })}
                      className="w-full accent-[var(--accent)]"
                    />
                  </label>
                </div>

                {/* Footer Shortcuts */}
                <div className="grid grid-cols-2 gap-2">
                  <button
                    type="button"
                    onClick={() => {
                      setCcOpen(false);
                      setActiveTopToggle('widgets');
                      onOpenWidgetScreen();
                    }}
                    className="chip-btn justify-center py-2 text-[11px]"
                  >
                    <LayoutDashboard className="h-3.5 w-3.5 text-[var(--accent)]" />
                    <span>Explorer</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setCcOpen(false);
                      onOpenModal('settings');
                    }}
                    className="chip-btn justify-center py-2 text-[11px]"
                  >
                    <Settings2 className="h-3.5 w-3.5" />
                    <span>Settings</span>
                  </button>
                </div>
              </motion.div>
            )}
          </AnimatePresence>
        </div>
      </div>

      {/* Center Minimal Hero Clock (AM/PM above, theme-matched seconds below) */}
      <div className="pointer-events-none relative z-10 flex flex-1 flex-col items-center justify-center py-4 text-center">
        <motion.div
          initial={{ opacity: 0, y: 14 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.65, ease: [0.22, 1, 0.36, 1] }}
          className="pointer-events-auto flex flex-col items-center"
        >
          <div className="mb-1 text-[clamp(16px,1.7vw,24px)] font-medium tracking-wide text-[var(--ink)]/92">
            {dateStr}
          </div>

          <button
            type="button"
            onClick={onOpenPureClockFS}
            title="Click for distraction-free Focus Clock"
            className="group relative flex items-center justify-center leading-none focus:outline-none"
            style={{
              opacity: prefs.clockOpacity,
              transform: `scale(${prefs.clockScale})`,
              transformOrigin: 'center center',
            }}
          >
            <span
              className="font-display text-[clamp(100px,22vw,270px)] font-bold tracking-[-0.045em] tabular-nums text-[var(--ink)] transition-opacity duration-300 group-hover:opacity-100"
              style={{
                textShadow:
                  theme === 'dark'
                    ? '0 14px 56px rgba(46, 74, 209, 0.36), 0 0 90px rgba(140, 234, 239, 0.16)'
                    : '0 14px 44px rgba(61, 28, 79, 0.18)',
              }}
            >
              {displayHours}:{displayMinutes}
            </span>

            {/* Right Stack: AM/PM above, theme-matched seconds below */}
            <div className="ml-2.5 flex flex-col items-start justify-center gap-1 self-center font-mono leading-none sm:ml-4 sm:gap-1.5">
              {!prefs.clock24h && (
                <span className="text-[clamp(13px,1.8vw,24px)] font-semibold tracking-wider text-[var(--ink-2)]">
                  {ampm}
                </span>
              )}
              <span
                className="text-[clamp(20px,3.2vw,42px)] font-bold tabular-nums text-[var(--accent)]"
                style={{ textShadow: '0 0 22px var(--accent-glow)' }}
              >
                {displaySeconds}
              </span>
            </div>
          </button>

          {/* Status Pills below Clock (Pomodoro, Streak/Target, Next Exam) */}
          <motion.div
            initial={{ opacity: 0, y: 10 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ delay: 0.14, duration: 0.35 }}
            className="mt-5 flex flex-wrap items-center justify-center gap-2.5"
          >
            <div className="liquid-glass flex items-center gap-2 rounded-full px-3.5 py-1.5 text-xs">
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

            <button
              type="button"
              onClick={() => onOpenModal('skills')}
              className="liquid-glass flex items-center gap-2 rounded-full px-3.5 py-1.5 text-xs transition hover:border-[var(--border-active)]"
            >
              <span className="text-orange-400">🔥</span>
              <span className="font-mono font-semibold text-[var(--ink)]">{streakCount}d</span>
              <span className="h-3 w-[1px] bg-[var(--border-outer)]" />
              <span className="font-mono font-semibold text-[var(--accent)]">{dailyPct}%</span>
            </button>

            {prefs.showExamsChip && nextExam && (
              <button
                type="button"
                onClick={() => onOpenModal('mocks')}
                className="liquid-glass flex items-center gap-2 rounded-full px-3.5 py-1.5 text-xs transition hover:border-[var(--border-active)]"
              >
                <span className="h-1.5 w-1.5 rounded-full bg-[var(--accent)]" />
                <span className="font-medium text-[var(--ink)]">{nextExam.name}</span>
                <span className="font-mono font-semibold text-[var(--accent)]">
                  {nextExam.days}d
                </span>
              </button>
            )}
          </motion.div>

          {/* Pure Google Search Bar (moved higher, directly below status pills) */}
          <form
            onSubmit={handleGoogleSearch}
            className="relative mt-7 w-full max-w-[390px] sm:mt-8 sm:max-w-[440px]"
          >
            <input
              ref={inputRef}
              type="text"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Search Google..."
              aria-label="Search Google"
              className="liquid-glass w-full rounded-full py-3 pl-5 pr-11 text-[13.5px] font-medium text-[var(--ink)] placeholder:text-[var(--ink-2)] focus:border-[var(--border-active)] focus:outline-none"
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
                aria-label="Search Google"
                className="absolute right-3.5 top-1/2 -translate-y-1/2 text-[var(--accent)] transition hover:scale-110"
              >
                <Search className="h-4 w-4" />
              </button>
            )}
          </form>
        </motion.div>
      </div>
    </div>
  );
};
