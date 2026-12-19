import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import { BellRing, ShieldAlert, X } from 'lucide-react';
import { AccessGate } from './components/AccessGate';
import { AppsLauncherModal } from './components/AppsLauncherModal';
import { type PomodoroState } from './components/CenterClockWidget';
import { DailyVocabWidget } from './components/DailyVocabWidget';
import { DynamicSkillsWidget } from './components/DynamicSkillsWidget';
import { ExamCountdowns } from './components/ExamCountdowns';
import { FlashcardsWorkspace } from './components/FlashcardsWorkspace';
import { LockScreen, PureClockFullscreen } from './components/LockScreen';
import { MacDock } from './components/MacDock';
import { MinimalHome } from './components/MinimalHome';
import {
  ActivityLogModal,
  MockTimersModal,
  SettingsModal,
} from './components/MockTimersAndLog';
import { RemindersWidget } from './components/RemindersWidget';
import { JournalWidget } from './components/SkillsJournalVocab';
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
import { VantaBackground } from './components/VantaBackground';
import { WidgetScreen } from './components/WidgetScreen';
import { WritingSpeakingLab } from './components/WritingSpeakingLab';
import { useRedAntStore } from './hooks/useRedAntStore';
import { uid } from './lib/dateUtils';
import { isGoogleConnected } from './lib/googleSync';
import {
  alarmEngine,
  formatHHMMOffset,
  showSystemNotification,
} from './lib/notifications';
import { ambientAudio, playChime } from './lib/soundAndFx';
import { loadOSData, saveOSData, type ArchiveEvent, type RedAntOSData } from './lib/workspaceData';
import type { HomePreferences, ModalType, ReminderItem, SecurityAlertInfo } from './types';

const HOME_PREFS_KEY = 'redant93_home_prefs_v1';

const DEFAULT_HOME_PREFS: HomePreferences = {
  homeMode: 'work',
  clock24h: false,
  clockScale: 1,
  clockOpacity: 0.88,
  showSeconds: true,
  nightDim: 0,
  showExamsChip: true,
  dockScale: 0.95,
  glassOpacity: 0.72,
};

