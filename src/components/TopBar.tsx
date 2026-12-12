import React from 'react';
import { motion } from 'framer-motion';
import { Flame, LayoutGrid, Lock, Monitor, Moon, RefreshCw, Settings2, Sun, WifiOff } from 'lucide-react';
import { RedAntLogo } from './RedAntLogo';
import type { RealtimeConnectionStatus } from '../lib/supabase';
import type { LangMode, Theme } from '../types';

interface TopBarProps {
  theme: Theme;
  mode: LangMode;
  streakCount: number;
  dailyPct: number;
  editMode: boolean;
  isOnline: boolean;
  syncing: boolean;
  realtimeStatus: RealtimeConnectionStatus;
  queuedCount: number;
  onToggleTheme: () => void;
  onChangeMode: (mode: LangMode) => void;
  onToggleEditMode: () => void;
  onOpenSettings: () => void;
  onLockGate: () => void;
  onOpenLockScreen: () => void;
  onResetModal: () => void;
}

const MODES: Array<{ id: LangMode; label: string }> = [
  { id: 'en-de', label: 'General' },
  { id: 'en', label: 'English' },
  { id: 'de', label: 'Deutsch' },
];

export const TopBar: React.FC<TopBarProps> = ({
  theme,
  mode,
  streakCount,
  dailyPct,
  editMode,
  isOnline,
  syncing,
  realtimeStatus,
  queuedCount,
  onToggleTheme,
  onChangeMode,
  onToggleEditMode,
  onOpenSettings,
  onLockGate,
  onOpenLockScreen,
  onResetModal,
}) => {
  return (
    <div className="sticky top-0 z-40 mx-auto max-w-[1220px] px-4 pb-1 pt-3">
      <header className="glass top-pill flex flex-wrap items-center justify-between gap-2 px-3 py-1.5">
        {/* Left: Brand */}
        <button
          type="button"
          onClick={onResetModal}
          className="group flex items-center gap-2 text-left focus:outline-none"
        >
          <motion.div
            whileHover={{ scale: 1.08, rotate: -5 }}
            whileTap={{ scale: 0.94 }}
            transition={{ type: 'spring', stiffness: 420, damping: 20 }}
            className="grid h-8 w-8 place-items-center rounded-full border border-red-500/35 bg-[#0a0a0c] shadow-[0_4px_18px_rgba(225,29,72,0.3)]"
          >
            <RedAntLogo size={18} />
          </motion.div>
          <div className="flex items-center gap-2">
            <span className="font-display text-[14px] font-bold tracking-tight text-[var(--ink)]">
              Project RedAnt93
            </span>
            {!isOnline ? (
              <span
                title={`Offline (${queuedCount} queued)`}
                className="inline-flex items-center gap-1 rounded-full bg-amber-500/15 px-2 py-0.5 text-[10px] font-medium text-amber-400"
              >
                <WifiOff className="h-3 w-3" />
                {queuedCount > 0 ? queuedCount : 'Offline'}
              </span>
            ) : syncing ? (
              <span
                title="Syncing with Supabase"
                className="inline-flex items-center gap-1 rounded-full bg-sky-500/15 px-2 py-0.5 text-[10px] font-medium text-sky-400"
              >
                <RefreshCw className="h-2.5 w-2.5 animate-spin" />
                Sync
              </span>
            ) : realtimeStatus === 'live' ? (
              <span
                title="Realtime cloud sync active across devices"
                className="inline-flex items-center gap-1 rounded-full bg-emerald-500/15 px-2 py-0.5 text-[10px] font-medium text-emerald-400"
              >
                <span className="h-1.5 w-1.5 rounded-full bg-emerald-400 shadow-[0_0_8px_#34d399]" />
                Live
              </span>
            ) : null}
          </div>
        </button>

        {/* Center: 3-Mode Segmented Glass Switcher */}
        <div className="seg relative" role="tablist" aria-label="Language focus mode">
          {MODES.map((m) => {
            const active = mode === m.id;
            return (
              <button
                key={m.id}
                type="button"
                role="tab"
                aria-selected={active}
                onClick={() => onChangeMode(m.id)}
                className={`seg-btn ${active ? 'active' : ''}`}
              >
                {active && (
                  <motion.span
                    layoutId="topModePill"
                    transition={{ type: 'spring', stiffness: 460, damping: 34 }}
                    className="absolute inset-0 -z-10 rounded-full bg-[var(--ink)] shadow-sm"
                  />
                )}
                {m.label}
              </button>
            );
          })}
        </div>

        {/* Right: Streak, Theme, Edit, Settings, Gate Lock, 24/7 Lock Screen */}
        <div className="flex flex-wrap items-center gap-1.5">
          <button
            type="button"
            onClick={onOpenSettings}
            title="Strict Streak (increments when Daily Target >= 70%, 02:00 AM cutoff or Night Wrap-Up)"
            className="chip-btn"
          >
            <Flame
              className={`h-3.5 w-3.5 ${
                dailyPct >= 70 ? 'fill-orange-500 text-orange-500' : 'text-orange-400'
              }`}
            />
            <span className="font-mono font-semibold">{streakCount}d</span>
          </button>

          <button
            type="button"
            onClick={onToggleTheme}
            className="chip-btn"
            title="Toggle Pure Black / Ultra-Light Theme"
          >
            {theme === 'dark' ? (
              <>
                <Moon className="h-3.5 w-3.5 text-indigo-300" />
                <span className="hidden sm:inline">Pure Black</span>
              </>
            ) : (
              <>
                <Sun className="h-3.5 w-3.5 text-amber-500" />
                <span className="hidden sm:inline">Ultra Light</span>
              </>
            )}
          </button>

          <button
            type="button"
            onClick={onToggleEditMode}
            className={`chip-btn ${editMode ? 'accent' : ''}`}
            title="Toggle Widget Edit Mode (Resize & Reorder)"
          >
            <LayoutGrid className="h-3.5 w-3.5" />
            <span className="hidden md:inline">{editMode ? 'Done' : 'Edit'}</span>
          </button>

          <button
            type="button"
            onClick={onOpenSettings}
            className="chip-btn"
            title="Settings, Sync & Night Wrap-Up"
          >
            <Settings2 className="h-3.5 w-3.5" />
          </button>

          <button
            type="button"
            onClick={onLockGate}
            className="chip-btn"
            title="Lock Session (Access Gate)"
          >
            <Lock className="h-3.5 w-3.5" />
          </button>

          <button
            type="button"
            onClick={onOpenLockScreen}
            className="chip-btn lock-btn"
            title="Enter 24/7 Desk Lock Screen"
          >
            <Monitor className="h-3.5 w-3.5" />
            <span>Lock Screen</span>
          </button>
        </div>
      </header>
    </div>
  );
};
