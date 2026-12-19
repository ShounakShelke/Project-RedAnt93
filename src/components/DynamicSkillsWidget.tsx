import React, { useRef, useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import gsap from 'gsap';
import {
  Check,
  ChevronDown,
  ChevronUp,
  Flame,
  Pencil,
  Plus,
  Sparkles,
  Trash2,
  X,
} from 'lucide-react';
import { uid, getStudyDateKey } from '../lib/dateUtils';
import { playChime, spawnConfettiBurst } from '../lib/soundAndFx';
import type { DailySkillItem, WidgetSize } from '../types';

interface DynamicSkillsWidgetProps {
  skills: DailySkillItem[];
  streakCount: number;
  editMode: boolean;
  widgetSize: WidgetSize;
  soundEnabled: boolean;
  onCycleSize: () => void;
  onMove: (dir: -1 | 1) => void;
  onChangeSkills: (next: DailySkillItem[]) => void;
  onPctChange?: (pct: number) => void;
}

const COLOR_OPTIONS = ['#8ceaef', '#f7d37b', '#38bdf8', '#a78bfa', '#34d399', '#fb7185', '#fb923c'];

export const DynamicSkillsWidget: React.FC<DynamicSkillsWidgetProps> = ({
  skills,
  streakCount,
  editMode,
  widgetSize,
  soundEnabled,
  onCycleSize,
  onMove,
  onChangeSkills,
  onPctChange,
}) => {
  const [formOpen, setFormOpen] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [name, setName] = useState('');
  const [target, setTarget] = useState('60');
  const [unit, setUnit] = useState('min');
  const [step, setStep] = useState('15');
  const [color, setColor] = useState('#8ceaef');
  const [celebrating, setCelebrating] = useState(false);
  const ringRef = useRef<HTMLDivElement>(null);

  const overallPct = skills.length
    ? Math.round(
        skills.reduce((acc, s) => acc + Math.min(1, s.current / Math.max(1, s.target)), 0) /
          skills.length *
          100
      )
    : 0;

  const ringRadius = 18;
  const ringCirc = 2 * Math.PI * ringRadius;
  const ringOffset = ringCirc * (1 - overallPct / 100);

  const openAdd = () => {
    setEditingId(null);
    setName('');
    setTarget('30');
    setUnit('min');
    setStep('10');
    setColor(COLOR_OPTIONS[skills.length % COLOR_OPTIONS.length]);
    setFormOpen(true);
  };

  const openEdit = (s: DailySkillItem) => {
    setEditingId(s.id);
    setName(s.name);
    setTarget(String(s.target));
    setUnit(s.unit);
    setStep(String(s.step));
    setColor(s.color);
    setFormOpen(true);
  };

  const handleSave = (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim()) return;
    const tVal = Math.max(1, Number(target) || 1);
    const stepVal = Math.max(1, Number(step) || 1);
    const next = editingId
      ? skills.map((s) =>
          s.id === editingId
            ? { ...s, name: name.trim(), target: tVal, unit: unit.trim() || 'min', step: stepVal, color }
            : s
        )
      : [
          ...skills,
          {
            id: uid('sk'),
            name: name.trim(),
            current: 0,
            target: tVal,
            unit: unit.trim() || 'min',
            step: stepVal,
            color,
            dateKey: getStudyDateKey(),
          },
        ];
    onChangeSkills(next);
    setFormOpen(false);
  };

  const handleIncrement = (s: DailySkillItem, delta: number, btnEl?: HTMLElement | null) => {
    const prevVal = s.current;
    const nextVal = Math.max(0, prevVal + delta);
    const next = skills.map((item) => (item.id === s.id ? { ...item, current: nextVal } : item));
    onChangeSkills(next);

    const nextOverall = next.length
      ? Math.round(
          (next.reduce((acc, it) => acc + Math.min(1, it.current / Math.max(1, it.target)), 0) /
            next.length) *
            100
        )
      : 0;
    onPctChange?.(nextOverall);

    if (prevVal < s.target && nextVal >= s.target) {
      spawnConfettiBurst(btnEl || ringRef.current, 28);
      if (soundEnabled) playChime('success');
      if (nextOverall >= 100) {
        setCelebrating(true);
        if (soundEnabled) playChime('streak');
        if (ringRef.current) {
          gsap.fromTo(
            ringRef.current,
            { scale: 1 },
            { scale: 1.24, duration: 0.3, yoyo: true, repeat: 1, ease: 'elastic.out(1, 0.4)' }
          );
        }
        setTimeout(() => setCelebrating(false), 3200);
      }
    } else if (delta > 0 && soundEnabled) {
      playChime('pop');
    }
  };

  return (
    <section className={`glass glass-interactive p-5 ${editMode ? 'widget-jiggle' : ''}`}>
      <div className="mb-3.5 flex items-center justify-between gap-2">
        <div>
          <div className="flex items-center gap-1.5">
            <h2 className="font-display text-[17px] font-bold tracking-tight">Daily Skill Targets</h2>
            {overallPct >= 100 && (
              <span className="inline-flex items-center gap-0.5 rounded-full bg-orange-500/20 px-1.5 py-0.5 font-mono text-[9px] font-bold text-orange-400">
                <Flame className="h-2.5 w-2.5 fill-orange-400" /> MAX
              </span>
            )}
          </div>
          <p className="font-mono text-[11px] text-[var(--ink-3)]">
            {skills.length} custom tracks · {streakCount}d streak
          </p>
        </div>

        <div className="flex items-center gap-2">
          {editMode ? (
            <>
              <button type="button" onClick={onCycleSize} className="chip-btn px-2 py-1 text-[10px]">
                {widgetSize}
              </button>
              <button type="button" onClick={() => onMove(-1)} className="chip-btn p-1">
                <ChevronUp className="h-3.5 w-3.5" />
              </button>
              <button type="button" onClick={() => onMove(1)} className="chip-btn p-1">
                <ChevronDown className="h-3.5 w-3.5" />
              </button>
            </>
          ) : (
            <div ref={ringRef} className="flex items-center gap-2" title="Master Daily Completion Ring">
              <svg width="44" height="44" className="-rotate-90">
                <circle
                  cx="22"
                  cy="22"
                  r={ringRadius}
                  fill="none"
                  stroke="var(--surface-sub)"
                  strokeWidth="4"
                />
                <circle
                  cx="22"
                  cy="22"
                  r={ringRadius}
                  fill="none"
                  stroke={overallPct >= 100 ? '#34d399' : 'var(--accent)'}
                  strokeWidth="4"
                  strokeLinecap="round"
                  strokeDasharray={ringCirc}
                  strokeDashoffset={ringOffset}
                  style={{ transition: 'stroke-dashoffset 0.5s cubic-bezier(0.22,1,0.36,1)' }}
                />
              </svg>
              <span className="font-mono text-sm font-bold text-[var(--ink)]">{overallPct}%</span>
            </div>
          )}
        </div>
      </div>

      <AnimatePresence>
        {celebrating && (
          <motion.div
            initial={{ opacity: 0, scale: 0.9, y: -6 }}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            exit={{ opacity: 0, scale: 0.9 }}
            className="mb-3 flex items-center justify-center gap-2 rounded-xl border border-emerald-400/50 bg-emerald-500/15 px-3 py-2 font-mono text-[11px] font-bold text-emerald-300"
          >
            <Sparkles className="h-3.5 w-3.5" />
            <span>100% DAILY TARGET CRUSHED! STREAK FIRE 🔥</span>
          </motion.div>
        )}
      </AnimatePresence>

      <div className="flex flex-col gap-3">
        {skills.map((s) => {
          const rawPct = Math.round((s.current / Math.max(1, s.target)) * 100);
          const cappedPct = Math.min(100, rawPct);
          const bonus = Math.max(0, s.current - s.target);

          return (
            <div key={s.id} className="group rounded-xl border border-transparent p-1 transition-colors hover:border-[var(--border-outer)] hover:bg-[var(--surface-sub)]/50">
              <div className="flex items-center justify-between gap-2 text-xs">
                <div className="flex min-w-0 items-center gap-1.5">
                  <span
                    className="h-2 w-2 shrink-0 rounded-full"
                    style={{ background: s.color, boxShadow: `0 0 8px ${s.color}` }}
                  />
                  <span className="truncate font-semibold text-[var(--ink)]">{s.name}</span>
                  <span className="font-mono text-[10px] font-bold" style={{ color: s.color }}>
                    {rawPct}%
                  </span>
                </div>

                <div className="flex shrink-0 items-center gap-1">
                  <span className="font-mono text-[10.5px] text-[var(--ink-2)]">
                    {s.current}/{s.target} {s.unit}
                  </span>
                  {bonus > 0 && (
                    <span className="rounded bg-amber-500/20 px-1 py-[1px] font-mono text-[9px] font-bold text-amber-400">
                      +{bonus} Bonus
                    </span>
                  )}
                  <button
                    type="button"
                    onClick={(e) => handleIncrement(s, s.step, e.currentTarget)}
                    className="lang-tag cursor-pointer font-bold hover:border-[var(--accent)] hover:text-[var(--accent)]"
                  >
                    +{s.step}
                  </button>
                  <button
                    type="button"
                    onClick={() => openEdit(s)}
                    className="rounded p-0.5 text-[var(--ink-3)] opacity-60 hover:text-[var(--ink)] hover:opacity-100"
                    title="Edit skill target"
                  >
                    <Pencil className="h-3 w-3" />
                  </button>
                </div>
              </div>

              <div className="bar-track mt-1.5">
                <div
                  className={`bar-fill ${bonus > 0 ? 'bonus' : ''}`}
                  style={{
                    width: `${cappedPct}%`,
                    background:
                      bonus > 0
                        ? undefined
                        : `linear-gradient(90deg, ${s.color}aa, ${s.color})`,
                  }}
                />
              </div>
            </div>
          );
        })}
      </div>

      {/* Add Skill Button / Inline Form */}
      <AnimatePresence initial={false}>
        {formOpen ? (
          <motion.form
            initial={{ opacity: 0, height: 0 }}
            animate={{ opacity: 1, height: 'auto' }}
            exit={{ opacity: 0, height: 0 }}
            onSubmit={handleSave}
            className="mt-3 space-y-2 overflow-hidden rounded-xl border border-[var(--border-outer)] bg-[var(--surface-sub)] p-3"
          >
            <input
              type="text"
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="Skill name (e.g. Python DSA, Goethe Lesen)"
              className="input-clean"
              autoFocus
            />
            <div className="grid grid-cols-3 gap-2">
              <input
                type="number"
                min={1}
                value={target}
                onChange={(e) => setTarget(e.target.value)}
                placeholder="Target"
                className="input-clean font-mono"
              />
              <input
                type="text"
                value={unit}
                onChange={(e) => setUnit(e.target.value)}
                placeholder="Unit (min/probs)"
                className="input-clean"
              />
              <input
                type="number"
                min={1}
                value={step}
                onChange={(e) => setStep(e.target.value)}
                placeholder="Step"
                className="input-clean font-mono"
              />
            </div>
            <div className="flex items-center justify-between pt-1">
              <div className="flex gap-1.5">
                {COLOR_OPTIONS.map((c) => (
                  <button
                    key={c}
                    type="button"
                    onClick={() => setColor(c)}
                    className={`h-4 w-4 rounded-full ${color === c ? 'ring-2 ring-white' : 'opacity-65'}`}
                    style={{ background: c }}
                  />
                ))}
              </div>
              <div className="flex items-center gap-1.5">
                {editingId && (
                  <button
                    type="button"
                    onClick={() => {
                      onChangeSkills(skills.filter((s) => s.id !== editingId));
                      setFormOpen(false);
                    }}
                    className="chip-btn px-2 py-1 text-rose-400"
                    title="Delete skill"
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                  </button>
                )}
                <button type="button" onClick={() => setFormOpen(false)} className="chip-btn px-2 py-1">
                  <X className="h-3.5 w-3.5" />
                </button>
                <button type="submit" className="chip-btn accent px-3 py-1">
                  <Check className="h-3.5 w-3.5" />
                  <span>Save</span>
                </button>
              </div>
            </div>
          </motion.form>
        ) : (
          <button
            type="button"
            onClick={openAdd}
            className="chip-btn mt-3 w-full justify-center py-1.5 text-[11px]"
          >
            <Plus className="h-3.5 w-3.5 text-[var(--accent)]" />
            <span>Choose / Add Custom Skill</span>
          </button>
        )}
      </AnimatePresence>
    </section>
  );
};
