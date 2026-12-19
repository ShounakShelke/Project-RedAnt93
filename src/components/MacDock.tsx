import React, { useRef } from 'react';
import gsap from 'gsap';
import {
  BarChart3,
  BookOpen,
  BrainCircuit,
  CheckSquare,
  Code2,
  FlaskConical,
  GraduationCap,
  Layers,
  NotebookPen,
  PenTool,
  Plus,
  Settings2,
} from 'lucide-react';
import type { ModalType } from '../types';

interface MacDockProps {
  activeModal: ModalType;
  pendingTodosCount: number;
  onSelect: (target: ModalType | 'home' | 'focus') => void;
}

const DOCK_APPS: Array<{
  id: ModalType;
  label: string;
  color: string;
  bg: string;
  icon: React.ComponentType<{ className?: string }>;
}> = [
  { id: 'todos', label: 'Todos', color: '#34d399', bg: 'rgba(52, 211, 153, 0.16)', icon: CheckSquare },
  { id: 'quiz', label: 'Flashcards', color: '#facc15', bg: 'rgba(250, 204, 21, 0.16)', icon: Layers },
  { id: 'lab', label: 'Writing Lab', color: '#fb7185', bg: 'rgba(251, 113, 133, 0.16)', icon: PenTool },
  { id: 'mocks', label: 'Exams', color: '#f472b6', bg: 'rgba(244, 114, 182, 0.16)', icon: BookOpen },
  { id: 'dsa', label: 'Python DSA', color: '#38bdf8', bg: 'rgba(56, 189, 248, 0.16)', icon: Code2 },
  { id: 'mldl', label: 'ML / LLM', color: '#a78bfa', bg: 'rgba(167, 139, 250, 0.16)', icon: BrainCircuit },
  { id: 'research', label: 'Research', color: '#2dd4bf', bg: 'rgba(45, 212, 191, 0.16)', icon: FlaskConical },
  { id: 'semester', label: 'Semester', color: '#fb923c', bg: 'rgba(251, 146, 60, 0.16)', icon: GraduationCap },
  { id: 'notes', label: 'Notes', color: '#c084fc', bg: 'rgba(192, 132, 252, 0.16)', icon: NotebookPen },
  { id: 'log', label: 'Analytics', color: '#60a5fa', bg: 'rgba(96, 165, 250, 0.16)', icon: BarChart3 },
];

