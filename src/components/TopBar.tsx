import React from 'react';
import { motion } from 'framer-motion';
import {
  Cloud,
  Flame,
  LayoutGrid,
  Lock,
  Monitor,
  Moon,
  RefreshCw,
  Settings2,
  Sparkles,
  Sun,
  Timer,
  Volume2,
  VolumeX,
  WifiOff,
} from 'lucide-react';
import { RedAntLogo } from './RedAntLogo';
import type { RealtimeConnectionStatus } from '../lib/supabase';
import type { Theme } from '../types';

interface TopBarProps {
  theme: Theme;
  streakCount: number;
  dailyPct: number;
  editMode: boolean;
  isOnline: boolean;
  syncing: boolean;
  realtimeStatus: RealtimeConnectionStatus;
  queuedCount: number;
  vantaEnabled: boolean;
  googleConnected: boolean;
  ambientActive: boolean;
  autoSync1h: boolean;
  activePomoLabel?: string;
  activePomoTime?: string;
  onToggleTheme: () => void;
  onToggleVanta: () => void;
  onToggleAmbient: () => void;
  onToggleEditMode: () => void;
  onManualSyncAndToggle1h: () => void;
  onOpenGoogle: () => void;
  onOpenSettings: () => void;
  onLockGate: () => void;
  onOpenLockScreen: () => void;
  onResetModal: () => void;
}

