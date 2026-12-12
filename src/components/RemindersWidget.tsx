import React, { useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import { Bell, Check, ChevronDown, ChevronUp, Clock, Pencil, Plus, Trash2, X } from 'lucide-react';
import type { ReminderItem, WidgetSize } from '../types';

interface RemindersWidgetProps {
  reminders: ReminderItem[];
  editMode: boolean;
  widgetSize: WidgetSize;
  onCycleSize: () => void;
  onMove: (dir: -1 | 1) => void;
  onUpsert: (rem: { id?: string; remind_time: string; label: string }) => void;
  onSnooze: (id: string) => void;
  onDelete: (id: string) => void;
}

export const RemindersWidget: React.FC<RemindersWidgetProps> = ({
  reminders,
  editMode,
  widgetSize,
  onCycleSize,
  onMove,
  onUpsert,
  onSnooze,
  onDelete,
}) => {
  const [formOpen, setFormOpen] = useState(false);
  const [editingId, setEditingId] = useState<string | undefined>(undefined);
  const [time, setTime] = useState('21:30');
  const [label, setLabel] = useState('');

  const openNew = () => {
    setEditingId(undefined);
    setTime('21:30');
    setLabel('');
    setFormOpen(true);
  };

  const openEdit = (r: ReminderItem) => {
    setEditingId(r.id);
    setTime(r.remind_time);
    setLabel(r.label);
    setFormOpen(true);
  };

  const handleSave = (e: React.FormEvent) => {
    e.preventDefault();
    if (!label.trim()) return;
    onUpsert({ id: editingId, remind_time: time, label: label.trim() });
    setFormOpen(false);
  };

  return (
    <section className={`glass glass-interactive p-5 ${editMode ? 'widget-jiggle' : ''}`}>
      <div className="mb-3.5 flex items-center justify-between gap-2">
        <div>
          <div className="flex items-center gap-2">
            <Bell className="h-4 w-4 text-[var(--accent)]" />
            <h2 className="font-display text-[17px] font-bold tracking-tight">Reminders</h2>
          </div>
          <p className="text-[11px] text-[var(--ink-3)]">Auto-prunes items older than 4 days</p>
        </div>

        <div className="flex items-center gap-1.5">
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
            <button type="button" onClick={openNew} className="chip-btn px-2.5 py-1 text-[11px]">
              <Plus className="h-3.5 w-3.5" />
              <span>Add</span>
            </button>
          )}
        </div>
      </div>

      <AnimatePresence initial={false}>
        {formOpen && (
          <motion.form
            initial={{ opacity: 0, height: 0 }}
            animate={{ opacity: 1, height: 'auto' }}
            exit={{ opacity: 0, height: 0 }}
            onSubmit={handleSave}
            className="mb-3 space-y-2 overflow-hidden rounded-2xl border border-[var(--border-outer)] bg-[var(--surface-sub)] p-3"
          >
            <div className="flex gap-2">
              <input
                type="time"
                value={time}
                onChange={(e) => setTime(e.target.value)}
                className="input-clean w-32 font-mono"
              />
              <input
                type="text"
                value={label}
                onChange={(e) => setLabel(e.target.value)}
                placeholder="e.g., Night Flashcard Revision"
                className="input-clean flex-1"
                autoFocus
              />
            </div>
            <div className="flex justify-end gap-2">
              <button type="button" onClick={() => setFormOpen(false)} className="chip-btn px-3 py-1.5">
                <X className="h-3.5 w-3.5" />
              </button>
              <button type="submit" className="chip-btn accent px-3.5 py-1.5">
                <Check className="h-3.5 w-3.5" />
                <span>Save</span>
              </button>
            </div>
          </motion.form>
        )}
      </AnimatePresence>

      <div
        className={`flex flex-col gap-2 overflow-y-auto pr-0.5 ${
          widgetSize === '1x1' ? 'max-h-[140px]' : 'max-h-[240px]'
        }`}
      >
        {reminders.length === 0 ? (
          <div className="py-3 text-center text-xs text-[var(--ink-3)]">
            No timed reminders yet.
          </div>
        ) : (
          reminders.map((r) => (
            <div key={r.id} className="item-row group">
              <div className="flex min-w-0 flex-1 items-center gap-2">
                <span className="inline-flex items-center gap-1 font-mono text-xs font-semibold text-[var(--accent)]">
                  <Clock className="h-3 w-3" />
                  {r.remind_time}
                </span>
                <span className="truncate text-[13px]">{r.label}</span>
              </div>

              <div className="flex shrink-0 items-center gap-1">
                <button
                  type="button"
                  onClick={() => onSnooze(r.id)}
                  className="lang-tag cursor-pointer hover:border-[var(--accent)] hover:text-[var(--accent)]"
                  title="Snooze +15 minutes"
                >
                  +15m
                </button>
                <button
                  type="button"
                  onClick={() => openEdit(r)}
                  className="rounded p-1 text-[var(--ink-3)] hover:text-[var(--ink)]"
                  aria-label="Edit reminder"
                >
                  <Pencil className="h-3 w-3" />
                </button>
                <button
                  type="button"
                  onClick={() => onDelete(r.id)}
                  className="rounded p-1 text-[var(--ink-3)] hover:text-red-400"
                  aria-label="Delete reminder"
                >
                  <Trash2 className="h-3 w-3" />
                </button>
              </div>
            </div>
          ))
        )}
      </div>
    </section>
  );
};
