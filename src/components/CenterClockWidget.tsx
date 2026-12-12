import React, { useState } from 'react';
import { Maximize2, Pause, Play, RefreshCw, RotateCcw } from 'lucide-react';
import type { ClockFace } from '../types';

export interface PomodoroState {
  secondsLeft: number;
  totalSeconds: number;
  running: boolean;
  label: string;
}

interface CenterClockWidgetProps {
  now: Date;
  dailyPct: number;
  pomodoro: PomodoroState;
  onTogglePomo: () => void;
  onResetPomo: () => void;
  onSelectPomoPreset: (mins: number, label: string) => void;
  onOpenPureFullscreen: () => void;
}

const FACE_LABELS: Record<ClockFace, string> = {
  digital: 'Precision Digital',
  analog: 'Nothing Precision Dial',
  pomodoro: 'Focus Pomodoro',
};

const FACES: ClockFace[] = ['digital', 'analog', 'pomodoro'];

export const CenterClockWidget: React.FC<CenterClockWidgetProps> = ({
  now,
  dailyPct,
  pomodoro,
  onTogglePomo,
  onResetPomo,
  onSelectPomoPreset,
  onOpenPureFullscreen,
}) => {
  const [faceIdx, setFaceIdx] = useState(0);
  const [customMins, setCustomMins] = useState('45');
  const face = FACES[faceIdx];

  const hh = String(now.getHours()).padStart(2, '0');
  const mm = String(now.getMinutes()).padStart(2, '0');
  const ss = String(now.getSeconds()).padStart(2, '0');
  const dateStr = now
    .toLocaleDateString('en-US', { weekday: 'long', month: 'short', day: 'numeric' })
    .toUpperCase();

  const secDeg = now.getSeconds() * 6;
  const minDeg = now.getMinutes() * 6 + now.getSeconds() * 0.1;
  const hrDeg = (now.getHours() % 12) * 30 + now.getMinutes() * 0.5;

  const pomoMin = String(Math.floor(pomodoro.secondsLeft / 60)).padStart(2, '0');
  const pomoSec = String(pomodoro.secondsLeft % 60).padStart(2, '0');

  return (
    <section className="glass glass-interactive px-6 pb-6 pt-5 text-center">
      <div className="mb-4 flex items-center justify-between gap-2">
        <span className="font-mono text-[11px] uppercase tracking-[0.12em] text-[var(--ink-3)]">
          {FACE_LABELS[face]}
        </span>
        <div className="flex items-center gap-1.5">
          <button
            type="button"
            onClick={() => setFaceIdx((i) => (i + 1) % FACES.length)}
            className="chip-btn px-2.5 py-1 text-[11px]"
          >
            <RefreshCw className="h-3 w-3" />
            <span>Face</span>
          </button>
          <button
            type="button"
            onClick={onOpenPureFullscreen}
            className="chip-btn px-2.5 py-1 text-[11px]"
            title={
              pomodoro.running
                ? 'Fullscreen Pomodoro Timer'
                : 'Pure Precision Digital Fullscreen'
            }
          >
            <Maximize2 className="h-3 w-3" />
            <span>Full</span>
          </button>
        </div>
      </div>

      {face === 'digital' && (
        <div className="py-1">
          <div className="flex items-baseline justify-center font-mono text-[clamp(54px,6vw,78px)] font-bold leading-[0.95] tracking-[-0.04em] tabular-nums text-[var(--ink)]">
            <span>
              {hh}:{mm}
            </span>
            <span className="ml-2 text-[22px] font-semibold text-[var(--accent)]">{ss}</span>
          </div>
          <div className="mt-3 font-mono text-[11px] uppercase tracking-[0.11em] text-[var(--ink-2)]">
            {dateStr} · {dailyPct}% DAILY TARGET
          </div>
        </div>
      )}

      {face === 'analog' && (
        <div className="py-1">
          <div className="relative mx-auto mb-2 h-[168px] w-[168px] rounded-full border border-[var(--border-outer)] bg-[var(--surface-sub)] shadow-inner">
            {Array.from({ length: 12 }).map((_, i) => (
              <div
                key={i}
                style={{
                  transform: `translateX(-50%) rotate(${i * 30}deg)`,
                  transformOrigin: '50% 76px',
                }}
                className={`absolute left-1/2 top-2 rounded-full ${
                  i % 3 === 0 ? 'h-2.5 w-[2.5px] bg-[var(--ink)]' : 'h-1.5 w-[2px] bg-[var(--ink-3)]'
                }`}
              />
            ))}
            <div
              style={{ transform: `rotate(${hrDeg}deg)` }}
              className="absolute bottom-1/2 left-1/2 -ml-[2px] h-[42px] w-[4px] origin-bottom rounded-full bg-[var(--ink)]"
            />
            <div
              style={{ transform: `rotate(${minDeg}deg)` }}
              className="absolute bottom-1/2 left-1/2 -ml-[1.25px] h-[58px] w-[2.5px] origin-bottom rounded-full bg-[var(--ink-2)]"
            />
            <div
              style={{ transform: `rotate(${secDeg}deg)` }}
              className="absolute bottom-1/2 left-1/2 -ml-[0.75px] h-[68px] w-[1.5px] origin-bottom rounded-full bg-[var(--accent)]"
            />
            <div className="absolute left-1/2 top-1/2 h-2.5 w-2.5 -translate-x-1/2 -translate-y-1/2 rounded-full bg-[var(--accent)]" />
          </div>
          <div className="font-mono text-[11px] uppercase tracking-[0.11em] text-[var(--ink-2)]">
            {dateStr} · {dailyPct}% TARGET
          </div>
        </div>
      )}

      {face === 'pomodoro' && (
        <div className="py-1">
          <div className="font-mono text-[clamp(48px,5.5vw,68px)] font-bold leading-none tracking-[-0.04em] tabular-nums text-[var(--ink)]">
            {pomoMin}:{pomoSec}
          </div>
          <div className="mt-1.5 font-mono text-[11px] uppercase tracking-[0.1em] text-[var(--ink-2)]">
            {pomodoro.label}
          </div>
          <div className="mt-3.5 flex flex-wrap items-center justify-center gap-1.5">
            <button type="button" onClick={onTogglePomo} className="chip-btn accent px-3.5 py-1.5">
              {pomodoro.running ? <Pause className="h-3.5 w-3.5" /> : <Play className="h-3.5 w-3.5" />}
              <span>{pomodoro.running ? 'Pause' : 'Start'}</span>
            </button>
            <button
              type="button"
              onClick={onResetPomo}
              className="chip-btn px-2.5 py-1.5"
              title="Reset Timer"
            >
              <RotateCcw className="h-3.5 w-3.5" />
            </button>
            <button
              type="button"
              onClick={() => onSelectPomoPreset(25, 'Focus 25m')}
              className="chip-btn px-2.5 py-1.5 text-[11px]"
            >
              25m
            </button>
            <button
              type="button"
              onClick={() => onSelectPomoPreset(50, 'Deep 50m')}
              className="chip-btn px-2.5 py-1.5 text-[11px]"
            >
              50m
            </button>
            <button
              type="button"
              onClick={() => onSelectPomoPreset(60, 'IELTS 60m')}
              className="chip-btn px-2.5 py-1.5 text-[11px]"
            >
              IELTS 60m
            </button>
            <button
              type="button"
              onClick={() => onSelectPomoPreset(30, 'Goethe 30m')}
              className="chip-btn px-2.5 py-1.5 text-[11px]"
            >
              Goethe 30m
            </button>
            <form
              onSubmit={(e) => {
                e.preventDefault();
                const m = Math.max(1, Math.min(180, Number(customMins) || 25));
                onSelectPomoPreset(m, `Custom ${m}m`);
              }}
              className="inline-flex items-center gap-1"
            >
              <input
                type="number"
                min={1}
                max={180}
                value={customMins}
                onChange={(e) => setCustomMins(e.target.value)}
                className="w-12 rounded-full border border-[var(--border-outer)] bg-[var(--surface-sub)] px-2 py-1 text-center font-mono text-[11px] text-[var(--ink)] outline-none focus:border-[var(--accent)]"
                aria-label="Custom minutes"
              />
              <button type="submit" className="chip-btn px-2 py-1 text-[11px]">
                Set
              </button>
            </form>
          </div>
        </div>
      )}
    </section>
  );
};
