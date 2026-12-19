import React from 'react';
import {
  BarChart3,
  BellRing,
  BookOpen,
  BrainCircuit,
  CalendarClock,
  CheckSquare,
  Cloud,
  Code2,
  FlaskConical,
  GraduationCap,
  Layers,
  LayoutGrid,
  Monitor,
  NotebookPen,
  PenTool,
  Settings2,
  Sparkles,
  Target,
  Timer,
  X,
} from 'lucide-react';
import type { ExamItem, ModalType } from '../types';

interface AppsLauncherModalProps {
  exams: ExamItem[];
  pendingTodos: number;
  now: Date;
  onSelect: (target: ModalType | 'focus' | 'lockscreen') => void;
  onClose: () => void;
}

const APPS: Array<{
  id: ModalType | 'focus' | 'lockscreen';
  label: string;
  desc: string;
  color: string;
  icon: React.ComponentType<{ className?: string }>;
}> = [
  { id: 'todos', label: 'Todos', desc: "Today's plan & links", color: '#34d399', icon: CheckSquare },
  { id: 'reminders', label: 'Reminders', desc: 'Timed study alerts', color: '#fbbf24', icon: BellRing },
  { id: 'journal', label: 'Journal', desc: 'Daily AM/PM reflection', color: '#f472b6', icon: NotebookPen },
  { id: 'vocab', label: 'Daily Vocab', desc: 'Hourly flashcards', color: '#facc15', icon: Sparkles },
  { id: 'skills', label: 'Daily Skills', desc: 'Target progress bars', color: '#38bdf8', icon: Target },
  { id: 'quiz', label: 'Flashcards', desc: 'Full SRS studio', color: '#facc15', icon: Layers },
  { id: 'lab', label: 'Writing Lab', desc: 'IELTS & Goethe drafts', color: '#fb7185', icon: PenTool },
  { id: 'mocks', label: 'Exams & Mocks', desc: 'Countdowns & timers', color: '#f472b6', icon: BookOpen },
  { id: 'dsa', label: 'Python DSA', desc: 'Problems & notes', color: '#38bdf8', icon: Code2 },
  { id: 'mldl', label: 'ML / LLM', desc: 'Tracks & experiments', color: '#a78bfa', icon: BrainCircuit },
  { id: 'research', label: 'Research', desc: 'Papers & internships', color: '#2dd4bf', icon: FlaskConical },
  { id: 'semester', label: 'Semester', desc: 'Courses & grades', color: '#fb923c', icon: GraduationCap },
  { id: 'notes', label: 'Notes Vault', desc: 'Mind notes & snippets', color: '#c084fc', icon: NotebookPen },
  { id: 'resources', label: 'Resources', desc: 'Study links hub', color: '#60a5fa', icon: CalendarClock },
  { id: 'log', label: 'Analytics', desc: 'History & weekly stats', color: '#2dd4bf', icon: BarChart3 },
  { id: 'google', label: 'Google Sync', desc: 'Calendar & Tasks bridge', color: '#34d399', icon: Cloud },
  { id: 'focus', label: 'Focus Clock', desc: 'Fullscreen timer & note', color: '#fb7185', icon: Timer },
  { id: 'lockscreen', label: 'Lock Screen', desc: '24/7 focus lock', color: '#8ceaef', icon: Monitor },
  { id: 'widgets', label: 'Widgets', desc: 'Visibility & layout', color: '#60a5fa', icon: LayoutGrid },
  { id: 'settings', label: 'Settings', desc: 'Topbar, clock & sync', color: '#94a3b8', icon: Settings2 },
];

export const AppsLauncherModal: React.FC<AppsLauncherModalProps> = ({
  exams,
  pendingTodos,
  now,
  onSelect,
  onClose,
}) => {
  const todayMs = new Date(now.getFullYear(), now.getMonth(), now.getDate()).getTime();
  const upcomingExams = exams
    .map((exam) => {
      const d = new Date(`${exam.exam_date}T00:00:00`);
      const days = Math.ceil((d.getTime() - todayMs) / (1000 * 60 * 60 * 24));
      return { ...exam, days };
    })
    .filter((e) => Number.isFinite(e.days) && e.days >= 0)
    .sort((a, b) => a.days - b.days)
    .slice(0, 3);

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between gap-2">
        <div>
          <h2 className="font-display text-xl font-bold tracking-tight">Studios &amp; Apps</h2>
          <p className="text-xs text-[var(--ink-2)]">
            Launch any study studio, widget, or focus tool from one place
          </p>
        </div>
        <button type="button" onClick={onClose} className="chip-btn px-2.5 py-1.5">
          <X className="h-4 w-4" />
        </button>
      </div>

      {upcomingExams.length > 0 && (
        <div className="flex flex-wrap gap-2">
          {upcomingExams.map((e) => (
            <button
              key={e.id}
              type="button"
              onClick={() => onSelect('mocks')}
              className={`chip-btn px-3 py-1.5 text-[11px] ${e.days <= 7 ? 'exam-urgent' : ''}`}
            >
              <span className="font-semibold text-[var(--ink)]">{e.name}</span>
              <span className="font-mono font-bold text-[var(--accent)]">{e.days}d</span>
            </button>
          ))}
        </div>
      )}

      <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-4">
        {APPS.map((app) => {
          const Icon = app.icon;
          return (
            <button
              key={app.id}
              type="button"
              onClick={() => onSelect(app.id)}
              className="studio-pill flex-col items-start gap-2.5 p-3.5"
              style={{ ['--pill-color' as string]: app.color }}
            >
              <div className="flex w-full items-center justify-between">
                <div
                  className="grid h-9 w-9 place-items-center rounded-xl border border-[var(--border-outer)] bg-[var(--surface)]"
                  style={{ color: app.color }}
                >
                  <Icon className="h-[18px] w-[18px]" />
                </div>
                {app.id === 'todos' && pendingTodos > 0 && (
                  <span className="rounded-full bg-[var(--accent)] px-2 py-0.5 font-mono text-[10px] font-bold text-[#090d16]">
                    {pendingTodos}
                  </span>
                )}
              </div>
              <div>
                <div className="text-[12.5px] font-bold text-[var(--ink)]">{app.label}</div>
                <div className="text-[10.5px] text-[var(--ink-3)]">{app.desc}</div>
              </div>
            </button>
          );
        })}
      </div>
    </div>
  );
};
