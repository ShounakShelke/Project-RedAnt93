import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import { ArrowUpRight, BellRing, ShieldAlert } from 'lucide-react';
import { AccessGate } from './components/AccessGate';
import { CenterClockWidget, type PomodoroState } from './components/CenterClockWidget';
import { ExamCountdowns } from './components/ExamCountdowns';
import { FlashcardsWorkspace } from './components/FlashcardsWorkspace';
import { LockScreen, PureClockFullscreen } from './components/LockScreen';
import {
  ActivityLogModal,
  MockTimersModal,
  SettingsModal,
} from './components/MockTimersAndLog';
import { RemindersWidget } from './components/RemindersWidget';
import { JournalWidget, SkillsWidget, VocabWidget } from './components/SkillsJournalVocab';
import { TodosWidget } from './components/TodosWidget';
import { TopBar } from './components/TopBar';
import { WritingSpeakingLab } from './components/WritingSpeakingLab';
import { useRedAntStore } from './hooks/useRedAntStore';
import type { LangMode, ModalType, ReminderItem, SecurityAlertInfo } from './types';

interface ToastState {
  id: number;
  message: string;
  tone: 'default' | 'alert' | 'success';
}

interface KeyboardLockNav extends Navigator {
  keyboard?: {
    lock?: (keyCodes?: string[]) => Promise<void>;
    unlock?: () => void;
  };
}

const MODE_RIPPLE_COLORS: Record<LangMode, string> = {
  'en-de': 'rgba(225, 29, 72, 0.22)',
  en: 'rgba(99, 102, 241, 0.24)',
  de: 'rgba(245, 158, 11, 0.24)',
};

