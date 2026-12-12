import React, { useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import { ArrowUpRight, Check, ChevronDown, ChevronUp, Pencil, Plus, Trash2, X } from 'lucide-react';
import type { LangMode, TodoItem, WidgetSize } from '../types';

interface TodosWidgetProps {
  todos: TodoItem[];
  mode: LangMode;
  editMode: boolean;
  widgetSize: WidgetSize;
  onCycleSize: () => void;
  onMove: (dir: -1 | 1) => void;
  onUpsert: (todo: { id?: string; title: string; link: string; lang: LangMode }) => void;
  onToggle: (id: string) => void;
  onDelete: (id: string) => void;
  onClearDone: () => void;
}

export const TodosWidget: React.FC<TodosWidgetProps> = ({
  todos,
  mode,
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
  const [link, setLink] = useState('');
  const [lang, setLang] = useState<LangMode>(mode);

  const visibleTodos = todos.filter(
    (t) => mode === 'en-de' || t.lang === mode || t.lang === 'en-de'
  );
  const doneCount = visibleTodos.filter((t) => t.done).length;

  const openNew = () => {
    setEditingId(undefined);
    setTitle('');
    setLink('');
    setLang(mode);
    setFormOpen(true);
  };

  const openEdit = (t: TodoItem) => {
    setEditingId(t.id);
    setTitle(t.title);
    setLink(t.link);
    setLang(t.lang);
    setFormOpen(true);
  };

  const handleSave = (e: React.FormEvent) => {
    e.preventDefault();
    if (!title.trim()) return;
    let cleanLink = link.trim();
    if (cleanLink && !/^https?:\/\//i.test(cleanLink)) {
      cleanLink = `https://${cleanLink}`;
    }
    onUpsert({ id: editingId, title: title.trim(), link: cleanLink, lang });
    setFormOpen(false);
  };

  return (
    <section className={`glass glass-interactive p-5 ${editMode ? 'widget-jiggle' : ''}`}>
      <div className="mb-3.5 flex items-center justify-between gap-2">
        <div>
          <h2 className="font-display text-[17px] font-bold tracking-tight">Today&apos;s Plan</h2>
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
                className="chip-btn accent px-2.5 py-1 text-[11px]"
              >
                <Plus className="h-3.5 w-3.5" />
                <span>Add</span>
              </button>
            </>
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
            <input
              type="text"
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder="Study task (e.g., IELTS Task 2 essay)..."
              className="input-clean"
              autoFocus
            />
            <input
              type="text"
              value={link}
              onChange={(e) => setLink(e.target.value)}
              placeholder="Optional redirect URL (YouTube, Udemy, Podcast)"
              className="input-clean"
            />
            <div className="flex items-center gap-2">
              <select
                value={lang}
                onChange={(e) => setLang(e.target.value as LangMode)}
                className="input-clean flex-1"
              >
                <option value="en-de">General</option>
                <option value="en">English</option>
                <option value="de">Deutsch</option>
              </select>
              <button type="button" onClick={() => setFormOpen(false)} className="chip-btn px-3 py-2">
                <X className="h-3.5 w-3.5" />
              </button>
              <button type="submit" className="chip-btn accent px-3.5 py-2">
                <Check className="h-3.5 w-3.5" />
                <span>Save</span>
              </button>
            </div>
          </motion.form>
        )}
      </AnimatePresence>

      <div
        className={`flex flex-col gap-2 overflow-y-auto pr-0.5 ${
          widgetSize === '1x1' ? 'max-h-[160px]' : widgetSize === '2x1' ? 'max-h-[240px]' : 'max-h-[340px]'
        }`}
      >
        {visibleTodos.length === 0 ? (
          <div className="py-3 text-center text-xs text-[var(--ink-3)]">
            No tasks queued. Tap <strong>+ Add</strong> to plan today&apos;s sprint.
          </div>
        ) : (
          <AnimatePresence initial={false}>
            {visibleTodos.map((t) => (
              <motion.div
                key={t.id}
                layout
                initial={{ opacity: 0, y: 6 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, x: -12 }}
                className="item-row group"
              >
                <div className="flex min-w-0 flex-1 items-center gap-2.5">
                  <button
                    type="button"
                    onClick={() => onToggle(t.id)}
                    aria-label={t.done ? 'Mark incomplete' : 'Mark complete'}
                    className={`grid h-4 w-4 shrink-0 place-items-center rounded border transition-colors ${
                      t.done
                        ? 'border-[var(--accent)] bg-[var(--accent)] text-white'
                        : 'border-[var(--ink-3)] hover:border-[var(--accent)]'
                    }`}
                  >
                    {t.done && <Check className="h-3 w-3 stroke-[3]" />}
                  </button>

                  <span
                    className={`truncate text-[13px] ${
                      t.done ? 'text-[var(--ink-3)] line-through opacity-60' : 'text-[var(--ink)]'
                    }`}
                  >
                    {t.link ? (
                      <a
                        href={t.link}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="inline-flex items-center gap-1 border-b border-dashed border-[var(--ink-3)] hover:border-[var(--accent)] hover:text-[var(--accent)]"
                      >
                        <span className="truncate">{t.title}</span>
                        <ArrowUpRight className="h-3.5 w-3.5 shrink-0" />
                      </a>
                    ) : (
                      t.title
                    )}
                  </span>
                </div>

                <div className="flex shrink-0 items-center gap-1">
                  <span className="lang-tag">{t.lang === 'en-de' ? 'General' : t.lang}</span>
                  <button
                    type="button"
                    onClick={() => openEdit(t)}
                    className="rounded p-1 text-[var(--ink-3)] opacity-70 transition hover:bg-[var(--surface)] hover:text-[var(--ink)] group-hover:opacity-100"
                    aria-label="Edit task"
                  >
                    <Pencil className="h-3 w-3" />
                  </button>
                  <button
                    type="button"
                    onClick={() => onDelete(t.id)}
                    className="rounded p-1 text-[var(--ink-3)] opacity-70 transition hover:bg-red-500/10 hover:text-red-400 group-hover:opacity-100"
                    aria-label="Delete task"
                  >
                    <Trash2 className="h-3 w-3" />
                  </button>
                </div>
              </motion.div>
            ))}
          </AnimatePresence>
        )}
      </div>
    </section>
  );
};