export const MacDock: React.FC<MacDockProps> = ({
  activeModal,
  pendingTodosCount,
  onSelect,
}) => {
  const dockRef = useRef<HTMLDivElement>(null);

  const handleMouseMove = (e: React.MouseEvent<HTMLDivElement>) => {
    const dock = dockRef.current;
    if (!dock) return;
    const buttons = dock.querySelectorAll<HTMLButtonElement>('[data-dock-item]');
    buttons.forEach((btn) => {
      const rect = btn.getBoundingClientRect();
      const centerX = rect.left + rect.width / 2;
      const dist = Math.abs(e.clientX - centerX);
      const maxDist = 110;
      const ratio = Math.max(0, 1 - dist / maxDist);
      const scale = 1 + ratio * 0.34;
      const y = -ratio * 9;
      gsap.to(btn, {
        scale,
        y,
        duration: 0.18,
        ease: 'power2.out',
        overwrite: 'auto',
      });
    });
  };

  const handleMouseLeave = () => {
    const dock = dockRef.current;
    if (!dock) return;
    const buttons = dock.querySelectorAll<HTMLButtonElement>('[data-dock-item]');
    gsap.to(buttons, {
      scale: 1,
      y: 0,
      duration: 0.28,
      ease: 'elastic.out(1, 0.55)',
      overwrite: 'auto',
    });
  };

  return (
    <div className="pointer-events-none fixed inset-x-0 bottom-4 z-50 flex justify-center px-3">
      <nav
        ref={dockRef}
        onMouseMove={handleMouseMove}
        onMouseLeave={handleMouseLeave}
        aria-label="Project RedAnt93 Dock"
        className="mac-dock pointer-events-auto flex max-w-full items-center gap-1.5 overflow-x-auto rounded-[22px] px-3 py-2.5 sm:gap-2 sm:overflow-visible sm:px-3.5"
      >
        {DOCK_APPS.map((item) => {
          const Icon = item.icon;
          const isActive = activeModal === item.id;
          return (
            <button
              key={item.id}
              type="button"
              data-dock-item
              onClick={() => onSelect(isActive ? 'home' : item.id)}
              title={item.label}
              aria-label={item.label}
              className="group relative grid h-10 w-10 shrink-0 place-items-center rounded-[13px] border border-[var(--border-outer)] transition-colors hover:border-[var(--border-active)] sm:h-11 sm:w-11"
              style={{
                background: isActive ? item.bg : 'var(--surface-sub)',
                color: item.color,
                boxShadow: isActive ? `0 0 20px -4px ${item.color}` : undefined,
              }}
            >
              <Icon className="h-[19px] w-[19px]" />

              {/* Pending Todos badge */}
              {item.id === 'todos' && pendingTodosCount > 0 && (
                <span className="absolute -right-1 -top-1 grid h-[18px] min-w-[18px] place-items-center rounded-full bg-[var(--accent)] px-1 font-mono text-[9.5px] font-bold text-[#090d16] shadow-md">
                  {pendingTodosCount > 9 ? '9+' : pendingTodosCount}
                </span>
              )}

              {/* Hover Tooltip */}
              <span className="pointer-events-none absolute -top-9 left-1/2 -translate-x-1/2 whitespace-nowrap rounded-lg border border-[var(--border-outer)] bg-[var(--surface-elevated)] px-2.5 py-0.5 font-mono text-[10px] font-medium text-[var(--ink)] opacity-0 shadow-lg transition-opacity group-hover:opacity-100">
                {item.label}
              </span>

              {/* Active dot */}
              {isActive && (
                <span
                  className="absolute -bottom-1.5 h-1 w-1 rounded-full"
                  style={{ background: item.color }}
                />
              )}
            </button>
          );
        })}

        {/* BetterTab-style vertical divider */}
        <span className="mx-1 h-7 w-[1px] shrink-0 bg-[var(--border-outer)]" />

        {/* Settings button (contains whole TopBar controls) */}
        <button
          type="button"
          data-dock-item
          onClick={() => onSelect(activeModal === 'settings' ? 'home' : 'settings')}
          title="Settings & Controls"
          aria-label="Settings"
          className={`group relative grid h-10 w-10 shrink-0 place-items-center rounded-[13px] border transition-colors sm:h-11 sm:w-11 ${
            activeModal === 'settings'
              ? 'border-[var(--border-active)] bg-[var(--accent-soft)] text-[var(--accent)]'
              : 'border-[var(--border-outer)] bg-[var(--surface-sub)] text-[var(--ink-2)] hover:border-[var(--border-active)] hover:text-[var(--ink)]'
          }`}
        >
          <Settings2 className="h-[19px] w-[19px]" />
          <span className="pointer-events-none absolute -top-9 left-1/2 -translate-x-1/2 whitespace-nowrap rounded-lg border border-[var(--border-outer)] bg-[var(--surface-elevated)] px-2.5 py-0.5 font-mono text-[10px] font-medium text-[var(--ink)] opacity-0 shadow-lg transition-opacity group-hover:opacity-100">
            Settings
          </span>
        </button>

        {/* + Apps / Studios Launcher */}
        <button
          type="button"
          data-dock-item
          onClick={() => onSelect(activeModal === 'apps' ? 'home' : 'apps')}
          title="All Studios & Widgets"
          aria-label="All Studios and Widgets"
          className={`group relative grid h-10 w-10 shrink-0 place-items-center rounded-[13px] border transition-colors sm:h-11 sm:w-11 ${
            activeModal === 'apps'
              ? 'border-[var(--border-active)] bg-[var(--accent-soft)] text-[var(--accent)]'
              : 'border-[var(--border-outer)] bg-[var(--surface-sub)] text-[var(--ink-2)] hover:border-[var(--border-active)] hover:text-[var(--ink)]'
          }`}
        >
          <Plus className="h-[20px] w-[20px]" />
          <span className="pointer-events-none absolute -top-9 left-1/2 -translate-x-1/2 whitespace-nowrap rounded-lg border border-[var(--border-outer)] bg-[var(--surface-elevated)] px-2.5 py-0.5 font-mono text-[10px] font-medium text-[var(--ink)] opacity-0 shadow-lg transition-opacity group-hover:opacity-100">
            All Studios
          </span>
        </button>
      </nav>
    </div>
  );
};
