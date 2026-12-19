import React from 'react';
import {
  BarChart3,
  BookMarked,
  BrainCircuit,
  Code2,
  FlaskConical,
  GraduationCap,
  Layers,
  Mic,
  NotebookPen,
  Timer,
} from 'lucide-react';
import type { ModalType } from '../types';

interface StudioFeaturePanelProps {
  counts: {
    flashcards: number;
    drafts: number;
    mocks: number;
    dsa: number;
    ml: number;
    research: number;
    courses: number;
    notes: number;
  };
  onOpen: (modal: ModalType) => void;
}

export const StudioFeaturePanel: React.FC<StudioFeaturePanelProps> = ({ counts, onOpen }) => {
  const features: Array<{
    id: ModalType;
    title: string;
    subtitle: string;
    badge: string;
    color: string;
    icon: React.ComponentType<{ className?: string }>;
  }> = [
    {
      id: 'quiz',
      title: 'Flashcards Studio',
      subtitle: 'XP · Combos · SM-2',
      badge: `${counts.flashcards.toLocaleString()} cards`,
      color: '#facc15',
      icon: Layers,
    },
    {
      id: 'mocks',
      title: 'Exam Simulators',
      subtitle: 'IELTS & Goethe A2',
      badge: `${counts.mocks} mocks`,
      color: '#fb7185',
      icon: Timer,
    },
    {
      id: 'dsa',
      title: 'Python DSA Lab',
      subtitle: 'Sheets · Code · Notes',
      badge: `${counts.dsa} probs`,
      color: '#38bdf8',
      icon: Code2,
    },
    {
      id: 'mldl',
      title: 'ML / DL / LLM Hub',
      subtitle: 'Colab · Kaggle · Local',
      badge: `${counts.ml} tracks`,
      color: '#a78bfa',
      icon: BrainCircuit,
    },
    {
      id: 'research',
      title: 'Research & Intern',
      subtitle: 'Papers · Pipeline',
      badge: `${counts.research} items`,
      color: '#34d399',
      icon: FlaskConical,
    },
    {
      id: 'semester',
      title: 'Semester Tracker',
      subtitle: 'Syllabus · GPA · Tasks',
      badge: `${counts.courses} courses`,
      color: '#fb923c',
      icon: GraduationCap,
    },
    {
      id: 'lab',
      title: 'Writing & Speaking',
      subtitle: 'Mic · Umlauts · Drafts',
      badge: `${counts.drafts} drafts`,
      color: '#f472b6',
      icon: Mic,
    },
    {
      id: 'notes',
      title: 'Notes & Mind Map',
      subtitle: 'Markdown · Cheat sheets',
      badge: `${counts.notes} notes`,
      color: '#c084fc',
      icon: NotebookPen,
    },
    {
      id: 'log',
      title: 'Analytics & Log',
      subtitle: 'Streaks · History',
      badge: 'Reports',
      color: '#2dd4bf',
      icon: BarChart3,
    },
    {
      id: 'resources',
      title: 'Resources Hub',
      subtitle: 'Quick Study Links',
      badge: 'Curated',
      color: '#60a5fa',
      icon: BookMarked,
    },
  ];

  return (
    <section className="glass p-4">
      <div className="mb-3 flex items-center justify-between">
        <div>
          <h2 className="font-display text-[15px] font-bold tracking-tight text-[var(--ink)]">
            Studio Panel
          </h2>
          <p className="text-[11px] text-[var(--ink-3)]">
            Pick any tool to launch its full workspace
          </p>
        </div>
        <span className="rounded-full border border-[var(--border-outer)] bg-[var(--surface-sub)] px-2.5 py-0.5 font-mono text-[10px] font-semibold uppercase tracking-wider text-[var(--accent)]">
          10 Tools
        </span>
      </div>

      <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
        {features.map((f) => {
          const Icon = f.icon;
          return (
            <button
              key={f.title}
              type="button"
              onClick={() => onOpen(f.id)}
              style={{ ['--pill-color' as string]: f.color }}
              className="studio-pill group"
            >
              <span
                className="grid h-9 w-9 shrink-0 place-items-center rounded-xl transition-transform group-hover:scale-110"
                style={{
                  background: `${f.color}22`,
                  color: f.color,
                  border: `1px solid ${f.color}44`,
                }}
              >
                <Icon className="h-4 w-4" />
              </span>
              <div className="min-w-0 flex-1">
                <div className="flex items-center justify-between gap-1">
                  <span className="truncate font-display text-[13px] font-bold text-[var(--ink)]">
                    {f.title}
                  </span>
                  <span
                    className="shrink-0 rounded-md px-1.5 py-0.5 font-mono text-[9.5px] font-semibold"
                    style={{
                      background: `${f.color}1a`,
                      color: f.color,
                    }}
                  >
                    {f.badge}
                  </span>
                </div>
                <div className="truncate text-[10.5px] text-[var(--ink-3)]">{f.subtitle}</div>
              </div>
            </button>
          );
        })}
      </div>
    </section>
  );
};
