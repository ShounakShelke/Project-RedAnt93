import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import gsap from 'gsap';
import Lenis from 'lenis';
import { BellRing, ShieldAlert, X } from 'lucide-react';
import { AccessGate } from './components/AccessGate';
import { CenterClockWidget, type PomodoroState } from './components/CenterClockWidget';
import { DailyVocabWidget } from './components/DailyVocabWidget';
import { DynamicSkillsWidget } from './components/DynamicSkillsWidget';
import { ExamCountdowns } from './components/ExamCountdowns';
import { FlashcardsWorkspace } from './components/FlashcardsWorkspace';
import { LockScreen, PureClockFullscreen } from './components/LockScreen';
import { MacDock } from './components/MacDock';
import {
  ActivityLogModal,
  MockTimersModal,
  SettingsModal,
} from './components/MockTimersAndLog';
import { RemindersWidget } from './components/RemindersWidget';
import { JournalWidget } from './components/SkillsJournalVocab';
import { StudioFeaturePanel } from './components/StudioFeaturePanel';
import {
  DSALabModal,
  GoogleSyncModal,
  MLHubModal,
  NotesModal,
  ResearchModal,
  ResourcesModal,
  SemesterModal,
  WidgetStoreModal,
} from './components/StudioModules';
import { TodosWidget } from './components/TodosWidget';
import { TopBar } from './components/TopBar';
import { VantaBackground } from './components/VantaBackground';
import { WritingSpeakingLab } from './components/WritingSpeakingLab';
import { useRedAntStore } from './hooks/useRedAntStore';
import { isGoogleConnected } from './lib/googleSync';
import { ambientAudio } from './lib/soundAndFx';
import { loadOSData, saveOSData, type RedAntOSData } from './lib/workspaceData';
import type { ModalType, ReminderItem, SecurityAlertInfo } from './types';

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
  const [now, setNow] = useState(() => new Date());

  const [vantaEnabled, setVantaEnabled] = useState(true);
  const [soundEnabled] = useState(true);
  const [ambientActive, setAmbientActive] = useState(false);
  const [autoSync1h, setAutoSync1h] = useState(() => {
    try {
      return localStorage.getItem('redant93_autosync_1h') !== 'false';
    } catch {
      return true;
    }
  });
  const [googleConnected, setGoogleConnected] = useState(() => isGoogleConnected());
  const [googleClientId, setGoogleClientId] = useState(() => {
    try {
      return localStorage.getItem('redant93_google_client_id') || '';
    } catch {
      return '';
    }
  });

  const [osData, setOsData] = useState<RedAntOSData>(() => loadOSData());

  const [pomodoro, setPomodoro] = useState<PomodoroState>({
    secondsLeft: 25 * 60,
    totalSeconds: 25 * 60,
    running: false,
    label: 'Focus 25m',
  });

  const toastTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const mainGridRef = useRef<HTMLDivElement>(null);

  const showToast = useCallback(
    (message: string, tone: 'default' | 'alert' | 'success' = 'default') => {
      setToast({ id: Date.now(), message, tone });
      if (toastTimerRef.current) clearTimeout(toastTimerRef.current);
      toastTimerRef.current = setTimeout(() => setToast(null), 2800);
    },
    []
  );

  const store = useRedAntStore(showToast);
  const { state, studyDateKey, todayJournal } = store;

  // Dynamic daily percentage driven by custom daily skills
  const dynamicDailyPct = useMemo(() => {
    if (!osData.dailySkills.length) return store.dailyPct;
    return Math.round(
      (osData.dailySkills.reduce(
        (acc, s) => acc + Math.min(1, s.current / Math.max(1, s.target)),
        0
      ) /
        osData.dailySkills.length) *
        100
    );
  }, [osData.dailySkills, store.dailyPct]);

  // Persist OS data (custom skills, DSA, ML, Research, Courses, Notes, XP)
  useEffect(() => {
    saveOSData(osData);
  }, [osData]);

  // Initialize Lenis smooth inertial scrolling synced with GSAP ticker
  useEffect(() => {
    const lenis = new Lenis({
      duration: 1.05,
      smoothWheel: true,
    });
    const raf = (time: number) => lenis.raf(time * 1000);
    gsap.ticker.add(raf);
    gsap.ticker.lagSmoothing(0);
    return () => {
      gsap.ticker.remove(raf);
      lenis.destroy();
    };
  }, []);

  // GSAP subtle entrance reveal when unlocked
  useEffect(() => {
    if (!unlocked || !mainGridRef.current) return;
    const cards = mainGridRef.current.querySelectorAll('.bento-col > *');
    gsap.fromTo(
      cards,
      { y: 18, opacity: 0 },
      { y: 0, opacity: 1, duration: 0.52, stagger: 0.055, ease: 'power3.out', clearProps: 'transform,opacity' }
    );
  }, [unlocked]);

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

  // Auto-sync every 1 hour when enabled
  useEffect(() => {
    if (!unlocked || !autoSync1h) return;
    const id = setInterval(() => {
      void store.syncNow();
      showToast('Auto-synced Project RedAnt93 (1h)', 'success');
    }, 60 * 60 * 1000);
    return () => clearInterval(id);
  }, [unlocked, autoSync1h, store, showToast]);

  const handleManualSyncAndToggle1h = useCallback(() => {
    void store.syncNow();
    setAutoSync1h(true);
    try {
      localStorage.setItem('redant93_autosync_1h', 'true');
    } catch {
      // ignore
    }
    showToast('Synced! Auto-syncing every 1 hour.', 'success');
  }, [store, showToast]);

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
      if (lockScreenOpen) return;
      if (activeModal) setActiveModal(null);
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [pureClockFSOpen, lockScreenOpen, activeModal]);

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

  const activePomoTime = pomodoro.running
    ? `${String(Math.floor(pomodoro.secondsLeft / 60)).padStart(2, '0')}:${String(
        pomodoro.secondsLeft % 60
      ).padStart(2, '0')}`
    : undefined;

  const isVisible = (id: string) => !osData.hiddenWidgets.includes(id);

  const toggleWidgetVisibility = (id: string) => {
    setOsData((prev) => ({
      ...prev,
      hiddenWidgets: prev.hiddenWidgets.includes(id)
        ? prev.hiddenWidgets.filter((x) => x !== id)
        : [...prev.hiddenWidgets, id],
    }));
  };

  const isWideModal =
    activeModal === 'dsa' ||
    activeModal === 'mldl' ||
    activeModal === 'research' ||
    activeModal === 'notes';

  return (
    <div className="relative min-h-screen pb-24">
      {/* Vanta.js WebGL Atmosphere (Dark: #090D16/#2e4ad1/#8ceaef | Light: #f7d37b/#cf386d/#3d1c4f) */}
      <VantaBackground theme={state.settings.theme} enabled={vantaEnabled} />
      <div className="grid-bg" />
      <div className="ambient-orb orb-1" />
      <div className="ambient-orb orb-2" />

      {/* Top-Right Corner Notification Stack (Flashing accent + X button on top-left corner) */}
      <div className="pointer-events-none fixed right-4 top-[86px] z-[120] flex w-[310px] max-w-[calc(100vw-2rem)] flex-col gap-2.5">
        <AnimatePresence>
          {toast && (
            <motion.div
              key={toast.id}
              initial={{ opacity: 0, x: 40, scale: 0.94 }}
              animate={{ opacity: 1, x: 0, scale: 1 }}
              exit={{ opacity: 0, x: 40, scale: 0.94 }}
              transition={{ type: 'spring', stiffness: 400, damping: 28 }}
              className={`glass pointer-events-auto relative rounded-xl py-3 pl-9 pr-4 text-xs font-medium shadow-2xl ${
                toast.tone === 'alert'
                  ? 'border-red-500/60 bg-red-500/18 text-red-200 shadow-[0_0_24px_rgba(239,68,68,0.3)]'
                  : toast.tone === 'success'
                    ? 'border-emerald-400/60 bg-emerald-500/15 text-emerald-200 shadow-[0_0_24px_rgba(52,211,153,0.28)]'
                    : 'border-[var(--border-active)] shadow-[0_0_24px_var(--accent-glow)]'
              }`}
            >
              <button
                type="button"
                onClick={() => setToast(null)}
                aria-label="Dismiss notification"
                className="absolute left-2 top-2 grid h-5 w-5 place-items-center rounded-md bg-black/25 text-[var(--ink-2)] transition-colors hover:bg-black/45 hover:text-white"
              >
                <X className="h-3 w-3" />
              </button>
              <div className="flex items-center gap-2">
                <span
                  className={`h-2 w-2 shrink-0 animate-ping rounded-full ${
                    toast.tone === 'alert'
                      ? 'bg-red-400'
                      : toast.tone === 'success'
                        ? 'bg-emerald-400'
                        : 'bg-[var(--accent)]'
                  }`}
                />
                <span className="leading-snug">{toast.message}</span>
              </div>
            </motion.div>
          )}
        </AnimatePresence>

        <AnimatePresence>
          {securityAlert && (
            <motion.div
              initial={{ opacity: 0, x: 40, scale: 0.94 }}
              animate={{ opacity: 1, x: 0, scale: 1 }}
              exit={{ opacity: 0, x: 40, scale: 0.94 }}
              className="glass pointer-events-auto relative rounded-xl border-red-500/65 bg-red-500/18 py-3 pl-9 pr-4 text-xs shadow-[0_0_28px_rgba(239,68,68,0.35)]"
            >
              <button
                type="button"
                onClick={() => setSecurityAlert(null)}
                aria-label="Dismiss security alert"
                className="absolute left-2 top-2 grid h-5 w-5 place-items-center rounded-md bg-black/30 text-red-200 transition-colors hover:bg-black/50 hover:text-white"
              >
                <X className="h-3 w-3" />
              </button>
              <div className="flex items-start gap-2">
                <ShieldAlert className="mt-0.5 h-4 w-4 shrink-0 animate-pulse text-red-400" />
                <div>
                  <strong className="text-red-200">
                    Security Alert: {securityAlert.count} failed attempt(s)
                  </strong>
                  {securityAlert.timestamps.length > 0 && (
                    <div className="mt-1 font-mono text-[10px] text-red-200/80">
                      {securityAlert.timestamps
                        .slice(0, 2)
                        .map((ts) => new Date(ts).toLocaleString())
                        .join(' · ')}
                    </div>
                  )}
                </div>
              </div>
            </motion.div>
          )}
        </AnimatePresence>

        <AnimatePresence>
          {activeReminderBanner && (
            <motion.div
              initial={{ opacity: 0, x: 40, scale: 0.94 }}
              animate={{ opacity: 1, x: 0, scale: 1 }}
              exit={{ opacity: 0, x: 40, scale: 0.94 }}
              className="glass pointer-events-auto relative rounded-xl border-[var(--accent)] bg-[var(--accent-soft)] py-3 pl-9 pr-4 text-xs shadow-[0_0_28px_var(--accent-glow)]"
            >
              <button
                type="button"
                onClick={() => setActiveReminderBanner(null)}
                aria-label="Dismiss reminder"
                className="absolute left-2 top-2 grid h-5 w-5 place-items-center rounded-md bg-black/25 text-[var(--ink-2)] transition-colors hover:bg-black/45 hover:text-white"
              >
                <X className="h-3 w-3" />
              </button>
              <div className="flex items-start gap-2">
                <BellRing className="mt-0.5 h-4 w-4 shrink-0 animate-pulse text-[var(--accent)]" />
                <div className="flex-1">
                  <div>
                    <strong className="font-mono text-[var(--accent)]">
                      {activeReminderBanner.remind_time}
                    </strong>{' '}
                    · {activeReminderBanner.label}
                  </div>
                  <div className="mt-2 flex gap-1.5">
                    <button
                      type="button"
                      onClick={() => {
                        store.snoozeReminder(activeReminderBanner.id, 15);
                        setActiveReminderBanner(null);
                      }}
                      className="chip-btn px-2.5 py-1 text-[10.5px]"
                    >
                      Snooze +15m
                    </button>
                    <button
                      type="button"
                      onClick={() => setActiveReminderBanner(null)}
                      className="chip-btn accent px-2.5 py-1 text-[10.5px]"
                    >
                      Dismiss
                    </button>
                  </div>
                </div>
              </div>
            </motion.div>
          )}
        </AnimatePresence>
      </div>

      {/* UNCHANGED Access Key Password Security Gate */}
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

      {/* Slim Unified Top Menu Bar (NO General/English/Deutsch switcher) */}
      <TopBar
        theme={state.settings.theme}
        streakCount={state.settings.streakCount}
        dailyPct={dynamicDailyPct}
        editMode={editMode}
        isOnline={store.isOnline}
        syncing={store.syncing}
        realtimeStatus={store.realtimeStatus}
        queuedCount={store.queuedCount}
        vantaEnabled={vantaEnabled}
        googleConnected={googleConnected}
        ambientActive={ambientActive}
        autoSync1h={autoSync1h}
        activePomoLabel={pomodoro.label}
        activePomoTime={activePomoTime}
        onToggleTheme={() => store.setTheme(state.settings.theme === 'dark' ? 'light' : 'dark')}
        onToggleVanta={() => setVantaEnabled((v) => !v)}
        onToggleAmbient={() => {
          const on = ambientAudio.toggle();
          setAmbientActive(on);
          showToast(on ? 'Brown Noise focus audio ON' : 'Ambient audio OFF');
        }}
        onToggleEditMode={() => setEditMode((e) => !e)}
        onManualSyncAndToggle1h={handleManualSyncAndToggle1h}
        onOpenGoogle={() => setActiveModal('google')}
        onOpenSettings={() => setActiveModal('settings')}
        onLockGate={() => {
          setActiveModal(null);
          setUnlocked(false);
        }}
        onOpenLockScreen={openLockScreen}
        onResetModal={() => setActiveModal(null)}
      />

      {/* Full-Screen Balanced 3-Column MacBook Bento Desktop */}
      <main className="mx-auto mt-3 max-w-[1440px] px-3 sm:px-5">
        <div
          ref={mainGridRef}
          className="grid grid-cols-1 items-start gap-4 lg:grid-cols-[0.95fr_1.35fr_1fr]"
        >
          {/* LEFT COLUMN: Today's Plan + Reminders + Daily Journal (EVEN BALANCE) */}
          <div className="bento-col flex flex-col gap-4">
            {isVisible('todos') && (
              <TodosWidget
                todos={state.todos}
                mode="en-de"
                editMode={editMode}
                widgetSize="2x2"
                onCycleSize={() => store.cycleWidgetSize('todos')}
                onMove={(d) => store.moveWidgetOrder('todos', d)}
                onUpsert={store.upsertTodo}
                onToggle={store.toggleTodo}
                onDelete={store.deleteTodo}
                onClearDone={store.clearDoneTodos}
              />
            )}

            {isVisible('reminders') && (
              <RemindersWidget
                reminders={state.reminders}
                editMode={editMode}
                widgetSize="2x1"
                onCycleSize={() => store.cycleWidgetSize('reminders')}
                onMove={(d) => store.moveWidgetOrder('reminders', d)}
                onUpsert={store.upsertReminder}
                onSnooze={store.snoozeReminder}
                onDelete={store.deleteReminder}
              />
            )}

            {isVisible('journal') && (
              <JournalWidget
                journal={todayJournal}
                editMode={editMode}
                widgetSize="2x1"
                onCycleSize={() => store.cycleWidgetSize('journal')}
                onMove={(d) => store.moveWidgetOrder('journal', d)}
                onChangeField={store.updateJournalField}
              />
            )}
          </div>

          {/* CENTER COLUMN: Exam CRUD + Clock/Focus + NotebookLM Studio Panel */}
          <div className="bento-col order-first flex flex-col gap-4 lg:order-none">
            <ExamCountdowns
              exams={state.exams}
              now={now}
              onSaveExam={store.saveExam}
              onDeleteExam={store.deleteExam}
            />

            <CenterClockWidget
              now={now}
              dailyPct={dynamicDailyPct}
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

            <StudioFeaturePanel
              counts={{
                flashcards: state.flashcards.length,
                drafts: state.drafts.length,
                mocks: state.mockSessions.length,
                dsa: osData.dsaProblems.length,
                ml: osData.mlItems.length,
                research: osData.researchItems.length,
                courses: osData.courses.length,
                notes: osData.notes.length,
              }}
              onOpen={(m) => {
                setQuizFullscreen(false);
                setActiveModal(m);
              }}
            />
          </div>

          {/* RIGHT COLUMN: Gamified Daily Vocab & Flashcards + Dynamic Daily Skill Targets */}
          <div className="bento-col flex flex-col gap-4">
            {isVisible('vocab') && (
              <DailyVocabWidget
                flashcards={state.flashcards}
                languages={osData.languages}
                xp={osData.flashcardXP}
                soundEnabled={soundEnabled}
                editMode={editMode}
                widgetSize="2x2"
                onCycleSize={() => store.cycleWidgetSize('vocab')}
                onMove={(d) => store.moveWidgetOrder('vocab', d)}
                onGainXP={(delta) =>
                  setOsData((prev) => ({ ...prev, flashcardXP: prev.flashcardXP + delta }))
                }
                onOpenStudio={() => {
                  setQuizFullscreen(false);
                  setActiveModal('quiz');
                }}
                onRecordResult={store.recordFlashcardResult}
              />
            )}

            {isVisible('skills') && (
              <DynamicSkillsWidget
                skills={osData.dailySkills}
                streakCount={state.settings.streakCount}
                editMode={editMode}
                widgetSize="2x2"
                soundEnabled={soundEnabled}
                onCycleSize={() => store.cycleWidgetSize('skills')}
                onMove={(d) => store.moveWidgetOrder('skills', d)}
                onChangeSkills={(dailySkills) =>
                  setOsData((prev) => ({ ...prev, dailySkills }))
                }
              />
            )}
          </div>
        </div>
      </main>

      {/* Floating Glassmorphic MacBook Dock (GSAP Magnification) */}
      {unlocked && (
        <MacDock
          activeModal={activeModal}
          onSelect={(target) => {
            if (target === 'home') {
              setActiveModal(null);
              return;
            }
            if (target === 'focus') {
              openPureClockFS();
              return;
            }
            setQuizFullscreen(false);
            setActiveModal(target);
          }}
        />
      )}

      {/* UNCHANGED Pure Fullscreen Clock / Focus Mode */}
      <AnimatePresence>
        {pureClockFSOpen && (
          <PureClockFullscreen
            now={now}
            dailyPct={dynamicDailyPct}
            pomodoro={pomodoro}
            onTogglePomo={() => setPomodoro((p) => ({ ...p, running: !p.running }))}
            onResetPomo={() =>
              setPomodoro((p) => ({ ...p, running: false, secondsLeft: p.totalSeconds }))
            }
            onExit={closePureClockFS}
          />
        )}
      </AnimatePresence>

      {/* UNCHANGED Password-Protected Lock Screen & Animation */}
      <AnimatePresence>
        {lockScreenOpen && (
          <LockScreen
            now={now}
            dailyPct={dynamicDailyPct}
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

      {/* Studio & Workspace Modal Layer */}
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
            className={`fixed inset-0 z-[90] flex items-center justify-center bg-black/60 backdrop-blur-2xl ${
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
                  : isWideModal
                    ? 'max-h-[88vh] w-full max-w-[920px] p-6'
                    : 'max-h-[88vh] w-full max-w-[740px] p-6'
              }`}
            >
              {activeModal === 'quiz' && (
                <FlashcardsWorkspace
                  cards={state.flashcards}
                  defaultMode="en-de"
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
                  dailyPct={dynamicDailyPct}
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

              {activeModal === 'dsa' && (
                <DSALabModal
                  problems={osData.dsaProblems}
                  onChange={(dsaProblems) => setOsData((p) => ({ ...p, dsaProblems }))}
                  onClose={() => setActiveModal(null)}
                />
              )}

              {activeModal === 'mldl' && (
                <MLHubModal
                  items={osData.mlItems}
                  onChange={(mlItems) => setOsData((p) => ({ ...p, mlItems }))}
                  onClose={() => setActiveModal(null)}
                />
              )}

              {activeModal === 'research' && (
                <ResearchModal
                  items={osData.researchItems}
                  onChange={(researchItems) => setOsData((p) => ({ ...p, researchItems }))}
                  onClose={() => setActiveModal(null)}
                />
              )}

              {activeModal === 'semester' && (
                <SemesterModal
                  courses={osData.courses}
                  onChange={(courses) => setOsData((p) => ({ ...p, courses }))}
                  onClose={() => setActiveModal(null)}
                />
              )}

              {activeModal === 'notes' && (
                <NotesModal
                  notes={osData.notes}
                  onChange={(notes) => setOsData((p) => ({ ...p, notes }))}
                  onClose={() => setActiveModal(null)}
                />
              )}

              {activeModal === 'resources' && (
                <ResourcesModal onClose={() => setActiveModal(null)} />
              )}

              {activeModal === 'google' && (
                <GoogleSyncModal
                  clientId={googleClientId}
                  onSaveClientId={(id) => {
                    setGoogleClientId(id);
                    try {
                      localStorage.setItem('redant93_google_client_id', id);
                    } catch {
                      // ignore
                    }
                  }}
                  onStatusChange={setGoogleConnected}
                  onClose={() => setActiveModal(null)}
                />
              )}

              {activeModal === 'widgets' && (
                <WidgetStoreModal
                  hiddenWidgets={osData.hiddenWidgets}
                  onToggleWidget={toggleWidgetVisibility}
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