function loadHomePrefs(): HomePreferences {
  try {
    const raw = localStorage.getItem(HOME_PREFS_KEY);
    if (!raw) return DEFAULT_HOME_PREFS;
    return { ...DEFAULT_HOME_PREFS, ...JSON.parse(raw) };
  } catch {
    return DEFAULT_HOME_PREFS;
  }
}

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
  const [widgetScreenOpen, setWidgetScreenOpen] = useState(false);
  const [isBrowserFullscreen, setIsBrowserFullscreen] = useState(false);
  const [now, setNow] = useState(() => new Date());
  const [homePrefs, setHomePrefs] = useState<HomePreferences>(() => loadHomePrefs());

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

  const pushArchiveEvent = useCallback(
    (ev: Omit<ArchiveEvent, 'id' | 'at'>) => {
      const entry: ArchiveEvent = {
        ...ev,
        id: uid('arc'),
        at: new Date().toISOString(),
      };
      setOsData((prev) => ({
        ...prev,
        archiveHistory: [entry, ...(prev.archiveHistory || [])].slice(0, 300),
        osUpdatedAt: entry.at,
      }));
    },
    []
  );

  // Track triggered alarms & 10-min-before heads-up alerts so they don't repeat
  const triggeredTodoAlarmsRef = useRef<Set<string>>(new Set());
  const triggeredHeadsUpRef = useRef<Set<string>>(new Set());
  const [activeAlarm, setActiveAlarm] = useState<{
    id: string;
    kind: 'reminder' | 'todo' | 'streak';
    time: string;
    label: string;
    dismissOnly?: boolean;
  } | null>(null);
  const osSyncTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const lastAppliedRemoteOsTsRef = useRef<string>('');
  const lastSyncedOsRef = useRef<string>('');
  const hasMountedRef = useRef(false);
  const isApplyingRemoteOsRef = useRef(false);
  const isApplyingRemotePrefsRef = useRef(false);

  // Pull-first sync: ALWAYS pull latest __os_bundle__ (osData + homePrefs) from Supabase when arriving
  useEffect(() => {
    const bundle = state.settings.widgetLayout.find((w) => w.id === '__os_bundle__') as
      | (Record<string, unknown> & { osData?: RedAntOSData; homePrefs?: HomePreferences; bundleUpdatedAt?: string })
      | undefined;
    if (!bundle) return;

    const remoteTs = bundle.bundleUpdatedAt || bundle.osData?.osUpdatedAt || '';
    if (!remoteTs || remoteTs === lastAppliedRemoteOsTsRef.current) return;

    const localTs = osData.osUpdatedAt || '';
    // Adopt remote if local has never synced OR remote is strictly newer
    if (!localTs || remoteTs > localTs) {
      lastAppliedRemoteOsTsRef.current = remoteTs;
      if (bundle.osData) {
        isApplyingRemoteOsRef.current = true;
        const merged = { ...bundle.osData, osUpdatedAt: remoteTs };
        lastSyncedOsRef.current = JSON.stringify(merged);
        setOsData((prev) => ({ ...prev, ...merged }));
      }
      if (bundle.homePrefs) {
        isApplyingRemotePrefsRef.current = true;
        setHomePrefs((prev) => ({ ...prev, ...bundle.homePrefs }));
      }
    }
  }, [state.settings.widgetLayout, osData.osUpdatedAt]);

  const syncNowRef = useRef(store.syncNow);
  const syncBundleRef = useRef(store.syncRemoteOSBundle);
  syncNowRef.current = store.syncNow;
  syncBundleRef.current = store.syncRemoteOSBundle;

  // Save locally always; push to Supabase ONLY after real user edits (never clobber DB on mount!)
  useEffect(() => {
    saveOSData(osData);
    const snapshot = JSON.stringify(osData);
    if (!hasMountedRef.current) {
      hasMountedRef.current = true;
      lastSyncedOsRef.current = snapshot;
      return;
    }
    if (isApplyingRemoteOsRef.current) {
      isApplyingRemoteOsRef.current = false;
      lastSyncedOsRef.current = snapshot;
      return;
    }
    if (!unlocked || snapshot === lastSyncedOsRef.current) return;

    if (osSyncTimerRef.current) clearTimeout(osSyncTimerRef.current);
    osSyncTimerRef.current = setTimeout(() => {
      const ts = new Date().toISOString();
      const nextOs = { ...osData, osUpdatedAt: ts };
      lastAppliedRemoteOsTsRef.current = ts;
      lastSyncedOsRef.current = JSON.stringify(nextOs);
      syncBundleRef.current({ osData: nextOs, homePrefs, bundleUpdatedAt: ts });
    }, 600);
    return () => {
      if (osSyncTimerRef.current) clearTimeout(osSyncTimerRef.current);
    };
  }, [osData, homePrefs, unlocked]);

  // Immediately pull from single Supabase DB whenever unlocking or returning to the app on phone/Mac
  useEffect(() => {
    if (!unlocked) return;
    void syncNowRef.current();
    const onFocusOrVisible = () => {
      if (document.visibilityState === 'visible') {
        void syncNowRef.current();
      }
    };
    window.addEventListener('focus', onFocusOrVisible);
    document.addEventListener('visibilitychange', onFocusOrVisible);
    return () => {
      window.removeEventListener('focus', onFocusOrVisible);
      document.removeEventListener('visibilitychange', onFocusOrVisible);
    };
  }, [unlocked]);

  // Apply global Liquid Glass transparency slider to all widgets, dock, notes & modals
  useEffect(() => {
    const alpha = Math.max(0.2, Math.min(0.95, homePrefs.glassOpacity ?? 0.72));
    document.documentElement.style.setProperty('--glass-opacity', String(alpha));
  }, [homePrefs.glassOpacity]);

  // Persist BetterTab-style homepage appearance preferences & push when edited locally
  useEffect(() => {
    try {
      localStorage.setItem(HOME_PREFS_KEY, JSON.stringify(homePrefs));
    } catch {
      // ignore
    }
    if (!unlocked || !hasMountedRef.current) return;
    if (isApplyingRemotePrefsRef.current) {
      isApplyingRemotePrefsRef.current = false;
      return;
    }
    if (osSyncTimerRef.current) clearTimeout(osSyncTimerRef.current);
    osSyncTimerRef.current = setTimeout(() => {
      const ts = new Date().toISOString();
      const nextOs = { ...osData, osUpdatedAt: ts };
      lastAppliedRemoteOsTsRef.current = ts;
      lastSyncedOsRef.current = JSON.stringify(nextOs);
      store.syncRemoteOSBundle({ osData: nextOs, homePrefs, bundleUpdatedAt: ts });
    }, 600);
  }, [homePrefs]);

  const updateHomePrefs = useCallback((patch: Partial<HomePreferences>) => {
    setHomePrefs((prev) => ({ ...prev, ...patch }));
  }, []);

  // Track browser fullscreen state (Fn+F11 equivalent button)
  useEffect(() => {
    const syncFS = () => setIsBrowserFullscreen(Boolean(document.fullscreenElement));
    syncFS();
    document.addEventListener('fullscreenchange', syncFS);
    return () => document.removeEventListener('fullscreenchange', syncFS);
  }, []);

  const toggleBrowserFullscreen = useCallback(() => {
    if (document.fullscreenElement) {
      document.exitFullscreen().catch(() => {});
    } else if (document.documentElement.requestFullscreen) {
      document.documentElement
        .requestFullscreen({ navigationUI: 'hide' })
        .catch(() => document.documentElement.requestFullscreen().catch(() => {}));
    }
  }, []);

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

  // Auto-sync every 1 hour reliably (uses ref so 1s clock ticks NEVER reset the interval!)
  useEffect(() => {
    if (!unlocked || !autoSync1h) return;
    const id = setInterval(() => {
      void syncNowRef.current();
      showToast('Auto-synced Project RedAnt93 (1h)', 'success');
    }, 60 * 60 * 1000);
    return () => clearInterval(id);
  }, [unlocked, autoSync1h, showToast]);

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

  // Automatically advance & sync streak to Supabase when custom daily skills reach >= 70% / 100%
  const advanceStreakRef = useRef(store.advanceStreakIfEligible);
  const markReminderTriggeredRef = useRef(store.markReminderTriggered);
  advanceStreakRef.current = store.advanceStreakIfEligible;
  markReminderTriggeredRef.current = store.markReminderTriggered;

  useEffect(() => {
    if (!unlocked) return;
    if (dynamicDailyPct >= 70 && state.settings.lastStreakDate !== studyDateKey) {
      advanceStreakRef.current(dynamicDailyPct);
    }
  }, [unlocked, dynamicDailyPct, state.settings.lastStreakDate, studyDateKey]);

  // Check timed reminders, timed todos & daily streak alarms (12PM, 5PM, 8PM, 11PM) every 5 seconds
  // Uses LOCAL date/time (fixes IST 12AM-5:30AM UTC mismatch!) + range matching for 10m, 5m & exact-time alarms
  useEffect(() => {
    if (!unlocked) return;
    const STREAK_ALARM_TIMES = ['12:00', '17:00', '20:00', '23:00'];

    const getLocalDateIso = (d: Date) =>
      `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;

    const getMinutesUntil = (hhmm: string, nowDate: Date) => {
      const [hh, mm] = hhmm.split(':').map(Number);
      if (Number.isNaN(hh) || Number.isNaN(mm)) return 9999;
      const target = new Date(nowDate);
      target.setHours(hh, mm, 0, 0);
      return (target.getTime() - nowDate.getTime()) / 60_000;
    };

    const checkAlarms = () => {
      const current = new Date();
      const nowHHMM = formatHHMMOffset(current, 0);
      const todayIso = getLocalDateIso(current);

      // Daily streak completion reminders at 12 PM, 5 PM, 8 PM, 11 PM (dismiss only, no snooze)
      if (STREAK_ALARM_TIMES.includes(nowHHMM) && dynamicDailyPct < 100) {
        const skKey = `streak_alarm_${todayIso}_${nowHHMM}`;
        if (!triggeredTodoAlarmsRef.current.has(skKey)) {
          triggeredTodoAlarmsRef.current.add(skKey);
          setActiveAlarm({
            id: skKey,
            kind: 'streak',
            time: nowHHMM,
            label: `Complete your daily streak! (${dynamicDailyPct}% done)`,
            dismissOnly: true,
          });
          if (soundEnabled) alarmEngine.start();
          void showSystemNotification({
            title: `🔥 Streak Reminder · ${nowHHMM}`,
            body: `You're at ${dynamicDailyPct}% today — finish your daily target to keep your streak alive!`,
            tag: skKey,
            requireInteraction: true,
          });
          return;
        }
      }

      for (const r of state.reminders) {
        const meta = osData.reminderMeta?.[r.id];
        const dateMatches = !meta?.date || meta.date === todayIso;
        if (!dateMatches) continue;
        const diffMins = getMinutesUntil(r.remind_time, current);

        // 10-minute heads-up (window: 5 < diff <= 10)
        const hu10Key = `rem_10_${r.id}_${todayIso}_${r.remind_time}`;
        if (diffMins > 5 && diffMins <= 10 && !triggeredHeadsUpRef.current.has(hu10Key)) {
          triggeredHeadsUpRef.current.add(hu10Key);
          showToast(`⏰ In ~${Math.ceil(diffMins)} min (${r.remind_time}): ${r.label}`, 'default');
          if (soundEnabled) playChime('pop');
          void showSystemNotification({
            title: `In ~${Math.ceil(diffMins)} min · ${r.remind_time}`,
            body: meta?.notes ? `${r.label} — ${meta.notes}` : r.label,
            tag: hu10Key,
          });
        }

        // 5-minute heads-up (window: 0 < diff <= 5)
        const hu5Key = `rem_5_${r.id}_${todayIso}_${r.remind_time}`;
        if (diffMins > 0 && diffMins <= 5 && !triggeredHeadsUpRef.current.has(hu5Key)) {
          triggeredHeadsUpRef.current.add(hu5Key);
          showToast(`⚡ In ${Math.ceil(diffMins)} min (${r.remind_time}): ${r.label}`, 'alert');
          if (soundEnabled) playChime('success');
          void showSystemNotification({
            title: `⚡ ${Math.ceil(diffMins)} min left · ${r.remind_time}`,
            body: meta?.notes ? `${r.label} — ${meta.notes}` : r.label,
            tag: hu5Key,
            requireInteraction: true,
          });
        }

        // Exact-time looping alarm (window: -2 <= diff <= 0)
        const exactKey = `rem_exact_${r.id}_${todayIso}_${r.remind_time}`;
        if (
          diffMins <= 0 &&
          diffMins >= -2 &&
          r.triggered_date !== todayIso &&
          !triggeredTodoAlarmsRef.current.has(exactKey)
        ) {
          triggeredTodoAlarmsRef.current.add(exactKey);
          setActiveAlarm({ id: r.id, kind: 'reminder', time: r.remind_time, label: r.label });
          if (soundEnabled) alarmEngine.start();
          void showSystemNotification({
            title: `🔔 Alarm · ${r.remind_time}`,
            body: meta?.notes ? `${r.label} — ${meta.notes}` : r.label,
            tag: exactKey,
            requireInteraction: true,
          });
          markReminderTriggeredRef.current(r.id, todayIso);
          return;
        }
      }

      for (const t of state.todos) {
        if (t.done) continue;
        const meta = osData.todoMeta?.[t.id];
        if (!meta?.dueTime) continue;
        const dateMatches = !meta.dueDate || meta.dueDate === todayIso;
        if (!dateMatches) continue;
        const diffMins = getMinutesUntil(meta.dueTime, current);

        // 10-minute heads-up
        const hu10Key = `todo_10_${t.id}_${todayIso}_${meta.dueTime}`;
        if (diffMins > 5 && diffMins <= 10 && !triggeredHeadsUpRef.current.has(hu10Key)) {
          triggeredHeadsUpRef.current.add(hu10Key);
          showToast(`⏰ Task in ~${Math.ceil(diffMins)} min (${meta.dueTime}): ${t.title}`, 'default');
          if (soundEnabled) playChime('pop');
          void showSystemNotification({
            title: `Task in ~${Math.ceil(diffMins)} min · ${meta.dueTime}`,
            body: meta.notes ? `${t.title} — ${meta.notes}` : t.title,
            tag: hu10Key,
          });
        }

        // 5-minute heads-up
        const hu5Key = `todo_5_${t.id}_${todayIso}_${meta.dueTime}`;
        if (diffMins > 0 && diffMins <= 5 && !triggeredHeadsUpRef.current.has(hu5Key)) {
          triggeredHeadsUpRef.current.add(hu5Key);
          showToast(`⚡ Task in ${Math.ceil(diffMins)} min (${meta.dueTime}): ${t.title}`, 'alert');
          if (soundEnabled) playChime('success');
          void showSystemNotification({
            title: `⚡ Task in ${Math.ceil(diffMins)} min · ${meta.dueTime}`,
            body: meta.notes ? `${t.title} — ${meta.notes}` : t.title,
            tag: hu5Key,
            requireInteraction: true,
          });
        }

        // Exact-time looping alarm
        const alarmKey = `${t.id}_${todayIso}_${meta.dueTime}`;
        if (diffMins <= 0 && diffMins >= -2 && !triggeredTodoAlarmsRef.current.has(alarmKey)) {
          triggeredTodoAlarmsRef.current.add(alarmKey);
          setActiveAlarm({ id: t.id, kind: 'todo', time: meta.dueTime, label: t.title });
          if (soundEnabled) alarmEngine.start();
          void showSystemNotification({
            title: `🔔 Task Alarm · ${meta.dueTime}`,
            body: meta.notes ? `${t.title} — ${meta.notes}` : t.title,
            tag: alarmKey,
            requireInteraction: true,
          });
          return;
        }
      }
    };
    checkAlarms();
    const t = setInterval(checkAlarms, 5000);
    return () => clearInterval(t);
  }, [
    unlocked,
    state.reminders,
    state.todos,
    osData.reminderMeta,
    osData.todoMeta,
    dynamicDailyPct,
    soundEnabled,
    showToast,
  ]);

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

  // Keyboard shortcuts: Option+L (Lock Screen), Option+W (Widgets), Option+A (Fullscreen toggle), Esc (close)
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (unlocked && e.altKey && !e.metaKey && !e.ctrlKey) {
        if (e.code === 'KeyA') {
          e.preventDefault();
          toggleBrowserFullscreen();
          return;
        }
        if (e.code === 'KeyL') {
          e.preventDefault();
          openLockScreen();
          return;
        }
        if (e.code === 'KeyW') {
          e.preventDefault();
          if (!lockScreenOpen) {
            setActiveModal(null);
            setWidgetScreenOpen((w) => !w);
          }
          return;
        }
      }
      if (e.key !== 'Escape') return;
      if (pureClockFSOpen) {
        setPureClockFSOpen(false);
        if (document.fullscreenElement) document.exitFullscreen().catch(() => {});
        return;
      }
      if (lockScreenOpen) return;
      if (activeModal) {
        setActiveModal(null);
        return;
      }
      if (widgetScreenOpen) setWidgetScreenOpen(false);
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [unlocked, pureClockFSOpen, lockScreenOpen, activeModal, widgetScreenOpen, openLockScreen, toggleBrowserFullscreen]);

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

  const pendingTodosCount = useMemo(
    () => state.todos.filter((t) => !t.done).length,
    [state.todos]
  );

  const nextExamForLock = useMemo(() => {
    const todayMs = new Date(now.getFullYear(), now.getMonth(), now.getDate()).getTime();
    const upcoming = state.exams
      .map((exam) => {
        const d = new Date(`${exam.exam_date}T00:00:00`);
        const days = Math.ceil((d.getTime() - todayMs) / (1000 * 60 * 60 * 24));
        return { name: exam.name, days };
      })
      .filter((e) => Number.isFinite(e.days) && e.days >= 0)
      .sort((a, b) => a.days - b.days);
    return upcoming[0] ?? null;
  }, [state.exams, now]);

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
    activeModal === 'notes' ||
    activeModal === 'apps';

  return (
    <div className="relative min-h-screen overflow-x-clip">
      {/* Vanta.js WebGL Atmosphere (Dark: #090D16/#2e4ad1/#8ceaef | Light: #f7d37b/#cf386d/#3d1c4f) */}
      <VantaBackground theme={state.settings.theme} enabled={vantaEnabled} />
      <div className="grid-bg" />
      <div className="ambient-orb orb-1" />
      <div className="ambient-orb orb-2" />
      {/* Optional BetterTab-style Night Dim overlay */}
      {homePrefs.nightDim > 0 && (
        <div
          className="pointer-events-none fixed inset-0 z-[5] bg-black transition-opacity duration-300"
          style={{ opacity: homePrefs.nightDim }}
        />
      )}

      {/* Top-Right Corner Notification Stack (Flashing accent + X button on top-left corner) */}
      <div className="pointer-events-none fixed right-4 top-[72px] z-[120] flex w-[310px] max-w-[calc(100vw-2rem)] flex-col gap-2.5">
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

      {/* Persistent Alarm Overlay Popup (loops sound & stays until Snooze +10m or Shut Off) */}
      <AnimatePresence>
        {activeAlarm && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            className="fixed inset-0 z-[150] flex items-center justify-center bg-black/70 p-4 backdrop-blur-xl"
          >
            <motion.div
              initial={{ scale: 0.9, y: 20 }}
              animate={{ scale: 1, y: 0 }}
              exit={{ scale: 0.9, y: 20 }}
              className="glass relative w-full max-w-sm rounded-3xl border-[var(--accent)] p-6 text-center shadow-[0_0_60px_var(--accent-glow)]"
            >
              <div className="mx-auto mb-3 grid h-14 w-14 place-items-center rounded-2xl bg-[var(--accent-soft)] text-[var(--accent)]">
                <BellRing className="h-7 w-7 animate-bounce" />
              </div>
              <div className="font-mono text-3xl font-extrabold tracking-tight text-[var(--accent)]">
                {activeAlarm.time}
              </div>
              <div className="mt-1.5 font-display text-lg font-bold text-[var(--ink)]">
                {activeAlarm.label}
              </div>
              <p className="mt-1 text-xs text-[var(--ink-3)]">
                {activeAlarm.kind === 'streak'
                  ? 'Daily Streak Reminder'
                  : activeAlarm.kind === 'todo'
                    ? 'Scheduled Task Alarm'
                    : 'Scheduled Reminder Alarm'}
              </p>

              <div className={`mt-5 grid gap-2.5 ${activeAlarm.dismissOnly ? 'grid-cols-1' : 'grid-cols-2'}`}>
                {!activeAlarm.dismissOnly && (
                  <button
                    type="button"
                    onClick={() => {
                      alarmEngine.stop();
                      if (activeAlarm.kind === 'reminder') {
                        store.snoozeReminder(activeAlarm.id, 10);
                      } else {
                        const nextTime = formatHHMMOffset(new Date(), 10);
                        setOsData((prev) => ({
                          ...prev,
                          todoMeta: {
                            ...(prev.todoMeta || {}),
                            [activeAlarm.id]: {
                              ...(prev.todoMeta?.[activeAlarm.id] || {}),
                              dueTime: nextTime,
                            },
                          },
                          osUpdatedAt: new Date().toISOString(),
                        }));
                      }
                      setActiveAlarm(null);
                      showToast('Alarm snoozed for 10 min', 'default');
                    }}
                    className="chip-btn justify-center py-3 text-xs font-semibold"
                  >
                    Snooze +10m
                  </button>
                )}
                <button
                  type="button"
                  onClick={() => {
                    alarmEngine.stop();
                    setActiveAlarm(null);
                    showToast('Alarm dismissed', 'success');
                  }}
                  className="chip-btn accent justify-center py-3 text-xs font-bold"
                >
                  {activeAlarm.dismissOnly ? 'Dismiss' : 'Shut Off'}
                </button>
              </div>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>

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

      {/* Minimal BetterTab-inspired Homepage (hidden while Lock Screen is active) */}
      {!lockScreenOpen && (
        <MinimalHome
          now={now}
          theme={state.settings.theme}
          prefs={homePrefs}
          dailyPct={dynamicDailyPct}
          streakCount={state.settings.streakCount}
          pomodoro={pomodoro}
          isBrowserFullscreen={isBrowserFullscreen}
          vantaEnabled={vantaEnabled}
          ambientActive={ambientActive}
          widgetScreenOpen={widgetScreenOpen}
          exams={state.exams}
          onUpdatePrefs={updateHomePrefs}
          onToggleTheme={() => store.setTheme(state.settings.theme === 'dark' ? 'light' : 'dark')}
          onToggleVanta={() => setVantaEnabled((v) => !v)}
          onToggleAmbient={() => {
            const on = ambientAudio.toggle();
            setAmbientActive(on);
            showToast(on ? 'Brown Noise focus audio ON' : 'Ambient audio OFF');
          }}
          onToggleBrowserFullscreen={toggleBrowserFullscreen}
          onOpenLockScreen={openLockScreen}
          onOpenWidgetScreen={() => setWidgetScreenOpen(true)}
          onOpenPureClockFS={openPureClockFS}
          onOpenModal={(m) => {
            setQuizFullscreen(false);
            setActiveModal(m);
          }}
          onTogglePomo={() => setPomodoro((p) => ({ ...p, running: !p.running }))}
          onResetPomo={() =>
            setPomodoro((p) => ({ ...p, running: false, secondsLeft: p.totalSeconds }))
          }
        />
      )}

      {/* Custom-Shape Liquid Glass Widget Screen */}
      <AnimatePresence>
        {!lockScreenOpen && widgetScreenOpen && (
          <WidgetScreen
            now={now}
            clock24h={homePrefs.clock24h}
            dailyPct={dynamicDailyPct}
            streakCount={state.settings.streakCount}
            pomodoro={pomodoro}
            todos={state.todos}
            todoMeta={osData.todoMeta || {}}
            reminders={state.reminders}
            reminderMeta={osData.reminderMeta || {}}
            exams={state.exams}
            skills={osData.dailySkills}
            flashcards={state.flashcards}
            journal={todayJournal}
            notes={osData.notes}
            onToggleTodo={store.toggleTodo}
            onTogglePomo={() => setPomodoro((p) => ({ ...p, running: !p.running }))}
            onResetPomo={() =>
              setPomodoro((p) => ({ ...p, running: false, secondsLeft: p.totalSeconds }))
            }
            onOpenModal={(m) => {
              setQuizFullscreen(false);
              setActiveModal(m);
            }}
            onClose={() => setWidgetScreenOpen(false)}
          />
        )}
      </AnimatePresence>

      {/* Floating Apple-like Liquid Glass Dock (hidden while Lock Screen is active) */}
      {unlocked && !lockScreenOpen && (
        <MacDock
          activeModal={activeModal}
          pendingTodosCount={pendingTodosCount}
          dockScale={homePrefs.dockScale ?? 1.05}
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

      {/* Animated Transparent Lock Screen (Image 3 Top + Image 1 Enlarged Center + Image 2 Bottom + Wake Lock) */}
      <AnimatePresence>
        {lockScreenOpen && (
          <LockScreen
            now={now}
            dailyPct={dynamicDailyPct}
            streakCount={state.settings.streakCount}
            pomodoro={pomodoro}
            nextExam={nextExamForLock}
            clock24h={homePrefs.clock24h}
            showSeconds={homePrefs.showSeconds}
            onTogglePomo={() => setPomodoro((p) => ({ ...p, running: !p.running }))}
            onResetPomo={() =>
              setPomodoro((p) => ({ ...p, running: false, secondsLeft: p.totalSeconds }))
            }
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
              className={
                activeModal === 'notes'
                  ? 'w-full max-w-[920px] p-0'
                  : `glass overflow-y-auto ${
                      activeModal === 'quiz' && quizFullscreen
                        ? 'h-screen max-h-screen w-screen max-w-none !rounded-none border-0 p-5 sm:p-8'
                        : isWideModal
                          ? 'max-h-[88vh] w-full max-w-[920px] p-6'
                          : 'max-h-[88vh] w-full max-w-[740px] p-6'
                    }`
              }
            >
              {activeModal === 'todos' && (
                <div className="space-y-3">
                  <div className="flex justify-end">
                    <button
                      type="button"
                      onClick={() => setActiveModal(null)}
                      className="chip-btn px-2.5 py-1.5"
                      aria-label="Close Todos"
                    >
                      <X className="h-4 w-4" />
                    </button>
                  </div>
                  <TodosWidget
                    todos={state.todos}
                    todoMeta={osData.todoMeta || {}}
                    editMode={false}
                    widgetSize="2x2"
                    onCycleSize={() => store.cycleWidgetSize('todos')}
                    onMove={(d) => store.moveWidgetOrder('todos', d)}
                    onUpsert={(todo, meta) => {
                      const id = todo.id || uid('todo');
                      store.upsertTodo({ ...todo, id });
                      setOsData((prev) => ({
                        ...prev,
                        todoMeta: { ...(prev.todoMeta || {}), [id]: meta },
                        osUpdatedAt: new Date().toISOString(),
                      }));
                    }}
                    onToggle={(id) => {
                      const target = state.todos.find((x) => x.id === id);
                      if (target && !target.done) {
                        const meta = osData.todoMeta?.[id];
                        pushArchiveEvent({
                          kind: 'todo',
                          title: target.title,
                          notes: meta?.notes,
                          dueDate: meta?.dueDate,
                          dueTime: meta?.dueTime,
                          action: 'completed',
                        });
                      }
                      store.toggleTodo(id);
                    }}
                    onDelete={(id) => {
                      store.deleteTodo(id);
                      setOsData((prev) => {
                        const target = state.todos.find((x) => x.id === id);
                        const meta = prev.todoMeta?.[id];
                        const nextMeta = { ...(prev.todoMeta || {}) };
                        delete nextMeta[id];
                        const entry: ArchiveEvent[] = target
                          ? [
                              {
                                id: uid('arc'),
                                kind: 'todo',
                                title: target.title,
                                notes: meta?.notes,
                                dueDate: meta?.dueDate,
                                dueTime: meta?.dueTime,
                                action: 'archived',
                                at: new Date().toISOString(),
                              },
                            ]
                          : [];
                        return {
                          ...prev,
                          todoMeta: nextMeta,
                          archiveHistory: [...entry, ...(prev.archiveHistory || [])].slice(0, 300),
                          osUpdatedAt: new Date().toISOString(),
                        };
                      });
                    }}
                    onClearDone={store.clearDoneTodos}
                  />
                </div>
              )}

              {activeModal === 'apps' && (
                <AppsLauncherModal
                  exams={state.exams}
                  pendingTodos={pendingTodosCount}
                  now={now}
                  onSelect={(target) => {
                    if (target === 'focus') {
                      setActiveModal(null);
                      openPureClockFS();
                      return;
                    }
                    if (target === 'lockscreen') {
                      setActiveModal(null);
                      openLockScreen();
                      return;
                    }
                    setQuizFullscreen(false);
                    setActiveModal(target);
                  }}
                  onClose={() => setActiveModal(null)}
                />
              )}

              {activeModal === 'reminders' && (
                <div className="space-y-3">
                  <div className="flex justify-end">
                    <button
                      type="button"
                      onClick={() => setActiveModal(null)}
                      className="chip-btn px-2.5 py-1.5"
                      aria-label="Close Reminders"
                    >
                      <X className="h-4 w-4" />
                    </button>
                  </div>
                  <RemindersWidget
                    reminders={state.reminders}
                    reminderMeta={osData.reminderMeta || {}}
                    editMode={false}
                    widgetSize="2x2"
                    onCycleSize={() => store.cycleWidgetSize('reminders')}
                    onMove={(d) => store.moveWidgetOrder('reminders', d)}
                    onUpsert={(rem, meta) => {
                      const id = rem.id || uid('rem');
                      store.upsertReminder({ ...rem, id });
                      setOsData((prev) => ({
                        ...prev,
                        reminderMeta: { ...(prev.reminderMeta || {}), [id]: meta },
                        osUpdatedAt: new Date().toISOString(),
                      }));
                    }}
                    onSnooze={store.snoozeReminder}
                    onDelete={(id) => {
                      store.deleteReminder(id);
                      setOsData((prev) => {
                        const nextMeta = { ...(prev.reminderMeta || {}) };
                        delete nextMeta[id];
                        return { ...prev, reminderMeta: nextMeta, osUpdatedAt: new Date().toISOString() };
                      });
                    }}
                  />
                </div>
              )}

              {activeModal === 'journal' && (
                <div className="space-y-3">
                  <div className="flex justify-end">
                    <button
                      type="button"
                      onClick={() => setActiveModal(null)}
                      className="chip-btn px-2.5 py-1.5"
                      aria-label="Close Journal"
                    >
                      <X className="h-4 w-4" />
                    </button>
                  </div>
                  <JournalWidget
                    journal={todayJournal}
                    editMode={false}
                    widgetSize="2x2"
                    onCycleSize={() => store.cycleWidgetSize('journal')}
                    onMove={(d) => store.moveWidgetOrder('journal', d)}
                    onChangeField={store.updateJournalField}
                  />
                </div>
              )}

              {activeModal === 'vocab' && (
                <div className="space-y-3">
                  <div className="flex justify-end">
                    <button
                      type="button"
                      onClick={() => setActiveModal(null)}
                      className="chip-btn px-2.5 py-1.5"
                      aria-label="Close Daily Vocab"
                    >
                      <X className="h-4 w-4" />
                    </button>
                  </div>
                  <DailyVocabWidget
                    flashcards={state.flashcards}
                    languages={osData.languages}
                    xp={osData.flashcardXP}
                    soundEnabled={soundEnabled}
                    editMode={false}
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
                </div>
              )}

              {activeModal === 'skills' && (
                <div className="space-y-3">
                  <div className="flex justify-end">
                    <button
                      type="button"
                      onClick={() => setActiveModal(null)}
                      className="chip-btn px-2.5 py-1.5"
                      aria-label="Close Daily Skills"
                    >
                      <X className="h-4 w-4" />
                    </button>
                  </div>
                  <DynamicSkillsWidget
                    skills={osData.dailySkills}
                    streakCount={state.settings.streakCount}
                    editMode={false}
                    widgetSize="2x2"
                    soundEnabled={soundEnabled}
                    onCycleSize={() => store.cycleWidgetSize('skills')}
                    onMove={(d) => store.moveWidgetOrder('skills', d)}
                    onChangeSkills={(dailySkills) =>
                      setOsData((prev) => ({ ...prev, dailySkills }))
                    }
                  />
                </div>
              )}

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
                <div className="space-y-5">
                  <ExamCountdowns
                    exams={state.exams.map((ex) => ({
                      ...ex,
                      category: ex.category || osData.examMeta?.[ex.id]?.category,
                      color: ex.color || osData.examMeta?.[ex.id]?.color,
                    }))}
                    now={now}
                    onSaveExam={(exam) => {
                      store.saveExam(exam);
                      setOsData((prev) => ({
                        ...prev,
                        examMeta: {
                          ...(prev.examMeta || {}),
                          [exam.id]: { category: exam.category, color: exam.color },
                        },
                        osUpdatedAt: new Date().toISOString(),
                      }));
                    }}
                    onDeleteExam={(id) => {
                      store.deleteExam(id);
                      setOsData((prev) => {
                        const nextMeta = { ...(prev.examMeta || {}) };
                        delete nextMeta[id];
                        return { ...prev, examMeta: nextMeta, osUpdatedAt: new Date().toISOString() };
                      });
                    }}
                  />
                  <MockTimersModal
                    sessions={state.mockSessions}
                    onCompleteMock={store.logMockSession}
                    onClose={() => setActiveModal(null)}
                  />
                </div>
              )}

              {activeModal === 'log' && (
                <ActivityLogModal
                  journals={state.journals}
                  todayKey={studyDateKey}
                  todayJournal={todayJournal}
                  mockSessions={state.mockSessions}
                  vocabEntries={state.vocabEntries}
                  drafts={state.drafts}
                  archiveHistory={osData.archiveHistory || []}
                  onClose={() => setActiveModal(null)}
                />
              )}

              {activeModal === 'settings' && (
                <SettingsModal
                  settings={state.settings}
                  dailyPct={dynamicDailyPct}
                  queuedCount={store.queuedCount}
                  isOnline={store.isOnline}
                  syncing={store.syncing}
                  realtimeStatus={store.realtimeStatus}
                  lastSyncedAt={store.lastSyncedAt}
                  vantaEnabled={vantaEnabled}
                  ambientActive={ambientActive}
                  googleConnected={googleConnected}
                  autoSync1h={autoSync1h}
                  isBrowserFullscreen={isBrowserFullscreen}
                  homePrefs={homePrefs}
                  onUpdateHomePrefs={updateHomePrefs}
                  onToggleTheme={() =>
                    store.setTheme(state.settings.theme === 'dark' ? 'light' : 'dark')
                  }
                  onToggleVanta={() => setVantaEnabled((v) => !v)}
                  onToggleAmbient={() => {
                    const on = ambientAudio.toggle();
                    setAmbientActive(on);
                    showToast(on ? 'Brown Noise focus audio ON' : 'Ambient audio OFF');
                  }}
                  onToggleBrowserFullscreen={toggleBrowserFullscreen}
                  onManualSyncAndToggle1h={handleManualSyncAndToggle1h}
                  onOpenGoogle={() => setActiveModal('google')}
                  onOpenWidgets={() => setActiveModal('widgets')}
                  onLockGate={() => {
                    setActiveModal(null);
                    setUnlocked(false);
                  }}
                  onOpenLockScreen={() => {
                    setActiveModal(null);
                    openLockScreen();
                  }}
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
                  onChange={(notes) =>
                    setOsData((p) => ({
                      ...p,
                      notes,
                      osUpdatedAt: new Date().toISOString(),
                    }))
                  }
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
