import React, { useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import {
  ArrowUpRight,
  CalendarClock,
  Check,
  ChevronDown,
  ChevronUp,
  Pencil,
  Plus,
  StickyNote,
  Trash2,
  X,
} from 'lucide-react';
import { buildGoogleCalendarQuickAddUrl } from '../lib/googleSync';
import type { LangMode, TodoItem, WidgetSize } from '../types';

export interface TodoExtraMeta {
  notes?: string;
  dueDate?: string; // YYYY-MM-DD
  dueTime?: string; // HH:MM
}

interface TodosWidgetProps {
  todos: TodoItem[];
  todoMeta: Record<string, TodoExtraMeta>;
  editMode: boolean;
  widgetSize: WidgetSize;
  onCycleSize: () => void;
  onMove: (dir: -1 | 1) => void;
  onUpsert: (
    todo: { id?: string; title: string; link: string; lang: LangMode },
    meta: TodoExtraMeta
  ) => void;
  onToggle: (id: string) => void;
  onDelete: (id: string) => void;
  onClearDone: () => void;
}

export const TodosWidget: React.FC<TodosWidgetProps> = ({
  todos,
  todoMeta,
  editMode,
  widgetSize,
  onCycleSize,
  onMove,
  onUpsert,
  onToggle,
  onDelete,
  onClearDone,
}) => {
  const [formOpen, setFormOpen] = useState(false);
  const [editingId, setEditingId] = useState<string | undefined>(undefined);
  const [title, setTitle] = useState('');
  const [notes, setNotes] = useState('');
  const [dueDate, setDueDate] = useState('');
  const [dueTime, setDueTime] = useState('');
  const [link, setLink] = useState('');

  const doneCount = todos.filter((t) => t.done).length;

  const openNew = () => {
    setEditingId(undefined);
    setTitle('');
    setNotes('');
    setDueDate('');
    setDueTime('');
    setLink('');
    setFormOpen(true);
  };

  const openEdit = (t: TodoItem) => {
    const meta = todoMeta[t.id] || {};
    setEditingId(t.id);
    setTitle(t.title);
    setNotes(meta.notes || '');
    setDueDate(meta.dueDate || '');
    setDueTime(meta.dueTime || '');
    setLink(t.link || '');
    setFormOpen(true);
  };

  const handleSave = (e: React.FormEvent) => {
    e.preventDefault();
    if (!title.trim()) return;
    let cleanLink = link.trim();
    if (cleanLink && !/^https?:\/\//i.test(cleanLink)) {
      cleanLink = `https://${cleanLink}`;
    }
    onUpsert(
      { id: editingId, title: title.trim(), link: cleanLink, lang: 'en-de' },
      { notes: notes.trim(), dueDate, dueTime }
    );
    setFormOpen(false);
  };

  return (
    <section className={`glass glass-interactive p-4 sm:p-5 ${editMode ? 'widget-jiggle' : ''}`}>
      <div className="mb-3.5 flex items-center justify-between gap-2">
        <div>
          <h2 className="font-display text-[19px] font-bold tracking-tight">My Tasks</h2>
          <p className="text-[12px] text-[var(--ink-3)]">
            Single list · Synced across Phone &amp; MacBook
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
            <>
              {doneCount > 0 && (
                <button
                  type="button"
                  onClick={onClearDone}
                  className="chip-btn px-2.5 py-1 text-[11px]"
                >
                  Clear Done
                </button>
              )}
              <button
                type="button"
                onClick={openNew}
                className="chip-btn accent px-3 py-1.5 text-[12px]"
              >
                <Plus className="h-3.5 w-3.5" />
                <span>Add</span>
              </button>
            </>
          )}
        </div>
      </div>

      {/* Microsoft To Do-style clean add/edit form (mobile-first stacked) */}
      <AnimatePresence initial={false}>
        {formOpen && (
          <motion.form
            initial={{ opacity: 0, height: 0 }}
            animate={{ opacity: 1, height: 'auto' }}
            exit={{ opacity: 0, height: 0 }}
            onSubmit={handleSave}
            className="mb-3.5 space-y-2.5 overflow-hidden rounded-xl border border-[var(--border-outer)] bg-[var(--surface-sub)] p-3.5"
          >
            <input
              type="text"
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder="Add a task (e.g., Solve 3 DP problems)..."
              className="input-clean text-[14px] font-medium"
              autoFocus
            />
            <textarea
              rows={2}
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              placeholder="Add notes or details (optional)..."
              className="input-clean resize-none text-[13px]"
            />
            <div className="grid grid-cols-2 gap-2">
              <div className="min-w-0">
                <label className="mb-1 block font-mono text-[9.5px] uppercase tracking-wider text-[var(--ink-3)]">
                  Due Date
                </label>
                <input
                  type="date"
                  value={dueDate}
                  onChange={(e) => setDueDate(e.target.value)}
                  className="input-clean w-full font-mono text-[12px]"
                />
              </div>
              <div className="min-w-0">
                <label className="mb-1 block font-mono text-[9.5px] uppercase tracking-wider text-[var(--ink-3)]">
                  Alarm Time
                </label>
                <input
                  type="time"
                  value={dueTime}
                  onChange={(e) => setDueTime(e.target.value)}
                  className="input-clean w-full font-mono text-[12px]"
                />
              </div>
            </div>
            <input
              type="text"
              value={link}
              onChange={(e) => setLink(e.target.value)}
              placeholder="Optional link (YouTube, Colab, Docs...)"
              className="input-clean text-[13px]"
            />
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
                <span>Save Task</span>
              </button>
            </div>
          </motion.form>
        )}
      </AnimatePresence>

      {/* Unified Task List with larger readable font & notes */}
      <div
        className={`flex flex-col gap-2 overflow-y-auto pr-0.5 ${
          widgetSize === '1x1' ? 'max-h-[200px]' : widgetSize === '2x1' ? 'max-h-[290px]' : 'max-h-[380px]'
        }`}
      >
        {todos.length === 0 ? (
          <div className="py-4 text-center text-[13px] text-[var(--ink-3)]">
            No tasks yet. Tap <strong>+ Add</strong> to add a task with optional reminder &amp; notes.
          </div>
        ) : (
          <AnimatePresence initial={false}>
            {todos.map((t) => {
              const meta = todoMeta[t.id] || {};
              const hasSchedule = Boolean(meta.dueDate || meta.dueTime);

              return (
                <motion.div
                  key={t.id}
                  layout
                  initial={{ opacity: 0, y: 6 }}
                  animate={{ opacity: 1, y: 0 }}
                  exit={{ opacity: 0, x: -12 }}
                  className="group rounded-xl border border-transparent bg-[var(--surface-sub)] px-3 py-2.5 transition-colors hover:border-[var(--border-outer)] hover:bg-[var(--surface-hover)]"
                >
                  <div className="flex items-start gap-3">
                    {/* Microsoft To Do circular checkbox */}
                    <button
                      type="button"
                      onClick={() => onToggle(t.id)}
                      aria-label={t.done ? 'Mark incomplete' : 'Mark complete'}
                      className={`mt-0.5 grid h-5 w-5 shrink-0 place-items-center rounded-full border-2 transition-all ${
                        t.done
                          ? 'border-[var(--accent)] bg-[var(--accent)] text-[#090d16]'
                          : 'border-[var(--ink-3)] hover:border-[var(--accent)]'
                      }`}
                    >
                      {t.done && <Check className="h-3 w-3 stroke-[3.2]" />}
                    </button>

                    <div className="min-w-0 flex-1">
                      <div
                        className={`break-words text-[14.5px] font-medium leading-snug ${
                          t.done
                            ? 'text-[var(--ink-3)] line-through opacity-65'
                            : 'text-[var(--ink)]'
                        }`}
                      >
                        {t.link ? (
                          <a
                            href={t.link}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="inline-flex items-center gap-1 border-b border-dashed border-[var(--ink-3)] hover:border-[var(--accent)] hover:text-[var(--accent)]"
                          >
                            <span>{t.title}</span>
                            <ArrowUpRight className="h-3.5 w-3.5 shrink-0" />
                          </a>
                        ) : (
                          t.title
                        )}
                      </div>

                      {meta.notes && (
                        <p className="mt-1 flex items-start gap-1.5 whitespace-pre-wrap break-words text-[12.5px] leading-relaxed text-[var(--ink-2)]">
                          <StickyNote className="mt-0.5 h-3 w-3 shrink-0 text-[var(--ink-3)]" />
                          <span>{meta.notes}</span>
                        </p>
                      )}

                      {hasSchedule && (
                        <div className="mt-1.5 flex flex-wrap items-center gap-1.5">
                          <span className="inline-flex items-center gap-1 rounded-md border border-[var(--border-outer)] bg-[var(--surface)] px-2 py-0.5 font-mono text-[10.5px] font-semibold text-[var(--accent)]">
                            <CalendarClock className="h-3 w-3" />
                            {meta.dueDate ? meta.dueDate : ''}
                            {meta.dueDate && meta.dueTime ? ' · ' : ''}
                            {meta.dueTime ? meta.dueTime : ''}
                          </span>
                          {meta.dueTime && (
                            <a
                              href={buildGoogleCalendarQuickAddUrl(t.title, meta.dueTime)}
                              target="_blank"
                              rel="noreferrer"
                              className="inline-flex items-center gap-1 rounded-md border border-[var(--border-outer)] px-2 py-0.5 font-mono text-[10px] text-[var(--ink-3)] hover:border-[var(--accent)] hover:text-[var(--accent)]"
                              title="Add to Google Calendar"
                            >
                              + Calendar
                            </a>
                          )}
                        </div>
                      )}
                    </div>

                    <div className="flex shrink-0 items-center gap-0.5">
                      <button
                        type="button"
                        onClick={() => openEdit(t)}
                        className="rounded-lg p-1.5 text-[var(--ink-3)] transition hover:bg-[var(--surface)] hover:text-[var(--ink)]"
                        aria-label="Edit task"
                      >
                        <Pencil className="h-3.5 w-3.5" />
                      </button>
                      <button
                        type="button"
                        onClick={() => onDelete(t.id)}
                        className="rounded-lg p-1.5 text-[var(--ink-3)] transition hover:bg-red-500/10 hover:text-red-400"
                        aria-label="Delete task"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </button>
                    </div>
                  </div>
                </motion.div>
              );
            })}
          </AnimatePresence>
        )}
      </div>
    </section>
  );
};
