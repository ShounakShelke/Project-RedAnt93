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
  glow: string;
  icon: React.ComponentType<{ className?: string }>;
}> = [
  {
    id: 'todos',
    label: 'Todos',
    color: '#38bdf8',
    glow: 'rgba(56, 189, 248, 0.45)',
    icon: CheckSquare,
  },
  {
    id: 'quiz',
    label: 'Flashcards',
    color: '#facc15',
    glow: 'rgba(250, 204, 21, 0.45)',
    icon: Layers,
  },
  {
    id: 'lab',
    label: 'Writing Lab',
    color: '#2dd4bf',
    glow: 'rgba(45, 212, 191, 0.45)',
    icon: PenTool,
  },
  {
    id: 'mocks',
    label: 'Exams',
    color: '#fb7185',
    glow: 'rgba(251, 113, 133, 0.45)',
    icon: BookOpen,
  },
  {
    id: 'mldl',
    label: 'ML / LLM',
    color: '#a78bfa',
    glow: 'rgba(167, 139, 250, 0.45)',
    icon: BrainCircuit,
  },
  {
    id: 'research',
    label: 'Research',
    color: '#34d399',
    glow: 'rgba(52, 211, 153, 0.45)',
    icon: FlaskConical,
  },
  {
    id: 'semester',
    label: 'Semester',
    color: '#fb923c',
    glow: 'rgba(251, 146, 60, 0.45)',
    icon: GraduationCap,
  },
  {
    id: 'notes',
    label: 'Notes',
    color: '#f472b6',
    glow: 'rgba(244, 114, 182, 0.45)',
    icon: NotebookPen,
  },
  {
    id: 'log',
    label: 'Analytics',
    color: '#f8fafc',
    glow: 'rgba(248, 250, 252, 0.35)',
    icon: BarChart3,
  },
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
      const maxDist = 135;
      const ratio = Math.max(0, 1 - dist / maxDist);
      const scale = 1 + ratio * 0.28;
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
    <div className="pointer-events-none fixed inset-x-0 bottom-5 z-50 flex justify-center px-3">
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
          className="liquid-dock pointer-events-auto flex max-w-[96vw] items-center gap-2 overflow-x-auto rounded-[28px] px-4 py-2.5 pb-3.5 sm:gap-2.5 sm:overflow-visible sm:px-5 sm:py-3 sm:pb-4"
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
                className="group relative grid h-12 w-12 shrink-0 place-items-center sm:h-[56px] sm:w-[56px]"
              >
                {/* Dark-tinted macOS Tahoe liquid glass squircle with glowing colored glyph */}
                <span
                  className="app-icon-squircle grid h-full w-full place-items-center border border-white/[0.14]"
                  style={{
                    background:
                      'linear-gradient(165deg, rgba(36, 38, 44, 0.92) 0%, rgba(12, 13, 16, 0.96) 100%)',
                    color: item.color,
                    boxShadow: isActive
                      ? `0 10px 26px -6px ${item.glow}, inset 0 1px 0 rgba(255,255,255,0.28)`
                      : '0 8px 18px -6px rgba(0, 0, 0, 0.65), inset 0 1px 0 rgba(255,255,255,0.18)',
                  }}
                >
                  <Icon className="relative z-10 h-[26px] w-[26px] drop-shadow-[0_2px_8px_rgba(0,0,0,0.45)]" />
                </span>

                {/* Pending Todos badge */}
                {item.id === 'todos' && pendingTodosCount > 0 && (
                  <span className="absolute -right-1 -top-1 z-20 grid h-5 min-w-[20px] place-items-center rounded-full bg-red-500 px-1 font-mono text-[10px] font-bold text-white shadow-[0_2px_8px_rgba(239,68,68,0.6)]">
                    {pendingTodosCount > 9 ? '9+' : pendingTodosCount}
                  </span>
                )}

                {/* Hover Tooltip */}
                <span className="pointer-events-none absolute -top-10 left-1/2 -translate-x-1/2 whitespace-nowrap rounded-lg border border-white/15 bg-black/80 px-2.5 py-1 font-mono text-[10.5px] font-medium text-white opacity-0 shadow-xl backdrop-blur-md transition-opacity group-hover:opacity-100">
                  {item.label}
                </span>

                {/* macOS-style dot indicator underneath */}
                {isActive && (
                  <span className="absolute -bottom-2.5 h-1.5 w-1.5 rounded-full bg-white/85 shadow-[0_0_8px_rgba(255,255,255,0.8)]" />
                )}
              </button>
            );
          })}

          {/* Crisp macOS Tahoe vertical divider */}
          <span className="mx-1.5 h-10 w-[1px] shrink-0 bg-white/20" />

          {/* Folder / All Studios button (inspired by screenshot blue folder) */}
          <button
            type="button"
            data-dock-item
            onClick={() => onSelect(activeModal === 'apps' ? 'home' : 'apps')}
            title="All Studios & Apps"
            aria-label="All Studios and Apps"
            className="group relative grid h-12 w-12 shrink-0 place-items-center sm:h-[56px] sm:w-[56px]"
          >
            <span
              className="app-icon-squircle grid h-full w-full place-items-center border border-sky-200/40 text-white"
              style={{
                background: 'linear-gradient(160deg, #5cc8ff 0%, #0ea5e9 55%, #0284c7 100%)',
                boxShadow:
                  activeModal === 'apps'
                    ? '0 10px 26px -4px rgba(56, 189, 248, 0.6), inset 0 1.5px 0 rgba(255,255,255,0.6)'
                    : '0 8px 18px -6px rgba(14, 165, 233, 0.45), inset 0 1.5px 0 rgba(255,255,255,0.45)',
              }}
            >
              <FolderOpen className="relative z-10 h-[26px] w-[26px] drop-shadow-[0_1px_2px_rgba(0,0,0,0.28)]" />
            </span>
            <span className="pointer-events-none absolute -top-10 left-1/2 -translate-x-1/2 whitespace-nowrap rounded-lg border border-white/15 bg-black/80 px-2.5 py-1 font-mono text-[10.5px] font-medium text-white opacity-0 shadow-xl backdrop-blur-md transition-opacity group-hover:opacity-100">
              All Studios
            </span>
            {activeModal === 'apps' && (
              <span className="absolute -bottom-2.5 h-1.5 w-1.5 rounded-full bg-white/85" />
            )}
          </button>

          {/* Settings button (smoked glass squircle) */}
          <button
            type="button"
            data-dock-item
            onClick={() => onSelect(activeModal === 'settings' ? 'home' : 'settings')}
            title="Settings & Controls"
            aria-label="Settings"
            className="group relative grid h-12 w-12 shrink-0 place-items-center sm:h-[56px] sm:w-[56px]"
          >
            <span
              className="app-icon-squircle grid h-full w-full place-items-center border border-white/[0.16] text-white/90"
              style={{
                background:
                  'linear-gradient(165deg, rgba(64, 66, 74, 0.85) 0%, rgba(24, 25, 30, 0.94) 100%)',
                boxShadow:
                  activeModal === 'settings'
                    ? '0 10px 26px -6px rgba(255,255,255,0.35), inset 0 1px 0 rgba(255,255,255,0.35)'
                    : '0 8px 18px -6px rgba(0, 0, 0, 0.65), inset 0 1px 0 rgba(255,255,255,0.2)',
              }}
            >
              <Settings2 className="relative z-10 h-[25px] w-[25px]" />
            </span>
            <span className="pointer-events-none absolute -top-10 left-1/2 -translate-x-1/2 whitespace-nowrap rounded-lg border border-white/15 bg-black/80 px-2.5 py-1 font-mono text-[10.5px] font-medium text-white opacity-0 shadow-xl backdrop-blur-md transition-opacity group-hover:opacity-100">
              Settings
            </span>
            {activeModal === 'settings' && (
              <span className="absolute -bottom-2.5 h-1.5 w-1.5 rounded-full bg-white/85" />
            )}
          </button>
        </nav>
      </div>
    </div>
  );
};
