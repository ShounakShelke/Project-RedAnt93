import React, { useEffect, useState } from 'react';
import { AnimatePresence, motion, type MotionStyle } from 'framer-motion';
import { Pause, Play, RotateCcw, StickyNote, Timer, X } from 'lucide-react';
import { AccessGate } from './AccessGate';
import { RedAntLogo } from './RedAntLogo';
import type { PomodoroState } from './CenterClockWidget';
import type { SecurityAlertInfo } from '../types';

const FULLSCREEN_NOTE_KEY = 'redant93_fullscreen_note';

const GRID_BG_STYLE: MotionStyle = {
  backgroundImage:
    'linear-gradient(to right, var(--grid) 1px, transparent 1px), linear-gradient(to bottom, var(--grid) 1px, transparent 1px)',
  backgroundSize: '36px 36px',
};

function formatClockParts(now: Date) {
  const hh = String(now.getHours()).padStart(2, '0');
  const mm = String(now.getMinutes()).padStart(2, '0');
  const ss = String(now.getSeconds()).padStart(2, '0');
  const dateStr = now
    .toLocaleDateString('en-US', { weekday: 'long', month: 'short', day: 'numeric' })
    .toUpperCase();
  return { hh, mm, ss, dateStr };
}

function formatPomoParts(pomodoro: PomodoroState) {
  const pomoMin = String(Math.floor(pomodoro.secondsLeft / 60)).padStart(2, '0');
  const pomoSec = String(pomodoro.secondsLeft % 60).padStart(2, '0');
  return { pomoMin, pomoSec };
}

interface BigTimerOrClockDisplayProps {
  now: Date;
  dailyPct: number;
  pomodoro: PomodoroState;
  showPomodoro: boolean;
}

const BigTimerOrClockDisplay: React.FC<BigTimerOrClockDisplayProps> = ({
  now,
  dailyPct,
  pomodoro,
  showPomodoro,
}) => {
  const { hh, mm, ss, dateStr } = formatClockParts(now);
  const { pomoMin, pomoSec } = formatPomoParts(pomodoro);

  if (showPomodoro) {
    const timerSizeClass =
      pomoMin.length >= 3
        ? 'text-[clamp(60px,16vw,210px)]'
        : 'text-[clamp(76px,20vw,250px)]';

    return (
      <>
        <div className="mb-3 inline-flex items-center gap-2 rounded-lg border border-[var(--border-outer)] bg-[var(--surface-sub)] px-3.5 py-1 font-mono text-[11px] uppercase tracking-[0.16em] text-[var(--accent)]">
          <Timer className={`h-3.5 w-3.5 ${pomodoro.running ? 'animate-pulse' : ''}`} />
          <span>{pomodoro.label}</span>
          <span className="opacity-45">·</span>
          <span>
            {pomodoro.secondsLeft === 0
              ? 'DONE'
              : pomodoro.running
                ? 'RUNNING'
                : 'PAUSED'}
          </span>
        </div>

        <div
          className={`flex items-baseline justify-center font-mono ${timerSizeClass} font-bold leading-[0.9] tracking-[-0.04em] tabular-nums text-[var(--ink)]`}
        >
          <span>{pomoMin}</span>
          <span className="text-[#EF4444]">:</span>
          <span>{pomoSec}</span>
        </div>

        <div className="mt-5 font-mono text-xs uppercase tracking-[0.18em] text-[var(--ink-2)] sm:text-sm">
          {hh}:{mm}:{ss} · {dateStr} · {dailyPct}% DAILY TARGET
        </div>
      </>
    );
  }

  return (
    <>
      <div className="flex items-baseline justify-center font-mono text-[clamp(76px,20vw,250px)] font-bold leading-[0.9] tracking-[-0.04em] tabular-nums text-[var(--ink)]">
        <span>
          {hh}:{mm}
        </span>
        <span className="ml-2 text-[clamp(24px,5.2vw,68px)] font-semibold text-[#EF4444] sm:ml-4">
          {ss}
        </span>
      </div>
      <div className="mt-5 font-mono text-xs uppercase tracking-[0.18em] text-[var(--ink-2)] sm:text-sm">
        {dateStr} · {dailyPct}% DAILY TARGET
      </div>
    </>
  );
};

interface LockScreenProps {
  now: Date;
  dailyPct: number;
  streakCount?: number;
  pomodoro: PomodoroState;
  nextExam?: { name: string; days: number } | null;
  clock24h?: boolean;
  showSeconds?: boolean;
  onTogglePomo?: () => void;
  onResetPomo?: () => void;
  onRequestFullscreen: () => void;
  onUnlock: (alertInfo: SecurityAlertInfo | null) => void;
}

