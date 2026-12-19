import React, { useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import { Calendar, Plus, Trash2, X } from 'lucide-react';
import { uid } from '../lib/dateUtils';
import type { ExamItem } from '../types';

interface ExamCountdownsProps {
  exams: ExamItem[];
  now: Date;
  onSaveExam: (exam: ExamItem) => void;
  onDeleteExam?: (id: string) => void;
}

const COLOR_PRESETS = ['#8ceaef', '#f7d37b', '#fb7185', '#a78bfa', '#34d399', '#38bdf8', '#fb923c'];

function getRemainingBreakdown(examDateStr: string, now: Date) {
  if (!examDateStr) return null;
  const [y, m, d] = examDateStr.split('-').map(Number);
  const target = new Date(y, m - 1, d, 9, 0, 0);
  const diffMs = target.getTime() - now.getTime();
  if (diffMs <= 0) {
    return { days: 0, hh: '00', mm: '00', ss: '00', urgent: true, passed: true };
  }
  const days = Math.ceil(diffMs / 86400000);
  const totalSecs = Math.floor(diffMs / 1000);
  const remAfterDays = totalSecs % 86400;
  const hh = String(Math.floor(remAfterDays / 3600)).padStart(2, '0');
  const mm = String(Math.floor((remAfterDays % 3600) / 60)).padStart(2, '0');
  const ss = String(remAfterDays % 60).padStart(2, '0');
  return { days, hh, mm, ss, urgent: days <= 7, passed: false };
}

export const ExamCountdowns: React.FC<ExamCountdownsProps> = ({
  exams,
  now,
  onSaveExam,
  onDeleteExam,
}) => {
  const [editing, setEditing] = useState<(ExamItem & { isNew?: boolean }) | null>(null);
  const [hoveredId, setHoveredId] = useState<string | null>(null);

  const openNew = () => {
    setEditing({
      id: uid('exam'),
      name: '',
      exam_date: '',
      category: 'Exam',
      color: COLOR_PRESETS[exams.length % COLOR_PRESETS.length],
      sort_order: exams.length,
      isNew: true,
    });
  };

  return (
    <>
      <div className="flex flex-col gap-2">
        <div className="flex items-center justify-between px-0.5">
          <span className="font-mono text-[10px] uppercase tracking-[0.14em] text-[var(--ink-3)]">
            Exams &amp; Milestones ({exams.length})
          </span>
          <button
            type="button"
            onClick={openNew}
            className="inline-flex items-center gap-1 rounded-lg border border-[var(--border-outer)] bg-[var(--surface-sub)] px-2 py-0.5 font-mono text-[10px] font-medium text-[var(--ink-2)] transition-colors hover:border-[var(--accent)] hover:text-[var(--accent)]"
          >
            <Plus className="h-3 w-3" />
            Add Exam
          </button>
        </div>

        <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-2">
          {exams.map((ex, idx) => {
            const info = getRemainingBreakdown(ex.exam_date, now);
            const showLiveHMS = hoveredId === ex.id && info && !info.passed;
            const dotColor = ex.color || COLOR_PRESETS[idx % COLOR_PRESETS.length];

            return (
              <motion.button
                key={ex.id}
                type="button"
                whileHover={{ y: -2 }}
                whileTap={{ scale: 0.98 }}
                onMouseEnter={() => setHoveredId(ex.id)}
                onMouseLeave={() => setHoveredId(null)}
                onClick={() => setEditing({ ...ex, color: dotColor })}
                className={`glass glass-interactive flex w-full items-center justify-between px-3.5 py-3 text-left ${
                  info?.urgent ? 'exam-urgent' : ''
                }`}
              >
                <div className="min-w-0">
                  <div className="flex items-center gap-1.5">
                    <span className="truncate font-mono text-[10px] uppercase tracking-[0.08em] text-[var(--ink-3)]">
                      {ex.name}
                    </span>
                    {ex.category && (
                      <span
                        className="hidden rounded px-1 py-[1px] font-mono text-[8.5px] uppercase sm:inline"
                        style={{ background: `${dotColor}22`, color: dotColor }}
                      >
                        {ex.category}
                      </span>
                    )}
                  </div>
                  <div className="mt-0.5 font-display text-[17px] font-bold tracking-tight text-[var(--ink)]">
                    {info ? (
                      showLiveHMS ? (
                        <span className="font-mono text-sm tabular-nums" style={{ color: dotColor }}>
                          {info.days - 1}d {info.hh}:{info.mm}:{info.ss}
                        </span>
                      ) : info.passed ? (
                        <span style={{ color: dotColor }}>Exam Day!</span>
                      ) : (
                        <span>{info.days} Days</span>
                      )
                    ) : (
                      <span className="text-xs font-medium text-[var(--ink-2)]">+ Set Date</span>
                    )}
                  </div>
                </div>
                <span
                  className="h-2.5 w-2.5 shrink-0 rounded-full"
                  style={{ background: dotColor, boxShadow: `0 0 12px ${dotColor}` }}
                />
              </motion.button>
            );
          })}
        </div>
      </div>

      <AnimatePresence>
        {editing && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            onClick={() => setEditing(null)}
            className="fixed inset-0 z-[95] flex items-center justify-center bg-black/55 p-4 backdrop-blur-xl"
          >
            <motion.div
              initial={{ opacity: 0, scale: 0.95, y: 10 }}
              animate={{ opacity: 1, scale: 1, y: 0 }}
              exit={{ opacity: 0, scale: 0.95, y: 10 }}
              onClick={(e) => e.stopPropagation()}
              className="glass w-full max-w-md p-6"
            >
              <div className="mb-4 flex items-center justify-between">
                <div className="flex items-center gap-2">
                  <Calendar className="h-4 w-4 text-[var(--accent)]" />
                  <h3 className="font-display text-lg font-bold">
                    {editing.isNew ? 'Add Exam / Milestone' : 'Edit Exam Countdown'}
                  </h3>
                </div>
                <button
                  type="button"
                  onClick={() => setEditing(null)}
                  className="chip-btn px-2.5 py-1"
                >
                  <X className="h-3.5 w-3.5" />
                </button>
              </div>

              <div className="space-y-3">
                <div>
                  <label className="mb-1 block text-[11px] font-medium text-[var(--ink-2)]">
                    Name
                  </label>
                  <input
                    type="text"
                    value={editing.name}
                    onChange={(e) => setEditing({ ...editing, name: e.target.value })}
                    className="input-clean"
                    placeholder="e.g. IELTS Academic / Paper Deadline / Goethe A2"
                    autoFocus
                  />
                </div>
                <div className="grid grid-cols-2 gap-2.5">
                  <div>
                    <label className="mb-1 block text-[11px] font-medium text-[var(--ink-2)]">
                      Category
                    </label>
                    <select
                      value={editing.category || 'Exam'}
                      onChange={(e) => setEditing({ ...editing, category: e.target.value })}
                      className="input-clean"
                    >
                      <option value="Exam">Exam</option>
                      <option value="Language">Language</option>
                      <option value="Research">Research</option>
                      <option value="Internship">Internship</option>
                      <option value="Semester">Semester</option>
                    </select>
                  </div>
                  <div>
                    <label className="mb-1 block text-[11px] font-medium text-[var(--ink-2)]">
                      Target Date
                    </label>
                    <input
                      type="date"
                      value={editing.exam_date}
                      onChange={(e) => setEditing({ ...editing, exam_date: e.target.value })}
                      className="input-clean"
                    />
                  </div>
                </div>

                <div>
                  <label className="mb-1.5 block text-[11px] font-medium text-[var(--ink-2)]">
                    Accent Color
                  </label>
                  <div className="flex items-center gap-2">
                    {COLOR_PRESETS.map((c) => (
                      <button
                        key={c}
                        type="button"
                        onClick={() => setEditing({ ...editing, color: c })}
                        className={`h-6 w-6 rounded-full transition-transform ${
                          editing.color === c ? 'scale-125 ring-2 ring-white' : 'opacity-70 hover:opacity-100'
                        }`}
                        style={{ background: c }}
                        aria-label={`Select color ${c}`}
                      />
                    ))}
                  </div>
                </div>

                <div className="flex gap-2 pt-2">
                  {!editing.isNew && onDeleteExam && (
                    <button
                      type="button"
                      onClick={() => {
                        onDeleteExam(editing.id);
                        setEditing(null);
                      }}
                      className="chip-btn justify-center px-3 py-2 text-rose-400 hover:border-rose-400/50"
                      title="Delete countdown"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </button>
                  )}
                  <button
                    type="button"
                    onClick={() => {
                      const { isNew: _, ...clean } = editing;
                      void _;
                      onSaveExam({
                        ...clean,
                        name: clean.name.trim() || 'Milestone',
                      });
                      setEditing(null);
                    }}
                    className="chip-btn accent flex-1 justify-center py-2.5"
                  >
                    {editing.isNew ? 'Create Countdown' : 'Save Changes'}
                  </button>
                </div>
              </div>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>
    </>
  );
};
