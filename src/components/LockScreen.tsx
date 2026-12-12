import React from 'react';
import { motion } from 'framer-motion';
import { Timer } from 'lucide-react';
import { RedAntLogo } from './RedAntLogo';
import type { PomodoroState } from './CenterClockWidget';

interface LockScreenProps {
  now: Date;
  dailyPct: number;
  pomodoro: PomodoroState;
  onExit: () => void;
}

export const LockScreen: React.FC<LockScreenProps> = ({
  now,
  dailyPct,
  pomodoro,
  onExit,
}) => {
  const hh = String(now.getHours()).padStart(2, '0');
  const mm = String(now.getMinutes()).padStart(2, '0');
  const ss = String(now.getSeconds()).padStart(2, '0');

  const dateStr = now
    .toLocaleDateString('en-US', { weekday: 'long', month: 'short', day: 'numeric' })
    .toUpperCase();

  const pomoMin = String(Math.floor(pomodoro.secondsLeft / 60)).padStart(2, '0');
  const pomoSec = String(pomodoro.secondsLeft % 60).padStart(2, '0');

  return (
    <motion.div
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      exit={{ opacity: 0 }}
      transition={{ duration: 0.28 }}
      className="fixed inset-0 z-[100] flex select-none flex-col items-center justify-between overflow-hidden bg-[var(--bg)] px-4 pb-7 pt-8 text-[var(--ink)] sm:px-8"
    >
      {/* Subtle ambient glow without any grid lines */}
      <div
        className="pointer-events-none absolute left-1/2 top-1/2 -z-10 h-[480px] w-[760px] -translate-x-1/2 -translate-y-1/2 rounded-full opacity-20 blur-[140px]"
        style={{ background: 'var(--accent-glow)' }}
      />

      {/* TOP: Clickable RedAnt93 Logo + Sloped Motto (ONLY click-to-exit trigger) */}
      <motion.button
        type="button"
        onClick={onExit}
        whileHover={{ scale: 1.04 }}
        whileTap={{ scale: 0.97 }}
        transition={{ type: 'spring', stiffness: 380, damping: 24 }}
        title="Click Project RedAnt93 logo or press Esc to exit"
        className="group flex cursor-pointer flex-col items-center focus:outline-none"
      >
        <div className="mb-1.5 flex items-center justify-center">
          <RedAntLogo size={34} />
        </div>
        <div
          className="font-display text-[26px] font-extrabold italic tracking-[-0.03em] text-[#EF4444] sm:text-[30px]"
          style={{ textShadow: '0 4px 24px rgba(239, 68, 68, 0.28)' }}
        >
          Project RedAnt93
        </div>
        <div
          className="mt-1 font-space text-[10px] font-semibold uppercase tracking-[0.38em] text-[var(--ink-2)] transition-colors group-hover:text-[var(--ink)] sm:text-[11px]"
          style={{ transform: 'skewX(-14deg)' }}
        >
          DISCIPLINE, OBSESSION, EGO
        </div>
      </motion.button>

      {/* CENTER: Simple, Clean, Bigger Dashboard-Style Clock without Border or Grid */}
      <div className="relative flex w-full max-w-[96vw] flex-col items-center justify-center text-center">
        <div className="flex items-baseline justify-center font-mono text-[clamp(92px,24vw,310px)] font-bold leading-[0.9] tracking-[-0.04em] tabular-nums text-[var(--ink)]">
          <span>
            {hh}:{mm}
          </span>
          <span className="ml-2 text-[clamp(28px,6vw,82px)] font-semibold text-[#EF4444] sm:ml-4">
            {ss}
          </span>
        </div>

        <div className="mt-5 flex flex-wrap items-center justify-center gap-3 font-mono text-xs uppercase tracking-[0.14em] text-[var(--ink-2)] sm:text-sm">
          <span>
            {dateStr} · {dailyPct}% DAILY TARGET
          </span>
          {pomodoro.running && (
            <>
              <span className="opacity-40">·</span>
              <span className="inline-flex items-center gap-1.5 rounded-full bg-[var(--surface)] px-3 py-0.5 text-[var(--accent)] backdrop-blur-md">
                <Timer className="h-3.5 w-3.5" />
                {pomodoro.label} {pomoMin}:{pomoSec}
              </span>
            </>
          )}
        </div>
      </div>

      {/* BOTTOM: Signature + subtle MacBook unlock whisper */}
      <div className="flex flex-col items-center gap-1.5 text-center">
        <div className="text-[13px] font-medium tracking-wide text-[var(--ink-2)]">
          Made with ❤️ by Shounak Shelke
        </div>
        <div className="font-mono text-[10px] uppercase tracking-[0.18em] text-[var(--ink-3)] opacity-70">
          Click Project RedAnt93 or press Esc
        </div>
      </div>
    </motion.div>
  );
};

interface PureClockFullscreenProps {
  now: Date;
  dailyPct: number;
  onExit: () => void;
}

export const PureClockFullscreen: React.FC<PureClockFullscreenProps> = ({
  now,
  dailyPct,
  onExit,
}) => {
  const hh = String(now.getHours()).padStart(2, '0');
  const mm = String(now.getMinutes()).padStart(2, '0');
  const ss = String(now.getSeconds()).padStart(2, '0');
  const dateStr = now
    .toLocaleDateString('en-US', { weekday: 'long', month: 'short', day: 'numeric' })
    .toUpperCase();

  return (
    <motion.div
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      exit={{ opacity: 0 }}
      onClick={onExit}
      title="Click anywhere or press Esc to exit"
      className="fixed inset-0 z-[105] flex cursor-pointer items-center justify-center bg-[var(--bg)] p-6"
      style={{
        backgroundImage:
          'linear-gradient(to right, var(--grid) 1px, transparent 1px), linear-gradient(to bottom, var(--grid) 1px, transparent 1px)',
        backgroundSize: '36px 36px',
      }}
    >
      <div className="glass w-full max-w-[94vw] px-5 py-10 text-center sm:px-14 sm:py-16">
        <div className="flex items-baseline justify-center font-mono text-[clamp(84px,23vw,290px)] font-bold leading-[0.9] tracking-[-0.04em] tabular-nums text-[var(--ink)]">
          <span>
            {hh}:{mm}
          </span>
          <span className="ml-2 text-[clamp(26px,6vw,78px)] font-semibold text-[#EF4444] sm:ml-4">
            {ss}
          </span>
        </div>
        <div className="mt-6 font-mono text-xs uppercase tracking-[0.18em] text-[var(--ink-2)] sm:text-base">
          {dateStr} · {dailyPct}% DAILY TARGET
        </div>
      </div>
    </motion.div>
  );
};