export const LockScreen: React.FC<LockScreenProps> = ({
  now,
  dailyPct,
  streakCount = 0,
  pomodoro,
  nextExam = null,
  clock24h = false,
  showSeconds = false,
  onTogglePomo,
  onResetPomo,
  onRequestFullscreen,
  onUnlock,
}) => {
  const [showUnlockGate, setShowUnlockGate] = useState(false);

  // Keep screen ON while Lock Screen is active via Screen Wake Lock API
  useEffect(() => {
    let sentinel: WakeLockSentinel | null = null;
    let cancelled = false;

    const acquire = async () => {
      try {
        if (!('wakeLock' in navigator) || !navigator.wakeLock || cancelled) return;
        sentinel = await navigator.wakeLock.request('screen');
      } catch {
        // Ignore if unsupported or denied
      }
    };

    void acquire();

    const onVisibility = () => {
      if (document.visibilityState === 'visible') {
        void acquire();
      }
    };

    document.addEventListener('visibilitychange', onVisibility);
    return () => {
      cancelled = true;
      document.removeEventListener('visibilitychange', onVisibility);
      void sentinel?.release().catch(() => {});
    };
  }, []);

  const handleSurfaceInteraction = () => {
    if (!document.fullscreenElement) {
      onRequestFullscreen();
    }
  };

  const rawHours = now.getHours();
  const displayHours = clock24h
    ? String(rawHours).padStart(2, '0')
    : String(rawHours % 12 || 12);
  const displayMinutes = String(now.getMinutes()).padStart(2, '0');
  const displaySeconds = String(now.getSeconds()).padStart(2, '0');
  const ampm = rawHours >= 12 ? 'PM' : 'AM';
  const dateLogoStr = now.toLocaleDateString('en-US', {
    weekday: 'long',
    month: 'long',
    day: 'numeric',
  });

  const { pomoMin, pomoSec } = formatPomoParts(pomodoro);

  return (
    <motion.div
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      exit={{ opacity: 0 }}
      transition={{ duration: 0.35, ease: [0.22, 1, 0.36, 1] }}
      onClick={handleSurfaceInteraction}
      className="fixed inset-0 z-[100] flex select-none flex-col items-center justify-between overflow-hidden bg-transparent px-5 pb-7 pt-6 text-[var(--ink)] sm:px-10 sm:pb-9 sm:pt-8"
    >
      {/* Subtle transparent backdrop blur over live Vanta/theme background (works on both dark & light) */}
      <motion.div
        initial={{ opacity: 0 }}
        animate={{ opacity: 1 }}
        exit={{ opacity: 0 }}
        className="pointer-events-none fixed inset-0 -z-10 backdrop-blur-[2px]"
        style={{
          background:
            'radial-gradient(ellipse 80% 70% at 50% 48%, transparent 0%, color-mix(in srgb, var(--bg) 35%, transparent) 100%)',
        }}
      />

      {/* TOP CENTER: Clickable Project RedAnt93 Logo (transparent bg, unlocks gate) */}
      <motion.button
        type="button"
        onClick={(e) => {
          e.stopPropagation();
          handleSurfaceInteraction();
          setShowUnlockGate(true);
        }}
        initial={{ opacity: 0, y: -18, scale: 0.94 }}
        animate={{ opacity: 1, y: 0, scale: 1 }}
        exit={{ opacity: 0, y: -14 }}
        transition={{ duration: 0.55, ease: [0.22, 1, 0.36, 1] }}
        whileHover={{ scale: 1.05 }}
        whileTap={{ scale: 0.96 }}
        title="Click Project RedAnt93 and enter access key to unlock"
        className="group flex shrink-0 cursor-pointer flex-col items-center bg-transparent focus:outline-none"
      >
        <motion.div
          animate={{ y: [0, -3, 0] }}
          transition={{ duration: 3.4, repeat: Infinity, ease: 'easeInOut' }}
          className="mb-1 flex items-center justify-center"
        >
          <RedAntLogo size={34} />
        </motion.div>
        <div
          className="font-display text-[22px] font-bold tracking-tight text-[#EF4444] transition-all group-hover:brightness-110 sm:text-[28px]"
          style={{ textShadow: '0 4px 24px rgba(239, 68, 68, 0.32)' }}
        >
          Project RedAnt93
        </div>
      </motion.button>

      {/* CENTER: Image 1 Enlarged — Date + Giant Clock + Live Status Pills (transparent over live theme) */}
      <motion.div
        initial={{ opacity: 0, scale: 0.9, y: 12 }}
        animate={{ opacity: 1, scale: 1, y: 0 }}
        exit={{ opacity: 0, scale: 1.04 }}
        transition={{ duration: 0.65, ease: [0.22, 1, 0.36, 1] }}
        className="relative flex w-full max-w-[96vw] flex-1 flex-col items-center justify-center text-center"
      >
        <motion.div
          initial={{ opacity: 0, y: 8 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ delay: 0.12, duration: 0.5 }}
          className="mb-2 text-[clamp(18px,2.2vw,32px)] font-medium tracking-wide text-[var(--ink)]/92"
          style={{ textShadow: '0 4px 20px rgba(0, 0, 0, 0.22)' }}
        >
          {dateLogoStr}
        </motion.div>

        <div
          className="flex items-baseline justify-center font-display text-[clamp(108px,28vw,340px)] font-bold leading-[0.9] tracking-[-0.045em] tabular-nums text-[var(--ink)]"
          style={{
            textShadow: '0 14px 64px var(--accent-glow)',
          }}
        >
          <span>{displayHours}</span>
          <motion.span
            animate={{ opacity: [1, 0.45, 1] }}
            transition={{ duration: 1.4, repeat: Infinity, ease: 'easeInOut' }}
            className="mx-[0.03em] inline-block"
          >
            :
          </motion.span>
          <span>{displayMinutes}</span>
          {showSeconds ? (
            <span className="ml-3 font-mono text-[clamp(24px,4.8vw,64px)] font-semibold text-[var(--accent)] sm:ml-5">
              {displaySeconds}
            </span>
          ) : !clock24h ? (
            <span className="ml-3 self-end pb-[clamp(14px,3.6vw,48px)] font-mono text-[clamp(18px,2.4vw,32px)] font-semibold tracking-wider text-[var(--ink-2)]">
              {ampm}
            </span>
          ) : null}
        </div>

        {/* Status pills (Pomodoro, Streak/Target, Next Exam) matching Image 1 */}
        <motion.div
          initial={{ opacity: 0, y: 12 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ delay: 0.22, duration: 0.5 }}
          onClick={(e) => e.stopPropagation()}
          className="mt-6 flex flex-wrap items-center justify-center gap-2.5"
        >
          <div className="liquid-glass flex items-center gap-2 rounded-full px-4 py-1.5 text-xs sm:text-[13px]">
            <Timer
              className={`h-3.5 w-3.5 text-[var(--accent)] ${
                pomodoro.running ? 'animate-pulse' : ''
              }`}
            />
            <span className="font-mono font-semibold tabular-nums text-[var(--ink)]">
              {pomoMin}:{pomoSec}
            </span>
            {onTogglePomo && (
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
            )}
            {onResetPomo && (
              <button
                type="button"
                onClick={onResetPomo}
                className="rounded-full bg-[var(--surface-sub)] p-1 text-[var(--ink-2)] transition hover:text-[var(--ink)]"
                title="Reset Pomodoro"
              >
                <RotateCcw className="h-3 w-3" />
              </button>
            )}
          </div>

          <div className="liquid-glass flex items-center gap-2 rounded-full px-4 py-1.5 text-xs sm:text-[13px]">
            <span className="text-orange-400">🔥</span>
            <span className="font-mono font-semibold text-[var(--ink)]">{streakCount}d</span>
            <span className="h-3 w-[1px] bg-[var(--border-outer)]" />
            <span className="font-mono font-semibold text-[var(--accent)]">{dailyPct}%</span>
          </div>

          {nextExam && (
            <div className="liquid-glass flex items-center gap-2 rounded-full px-4 py-1.5 text-xs sm:text-[13px]">
              <span className="h-1.5 w-1.5 rounded-full bg-[var(--accent)] shadow-[0_0_8px_var(--accent)]" />
              <span className="font-medium text-[var(--ink)]">{nextExam.name}</span>
              <span className="font-mono font-semibold text-[var(--accent)]">
                {nextExam.days}d
              </span>
            </div>
          )}
        </motion.div>
      </motion.div>

      {/* BOTTOM CENTER: Signature + unlock hint (transparent bg, Image 2) */}
      <motion.div
        initial={{ opacity: 0, y: 14 }}
        animate={{ opacity: 1, y: 0 }}
        exit={{ opacity: 0, y: 12 }}
        transition={{ delay: 0.28, duration: 0.5 }}
        className="flex shrink-0 flex-col items-center gap-1.5 bg-transparent text-center"
      >
        <div className="text-[13px] font-medium tracking-wide text-[var(--ink-2)] sm:text-[14px]">
          Made with ❤️ by Shounak Shelke
        </div>
        <div className="font-mono text-[10px] uppercase tracking-[0.18em] text-[var(--ink-3)] opacity-80 sm:text-[11px]">
          Click Project RedAnt93 to unlock
        </div>
      </motion.div>

      <AnimatePresence>
        {showUnlockGate && (
          <AccessGate
            zIndexClass="z-[110]"
            subtitle="Enter Access Key to exit Lock Screen"
            submitLabel="Unlock Lock Screen"
            onCancel={() => setShowUnlockGate(false)}
            onUnlock={(alertInfo) => {
              setShowUnlockGate(false);
              onUnlock(alertInfo);
            }}
          />
        )}
      </AnimatePresence>
    </motion.div>
  );
};

