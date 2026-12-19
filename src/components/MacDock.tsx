import React, { useRef } from 'react';
import gsap from 'gsap';
import {
  BarChart3,
  BookOpen,
  BrainCircuit,
  CheckSquare,
  FlaskConical,
  FolderOpen,
  GraduationCap,
  Layers,
  NotebookPen,
  PenTool,
  Settings2,
} from 'lucide-react';
import type { ModalType } from '../types';

interface MacDockProps {
  activeModal: ModalType;
  pendingTodosCount: number;
  dockScale: number;
  onSelect: (target: ModalType | 'home' | 'focus') => void;
}

const DOCK_APPS: Array<{
  id: ModalType;
  label: string;
  color: string;
  icon: React.ComponentType<{ className?: string }>;
}> = [
  { id: 'todos', label: 'Todos', color: '#38bdf8', icon: CheckSquare },
  { id: 'quiz', label: 'Flashcards', color: '#f59e0b', icon: Layers },
  { id: 'lab', label: 'Writing Lab', color: '#14b8a6', icon: PenTool },
  { id: 'mocks', label: 'Exams', color: '#f43f5e', icon: BookOpen },
  { id: 'mldl', label: 'ML / LLM', color: '#8b5cf6', icon: BrainCircuit },
  { id: 'research', label: 'Research', color: '#10b981', icon: FlaskConical },
  { id: 'semester', label: 'Semester', color: '#f97316', icon: GraduationCap },
  { id: 'notes', label: 'Notes', color: '#d946ef', icon: NotebookPen },
  { id: 'log', label: 'Analytics', color: 'var(--accent)', icon: BarChart3 },
];

