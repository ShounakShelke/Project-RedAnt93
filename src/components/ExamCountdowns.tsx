import React, { useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import { Calendar, X } from 'lucide-react';
import type { ExamItem } from '../types';

interface ExamCountdownsProps {
  exams: ExamItem[];
  now: Date;
  onSaveExam: (exam: ExamItem) => void;
}

function getRemainingBreakdown(examDateStr: string, now: Date) {
  if (!examDateStr) return null;
  const [y, m, d] = examDateStr.split('-').map(Number);
  const target = new Date(y, m - 1, d, 9, 0, 0); // 09:00 AM exam start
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

export const ExamCountdowns: React.FC<ExamCountdownsProps> = ({ exams, now, onSaveExam }) => {
  const [editing, setEditing] = useState<ExamItem | null>(null);
  const [hoveredId, setHoveredId] = useState<string | null>(null);

  return (
    <>
      <div className="grid grid-cols-2 gap-3">
        {exams.map((ex) => {
          const info = getRemainingBreakdown(ex.exam_date, now);
          const showLiveHMS = hoveredId === ex.id && info && !info.passed;

          return (
            <motion.button
              key={ex.id}
              type="button"
              whileHover={{ y: -2 }}
              whileTap={{ scale: 0.98 }}
              onMouseEnter={() => setHoveredId(ex.id)}
              onMouseLeave={() => setHoveredId(null)}
              onClick={() => setEditing({ ...ex })}
              className={`glass glass-interactive flex w-full items-center justify-between px-4 py-3.5 text-left ${
                info?.urgent ? 'exam-urgent' : ''
              }`}
            >
              <div className="min-w-0">
                <div className="truncate font-mono text-[10px] uppercase tracking-[0.08em] text-[var(--ink-3)]">
                  {ex.name}
                </div>
                <div className="mt-0.5 font-display text-[17px] font-bold tracking-tight text-[var(--ink)] sm:text-[18px]">
                  {info ? (
                    showLiveHMS ? (
                      <span className="font-mono text-sm tabular-nums text-[var(--accent)]">
                        {info.days - 1}d {info.hh}:{info.mm}:{info.ss}
                      </span>
                    ) : info.passed ? (
                      <span className="text-[var(--accent)]">Exam Day!</span>
                    ) : (
                      <span>{info.days} Days</span>
                    )
                  ) : (
                    <span className="text-sm font-medium text-[var(--ink-2)]">+ Set Exam Date</span>
                  )}
                </div>
              </div>
              <span
                className="h-2.5 w-2.5 shrink-0 rounded-full bg-[var(--accent)]"
                style={{ boxShadow: '0 0 12px var(--accent)' }}
              />
            </motion.button>
          );
        })}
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
                  <h3 className="font-display text-lg font-bold">Set Exam Countdown</h3>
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
                    Exam Name
                  </label>
                  <input
                    type="text"
                    value={editing.name}
                    onChange={(e) => setEditing({ ...editing, name: e.target.value })}
                    className="input-clean"
                    placeholder="e.g. IELTS Academic / Goethe A2"
                  />
                </div>
                <div>
                  <label className="mb-1 block text-[11px] font-medium text-[var(--ink-2)]">
                    Exam Date
                  </label>
                  <input
                    type="date"
                    value={editing.exam_date}
                    onChange={(e) => setEditing({ ...editing, exam_date: e.target.value })}
                    className="input-clean"
                  />
                </div>
                <div className="flex gap-2 pt-2">
                  {editing.exam_date && (
                    <button
                      type="button"
                      onClick={() => {
                        onSaveExam({ ...editing, exam_date: '' });
                        setEditing(null);
                      }}
                      className="chip-btn justify-center px-4 py-2 text-red-400"
                    >
                      Clear Date
                    </button>
                  )}
                  <button
                    type="button"
                    onClick={() => {
                      onSaveExam({
                        ...editing,
                        name: editing.name.trim() || 'Exam',
                      });
                      setEditing(null);
                    }}
                    className="chip-btn accent flex-1 justify-center py-2.5"
                  >
                    Save Countdown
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