interface PureClockFullscreenProps {
  now: Date;
  dailyPct: number;
  pomodoro: PomodoroState;
  onTogglePomo: () => void;
  onResetPomo: () => void;
  onExit: () => void;
}

export const PureClockFullscreen: React.FC<PureClockFullscreenProps> = ({
  now,
  dailyPct,
  pomodoro,
  onTogglePomo,
  onResetPomo,
  onExit,
}) => {
  // Show Pomodoro fullscreen if it was ON when entering fullscreen, else keep Clock fullscreen
  const [showPomodoro] = useState(() => pomodoro.running);
  const [note, setNote] = useState<string>(() => {
    try {
      return localStorage.getItem(FULLSCREEN_NOTE_KEY) ?? '';
    } catch {
      return '';
    }
  });

  useEffect(() => {
    try {
      localStorage.setItem(FULLSCREEN_NOTE_KEY, note);
    } catch {
      // ignore storage quota errors
    }
  }, [note]);

  return (
    <motion.div
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      exit={{ opacity: 0 }}
      onClick={onExit}
      title="Click outside note & controls or press Esc to exit"
      className="fixed inset-0 z-[105] flex cursor-pointer flex-col items-center justify-center overflow-y-auto bg-[var(--bg)] p-4 sm:p-6"
      style={GRID_BG_STYLE}
    >
      <div
        className="pointer-events-none fixed left-1/2 top-1/2 -z-10 h-[480px] w-[760px] -translate-x-1/2 -translate-y-1/2 rounded-full opacity-20 blur-[140px]"
        style={{ background: 'var(--accent-glow)' }}
      />

      <div className="relative flex w-full max-w-[96vw] flex-col items-center justify-center text-center">
        <BigTimerOrClockDisplay
          now={now}
          dailyPct={dailyPct}
          pomodoro={pomodoro}
          showPomodoro={showPomodoro}
        />

        {showPomodoro && (
          <div
            onClick={(e) => e.stopPropagation()}
            className="mt-5 flex items-center justify-center gap-2"
          >
            <button
              type="button"
              onClick={onTogglePomo}
              className="chip-btn accent px-4 py-1.5 text-xs"
            >
              {pomodoro.running ? (
                <Pause className="h-3.5 w-3.5" />
              ) : (
                <Play className="h-3.5 w-3.5" />
              )}
              <span>{pomodoro.running ? 'Pause' : 'Resume'}</span>
            </button>
            <button
              type="button"
              onClick={onResetPomo}
              className="chip-btn px-3 py-1.5 text-xs"
              title="Reset Pomodoro Timer"
            >
              <RotateCcw className="h-3.5 w-3.5" />
              <span>Reset</span>
            </button>
          </div>
        )}

        {/* Quick Focus Note (clean, background-free) */}
        <div
          onClick={(e) => e.stopPropagation()}
          className="mx-auto mt-6 w-full max-w-lg cursor-default text-center"
        >
          <div className="mb-1 flex items-center justify-center gap-2">
            <div className="flex items-center gap-1.5 font-mono text-[10px] uppercase tracking-[0.16em] text-[var(--ink-3)]">
              <StickyNote className="h-3 w-3 text-[var(--accent)]" />
              <span>Focus Note</span>
            </div>
            {note.length > 0 && (
              <button
                type="button"
                onClick={() => setNote('')}
                className="inline-flex items-center gap-1 rounded-md px-2 py-0.5 font-mono text-[10px] uppercase tracking-wider text-[var(--ink-3)] transition-colors hover:text-[var(--ink)]"
                title="Clear note"
              >
                <X className="h-3 w-3" />
                <span>Clear</span>
              </button>
            )}
          </div>
          <textarea
            rows={2}
            value={note}
            onChange={(e) => setNote(e.target.value)}
            placeholder="Jot down a quick focus note or current task..."
            className="w-full resize-none bg-transparent text-center text-sm text-[var(--ink)] placeholder:text-[var(--ink-3)] focus:outline-none"
          />
        </div>
      </div>

      <div className="mt-4 font-mono text-[10px] uppercase tracking-[0.18em] text-[var(--ink-3)] opacity-70">
        Click outside note &amp; controls or press Esc to exit
      </div>
    </motion.div>
  );
};
