import React, { useEffect, useMemo, useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import {
  ArrowLeft,
  BellRing,
  Check,
  ChevronLeft,
  ChevronRight,
  Flame,
  Maximize2,
  Pause,
  Play,
  Plus,
  RotateCcw,
  SlidersHorizontal,
  Timer,
  Trash2,
  X,
} from 'lucide-react';
import type { PomodoroState } from './CenterClockWidget';
import type {
  DailyJournalLog,
  DailySkillItem,
  ExamItem,
  FlashcardItem,
  MindNote,
  ModalType,
  ReminderItem,
  TodoItem,
  WidgetBoardItem,
  WidgetBoardKind,
  WidgetBoardShape,
  WidgetBoardSize,
} from '../types';

const WIDGET_BOARD_KEY = 'redant93_widget_board_v1';

const DEFAULT_BOARD: WidgetBoardItem[] = [
  { id: 'w-clock', kind: 'clock', size: '2x1', shape: 'pill' },
  { id: 'w-streak', kind: 'streak', size: '1x1', shape: 'squircle' },
  { id: 'w-pomo', kind: 'pomodoro', size: '1x1', shape: 'squircle' },
  { id: 'w-todos', kind: 'todos', size: '2x2', shape: 'squircle' },
  { id: 'w-exams', kind: 'exams', size: '1x1', shape: 'sharp' },
  { id: 'w-reminders', kind: 'reminders', size: '1x1', shape: 'squircle' },
  { id: 'w-skills', kind: 'skills', size: '2x1', shape: 'squircle' },
  { id: 'w-vocab', kind: 'vocab', size: '1x1', shape: 'squircle' },
  { id: 'w-journal', kind: 'journal', size: '1x1', shape: 'squircle' },
];

const WIDGET_CATALOG: Array<{
  kind: WidgetBoardKind;
  label: string;
  desc: string;
  defaultSize: WidgetBoardSize;
}> = [
  { kind: 'clock', label: 'Clock & Day', desc: 'Live time & date display', defaultSize: '2x1' },
  { kind: 'todos', label: "Today's Todos", desc: 'Check off daily tasks', defaultSize: '2x2' },
  { kind: 'pomodoro', label: 'Pomodoro Focus', desc: 'Start, pause & reset timer', defaultSize: '1x1' },
  { kind: 'streak', label: 'Streak & Target', desc: 'Daily progress & flame', defaultSize: '1x1' },
  { kind: 'exams', label: 'Exam Countdown', desc: 'Next upcoming exam days', defaultSize: '1x1' },
  { kind: 'reminders', label: 'Reminders', desc: 'Timed study alerts', defaultSize: '1x1' },
  { kind: 'skills', label: 'Daily Skills', desc: 'Skill target progress bars', defaultSize: '2x1' },
  { kind: 'vocab', label: 'Daily Vocab', desc: 'Hourly flashcard preview', defaultSize: '1x1' },
  { kind: 'journal', label: 'Notes', desc: 'Latest synced note', defaultSize: '1x1' },
];

const SIZES: WidgetBoardSize[] = ['1x1', '2x1', '1x2', '2x2'];
const SHAPES: WidgetBoardShape[] = ['squircle', 'pill', 'sharp'];

function loadBoard(): WidgetBoardItem[] {
  try {
    const raw = localStorage.getItem(WIDGET_BOARD_KEY);
    if (!raw) return DEFAULT_BOARD;
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) && parsed.length > 0 ? parsed : DEFAULT_BOARD;
  } catch {
    return DEFAULT_BOARD;
  }
}

function shapeClass(shape: WidgetBoardShape): string {
  if (shape === 'pill') return 'rounded-[44px]';
  if (shape === 'sharp') return 'rounded-2xl';
  return 'rounded-[32px]';
}

