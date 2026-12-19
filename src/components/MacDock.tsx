import React, { useEffect, useRef, useState } from 'react';
import gsap from 'gsap';
import {
  Activity,
  BarChart3,
  BellRing,
  BookOpen,
  CheckSquare,
  FlaskConical,
  Layers,
  LayoutGrid,
  NotebookPen,
  SlidersHorizontal,
} from 'lucide-react';
import type { ModalType } from '../types';

interface MacDockProps {
  activeModal: ModalType;
  pendingTodosCount?: number;
  dockScale?: number;
  onSelect: (target: ModalType | 'home' | 'focus') => void;
}

const MCML_URL = 'https://shounakshelke.github.io/Project-McLM/';

type DockItem =
  | {
      kind: 'modal';
      id: ModalType;
      label: string;
      color: string;
      icon: React.ComponentType<{ className?: string }>;
    }
  | {
      kind: 'link';
      id: string;
      label: string;
      color: string;
      href: string;
      icon: React.ComponentType<{ className?: string }>;
    };

const DOCK_ITEMS: DockItem[] = [
  { kind: 'modal', id: 'todos', label: 'Todos', color: '#34d399', icon: CheckSquare },
  { kind: 'modal', id: 'reminders', label: 'Reminders', color: '#fbbf24', icon: BellRing },
  { kind: 'modal', id: 'notes', label: 'Notes', color: '#c084fc', icon: NotebookPen },
  { kind: 'modal', id: 'quiz', label: 'Flashcards', color: '#facc15', icon: Layers },
  { kind: 'modal', id: 'mocks', label: 'Exams', color: '#f472b6', icon: BookOpen },
  { kind: 'link', id: 'mcml', label: 'McML', color: '#34d399', href: MCML_URL, icon: Activity },
  { kind: 'modal', id: 'research', label: 'Research', color: '#2dd4bf', icon: FlaskConical },
  { kind: 'modal', id: 'log', label: 'Analytics', color: '#38bdf8', icon: BarChart3 },
  { kind: 'modal', id: 'apps', label: 'Studio', color: '#a78bfa', icon: LayoutGrid },
  { kind: 'modal', id: 'settings', label: 'Settings', color: '#94a3b8', icon: SlidersHorizontal },
];

export const MacDock: React.FC<MacDockProps> = ({
  activeModal,
  pendingTodosCount = 0,
  dockScale = 1,
  onSelect,
}) => {
  const dockRef = useRef<HTMLDivElement>(null);
  const [isDesktop, setIsDesktop] = useState(
    () => typeof window !== 'undefined' && window.innerWidth >= 640
  );

  useEffect(() => {
    const mq = window.matchMedia('(min-width: 640px)');
    const onChange = () => setIsDesktop(mq.matches);
    onChange();
    mq.addEventListener('change', onChange);
    return () => mq.removeEventListener('change', onChange);
  }, []);

  const canHover =
    isDesktop &&
    typeof window !== 'undefined' &&
    window.matchMedia?.('(hover: hover)').matches;

  const handleMouseMove = (e: React.MouseEvent<HTMLDivElement>) => {
    if (!canHover) return;
    const dock = dockRef.current;
    if (!dock) return;
    const items = dock.querySelectorAll<HTMLElement>('[data-dock-item]');
    items.forEach((btn) => {
      const rect = btn.getBoundingClientRect();
      const centerX = rect.left + rect.width / 2;
      const dist = Math.abs(e.clientX - centerX);
      const maxDist = 110;
      const ratio = Math.max(0, 1 - dist / maxDist);
      const scale = 1 + ratio * 0.4;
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
    const items = dock.querySelectorAll<HTMLElement>('[data-dock-item]');
    gsap.to(items, {
      scale: 1,
      y: 0,
      duration: 0.28,
      ease: 'elastic.out(1, 0.55)',
      overwrite: 'auto',
    });
  };

  return (
    <div
      className="pointer-events-none fixed inset-x-0 bottom-2 z-50 w-full px-2 pb-[env(safe-area-inset-bottom)] sm:bottom-3 sm:flex sm:justify-center sm:px-3"
    >
      <nav
        ref={dockRef}
        onMouseMove={handleMouseMove}
        onMouseLeave={handleMouseLeave}
        aria-label="Project RedAnt93 Dock"
        className="mac-dock no-scrollbar pointer-events-auto flex w-full max-w-full min-w-0 items-center justify-start gap-2 overflow-x-auto overflow-y-hidden rounded-2xl px-2.5 py-2 sm:w-auto sm:max-w-fit sm:justify-center sm:overflow-visible sm:px-3"
        style={{
          WebkitOverflowScrolling: 'touch',
          touchAction: 'pan-x',
          transform: isDesktop && dockScale !== 1 ? `scale(${dockScale})` : undefined,
          transformOrigin: 'bottom center',
        }}
      >
        {DOCK_ITEMS.map((item) => {
          const Icon = item.icon;
          const isActive = item.kind === 'modal' && activeModal === item.id;

          const commonClass =
            'group relative grid h-11 w-11 shrink-0 place-items-center rounded-xl border border-[var(--border-outer)] bg-[var(--surface-sub)] transition-colors active:scale-95 hover:border-[var(--border-active)] sm:h-10 sm:w-10';

          const tooltip = (
            <span className="pointer-events-none absolute -top-9 left-1/2 hidden -translate-x-1/2 whitespace-nowrap rounded-lg border border-[var(--border-outer)] bg-[var(--surface-elevated)] px-2 py-0.5 font-mono text-[10px] font-medium text-[var(--ink)] opacity-0 shadow-lg transition-opacity group-hover:opacity-100 sm:block">
              {item.label}
            </span>
          );

          if (item.kind === 'link') {
            return (
              <a
                key={item.id}
                href={item.href}
                target="_blank"
                rel="noopener noreferrer"
                data-dock-item
                title={`${item.label} — ML Journal Activity Tracker`}
                aria-label={item.label}
                className={commonClass}
                style={{ color: item.color }}
              >
                <Icon className="h-5 w-5 sm:h-[19px] sm:w-[19px]" />
                <span className="sr-only">{item.label}</span>
                {tooltip}
              </a>
            );
          }

          return (
            <button
              key={item.id}
              type="button"
              data-dock-item
              onClick={() => onSelect(item.id)}
              title={item.label}
              aria-label={item.label}
              className={commonClass}
              style={{
                color: isActive ? item.color : undefined,
                boxShadow: isActive ? `0 0 18px -4px ${item.color}` : undefined,
              }}
            >
              <Icon className="h-5 w-5 sm:h-[19px] sm:w-[19px]" />
              {tooltip}
              {item.id === 'todos' && pendingTodosCount > 0 && (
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
