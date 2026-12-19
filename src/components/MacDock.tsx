import React, { useRef } from 'react';
import gsap from 'gsap';
import {
  BarChart3,
  BookOpen,
  BrainCircuit,
  Code2,
  FlaskConical,
  GraduationCap,
  Home,
  Layers,
  LayoutGrid,
  NotebookPen,
  Settings2,
  Timer,
} from 'lucide-react';
import type { ModalType } from '../types';

interface MacDockProps {
  activeModal: ModalType;
  pendingTodosCount?: number;
  dockScale?: number;
  onSelect: (target: ModalType | 'home' | 'focus') => void;
}

const DOCK_ITEMS: Array<{
  id: ModalType | 'home' | 'focus';
  label: string;
  color: string;
  icon: React.ComponentType<{ className?: string }>;
}> = [
  { id: 'home', label: 'Desktop', color: '#8ceaef', icon: Home },
  { id: 'focus', label: 'Focus Mode', color: '#fb7185', icon: Timer },
  { id: 'quiz', label: 'Flashcards', color: '#facc15', icon: Layers },
  { id: 'mocks', label: 'Exams', color: '#f472b6', icon: BookOpen },
  { id: 'dsa', label: 'Python DSA', color: '#38bdf8', icon: Code2 },
  { id: 'mldl', label: 'ML / LLM', color: '#a78bfa', icon: BrainCircuit },
  { id: 'research', label: 'Research', color: '#34d399', icon: FlaskConical },
  { id: 'semester', label: 'Semester', color: '#fb923c', icon: GraduationCap },
  { id: 'notes', label: 'Notes', color: '#c084fc', icon: NotebookPen },
  { id: 'log', label: 'Analytics', color: '#2dd4bf', icon: BarChart3 },
  { id: 'widgets', label: 'Widgets', color: '#60a5fa', icon: LayoutGrid },
  { id: 'settings', label: 'Settings', color: '#94a3b8', icon: Settings2 },
];

export const MacDock: React.FC<MacDockProps> = ({
  activeModal,
  pendingTodosCount = 0,
  dockScale = 1,
  onSelect,
}) => {
  const dockRef = useRef<HTMLDivElement>(null);

  const canHover =
    typeof window !== 'undefined' && window.matchMedia?.('(hover: hover)').matches;

  const handleMouseMove = (e: React.MouseEvent<HTMLDivElement>) => {
    if (!canHover) return;
    const dock = dockRef.current;
    if (!dock) return;
    const buttons = dock.querySelectorAll<HTMLButtonElement>('[data-dock-item]');
    buttons.forEach((btn) => {
      const rect = btn.getBoundingClientRect();
      const centerX = rect.left + rect.width / 2;
      const dist = Math.abs(e.clientX - centerX);
      const maxDist = 110;
      const ratio = Math.max(0, 1 - dist / maxDist);
      const scale = 1 + ratio * 0.42;
      const y = -ratio * 10;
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
    if (!canHover) return;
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
    <div className="pointer-events-none fixed inset-x-0 bottom-2.5 z-50 flex justify-center px-2 sm:bottom-3 sm:px-3">
      <nav
        ref={dockRef}
        onMouseMove={handleMouseMove}
        onMouseLeave={handleMouseLeave}
        aria-label="Project RedAnt93 Dock"
        className="mac-dock no-scrollbar pointer-events-auto flex max-w-[calc(100vw-1rem)] items-center gap-1.5 overflow-x-auto overscroll-x-contain rounded-2xl px-2 py-2 sm:gap-2 sm:overflow-visible sm:px-3"
        style={{
          WebkitOverflowScrolling: 'touch',
          scrollSnapType: 'x proximity',
          transform: dockScale !== 1 ? `scale(${dockScale})` : undefined,
          transformOrigin: 'bottom center',
        }}
      >
        {DOCK_ITEMS.map((item) => {
          const Icon = item.icon;
          const isActive =
            item.id === 'home' ? activeModal === null : activeModal === item.id;
          return (
            <button
              key={item.id}
              type="button"
              data-dock-item
              onClick={() => onSelect(item.id)}
              title={item.label}
              aria-label={item.label}
              className="group relative grid h-10 w-10 shrink-0 place-items-center rounded-xl border border-[var(--border-outer)] bg-[var(--surface-sub)] transition-colors active:scale-95 hover:border-[var(--border-active)]"
              style={{
                color: isActive ? item.color : undefined,
                boxShadow: isActive ? `0 0 18px -4px ${item.color}` : undefined,
                scrollSnapAlign: 'center',
              }}
            >
              <Icon className="h-[19px] w-[19px]" />
              {/* Tooltip (desktop hover only) */}
              <span className="pointer-events-none absolute -top-9 left-1/2 hidden -translate-x-1/2 whitespace-nowrap rounded-lg border border-[var(--border-outer)] bg-[var(--surface-elevated)] px-2 py-0.5 font-mono text-[10px] font-medium text-[var(--ink)] opacity-0 shadow-lg transition-opacity group-hover:opacity-100 sm:block">
                {item.label}
              </span>
              {item.id === 'home' && pendingTodosCount > 0 && (
                <span className="absolute -right-1 -top-1 grid h-4 min-w-[16px] place-items-center rounded-full bg-rose-500 px-1 font-mono text-[9px] font-bold text-white shadow">
                  {pendingTodosCount > 99 ? '99+' : pendingTodosCount}
                </span>
              )}
              {isActive && (
                <span
                  className="absolute -bottom-1 h-1 w-1 rounded-full"
                  style={{ background: item.color }}
                />
              )}
            </button>
          );
        })}
      </nav>
    </div>
  );
};
