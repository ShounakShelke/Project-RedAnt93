import React, { useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import {
  Bell,
  CalendarClock,
  Check,
  ChevronDown,
  ChevronUp,
  Clock,
  ExternalLink,
  Pencil,
  Plus,
  StickyNote,
  Trash2,
  X,
} from 'lucide-react';
import { buildGoogleCalendarQuickAddUrl } from '../lib/googleSync';
import type { ReminderItem, WidgetSize } from '../types';

export interface ReminderExtraMeta {
  date?: string; // YYYY-MM-DD (optional — empty = daily repeating)
  notes?: string;
}

interface RemindersWidgetProps {
  reminders: ReminderItem[];
  reminderMeta: Record<string, ReminderExtraMeta>;
  editMode: boolean;
  widgetSize: WidgetSize;
  onCycleSize: () => void;
  onMove: (dir: -1 | 1) => void;
  onUpsert: (
    rem: { id?: string; remind_time: string; label: string },
    meta: ReminderExtraMeta
  ) => void;
  onSnooze: (id: string) => void;
  onDelete: (id: string) => void;
}

export const RemindersWidget: React.FC<RemindersWidgetProps> = ({
  reminders,
  reminderMeta,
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
  const [date, setDate] = useState('');
  const [time, setTime] = useState('21:30');
  const [label, setLabel] = useState('');
  const [notes, setNotes] = useState('');

  const openNew = () => {
    setEditingId(undefined);
    setDate(new Date().toISOString().slice(0, 10));
    setTime('21:30');
    setLabel('');
    setNotes('');
    setFormOpen(true);
  };

  const openEdit = (r: ReminderItem) => {
    const meta = reminderMeta[r.id] || {};
    setEditingId(r.id);
    setDate(meta.date || '');
    setTime(r.remind_time);
    setLabel(r.label);
    setNotes(meta.notes || '');
    setFormOpen(true);
  };

  const handleSave = (e: React.FormEvent) => {
    e.preventDefault();
    if (!label.trim()) return;
    onUpsert(
      { id: editingId, remind_time: time, label: label.trim() },
      { date, notes: notes.trim() }
    );
    setFormOpen(false);
  };

  return (
    <section className={`glass glass-interactive p-4 sm:p-5 ${editMode ? 'widget-jiggle' : ''}`}>
      <div className="mb-3.5 flex items-center justify-between gap-2">
        <div>
          <div className="flex items-center gap-2">
            <Bell className="h-4 w-4 text-[var(--accent)]" />
            <h2 className="font-display text-[19px] font-bold tracking-tight">Reminders</h2>
          </div>
          <p className="text-[12px] text-[var(--ink-3)]">
            Date, time, alarm &amp; notes · Ready for Google Calendar
          </p>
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
            <button
              type="button"
              onClick={openNew}
              className="chip-btn accent px-3 py-1.5 text-[12px]"
            >
              <Plus className="h-3.5 w-3.5" />
              <span>Add</span>
            </button>
          )}
        </div>
      </div>

      {/* Mobile-first stacked form: full-width label FIRST, notes, then Date + Time */}
      <AnimatePresence initial={false}>
        {formOpen && (
          <motion.form
            initial={{ opacity: 0, height: 0 }}
            animate={{ opacity: 1, height: 'auto' }}
            exit={{ opacity: 0, height: 0 }}
            onSubmit={handleSave}
            className="mb-3.5 space-y-2.5 overflow-hidden rounded-xl border border-[var(--border-outer)] bg-[var(--surface-sub)] p-3.5"
          >
            <div>
              <label className="mb-1 block font-mono text-[9.5px] uppercase tracking-wider text-[var(--ink-3)]">
                Reminder
              </label>
              <input
                type="text"
                value={label}
                onChange={(e) => setLabel(e.target.value)}
                placeholder="e.g., Night Flashcard Revision"
                className="input-clean w-full text-[14px] font-medium"
                autoFocus
              />
            </div>

            <div>
              <label className="mb-1 block font-mono text-[9.5px] uppercase tracking-wider text-[var(--ink-3)]">
                Notes / Details (optional)
              </label>
              <textarea
                rows={2}
                value={notes}
                onChange={(e) => setNotes(e.target.value)}
                placeholder="Extra details, links, chapter pages..."
                className="input-clean w-full resize-none text-[13px]"
              />
            </div>

            <div className="grid grid-cols-2 gap-2">
              <div className="min-w-0">
                <label className="mb-1 block font-mono text-[9.5px] uppercase tracking-wider text-[var(--ink-3)]">
                  Date (optional)
                </label>
                <input
                  type="date"
                  value={date}
                  onChange={(e) => setDate(e.target.value)}
                  className="input-clean w-full font-mono text-[12px]"
                />
              </div>
              <div className="min-w-0">
                <label className="mb-1 block font-mono text-[9.5px] uppercase tracking-wider text-[var(--ink-3)]">
                  Alarm Time
                </label>
                <input
                  type="time"
                  value={time}
                  onChange={(e) => setTime(e.target.value)}
                  className="input-clean w-full font-mono text-[12px]"
                />
              </div>
            </div>

            <div className="flex justify-end gap-2 pt-0.5">
              <button
                type="button"
                onClick={() => setFormOpen(false)}
                className="chip-btn px-3 py-2"
              >
                <X className="h-3.5 w-3.5" />
                <span>Cancel</span>
              </button>
              <button type="submit" className="chip-btn accent px-4 py-2 text-[12.5px]">
                <Check className="h-3.5 w-3.5" />
                <span>Save Alarm</span>
              </button>
            </div>
          </motion.form>
        )}
      </AnimatePresence>

      {/* Bigger, crisp, mobile-friendly reminder cards */}
      <div
        className={`flex flex-col gap-2 overflow-y-auto pr-0.5 ${
          widgetSize === '1x1' ? 'max-h-[180px]' : 'max-h-[300px]'
        }`}
      >
        {reminders.length === 0 ? (
          <div className="py-4 text-center text-[13px] text-[var(--ink-3)]">
            No alarms or reminders yet. Tap <strong>+ Add</strong>.
          </div>
        ) : (
          reminders.map((r) => {
            const meta = reminderMeta[r.id] || {};
            return (
              <div
                key={r.id}
                className="group rounded-xl border border-transparent bg-[var(--surface-sub)] px-3 py-2.5 transition-colors hover:border-[var(--border-outer)] hover:bg-[var(--surface-hover)]"
              >
                <div className="flex items-start justify-between gap-2">
                  <div className="min-w-0 flex-1">
                    <div className="break-words text-[14.5px] font-semibold leading-snug text-[var(--ink)]">
                      {r.label}
                    </div>
                    {meta.notes && (
                      <p className="mt-1 flex items-start gap-1.5 whitespace-pre-wrap break-words text-[12.5px] leading-relaxed text-[var(--ink-2)]">
                        <StickyNote className="mt-0.5 h-3 w-3 shrink-0 text-[var(--ink-3)]" />
                        <span>{meta.notes}</span>
                      </p>
                    )}
                    <div className="mt-1.5 flex flex-wrap items-center gap-1.5">
                      <span className="inline-flex items-center gap-1 rounded-md border border-[var(--border-outer)] bg-[var(--surface)] px-2 py-0.5 font-mono text-[11px] font-bold text-[var(--accent)]">
                        {meta.date ? (
                          <CalendarClock className="h-3 w-3" />
                        ) : (
                          <Clock className="h-3 w-3" />
                        )}
                        {meta.date ? `${meta.date} · ` : ''}
                        {r.remind_time}
                      </span>
                      <button
                        type="button"
                        onClick={() => onSnooze(r.id)}
                        className="lang-tag cursor-pointer hover:border-[var(--accent)] hover:text-[var(--accent)]"
                        title="Snooze +15 minutes"
                      >
                        +15m
                      </button>
                      <a
                        href={buildGoogleCalendarQuickAddUrl(r.label, r.remind_time)}
                        target="_blank"
                        rel="noreferrer"
                        className="inline-flex items-center gap-0.5 rounded-md border border-[var(--border-outer)] px-1.5 py-0.5 font-mono text-[10px] text-[var(--ink-3)] hover:border-[var(--accent)] hover:text-[var(--accent)]"
                        title="Add to Google Calendar"
                      >
                        <ExternalLink className="h-2.5 w-2.5" />
                        Cal
                      </a>
                    </div>
                  </div>

                  <div className="flex shrink-0 items-center gap-0.5">
                    <button
                      type="button"
                      onClick={() => openEdit(r)}
                      className="rounded-lg p-1.5 text-[var(--ink-3)] hover:bg-[var(--surface)] hover:text-[var(--ink)]"
                      aria-label="Edit reminder"
                    >
                      <Pencil className="h-3.5 w-3.5" />
                    </button>
                    <button
                      type="button"
                      onClick={() => onDelete(r.id)}
                      className="rounded-lg p-1.5 text-[var(--ink-3)] hover:bg-red-500/10 hover:text-red-400"
                      aria-label="Delete reminder"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </button>
                  </div>
                </div>
              </div>
            );
          })
        )}
      </div>
    </section>
  );
};
