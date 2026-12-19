import React, { useRef } from 'react';
import gsap from 'gsap';
import {
  Activity,
  BarChart3,
  BookOpen,
  Code2,
  FlaskConical,
  GraduationCap,
  Home,
  Layers,
  LayoutGrid,
  SlidersHorizontal,
  Timer,
} from 'lucide-react';
import type { ModalType } from '../types';

interface MacDockProps {
  activeModal: ModalType;
  pendingTodosCount?: number;
  dockScale?: number;
  onSelect: (target: ModalType | 'home' | 'focus') => void;
}

const MCML_URL = 'https://shounakshelke.github.io/Project-McLM/';

/** Ditto Apple Notes-style icon matching the Better-Tab reference screenshot */
const AppleNotesIcon: React.FC = () => (
  <svg width="24" height="24" viewBox="0 0 24 24" fill="none" aria-hidden="true">
    <rect x="3" y="2.5" width="18" height="19" rx="4.5" fill="#F8FAFC" />
    <path d="M3 7C3 4.51472 5.01472 2.5 7.5 2.5H16.5C18.9853 2.5 21 4.51472 21 7V8H3V7Z" fill="#FACC15" />
    <line x1="6.5" y1="11.5" x2="17.5" y2="11.5" stroke="#CBD5E1" strokeWidth="1.4" strokeLinecap="round" />
    <line x1="6.5" y1="14.7" x2="17.5" y2="14.7" stroke="#CBD5E1" strokeWidth="1.4" strokeLinecap="round" />
    <line x1="6.5" y1="17.9" x2="13.5" y2="17.9" stroke="#CBD5E1" strokeWidth="1.4" strokeLinecap="round" />
  </svg>
);

type DockItem =
  | {
      kind: 'modal';
      id: ModalType | 'home' | 'focus';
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
  { kind: 'modal', id: 'home', label: 'Desktop', color: '#8ceaef', icon: Home },
  { kind: 'modal', id: 'focus', label: 'Focus Mode', color: '#fb7185', icon: Timer },
  { kind: 'modal', id: 'notes', label: 'Notes', color: '#facc15', icon: AppleNotesIcon },
  { kind: 'modal', id: 'quiz', label: 'Flashcards', color: '#facc15', icon: Layers },
  { kind: 'modal', id: 'mocks', label: 'Exams', color: '#f472b6', icon: BookOpen },
  { kind: 'modal', id: 'dsa', label: 'Python DSA', color: '#38bdf8', icon: Code2 },
  { kind: 'link', id: 'mcml', label: 'McML', color: '#34d399', href: MCML_URL, icon: Activity },
  { kind: 'modal', id: 'research', label: 'Research', color: '#2dd4bf', icon: FlaskConical },
  { kind: 'modal', id: 'semester', label: 'Semester', color: '#fb923c', icon: GraduationCap },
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

  const canHover =
    typeof window !== 'undefined' && window.matchMedia?.('(hover: hover)').matches;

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
            item.kind === 'modal' &&
            (item.id === 'home' ? activeModal === null : activeModal === item.id);

          const commonClass =
            'group relative grid h-10 w-10 shrink-0 place-items-center rounded-xl border border-[var(--border-outer)] bg-[var(--surface-sub)] transition-colors active:scale-95 hover:border-[var(--border-active)]';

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
                style={{
                  color: item.color,
                  scrollSnapAlign: 'center',
                }}
              >
                <Icon className="h-[19px] w-[19px]" />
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
                scrollSnapAlign: 'center',
              }}
            >
              <Icon className="h-[19px] w-[19px]" />
              {tooltip}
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