function sizeClass(size: WidgetBoardSize): string {
  if (size === '2x2') return 'col-span-2 row-span-1 sm:row-span-2 min-h-[150px]';
  if (size === '2x1') return 'col-span-2 row-span-1 min-h-[118px]';
  if (size === '1x2') return 'col-span-1 row-span-1 sm:row-span-2 min-h-[150px]';
  return 'col-span-1 row-span-1 min-h-[118px]';
}

interface WidgetScreenProps {
  now: Date;
  clock24h: boolean;
  dailyPct: number;
  streakCount: number;
  pomodoro: PomodoroState;
  todos: TodoItem[];
  todoMeta?: Record<string, { notes?: string; dueDate?: string; dueTime?: string }>;
  reminders: ReminderItem[];
  reminderMeta?: Record<string, { date?: string; notes?: string }>;
  exams: ExamItem[];
  skills: DailySkillItem[];
  flashcards: FlashcardItem[];
  journal: DailyJournalLog;
  notes?: MindNote[];
  onToggleTodo: (id: string) => void;
  onTogglePomo: () => void;
  onResetPomo: () => void;
  onOpenModal: (modal: ModalType) => void;
  onClose: () => void;
}

export const WidgetScreen: React.FC<WidgetScreenProps> = ({
  now,
  clock24h,
  dailyPct,
  streakCount,
  pomodoro,
  todos,
  todoMeta = {},
  reminders,
  reminderMeta = {},
  exams,
  skills,
  flashcards,
  journal,
  notes = [],
  onToggleTodo,
  onTogglePomo,
  onResetPomo,
  onOpenModal,
  onClose,
}) => {
  const [board, setBoard] = useState<WidgetBoardItem[]>(() => loadBoard());
  const [editing, setEditing] = useState(false);
  const [addOpen, setAddOpen] = useState(false);
  const [explorerQuery, setExplorerQuery] = useState('');

  useEffect(() => {
    try {
      localStorage.setItem(WIDGET_BOARD_KEY, JSON.stringify(board));
    } catch {
      // ignore
    }
  }, [board]);

  const rawHours = now.getHours();
  const displayHours = clock24h ? String(rawHours).padStart(2, '0') : String(rawHours % 12 || 12);
  const displayMinutes = String(now.getMinutes()).padStart(2, '0');
  const ampm = rawHours >= 12 ? 'PM' : 'AM';
  const dateStr = now.toLocaleDateString('en-US', {
    weekday: 'long',
    month: 'long',
    day: 'numeric',
  });

  const upcomingExams = useMemo(() => {
    const todayMs = new Date(now.getFullYear(), now.getMonth(), now.getDate()).getTime();
    return exams
      .map((exam) => {
        const d = new Date(`${exam.exam_date}T00:00:00`);
        const days = Math.ceil((d.getTime() - todayMs) / (1000 * 60 * 60 * 24));
        return { ...exam, days };
      })
      .filter((e) => Number.isFinite(e.days) && e.days >= 0)
      .sort((a, b) => a.days - b.days);
  }, [exams, now]);

  const dailyCard = useMemo(() => {
    if (!flashcards.length) return null;
    const hourSeed = now.getDate() * 24 + now.getHours();
    return flashcards[hourSeed % flashcards.length];
  }, [flashcards, now]);

  const cycleSize = (id: string) => {
    setBoard((prev) =>
      prev.map((item) => {
        if (item.id !== id) return item;
        const idx = SIZES.indexOf(item.size);
        return { ...item, size: SIZES[(idx + 1) % SIZES.length] };
      })
    );
  };

  const cycleShape = (id: string) => {
    setBoard((prev) =>
      prev.map((item) => {
        if (item.id !== id) return item;
        const idx = SHAPES.indexOf(item.shape);
        return { ...item, shape: SHAPES[(idx + 1) % SHAPES.length] };
      })
    );
  };

  const moveItem = (id: string, dir: -1 | 1) => {
    setBoard((prev) => {
      const idx = prev.findIndex((i) => i.id === id);
      const nextIdx = idx + dir;
      if (idx < 0 || nextIdx < 0 || nextIdx >= prev.length) return prev;
      const copy = [...prev];
      const [moved] = copy.splice(idx, 1);
      copy.splice(nextIdx, 0, moved);
      return copy;
    });
  };

  const removeItem = (id: string) => {
    setBoard((prev) => prev.filter((i) => i.id !== id));
  };

  const addWidget = (kind: WidgetBoardKind, defaultSize: WidgetBoardSize) => {
    setBoard((prev) => [
      ...prev,
      { id: `w-${kind}-${Date.now()}`, kind, size: defaultSize, shape: 'squircle' },
    ]);
    setAddOpen(false);
  };

  const pomoMin = String(Math.floor(pomodoro.secondsLeft / 60)).padStart(2, '0');
  const pomoSec = String(pomodoro.secondsLeft % 60).padStart(2, '0');

  const renderCardBody = (item: WidgetBoardItem) => {
    switch (item.kind) {
      case 'clock':
        return (
          <div className="flex h-full flex-col items-center justify-center text-center">
            <div className="text-xs font-medium tracking-wide text-[var(--ink-2)]">{dateStr}</div>
            <div className="mt-1 flex items-baseline font-display text-[clamp(40px,5vw,66px)] font-bold leading-none tracking-[-0.04em] tabular-nums text-[var(--ink)]">
              {displayHours}:{displayMinutes}
              {!clock24h && (
                <span className="ml-2 font-mono text-sm font-semibold text-[var(--ink-2)]">
                  {ampm}
                </span>
              )}
            </div>
          </div>
        );

      case 'streak':
        return (
          <button
            type="button"
            onClick={() => !editing && onOpenModal('skills')}
            className="flex h-full w-full flex-col items-center justify-center gap-1.5 text-center"
          >
            <Flame className="h-7 w-7 text-orange-400" />
            <div className="font-mono text-3xl font-bold text-[var(--ink)]">{streakCount}d</div>
            <div className="font-mono text-[10.5px] uppercase tracking-[0.14em] text-[var(--accent)]">
              {dailyPct}% Daily Target
            </div>
          </button>
        );

      case 'pomodoro':
        return (
          <div className="flex h-full flex-col items-center justify-center gap-2 text-center">
            <div className="inline-flex items-center gap-1.5 font-mono text-[10px] uppercase tracking-[0.14em] text-[var(--ink-2)]">
              <Timer className={`h-3.5 w-3.5 text-[var(--accent)] ${pomodoro.running ? 'animate-pulse' : ''}`} />
              <span>{pomodoro.label}</span>
            </div>
            <div className="font-mono text-3xl font-bold tabular-nums text-[var(--ink)]">
              {pomoMin}:{pomoSec}
            </div>
            <div className="flex items-center gap-1.5">
              <button
                type="button"
                onClick={onTogglePomo}
                className="chip-btn accent px-3 py-1 text-[11px]"
              >
                {pomodoro.running ? <Pause className="h-3 w-3" /> : <Play className="h-3 w-3" />}
                <span>{pomodoro.running ? 'Pause' : 'Start'}</span>
              </button>
              <button
                type="button"
                onClick={onResetPomo}
                className="chip-btn p-1.5"
                title="Reset"
              >
                <RotateCcw className="h-3 w-3" />
              </button>
            </div>
          </div>
        );

      case 'todos': {
        const shown = todos.slice(0, item.size === '2x2' || item.size === '1x2' ? 6 : 3);
        return (
          <div className="flex h-full flex-col">
            <div className="mb-2.5 flex items-center justify-between">
              <span className="font-display text-sm font-bold text-[var(--ink)]">Today&apos;s Todos</span>
              {!editing && (
                <button
                  type="button"
                  onClick={() => onOpenModal('todos')}
                  className="font-mono text-[10px] uppercase tracking-wider text-[var(--accent)] hover:underline"
                >
                  Open
                </button>
              )}
            </div>
            {shown.length === 0 ? (
              <div className="my-auto text-center text-xs text-[var(--ink-3)]">
                All caught up!
              </div>
            ) : (
              <div className="flex flex-col gap-1.5 overflow-y-auto">
                {shown.map((t) => (
                  <button
                    key={t.id}
                    type="button"
                    onClick={() => !editing && onToggleTodo(t.id)}
                    className="flex items-start gap-2 rounded-xl bg-white/10 px-2.5 py-2 text-left text-xs transition hover:bg-white/15"
                  >
                    <span
                      className={`mt-0.5 grid h-4 w-4 shrink-0 place-items-center rounded-full border ${
                        t.done
                          ? 'border-[var(--accent)] bg-[var(--accent)] text-[#090d16]'
                          : 'border-[var(--ink-3)]'
                      }`}
                    >
                      {t.done && <Check className="h-3 w-3 stroke-[3]" />}
                    </span>
                    <div className="min-w-0 flex-1">
                      <div
                        className={`break-words font-medium leading-snug ${
                          t.done ? 'text-[var(--ink-3)] line-through' : 'text-[var(--ink)]'
                        }`}
                      >
                        {t.title}
                      </div>
                      {(todoMeta[t.id]?.dueDate || todoMeta[t.id]?.dueTime) && (
                        <div className="mt-0.5 font-mono text-[10px] font-semibold text-[var(--accent)]">
                          {todoMeta[t.id]?.dueDate || ''}
                          {todoMeta[t.id]?.dueDate && todoMeta[t.id]?.dueTime ? ' · ' : ''}
                          {todoMeta[t.id]?.dueTime || ''}
                        </div>
                      )}
                      {todoMeta[t.id]?.notes && (
                        <div className="mt-0.5 line-clamp-1 text-[10.5px] text-[var(--ink-2)]">
                          {todoMeta[t.id]?.notes}
                        </div>
                      )}
                    </div>
                  </button>
                ))}
              </div>
            )}
          </div>
        );
      }

      case 'exams': {
        const top = upcomingExams[0];
        return (
          <button
            type="button"
            onClick={() => !editing && onOpenModal('mocks')}
            className="flex h-full w-full flex-col items-center justify-center gap-1 text-center"
          >
            <div className="font-mono text-[10px] uppercase tracking-[0.14em] text-[var(--ink-2)]">
              Next Exam
            </div>
            {top ? (
              <>
                <div className="font-display text-lg font-bold text-[var(--ink)]">{top.name}</div>
                <div className="font-mono text-2xl font-bold text-[var(--accent)]">{top.days}d</div>
              </>
            ) : (
              <div className="text-xs text-[var(--ink-3)]">No exams set</div>
            )}
          </button>
        );
      }

      case 'reminders':
        return (
          <button
            type="button"
            onClick={() => !editing && onOpenModal('reminders')}
            className="flex h-full w-full flex-col text-left"
          >
            <div className="mb-2 flex items-center gap-1.5 font-display text-sm font-bold text-[var(--ink)]">
              <BellRing className="h-3.5 w-3.5 text-[var(--accent)]" />
              <span>Reminders</span>
            </div>
            {reminders.length === 0 ? (
              <div className="my-auto text-center text-xs text-[var(--ink-3)]">No alerts</div>
            ) : (
              <div className="space-y-1.5">
                {reminders.slice(0, 3).map((r) => {
                  const rm = reminderMeta[r.id];
                  return (
                    <div key={r.id} className="rounded-xl bg-white/10 px-2.5 py-2 text-[11.5px]">
                      <div className="flex flex-wrap items-center gap-1.5">
                        <span className="font-mono text-[10.5px] font-bold text-[var(--accent)]">
                          {rm?.date ? `${rm.date} · ` : ''}
                          {r.remind_time}
                        </span>
                        <span className="font-medium text-[var(--ink)] break-words">{r.label}</span>
                      </div>
                      {rm?.notes && (
                        <div className="mt-0.5 line-clamp-1 text-[10.5px] text-[var(--ink-2)]">
                          {rm.notes}
                        </div>
                      )}
                    </div>
                  );
                })}
              </div>
            )}
          </button>
        );

      case 'skills':
        return (
          <button
            type="button"
            onClick={() => !editing && onOpenModal('skills')}
            className="flex h-full w-full flex-col justify-center gap-2 text-left"
          >
            <div className="flex items-center justify-between">
              <span className="font-display text-sm font-bold text-[var(--ink)]">Daily Skills</span>
              <span className="font-mono text-xs font-bold text-[var(--accent)]">{dailyPct}%</span>
            </div>
            <div className="space-y-1.5">
              {skills.slice(0, 3).map((s) => {
                const pct = Math.min(100, Math.round((s.current / Math.max(1, s.target)) * 100));
                return (
                  <div key={s.id} className="space-y-0.5">
                    <div className="flex justify-between text-[10.5px] text-[var(--ink-2)]">
                      <span className="truncate">{s.name}</span>
                      <span className="font-mono">
                        {s.current}/{s.target}
                        {s.unit}
                      </span>
                    </div>
                    <div className="h-1.5 overflow-hidden rounded-full bg-white/15">
                      <div
                        className="h-full rounded-full transition-all duration-300"
                        style={{ width: `${pct}%`, background: s.color || 'var(--accent)' }}
                      />
                    </div>
                  </div>
                );
              })}
            </div>
          </button>
        );

      case 'vocab':
        return (
          <button
            type="button"
            onClick={() => !editing && onOpenModal('vocab')}
            className="flex h-full w-full flex-col items-center justify-center gap-1 text-center"
          >
            <div className="font-mono text-[10px] uppercase tracking-[0.14em] text-[var(--ink-2)]">
              Daily Vocab
            </div>
            {dailyCard ? (
              <>
                <div className="font-display text-lg font-bold text-[var(--ink)]">
                  {dailyCard.artikel ? `${dailyCard.artikel} ` : ''}
                  {dailyCard.prompt}
                </div>
                <div className="line-clamp-2 text-[11px] text-[var(--ink-2)]">{dailyCard.answer}</div>
              </>
            ) : (
              <div className="text-xs text-[var(--ink-3)]">Open Vocab</div>
            )}
          </button>
        );

      case 'journal': {
        const latestNote = [...notes].sort(
          (a, b) => new Date(b.updatedAt).getTime() - new Date(a.updatedAt).getTime()
        )[0];
        return (
          <button
            type="button"
            onClick={() => !editing && onOpenModal('notes')}
            className="flex h-full w-full flex-col text-left"
          >
            <div className="mb-1.5 flex items-center justify-between">
              <span className="font-display text-sm font-bold text-[var(--ink)]">Notes</span>
              <span className="rounded-md bg-[var(--accent-soft)] px-1.5 py-0.5 font-mono text-[9.5px] uppercase text-[var(--accent)]">
                {notes.length} {notes.length === 1 ? 'Note' : 'Notes'}
              </span>
            </div>
            <div className="text-[12.5px] font-semibold text-[var(--ink)] line-clamp-1">
              {latestNote?.title?.trim() || (latestNote ? 'New note' : 'No notes yet')}
            </div>
            <p className="mt-1 line-clamp-3 text-[11.5px] leading-relaxed text-[var(--ink-2)]">
              {latestNote?.content?.trim() ||
                journal.morning_note ||
                'Tap to open Notes and start writing.'}
            </p>
          </button>
        );
      }
    }
  };

  const [swipeStart, setSwipeStart] = useState<{ x: number; y: number } | null>(null);

  const handleTouchStart = (e: React.TouchEvent<HTMLDivElement>) => {
    if (editing || e.touches.length !== 1) return;
    const target = e.target as HTMLElement | null;
    if (target?.closest('input, textarea, select')) return;
    setSwipeStart({ x: e.touches[0].clientX, y: e.touches[0].clientY });
  };

  const handleTouchEnd = (e: React.TouchEvent<HTMLDivElement>) => {
    const start = swipeStart;
    setSwipeStart(null);
    if (!start || editing || e.changedTouches.length !== 1) return;
    const dx = e.changedTouches[0].clientX - start.x;
    const dy = e.changedTouches[0].clientY - start.y;
    // Left-to-right horizontal swipe closes Widgets screen with smooth exit animation
    if (dx > 70 && Math.abs(dy) < 60) {
      onClose();
    }
  };

  return (
    <motion.div
      initial={{ opacity: 0, x: 24 }}
      animate={{ opacity: 1, x: 0 }}
      exit={{ opacity: 0, x: 80 }}
      transition={{ duration: 0.24, ease: [0.22, 1, 0.36, 1] }}
      onTouchStart={handleTouchStart}
      onTouchEnd={handleTouchEnd}
      className="fixed inset-0 z-[70] overflow-y-auto px-4 pb-28 pt-5 sm:px-8 sm:pt-6"
    >
      {/* Frosted tint over live theme background so liquid glass cards pop */}
      <div className="pointer-events-none fixed inset-0 -z-10 bg-black/15 backdrop-blur-sm" />

      {/* Header */}
      <div className="mx-auto mb-6 flex max-w-[1160px] flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-3">
          <button
            type="button"
            onClick={onClose}
            className="liquid-glass flex items-center gap-1.5 rounded-full px-3.5 py-2 text-xs font-semibold text-[var(--ink)] transition hover:scale-105"
          >
            <ArrowLeft className="h-3.5 w-3.5" />
            <span>Home</span>
          </button>
          <div>
            <h1 className="font-display text-xl font-bold tracking-tight text-[var(--ink)]">
              Widget Explorer
            </h1>
          </div>
        </div>

        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => setAddOpen((v) => !v)}
            className="liquid-glass flex items-center gap-1.5 rounded-full px-3.5 py-2 text-xs font-semibold text-[var(--ink)] transition hover:scale-105"
          >
            <Plus className="h-3.5 w-3.5 text-[var(--accent)]" />
            <span>Add Widget</span>
          </button>

          <button
            type="button"
            onClick={() => setEditing((v) => !v)}
            className={`liquid-glass flex items-center gap-1.5 rounded-full px-3.5 py-2 text-xs font-semibold transition hover:scale-105 ${
              editing ? 'border-[var(--accent)] text-[var(--accent)]' : 'text-[var(--ink)]'
            }`}
          >
            <SlidersHorizontal className="h-3.5 w-3.5" />
            <span>{editing ? 'Done' : 'Customize'}</span>
          </button>
        </div>
      </div>

      {/* Add Widget Drawer */}
      <AnimatePresence>
        {addOpen && (
          <motion.div
            initial={{ opacity: 0, y: -10 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -10 }}
            className="liquid-glass mx-auto mb-5 max-w-[1160px] rounded-3xl p-4"
          >
            <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
              <span className="font-mono text-[10.5px] uppercase tracking-[0.14em] text-[var(--ink-2)]">
                Browse &amp; Add Widgets
              </span>
              <div className="flex items-center gap-2">
                <input
                  type="text"
                  value={explorerQuery}
                  onChange={(e) => setExplorerQuery(e.target.value)}
                  placeholder="Filter widgets..."
                  className="input-clean w-44 py-1.5 text-xs"
                />
                <button
                  type="button"
                  onClick={() => setAddOpen(false)}
                  className="rounded-full p-1 text-[var(--ink-2)] hover:text-[var(--ink)]"
                >
                  <X className="h-4 w-4" />
                </button>
              </div>
            </div>
            <div className="grid grid-cols-1 gap-2 sm:grid-cols-3">
              {WIDGET_CATALOG.filter(
                (w) =>
                  !explorerQuery.trim() ||
                  w.label.toLowerCase().includes(explorerQuery.trim().toLowerCase()) ||
                  w.desc.toLowerCase().includes(explorerQuery.trim().toLowerCase())
              ).map((w) => (
                <button
                  key={w.kind}
                  type="button"
                  onClick={() => addWidget(w.kind, w.defaultSize)}
                  className="flex items-center justify-between gap-2 rounded-2xl border border-[var(--border-outer)] bg-white/10 px-3.5 py-2.5 text-left transition hover:border-[var(--border-active)] hover:bg-white/15"
                >
                  <div>
                    <div className="text-xs font-bold text-[var(--ink)]">{w.label}</div>
                    <div className="text-[10.5px] text-[var(--ink-3)]">{w.desc}</div>
                  </div>
                  <span className="grid h-7 w-7 shrink-0 place-items-center rounded-full bg-[var(--accent-soft)] text-[var(--accent)]">
                    <Plus className="h-3.5 w-3.5" />
                  </span>
                </button>
              ))}
            </div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Custom Shape & Size Liquid Glass Grid */}
      <div className="mx-auto grid max-w-[1160px] auto-rows-[minmax(150px,auto)] grid-cols-2 gap-4 md:grid-cols-4">
        <AnimatePresence>
          {board.map((item, idx) => (
            <motion.div
              key={item.id}
              layout
              initial={{ opacity: 0, scale: 0.94 }}
              animate={{ opacity: 1, scale: 1 }}
              exit={{ opacity: 0, scale: 0.9 }}
              transition={{ type: 'spring', stiffness: 340, damping: 28 }}
              className={`liquid-glass relative overflow-hidden p-5 ${sizeClass(item.size)} ${shapeClass(item.shape)} ${
                editing ? 'ring-1 ring-[var(--accent)]/50' : ''
              }`}
            >
              {editing && (
                <div className="absolute right-2.5 top-2.5 z-20 flex flex-wrap items-center justify-end gap-1 rounded-full bg-black/55 px-1.5 py-1 backdrop-blur-md">
                  <button
                    type="button"
                    onClick={() => cycleSize(item.id)}
                    title="Cycle size (1x1, 2x1, 1x2, 2x2)"
                    className="inline-flex items-center gap-0.5 rounded-full bg-white/15 px-2 py-0.5 font-mono text-[9.5px] font-bold text-white hover:bg-white/25"
                  >
                    <Maximize2 className="h-2.5 w-2.5" />
                    {item.size}
                  </button>
                  <button
                    type="button"
                    onClick={() => cycleShape(item.id)}
                    title="Cycle shape (squircle, pill, sharp)"
                    className="rounded-full bg-white/15 px-2 py-0.5 font-mono text-[9.5px] font-bold capitalize text-white hover:bg-white/25"
                  >
                    {item.shape}
                  </button>
                  <button
                    type="button"
                    onClick={() => moveItem(item.id, -1)}
                    disabled={idx === 0}
                    className="rounded-full p-1 text-white/80 hover:bg-white/20 disabled:opacity-30"
                    title="Move earlier"
                  >
                    <ChevronLeft className="h-3 w-3" />
                  </button>
                  <button
                    type="button"
                    onClick={() => moveItem(item.id, 1)}
                    disabled={idx === board.length - 1}
                    className="rounded-full p-1 text-white/80 hover:bg-white/20 disabled:opacity-30"
                    title="Move later"
                  >
                    <ChevronRight className="h-3 w-3" />
                  </button>
                  <button
                    type="button"
                    onClick={() => removeItem(item.id)}
                    className="rounded-full p-1 text-red-300 hover:bg-red-500/30"
                    title="Remove widget"
                  >
                    <Trash2 className="h-3 w-3" />
                  </button>
                </div>
              )}

              {renderCardBody(item)}
            </motion.div>
          ))}
        </AnimatePresence>
      </div>
    </motion.div>
  );
};