export const MacDock: React.FC<MacDockProps> = ({
  activeModal,
  pendingTodosCount,
  dockScale,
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
      const maxDist = 115;
      const ratio = Math.max(0, 1 - dist / maxDist);
      const scale = 1 + ratio * 0.28;
      const y = -ratio * 8;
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
      <div
        style={{
          transform: `scale(${dockScale})`,
          transformOrigin: 'center bottom',
          transition: 'transform 0.24s cubic-bezier(0.22, 1, 0.36, 1)',
        }}
      >
        <nav
          ref={dockRef}
          onMouseMove={handleMouseMove}
          onMouseLeave={handleMouseLeave}
          aria-label="Project RedAnt93 Dock"
          className="liquid-dock pointer-events-auto flex max-w-[96vw] items-center gap-1.5 overflow-x-auto rounded-[22px] px-3 py-2 pb-2.5 sm:gap-2 sm:overflow-visible sm:px-3.5 sm:py-2.5 sm:pb-3"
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
                className="group relative grid h-10 w-10 shrink-0 place-items-center sm:h-[44px] sm:w-[44px]"
              >
                {/* Theme-harmonized macOS glass squircle icon */}
                <span
                  className="app-icon-squircle grid h-full w-full place-items-center border border-[var(--border-outer)] transition-all"
                  style={{
                    background: isActive
                      ? `color-mix(in srgb, ${item.color} 22%, var(--surface))`
                      : 'color-mix(in srgb, var(--surface) 72%, transparent)',
                    color: item.color,
                    borderColor: isActive
                      ? `color-mix(in srgb, ${item.color} 55%, transparent)`
                      : undefined,
                    boxShadow: isActive
                      ? `0 8px 20px -6px color-mix(in srgb, ${item.color} 55%, transparent), inset 0 1px 0 var(--border)`
                      : '0 6px 14px -6px rgba(0, 0, 0, 0.25), inset 0 1px 0 var(--border)',
                    backdropFilter: 'blur(14px)',
                  }}
                >
                  <Icon className="relative z-10 h-[19px] w-[19px] sm:h-[20px] sm:w-[20px]" />
                </span>

                {/* Pending Todos badge */}
                {item.id === 'todos' && pendingTodosCount > 0 && (
                  <span className="absolute -right-1 -top-1 z-20 grid h-4 min-w-[16px] place-items-center rounded-full bg-[var(--accent)] px-1 font-mono text-[9px] font-bold text-[#090d16] shadow-md">
                    {pendingTodosCount > 9 ? '9+' : pendingTodosCount}
                  </span>
                )}

                {/* Hover Tooltip */}
                <span className="pointer-events-none absolute -top-9 left-1/2 -translate-x-1/2 whitespace-nowrap rounded-lg border border-[var(--border-outer)] bg-[var(--surface-elevated)] px-2 py-0.5 font-mono text-[10px] font-medium text-[var(--ink)] opacity-0 shadow-lg backdrop-blur-md transition-opacity group-hover:opacity-100">
                  {item.label}
                </span>

                {/* Active indicator dot */}
                {isActive && (
                  <span
                    className="absolute -bottom-1.5 h-1 w-1 rounded-full"
                    style={{
                      background: item.color,
                      boxShadow: `0 0 8px ${item.color}`,
                    }}
                  />
                )}
              </button>
            );
          })}

          {/* Theme-matched vertical glass divider */}
          <span className="mx-1 h-7 w-[1px] shrink-0 bg-[var(--border-outer)]" />

          {/* All Studios / Widget Folder button */}
          <button
            type="button"
            data-dock-item
            onClick={() => onSelect(activeModal === 'apps' ? 'home' : 'apps')}
            title="All Studios & Apps"
            aria-label="All Studios and Apps"
            className="group relative grid h-10 w-10 shrink-0 place-items-center sm:h-[44px] sm:w-[44px]"
          >
            <span
              className="app-icon-squircle grid h-full w-full place-items-center border text-white"
              style={{
                background: 'linear-gradient(155deg, var(--accent-2) 0%, var(--accent) 100%)',
                borderColor: 'color-mix(in srgb, var(--accent) 55%, transparent)',
                boxShadow:
                  activeModal === 'apps'
                    ? '0 8px 22px -4px var(--accent-glow), inset 0 1px 0 rgba(255,255,255,0.5)'
                    : '0 6px 14px -6px var(--accent-glow), inset 0 1px 0 rgba(255,255,255,0.35)',
              }}
            >
              <FolderOpen className="relative z-10 h-[19px] w-[19px] drop-shadow-[0_1px_2px_rgba(0,0,0,0.28)]" />
            </span>
            <span className="pointer-events-none absolute -top-9 left-1/2 -translate-x-1/2 whitespace-nowrap rounded-lg border border-[var(--border-outer)] bg-[var(--surface-elevated)] px-2 py-0.5 font-mono text-[10px] font-medium text-[var(--ink)] opacity-0 shadow-lg backdrop-blur-md transition-opacity group-hover:opacity-100">
              All Studios
            </span>
            {activeModal === 'apps' && (
              <span className="absolute -bottom-1.5 h-1 w-1 rounded-full bg-[var(--accent)]" />
            )}
          </button>

          {/* Settings button */}
          <button
            type="button"
            data-dock-item
            onClick={() => onSelect(activeModal === 'settings' ? 'home' : 'settings')}
            title="Settings & Controls"
            aria-label="Settings"
            className="group relative grid h-10 w-10 shrink-0 place-items-center sm:h-[44px] sm:w-[44px]"
          >
            <span
              className="app-icon-squircle grid h-full w-full place-items-center border border-[var(--border-outer)] text-[var(--ink)]"
              style={{
                background:
                  activeModal === 'settings'
                    ? 'color-mix(in srgb, var(--accent) 20%, var(--surface))'
                    : 'color-mix(in srgb, var(--surface) 72%, transparent)',
                color: activeModal === 'settings' ? 'var(--accent)' : 'var(--ink-2)',
                boxShadow: '0 6px 14px -6px rgba(0, 0, 0, 0.25), inset 0 1px 0 var(--border)',
              }}
            >
              <Settings2 className="relative z-10 h-[19px] w-[19px]" />
            </span>
            <span className="pointer-events-none absolute -top-9 left-1/2 -translate-x-1/2 whitespace-nowrap rounded-lg border border-[var(--border-outer)] bg-[var(--surface-elevated)] px-2 py-0.5 font-mono text-[10px] font-medium text-[var(--ink)] opacity-0 shadow-lg backdrop-blur-md transition-opacity group-hover:opacity-100">
              Settings
            </span>
            {activeModal === 'settings' && (
              <span className="absolute -bottom-1.5 h-1 w-1 rounded-full bg-[var(--accent)]" />
            )}
          </button>
        </nav>
      </div>
    </div>
  );
};