export const TopBar: React.FC<TopBarProps> = ({
  theme,
  streakCount,
  dailyPct,
  editMode,
  isOnline,
  syncing,
  realtimeStatus,
  queuedCount,
  vantaEnabled,
  googleConnected,
  ambientActive,
  autoSync1h,
  activePomoLabel,
  activePomoTime,
  onToggleTheme,
  onToggleVanta,
  onToggleAmbient,
  onToggleEditMode,
  onManualSyncAndToggle1h,
  onOpenGoogle,
  onOpenSettings,
  onLockGate,
  onOpenLockScreen,
  onResetModal,
}) => {
  return (
    <div className="sticky top-0 z-40 mx-auto max-w-[1440px] px-3 pb-1.5 pt-3 sm:px-5">
      <header className="glass top-pill flex flex-wrap items-center justify-between gap-3 px-4 py-2.5 shadow-[0_14px_40px_-10px_rgba(0,0,0,0.4)]">
        {/* Left: Red Ant Logo on Pure Black BG + Bigger Attractive Title */}
        <button
          type="button"
          onClick={onResetModal}
          className="group flex items-center gap-3 text-left focus:outline-none"
        >
          <motion.div
            whileHover={{ scale: 1.07 }}
            whileTap={{ scale: 0.94 }}
            transition={{ type: 'spring', stiffness: 420, damping: 20 }}
            className="grid h-10 w-10 place-items-center rounded-xl bg-black"
          >
            <RedAntLogo size={24} />
          </motion.div>
          <div className="flex flex-col">
            <div className="flex items-center gap-2">
              <span className="font-display text-[17px] font-extrabold tracking-tight text-[var(--ink)] sm:text-[18px]">
                Project RedAnt93
              </span>
              {!isOnline ? (
                <span
                  title={`Offline (${queuedCount} queued)`}
                  className="inline-flex items-center gap-1 rounded-md bg-amber-500/15 px-2 py-0.5 text-[10px] font-semibold text-amber-400"
                >
                  <WifiOff className="h-3 w-3" />
                  {queuedCount > 0 ? queuedCount : 'Offline'}
                </span>
              ) : syncing ? (
                <span
                  title="Syncing with Supabase"
                  className="inline-flex items-center gap-1 rounded-md bg-sky-500/15 px-2 py-0.5 text-[10px] font-semibold text-sky-400"
                >
                  <RefreshCw className="h-2.5 w-2.5 animate-spin" />
                  Syncing
                </span>
              ) : realtimeStatus === 'live' ? (
                <span
                  title="Realtime cloud sync active across devices"
                  className="inline-flex items-center gap-1 rounded-md bg-emerald-500/15 px-2 py-0.5 text-[10px] font-semibold text-emerald-400"
                >
                  <span className="h-1.5 w-1.5 rounded-full bg-emerald-400 shadow-[0_0_8px_#34d399]" />
                  Live
                </span>
              ) : null}
            </div>
            <span className="hidden font-mono text-[9.5px] uppercase tracking-[0.14em] text-[var(--ink-3)] sm:block">
              Personal Study &amp; Research OS
            </span>
          </div>
        </button>

        {/* Center: Prominent Dynamic Focus & Progress Pill */}
        <div className="hidden items-center gap-2.5 rounded-xl border border-[var(--border-active)] bg-[var(--surface-sub)] px-4 py-1.5 shadow-inner lg:flex">
          <Timer className={`h-4 w-4 text-[var(--accent)] ${activePomoTime ? 'animate-pulse' : ''}`} />
          <span className="font-display text-[12.5px] font-bold tracking-tight text-[var(--ink)]">
            {activePomoTime ? `${activePomoLabel || 'Focus'} · ${activePomoTime}` : 'Unified Workspace'}
          </span>
          <span className="h-3.5 w-[1px] bg-[var(--border-outer)]" />
          <div className="flex items-center gap-1.5">
            <div className="h-1.5 w-16 overflow-hidden rounded-full bg-[var(--surface)]">
              <div
                className="h-full rounded-full bg-gradient-to-r from-[#2e4ad1] to-[#8ceaef] transition-all duration-500"
                style={{ width: `${Math.min(100, dailyPct)}%` }}
              />
            </div>
            <span className="font-mono text-[11px] font-bold text-[var(--accent)]">
              {dailyPct}%
            </span>
          </div>
        </div>

        {/* Right: Clean Attractive Control Pills + 1h Sync Button */}
        <div className="flex flex-wrap items-center gap-1.5 sm:gap-2">
          {/* Animated Streak Flame Pill */}
          <button
            type="button"
            onClick={onOpenSettings}
            title="Daily Streak (increments when Daily Target >= 70%)"
            className="chip-btn group py-1.5"
          >
            <Flame
              className={`h-4 w-4 transition-transform group-hover:scale-125 ${
                dailyPct >= 70 || streakCount > 0
                  ? 'streak-flame-active fill-orange-500 text-orange-500'
                  : 'text-orange-400'
              }`}
            />
            <span className="font-mono text-xs font-bold">{streakCount}d</span>
          </button>

          {/* 1-Hour Auto-Sync + Instant Sync Button */}
          <button
            type="button"
            onClick={onManualSyncAndToggle1h}
            className={`chip-btn py-1.5 ${
              autoSync1h ? 'border-emerald-400/50 bg-emerald-500/12 text-emerald-300' : ''
            }`}
            title={
              autoSync1h
                ? 'Synced! Auto-syncs every 1 hour (Click to sync now & keep 1h schedule)'
                : 'Click to sync now and enable 1-hour auto-sync'
            }
          >
            <RefreshCw
              className={`h-3.5 w-3.5 ${
                syncing ? 'animate-spin text-sky-400' : autoSync1h ? 'text-emerald-400' : 'text-[var(--ink-2)]'
              }`}
            />
            <span className="font-mono text-[11px] font-semibold">
              {syncing ? 'Sync...' : autoSync1h ? 'Sync 1h' : 'Sync'}
            </span>
          </button>

          {/* Google Tasks & Calendar Sync */}
          <button
            type="button"
            onClick={onOpenGoogle}
            className="chip-btn py-1.5"
            title="Sync Tasks & Reminders to Google Calendar & Phone"
          >
            <span
              className={`h-1.5 w-1.5 rounded-full ${
                googleConnected ? 'bg-emerald-400 shadow-[0_0_8px_#34d399]' : 'bg-[var(--ink-3)]'
              }`}
            />
            <Cloud className="h-3.5 w-3.5 text-[var(--accent)]" />
            <span className="hidden xl:inline text-[11.5px]">{googleConnected ? 'Synced' : 'Google'}</span>
          </button>

          {/* Ambient Focus Brown Noise */}
          <button
            type="button"
            onClick={onToggleAmbient}
            className={`chip-btn py-1.5 ${ambientActive ? 'border-[var(--accent)] text-[var(--accent)]' : ''}`}
            title={ambientActive ? 'Stop Deep Focus Ambient Sound' : 'Start Brown Noise Focus Audio'}
          >
            {ambientActive ? <Volume2 className="h-3.5 w-3.5" /> : <VolumeX className="h-3.5 w-3.5" />}
          </button>

          {/* Vanta WebGL Eco Toggle */}
          <button
            type="button"
            onClick={onToggleVanta}
            className={`chip-btn py-1.5 ${vantaEnabled ? 'border-[var(--border-active)]' : 'opacity-65'}`}
            title={vantaEnabled ? 'Vanta 3D Atmosphere ON (Click for Eco Mode)' : 'Eco Mode ON (Click for Vanta 3D)'}
          >
            <Sparkles className={`h-3.5 w-3.5 ${vantaEnabled ? 'text-[var(--accent)]' : 'text-[var(--ink-3)]'}`} />
          </button>

          {/* Theme Toggle */}
          <button
            type="button"
            onClick={onToggleTheme}
            className="chip-btn py-1.5"
            title="Switch Cyber Midnight (Dark) / Solar Berry (Light)"
          >
            {theme === 'dark' ? (
              <>
                <Moon className="h-3.5 w-3.5 text-[#8ceaef]" />
                <span className="hidden sm:inline text-[11.5px]">Midnight</span>
              </>
            ) : (
              <>
                <Sun className="h-3.5 w-3.5 text-[#cf386d]" />
                <span className="hidden sm:inline text-[11.5px]">Solar Berry</span>
              </>
            )}
          </button>

          {/* Edit Layout Mode */}
          <button
            type="button"
            onClick={onToggleEditMode}
            className={`chip-btn py-1.5 ${editMode ? 'accent' : ''}`}
            title="Toggle Widget Edit Mode (Resize, Reorder, Detach)"
          >
            <LayoutGrid className="h-3.5 w-3.5" />
            <span className="hidden md:inline text-[11.5px]">{editMode ? 'Done' : 'Edit'}</span>
          </button>

          <button
            type="button"
            onClick={onOpenSettings}
            className="chip-btn py-1.5"
            title="Settings, Backup & Sync"
          >
            <Settings2 className="h-3.5 w-3.5" />
          </button>

          <button
            type="button"
            onClick={onLockGate}
            className="chip-btn py-1.5"
            title="Lock Session (Access Gate)"
          >
            <Lock className="h-3.5 w-3.5" />
          </button>

          <button
            type="button"
            onClick={onOpenLockScreen}
            className="chip-btn lock-btn px-3 py-1.5"
            title="Enter 24/7 Phone-Free Lock Screen"
          >
            <Monitor className="h-3.5 w-3.5" />
            <span className="hidden sm:inline">Lock Screen</span>
          </button>
        </div>
      </header>
    </div>
  );
};