export function App() {
  const [unlocked, setUnlocked] = useState(false);
  const [securityAlert, setSecurityAlert] = useState<SecurityAlertInfo | null>(null);
  const [activeReminderBanner, setActiveReminderBanner] = useState<ReminderItem | null>(null);
  const [toast, setToast] = useState<ToastState | null>(null);
  const [activeModal, setActiveModal] = useState<ModalType>(null);
  const [quizFullscreen, setQuizFullscreen] = useState(false);
  const [lockScreenOpen, setLockScreenOpen] = useState(false);
  const [pureClockFSOpen, setPureClockFSOpen] = useState(false);
  const [editMode, setEditMode] = useState(false);
  const [ripple, setRipple] = useState<{ key: number; color: string } | null>(null);
  const [now, setNow] = useState(() => new Date());

  const [pomodoro, setPomodoro] = useState<PomodoroState>({
    secondsLeft: 25 * 60,
    totalSeconds: 25 * 60,
    running: false,
    label: 'Focus 25m',
  });

  const toastTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  const showToast = useCallback(
    (message: string, tone: 'default' | 'alert' | 'success' = 'default') => {
      setToast({ id: Date.now(), message, tone });
      if (toastTimerRef.current) clearTimeout(toastTimerRef.current);
      toastTimerRef.current = setTimeout(() => setToast(null), 2800);
    },
    []
  );

  const store = useRedAntStore(showToast);
  const { state, studyDateKey, todayJournal, dailyPct } = store;

  // 1-second master precision clock + Pomodoro tick
  useEffect(() => {
    const t = setInterval(() => {
      setNow(new Date());
      setPomodoro((prev) => {
        if (!prev.running) return prev;
        if (prev.secondsLeft <= 1) {
          showToast(`⏱️ ${prev.label} completed!`, 'success');
          return { ...prev, secondsLeft: 0, running: false };
        }
        return { ...prev, secondsLeft: prev.secondsLeft - 1 };
      });
    }, 1000);
    return () => clearInterval(t);
  }, [showToast]);

  // Check timed reminders every 5 seconds
  useEffect(() => {
    if (!unlocked) return;
    const checkReminders = () => {
      const current = new Date();
      const hhmm = `${String(current.getHours()).padStart(2, '0')}:${String(current.getMinutes()).padStart(2, '0')}`;
      const todayIso = current.toISOString().slice(0, 10);
      for (const r of state.reminders) {
        if (r.remind_time === hhmm && r.triggered_date !== todayIso) {
          setActiveReminderBanner(r);
          store.markReminderTriggered(r.id, todayIso);
          break;
        }
      }
    };
    checkReminders();
    const t = setInterval(checkReminders, 5000);
    return () => clearInterval(t);
  }, [unlocked, state.reminders, store]);

  const requestLockFullscreen = useCallback(() => {
    const el = document.documentElement;
    if (el.requestFullscreen) {
      el.requestFullscreen({ navigationUI: 'hide' })
        .then(() => {
          (navigator as KeyboardLockNav).keyboard?.lock?.(['Escape']).catch(() => {});
        })
        .catch(() => {
          el.requestFullscreen().catch(() => {});
        });
    }
  }, []);

  const openLockScreen = useCallback(() => {
    setLockScreenOpen(true);
    requestLockFullscreen();
  }, [requestLockFullscreen]);

  const closeLockScreen = useCallback(() => {
    setLockScreenOpen(false);
    try {
      (navigator as KeyboardLockNav).keyboard?.unlock?.();
    } catch {
      // ignore if unsupported
    }
    if (document.fullscreenElement) {
      document.exitFullscreen().catch(() => {});
    }
  }, []);

  // Optional Idle Lock Screen timeout
  useEffect(() => {
    const mins = state.settings.idleLockMinutes;
    if (!unlocked || !mins || lockScreenOpen) return;
    let timer = setTimeout(openLockScreen, mins * 60_000);
    const reset = () => {
      clearTimeout(timer);
      timer = setTimeout(openLockScreen, mins * 60_000);
    };
    window.addEventListener('pointerdown', reset);
    window.addEventListener('keydown', reset);
    return () => {
      clearTimeout(timer);
      window.removeEventListener('pointerdown', reset);
      window.removeEventListener('keydown', reset);
    };
  }, [unlocked, state.settings.idleLockMinutes, lockScreenOpen, openLockScreen]);

  // Esc key handler (never bypasses Lock Screen)
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key !== 'Escape') return;
      if (pureClockFSOpen) {
        setPureClockFSOpen(false);
        if (document.fullscreenElement) document.exitFullscreen().catch(() => {});
        return;
      }
      if (lockScreenOpen) {
        return;
      }
      if (activeModal) {
        setActiveModal(null);
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [pureClockFSOpen, lockScreenOpen, activeModal]);

  const handleModeChange = (m: LangMode) => {
    store.setMode(m);
    setRipple({ key: Date.now(), color: MODE_RIPPLE_COLORS[m] });
  };

  const openPureClockFS = () => {
    setPureClockFSOpen(true);
    if (document.documentElement.requestFullscreen) {
      document.documentElement.requestFullscreen().catch(() => {});
    }
  };

  const closePureClockFS = () => {
    setPureClockFSOpen(false);
    if (document.fullscreenElement) {
      document.exitFullscreen().catch(() => {});
    }
  };

  const leftWidgets = useMemo(
    () =>
      state.settings.widgetLayout
        .filter((w) => w.column === 'left')
        .sort((a, b) => a.order - b.order),
    [state.settings.widgetLayout]
  );

  const rightWidgets = useMemo(
    () =>
      state.settings.widgetLayout
        .filter((w) => w.column === 'right')
        .sort((a, b) => a.order - b.order),
    [state.settings.widgetLayout]
  );

  const renderWidget = (id: string, size: '1x1' | '2x1' | '2x2') => {
    switch (id) {
      case 'todos':
        return (
          <TodosWidget
            key={id}
            todos={state.todos}
            mode={state.settings.mode}
            editMode={editMode}
            widgetSize={size}
            onCycleSize={() => store.cycleWidgetSize(id)}
            onMove={(d) => store.moveWidgetOrder(id, d)}
            onUpsert={store.upsertTodo}
            onToggle={store.toggleTodo}
            onDelete={store.deleteTodo}
            onClearDone={store.clearDoneTodos}
          />
        );
      case 'reminders':
        return (
          <RemindersWidget
            key={id}
            reminders={state.reminders}
            editMode={editMode}
            widgetSize={size}
            onCycleSize={() => store.cycleWidgetSize(id)}
            onMove={(d) => store.moveWidgetOrder(id, d)}
            onUpsert={store.upsertReminder}
            onSnooze={store.snoozeReminder}
            onDelete={store.deleteReminder}
          />
        );
      case 'skills':
        return (
          <SkillsWidget
            key={id}
            journal={todayJournal}
            goals={state.settings.skillGoals}
            dailyPct={dailyPct}
            editMode={editMode}
            widgetSize={size}
            onCycleSize={() => store.cycleWidgetSize(id)}
            onMove={(d) => store.moveWidgetOrder(id, d)}
            onAddMinutes={store.addSkillMinutes}
            onUpdateGoals={store.updateSkillGoals}
          />
        );
      case 'journal':
        return (
          <JournalWidget
            key={id}
            journal={todayJournal}
            editMode={editMode}
            widgetSize={size}
            onCycleSize={() => store.cycleWidgetSize(id)}
            onMove={(d) => store.moveWidgetOrder(id, d)}
            onChangeField={store.updateJournalField}
          />
        );
      case 'vocab':
        return (
          <VocabWidget
            key={id}
            entries={state.vocabEntries}
            flashcards={state.flashcards}
            mode={state.settings.mode}
            editMode={editMode}
            widgetSize={size}
            onCycleSize={() => store.cycleWidgetSize(id)}
            onMove={(d) => store.moveWidgetOrder(id, d)}
            onUpsert={store.upsertVocab}
            onPushToFlashcard={store.pushVocabToFlashcard}
            onDelete={store.deleteVocab}
            onOpenFlashcards={() => {
              setQuizFullscreen(false);
              setActiveModal('quiz');
            }}
          />
        );
      default:
        return null;
    }
  };

  return (
    <div className="relative min-h-screen">
      {/* Architectural Square Grid & Breathing Orbs */}
      <div className="grid-bg" />
      <div className="ambient-orb orb-1" />
      <div className="ambient-orb orb-2" />

      {/* Animated Color-Wash Ripple on Language Mode Switch */}
      <AnimatePresence>
        {ripple && (
          <motion.div
            key={ripple.key}
            initial={{ scale: 0.15, opacity: 0.65 }}
            animate={{ scale: 3.2, opacity: 0 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.9, ease: [0.22, 1, 0.36, 1] }}
            onAnimationComplete={() => setRipple(null)}
            style={{
              background: `radial-gradient(circle, ${ripple.color} 0%, transparent 68%)`,
            }}
            className="pointer-events-none fixed left-1/2 top-16 -z-10 h-[520px] w-[520px] -translate-x-1/2 rounded-full"
          />
        )}
      </AnimatePresence>

      {/* Floating Toast */}
      <AnimatePresence>
        {toast && (
          <motion.div
            key={toast.id}
            initial={{ opacity: 0, y: -16, x: '-50%' }}
            animate={{ opacity: 1, y: 0, x: '-50%' }}
            exit={{ opacity: 0, y: -12, x: '-50%' }}
            className={`glass fixed left-1/2 top-[76px] z-[120] flex items-center gap-2 rounded-lg px-4 py-2.5 text-xs font-medium shadow-xl ${
              toast.tone === 'alert'
                ? 'border-red-500/50 text-red-300'
                : toast.tone === 'success'
                  ? 'border-emerald-500/40 text-emerald-300'
                  : ''
            }`}
          >
            <span>{toast.message}</span>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Access Key Gate */}
      <AnimatePresence>
        {!unlocked && (
          <AccessGate
            onUnlock={(alertInfo) => {
              setUnlocked(true);
              if (alertInfo) setSecurityAlert(alertInfo);
              showToast('Project RedAnt93 Unlocked', 'success');
            }}
          />
        )}
      </AnimatePresence>

      {/* Single Unified Floating Top Bar */}
      <TopBar
        theme={state.settings.theme}
        mode={state.settings.mode}
        streakCount={state.settings.streakCount}
        dailyPct={dailyPct}
        editMode={editMode}
        isOnline={store.isOnline}
        syncing={store.syncing}
        realtimeStatus={store.realtimeStatus}
        queuedCount={store.queuedCount}
        onToggleTheme={() => store.setTheme(state.settings.theme === 'dark' ? 'light' : 'dark')}
        onChangeMode={handleModeChange}
        onToggleEditMode={() => setEditMode((e) => !e)}
        onOpenSettings={() => setActiveModal('settings')}
        onLockGate={() => {
          setActiveModal(null);
          setUnlocked(false);
        }}
        onOpenLockScreen={openLockScreen}
        onResetModal={() => setActiveModal(null)}
      />

      {/* Glowing Red Security Alert Banner & In-App Reminder Banner */}
      <div className="mx-auto mt-2.5 max-w-[1220px] space-y-2.5 px-4">
        <AnimatePresence>
          {securityAlert && (
            <motion.div
              initial={{ opacity: 0, y: -10 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -10 }}
              className="glass flex flex-wrap items-center justify-between gap-3 border-red-500/60 bg-red-500/15 px-4 py-3 text-xs shadow-[0_0_28px_rgba(239,68,68,0.28)]"
            >
              <div className="flex items-center gap-2.5">
                <ShieldAlert className="h-4 w-4 shrink-0 text-red-400" />
                <div>
                  <strong className="text-red-300">
                    Security Alert: {securityAlert.count} failed unlock attempt(s) detected
                  </strong>
                  {securityAlert.timestamps.length > 0 && (
                    <div className="mt-0.5 font-mono text-[10px] text-red-200/80">
                      Timestamps:{' '}
                      {securityAlert.timestamps
                        .slice(0, 4)
                        .map((ts) => new Date(ts).toLocaleString())
                        .join(' · ')}
                    </div>
                  )}
                </div>
              </div>
              <button
                type="button"
                onClick={() => setSecurityAlert(null)}
                className="chip-btn px-2.5 py-1 text-[11px]"
              >
                Acknowledge
              </button>
            </motion.div>
          )}
        </AnimatePresence>

        <AnimatePresence>
          {activeReminderBanner && (
            <motion.div
              initial={{ opacity: 0, y: -10 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -10 }}
              className="glass flex flex-wrap items-center justify-between gap-3 border-[var(--accent)] bg-[var(--accent-soft)] px-4 py-3 text-xs shadow-[0_0_28px_var(--accent-glow)]"
            >
              <div className="flex items-center gap-2.5">
                <BellRing className="h-4 w-4 shrink-0 text-[var(--accent)]" />
                <span>
                  <strong className="font-mono text-[var(--accent)]">
                    {activeReminderBanner.remind_time}
                  </strong>{' '}
                  · {activeReminderBanner.label}
                </span>
              </div>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => {
                    store.snoozeReminder(activeReminderBanner.id, 15);
                    setActiveReminderBanner(null);
                  }}
                  className="chip-btn px-3 py-1 text-[11px]"
                >
                  Snooze +15m
                </button>
                <button
                  type="button"
                  onClick={() => setActiveReminderBanner(null)}
                  className="chip-btn accent px-3 py-1 text-[11px]"
                >
                  Dismiss
                </button>
              </div>
            </motion.div>
          )}
        </AnimatePresence>
      </div>

      {/* Symmetrical 3-Column Bento Dashboard (Phone-First Center Column <= 1024px) */}
      <main className="mx-auto mb-12 mt-4 max-w-[1220px] px-4">
        <div className="grid grid-cols-1 items-start gap-4 lg:grid-cols-[1.02fr_1.22fr_1.02fr]">
          {/* Left Column */}
          <div className="flex flex-col gap-4">
            {leftWidgets.map((w) => renderWidget(w.id, w.size))}
          </div>

          {/* Center Column — Renders FIRST on Mobile (<= 1024px) */}
          <div className="order-first flex flex-col gap-4 lg:order-none">
            <ExamCountdowns exams={state.exams} now={now} onSaveExam={store.saveExam} />

            <CenterClockWidget
              now={now}
              dailyPct={dailyPct}
              pomodoro={pomodoro}
              onTogglePomo={() => setPomodoro((p) => ({ ...p, running: !p.running }))}
              onResetPomo={() =>
                setPomodoro((p) => ({ ...p, running: false, secondsLeft: p.totalSeconds }))
              }
              onSelectPomoPreset={(mins, label) =>
                setPomodoro({
                  secondsLeft: mins * 60,
                  totalSeconds: mins * 60,
                  running: false,
                  label,
                })
              }
              onOpenPureFullscreen={openPureClockFS}
            />

            {/* 2x2 Interactive Mini-Preview Cards */}
            <div className="grid grid-cols-2 gap-3">
              <motion.button
                type="button"
                whileHover={{ y: -2 }}
                whileTap={{ scale: 0.98 }}
                onClick={() => setActiveModal('quiz')}
                className="glass glass-interactive group flex w-full flex-col justify-between gap-2.5 p-4 text-left"
              >
                <div className="flex items-center justify-between">
                  <span className="rounded-md bg-[var(--accent-soft)] px-2 py-0.5 font-mono text-[10px] font-semibold text-[var(--accent)]">
                    {state.flashcards.length.toLocaleString()} Cards
                  </span>
                  <ArrowUpRight className="h-4 w-4 text-[var(--ink-3)] transition-transform group-hover:-translate-y-0.5 group-hover:translate-x-0.5 group-hover:text-[var(--accent)]" />
                </div>
                <div>
                  <div className="font-display text-[15px] font-bold">Flashcards</div>
                  <div className="text-[11px] text-[var(--ink-3)]">
                    Notebook Quiz · Judge · SRS
                  </div>
                </div>
              </motion.button>

              <motion.button
                type="button"
                whileHover={{ y: -2 }}
                whileTap={{ scale: 0.98 }}
                onClick={() => setActiveModal('lab')}
                className="glass glass-interactive group flex w-full flex-col justify-between gap-2.5 p-4 text-left"
              >
                <div className="flex items-center justify-between">
                  <span className="rounded-md bg-[var(--accent-soft)] px-2 py-0.5 font-mono text-[10px] font-semibold text-[var(--accent)]">
                    {state.drafts.length} Drafts
                  </span>
                  <ArrowUpRight className="h-4 w-4 text-[var(--ink-3)] transition-transform group-hover:-translate-y-0.5 group-hover:translate-x-0.5 group-hover:text-[var(--accent)]" />
                </div>
                <div>
                  <div className="font-display text-[15px] font-bold">Writing &amp; Speak</div>
                  <div className="text-[11px] text-[var(--ink-3)]">
                    Connectors · Mic Recorder
                  </div>
                </div>
              </motion.button>

              <motion.button
                type="button"
                whileHover={{ y: -2 }}
                whileTap={{ scale: 0.98 }}
                onClick={() => setActiveModal('mocks')}
                className="glass glass-interactive group flex w-full flex-col justify-between gap-2.5 p-4 text-left"
              >
                <div className="flex items-center justify-between">
                  <span className="rounded-md bg-[var(--accent-soft)] px-2 py-0.5 font-mono text-[10px] font-semibold text-[var(--accent)]">
                    4 Sections
                  </span>
                  <ArrowUpRight className="h-4 w-4 text-[var(--ink-3)] transition-transform group-hover:-translate-y-0.5 group-hover:translate-x-0.5 group-hover:text-[var(--accent)]" />
                </div>
                <div>
                  <div className="font-display text-[15px] font-bold">Mock Timers</div>
                  <div className="text-[11px] text-[var(--ink-3)]">IELTS &amp; Goethe A2</div>
                </div>
              </motion.button>

              <motion.button
                type="button"
                whileHover={{ y: -2 }}
                whileTap={{ scale: 0.98 }}
                onClick={() => setActiveModal('log')}
                className="glass glass-interactive group flex w-full flex-col justify-between gap-2.5 p-4 text-left"
              >
                <div className="flex items-center justify-between">
                  <span className="rounded-md bg-[var(--accent-soft)] px-2 py-0.5 font-mono text-[10px] font-semibold text-[var(--accent)]">
                    {state.mockSessions.length} Mocks
                  </span>
                  <ArrowUpRight className="h-4 w-4 text-[var(--ink-3)] transition-transform group-hover:-translate-y-0.5 group-hover:translate-x-0.5 group-hover:text-[var(--accent)]" />
                </div>
                <div>
                  <div className="font-display text-[15px] font-bold">Activity Log</div>
                  <div className="text-[11px] text-[var(--ink-3)]">
                    Datewise History · Weekly
                  </div>
                </div>
              </motion.button>
            </div>
          </div>

          {/* Right Column */}
          <div className="flex flex-col gap-4">
            {rightWidgets.map((w) => renderWidget(w.id, w.size))}
          </div>
        </div>
      </main>

      {/* Pure Fullscreen Clock or Active Pomodoro */}
      <AnimatePresence>
        {pureClockFSOpen && (
          <PureClockFullscreen
            now={now}
            dailyPct={dailyPct}
            pomodoro={pomodoro}
            onTogglePomo={() => setPomodoro((p) => ({ ...p, running: !p.running }))}
            onResetPomo={() =>
              setPomodoro((p) => ({ ...p, running: false, secondsLeft: p.totalSeconds }))
            }
            onExit={closePureClockFS}
          />
        )}
      </AnimatePresence>

      {/* Fullscreen Password-Protected Lock Screen */}
      <AnimatePresence>
        {lockScreenOpen && (
          <LockScreen
            now={now}
            dailyPct={dailyPct}
            pomodoro={pomodoro}
            onRequestFullscreen={requestLockFullscreen}
            onUnlock={(alertInfo) => {
              closeLockScreen();
              if (alertInfo) setSecurityAlert(alertInfo);
              showToast('Lock Screen Unlocked', 'success');
            }}
          />
        )}
      </AnimatePresence>

      {/* Animated Liquid Glass Workspace Modal */}
      <AnimatePresence>
        {activeModal && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            onClick={() => {
              setQuizFullscreen(false);
              setActiveModal(null);
            }}
            className={`fixed inset-0 z-[90] flex items-center justify-center bg-black/55 backdrop-blur-2xl ${
              activeModal === 'quiz' && quizFullscreen ? 'p-0' : 'p-4'
            }`}
          >
            <motion.div
              initial={{ opacity: 0, scale: 0.95, y: 12 }}
              animate={{ opacity: 1, scale: 1, y: 0 }}
              exit={{ opacity: 0, scale: 0.95, y: 12 }}
              transition={{ type: 'spring', stiffness: 360, damping: 28 }}
              onClick={(e) => e.stopPropagation()}
              className={`glass overflow-y-auto ${
                activeModal === 'quiz' && quizFullscreen
                  ? 'h-screen max-h-screen w-screen max-w-none !rounded-none border-0 p-5 sm:p-8'
                  : 'max-h-[88vh] w-full max-w-[720px] p-6'
              }`}
            >
              {activeModal === 'quiz' && (
                <FlashcardsWorkspace
                  cards={state.flashcards}
                  defaultMode={state.settings.mode}
                  isFullscreen={quizFullscreen}
                  onToggleFullscreen={() => setQuizFullscreen((f) => !f)}
                  onUpsert={store.upsertFlashcard}
                  onDelete={store.deleteFlashcard}
                  onRecordResult={store.recordFlashcardResult}
                  onBulkImport={store.bulkImportFlashcards}
                  onClose={() => {
                    setQuizFullscreen(false);
                    setActiveModal(null);
                  }}
                />
              )}

              {activeModal === 'lab' && (
                <WritingSpeakingLab
                  drafts={state.drafts}
                  onUpsertDraft={store.upsertDraft}
                  onDeleteDraft={store.deleteDraft}
                  onLogSkillMinutes={store.addSkillMinutes}
                  onClose={() => setActiveModal(null)}
                />
              )}

              {activeModal === 'mocks' && (
                <MockTimersModal
                  sessions={state.mockSessions}
                  onCompleteMock={store.logMockSession}
                  onClose={() => setActiveModal(null)}
                />
              )}

              {activeModal === 'log' && (
                <ActivityLogModal
                  journals={state.journals}
                  todayKey={studyDateKey}
                  todayJournal={todayJournal}
                  mockSessions={state.mockSessions}
                  vocabEntries={state.vocabEntries}
                  drafts={state.drafts}
                  onClose={() => setActiveModal(null)}
                />
              )}

              {activeModal === 'settings' && (
                <SettingsModal
                  settings={state.settings}
                  dailyPct={dailyPct}
                  queuedCount={store.queuedCount}
                  syncing={store.syncing}
                  realtimeStatus={store.realtimeStatus}
                  lastSyncedAt={store.lastSyncedAt}
                  onSyncNow={store.syncNow}
                  onUpdateGoals={store.updateSkillGoals}
                  onSetIdleLock={store.setIdleLockMinutes}
                  onManualWrapUp={store.manualNightWrapUp}
                  onClose={() => setActiveModal(null)}
                />
              )}
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}

export default App;
