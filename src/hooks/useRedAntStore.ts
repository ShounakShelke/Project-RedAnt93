import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import type { RealtimePostgresChangesPayload } from '@supabase/supabase-js';
import {
  flushSyncQueue,
  getQueuedSyncCount,
  isSupabaseConfigured,
  markKnownRemoteId,
  pruneRemoteExpiredItems,
  pushOperation,
  type RealtimeConnectionStatus,
  type RealtimeTableName,
  rowToSettings,
  settingsToRow,
  subscribeToRealtimeChanges,
  syncAndMergeState,
} from '../lib/supabase';
import {
  findDuplicateCard,
  MASTER_DECK_CARDS,
} from '../lib/flashcardUtils';
import {
  getPreviousStudyDateKey,
  getStudyDateKey,
  isOlderThanFourDays,
  uid,
} from '../lib/dateUtils';
import type {
  DailyJournalLog,
  ExamItem,
  FlashcardItem,
  LangMode,
  MockSession,
  MoodType,
  RedAntState,
  ReminderItem,
  SkillGoals,
  Theme,
  TodoItem,
  VocabEntry,
  WidgetConfig,
  WidgetSize,
  WritingDraft,
} from '../types';

const STORAGE_KEY = 'redant93_state_v2';

const DEFAULT_WIDGET_LAYOUT: WidgetConfig[] = [
  { id: 'todos', column: 'left', size: '2x2', order: 0 },
  { id: 'reminders', column: 'left', size: '2x1', order: 1 },
  { id: 'journal', column: 'left', size: '2x1', order: 2 },
  { id: 'vocab', column: 'right', size: '2x2', order: 0 },
  { id: 'skills', column: 'right', size: '2x2', order: 1 },
];

export function createEmptyJournal(dateKey: string): DailyJournalLog {
  return {
    log_date: dateKey,
    mood: 'Focused',
    morning_note: '',
    night_note: '',
    reading_mins: 0,
    writing_mins: 0,
    listening_mins: 0,
    speaking_mins: 0,
    todos_completed: 0,
    flashcards_reviewed: 0,
    flashcards_correct: 0,
    mocks_completed: 0,
    wrapped_up: false,
  };
}

const DEFAULT_STATE: RedAntState = {
  settings: {
    theme: 'dark',
    mode: 'en-de',
    skillGoals: { reading: 60, writing: 75, listening: 45, speaking: 60 },
    streakCount: 0,
    lastStreakDate: '',
    widgetLayout: DEFAULT_WIDGET_LAYOUT,
    idleLockMinutes: 0,
  },
  exams: [
    { id: 'exam_ielts', name: 'IELTS Academic', exam_date: '', sort_order: 0 },
    { id: 'exam_goethe', name: 'Goethe A2', exam_date: '', sort_order: 1 },
  ],
  todos: [],
  reminders: [],
  vocabEntries: [],
  flashcards: [],
  journals: {},
  drafts: [],
  mockSessions: [],
};

function pruneExpiredFromState(s: RedAntState): RedAntState {
  return {
    ...s,
    todos: s.todos.filter((t) => !isOlderThanFourDays(t.created_at)),
    reminders: s.reminders.filter((r) => !isOlderThanFourDays(r.created_at)),
  };
}

function mergeWithMasterDeck(stored: FlashcardItem[]): FlashcardItem[] {
  if (!stored.length) return MASTER_DECK_CARDS;
  const byId = new Map<string, FlashcardItem>();
  for (const base of MASTER_DECK_CARDS) {
    byId.set(base.id, base);
  }
  for (const card of stored) {
    const base = byId.get(card.id);
    byId.set(card.id, base ? { ...base, ...card } : card);
  }
  // Custom user cards (non-base) first, then base cards in deck order
  const custom: FlashcardItem[] = [];
  const baseList: FlashcardItem[] = [];
  for (const c of byId.values()) {
    if (c.is_base) baseList.push(c);
    else custom.push(c);
  }
  return [...custom, ...baseList];
}

function loadInitialState(): RedAntState {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return { ...DEFAULT_STATE, flashcards: MASTER_DECK_CARDS };
    const parsed = JSON.parse(raw) as Partial<RedAntState>;
    const merged: RedAntState = {
      settings: {
        ...DEFAULT_STATE.settings,
        ...(parsed.settings || {}),
        skillGoals: {
          ...DEFAULT_STATE.settings.skillGoals,
          ...(parsed.settings?.skillGoals || {}),
        },
        widgetLayout:
          Array.isArray(parsed.settings?.widgetLayout) && parsed.settings.widgetLayout.length
            ? parsed.settings.widgetLayout
            : DEFAULT_WIDGET_LAYOUT,
      },
      exams: Array.isArray(parsed.exams) && parsed.exams.length ? parsed.exams : DEFAULT_STATE.exams,
      todos: (Array.isArray(parsed.todos) ? parsed.todos : []).filter((t) => !isOlderThanFourDays(t.created_at)),
      reminders: (Array.isArray(parsed.reminders) ? parsed.reminders : []).filter(
        (r) => !isOlderThanFourDays(r.created_at)
      ),
      vocabEntries: Array.isArray(parsed.vocabEntries) ? parsed.vocabEntries : [],
      flashcards: mergeWithMasterDeck(Array.isArray(parsed.flashcards) ? parsed.flashcards : []),
      journals: parsed.journals || {},
      drafts: Array.isArray(parsed.drafts) ? parsed.drafts : [],
      mockSessions: Array.isArray(parsed.mockSessions) ? parsed.mockSessions : [],
    };
    return merged;
  } catch {
    return { ...DEFAULT_STATE, flashcards: MASTER_DECK_CARDS };
  }
}

export function calculateDailyPct(journal: DailyJournalLog, goals: SkillGoals): number {
  const done =
    Math.min(journal.reading_mins, goals.reading) +
    Math.min(journal.writing_mins, goals.writing) +
    Math.min(journal.listening_mins, goals.listening) +
    Math.min(journal.speaking_mins, goals.speaking);
  const total = goals.reading + goals.writing + goals.listening + goals.speaking || 1;
  return Math.min(100, Math.round((done / total) * 100));
}

function parseTs(iso?: string): number {
  if (!iso) return 0;
  const t = new Date(iso).getTime();
  return Number.isNaN(t) ? 0 : t;
}

function upsertByKey<T>(
  list: T[],
  item: T,
  getKey: (x: T) => string,
  getTs: (x: T) => number,
  sortFn?: (a: T, b: T) => number
): T[] {
  const key = getKey(item);
  const idx = list.findIndex((x) => getKey(x) === key);
  let next: T[];
  if (idx === -1) {
    next = [item, ...list];
  } else {
    const existingTs = getTs(list[idx]);
    const incomingTs = getTs(item);
    if (existingTs > incomingTs) return list;
    next = list.map((x, i) => (i === idx ? item : x));
  }
  return sortFn ? [...next].sort(sortFn) : next;
}

export function useRedAntStore(onToast: (msg: string, tone?: 'default' | 'alert' | 'success') => void) {
  const [state, setState] = useState<RedAntState>(loadInitialState);
  const stateRef = useRef<RedAntState>(state);
  const [syncing, setSyncing] = useState(false);
  const [queuedCount, setQueuedCount] = useState(getQueuedSyncCount);
  const [isOnline, setIsOnline] = useState(
    typeof navigator !== 'undefined' ? navigator.onLine : true
  );
  const [realtimeStatus, setRealtimeStatus] = useState<RealtimeConnectionStatus>(
    isSupabaseConfigured ? 'connecting' : 'local'
  );
  const [lastSyncedAt, setLastSyncedAt] = useState<string | null>(null);

  const debounceTimers = useRef<Record<string, ReturnType<typeof setTimeout>>>({});
  const inFlightSyncRef = useRef(false);
  const lastSyncAttemptRef = useRef(0);

  const commitState = useCallback((updater: (prev: RedAntState) => RedAntState): RedAntState => {
    const next = updater(stateRef.current);
    stateRef.current = next;
    setState(next);
    return next;
  }, []);

  const studyDateKey = getStudyDateKey();
  const todayJournal = useMemo(
    () => state.journals[studyDateKey] || createEmptyJournal(studyDateKey),
    [state.journals, studyDateKey]
  );

  const dailyPct = useMemo(
    () => calculateDailyPct(todayJournal, state.settings.skillGoals),
    [todayJournal, state.settings.skillGoals]
  );

  // Persist locally (debounced to keep typing snappy with 5,500+ cards, flushed on unload)
  useEffect(() => {
    stateRef.current = state;
    const write = () => {
      try {
        localStorage.setItem(STORAGE_KEY, JSON.stringify(stateRef.current));
      } catch {
        // Ignore storage quota errors
      }
    };
    const t = setTimeout(write, 250);
    return () => clearTimeout(t);
  }, [state]);

  useEffect(() => {
    const flush = () => {
      try {
        localStorage.setItem(STORAGE_KEY, JSON.stringify(stateRef.current));
      } catch {
        // Ignore storage quota errors
      }
    };
    window.addEventListener('beforeunload', flush);
    return () => window.removeEventListener('beforeunload', flush);
  }, []);

  // Apply theme & mode to DOM
  useEffect(() => {
    const isDark = state.settings.theme === 'dark';
    document.documentElement.classList.toggle('dark', isDark);
    document.body.setAttribute('data-mode', state.settings.mode);
    const meta = document.querySelector('meta[name="theme-color"]');
    if (meta) meta.setAttribute('content', isDark ? '#090D16' : '#FDF8EC');
  }, [state.settings.theme, state.settings.mode]);

  const syncNow = useCallback(
    async (opts?: { force?: boolean; showToastOnPush?: boolean }) => {
      if (!isSupabaseConfigured || inFlightSyncRef.current) return;
      const nowMs = Date.now();
      if (!opts?.force && nowMs - lastSyncAttemptRef.current < 4000) return;

      lastSyncAttemptRef.current = nowMs;
      inFlightSyncRef.current = true;
      setSyncing(true);
      try {
        const res = await syncAndMergeState(stateRef.current);
        if (res) {
          stateRef.current = res.state;
          setState(res.state);
          setLastSyncedAt(new Date().toISOString());
          if (opts?.showToastOnPush && res.pushedCount > 0) {
            onToast(`Synced ${res.pushedCount} local item(s) to Supabase`, 'success');
          }
        }
        setQueuedCount(getQueuedSyncCount());
      } finally {
        inFlightSyncRef.current = false;
        setSyncing(false);
      }
    },
    [onToast]
  );

  const applyRealtimeChange = useCallback(
    (table: RealtimeTableName, payload: RealtimePostgresChangesPayload<Record<string, unknown>>) => {
      const eventType = payload.eventType;
      const newRow = (payload.new || {}) as Record<string, unknown>;
      const oldRow = (payload.old || {}) as Record<string, unknown>;
      const keyCol = table === 'daily_journals' ? 'log_date' : 'id';
      const rowKey = String(newRow[keyCol] ?? oldRow[keyCol] ?? '');

      if (rowKey) {
        markKnownRemoteId(table, rowKey, eventType !== 'DELETE');
      }

      commitState((prev) => {
        if (table === 'exams') {
          if (eventType === 'DELETE') {
            return { ...prev, exams: prev.exams.filter((e) => e.id !== rowKey) };
          }
          const item = newRow as unknown as ExamItem;
          return {
            ...prev,
            exams: upsertByKey(
              prev.exams,
              item,
              (e) => e.id,
              (e) => parseTs(e.updated_at),
              (a, b) => a.sort_order - b.sort_order
            ),
          };
        }

        if (table === 'todos') {
          if (eventType === 'DELETE') {
            return { ...prev, todos: prev.todos.filter((t) => t.id !== rowKey) };
          }
          const item = newRow as unknown as TodoItem;
          if (isOlderThanFourDays(item.created_at)) {
            return { ...prev, todos: prev.todos.filter((t) => t.id !== item.id) };
          }
          return {
            ...prev,
            todos: upsertByKey(
              prev.todos,
              item,
              (t) => t.id,
              (t) => parseTs(t.updated_at || t.created_at),
              (a, b) => parseTs(b.created_at) - parseTs(a.created_at)
            ),
          };
        }

        if (table === 'reminders') {
          if (eventType === 'DELETE') {
            return { ...prev, reminders: prev.reminders.filter((r) => r.id !== rowKey) };
          }
          const item = newRow as unknown as ReminderItem;
          if (isOlderThanFourDays(item.created_at)) {
            return { ...prev, reminders: prev.reminders.filter((r) => r.id !== item.id) };
          }
          return {
            ...prev,
            reminders: upsertByKey(
              prev.reminders,
              item,
              (r) => r.id,
              (r) => parseTs(r.updated_at || r.created_at),
              (a, b) => a.remind_time.localeCompare(b.remind_time)
            ),
          };
        }

        if (table === 'vocab_entries') {
          if (eventType === 'DELETE') {
            return { ...prev, vocabEntries: prev.vocabEntries.filter((v) => v.id !== rowKey) };
          }
          const item = newRow as unknown as VocabEntry;
          return {
            ...prev,
            vocabEntries: upsertByKey(
              prev.vocabEntries,
              item,
              (v) => v.id,
              (v) => parseTs(v.updated_at || v.created_at),
              (a, b) => parseTs(b.created_at) - parseTs(a.created_at)
            ),
          };
        }

        if (table === 'flashcards') {
          if (eventType === 'DELETE') {
            return { ...prev, flashcards: prev.flashcards.filter((c) => c.id !== rowKey) };
          }
          const item = newRow as unknown as FlashcardItem;
          return {
            ...prev,
            flashcards: upsertByKey(
              prev.flashcards,
              item,
              (c) => c.id,
              (c) => parseTs(c.updated_at || c.last_reviewed_at || c.created_at),
              (a, b) => parseTs(b.created_at) - parseTs(a.created_at)
            ),
          };
        }

        if (table === 'daily_journals') {
          if (eventType === 'DELETE') {
            const nextJournals = { ...prev.journals };
            delete nextJournals[rowKey];
            return { ...prev, journals: nextJournals };
          }
          const item = newRow as unknown as DailyJournalLog;
          const existing = prev.journals[item.log_date];
          if (existing && parseTs(existing.updated_at) > parseTs(item.updated_at)) {
            return prev;
          }
          return {
            ...prev,
            journals: { ...prev.journals, [item.log_date]: item },
          };
        }

        if (table === 'writing_drafts') {
          if (eventType === 'DELETE') {
            return { ...prev, drafts: prev.drafts.filter((d) => d.id !== rowKey) };
          }
          const item = newRow as unknown as WritingDraft;
          return {
            ...prev,
            drafts: upsertByKey(
              prev.drafts,
              item,
              (d) => d.id,
              (d) => parseTs(d.updated_at || d.created_at),
              (a, b) => parseTs(b.updated_at || b.created_at) - parseTs(a.updated_at || a.created_at)
            ),
          };
        }

        if (table === 'mock_sessions') {
          if (eventType === 'DELETE') {
            return { ...prev, mockSessions: prev.mockSessions.filter((m) => m.id !== rowKey) };
          }
          const item = newRow as unknown as MockSession;
          return {
            ...prev,
            mockSessions: upsertByKey(
              prev.mockSessions,
              item,
              (m) => m.id,
              (m) => parseTs(m.completed_at),
              (a, b) => parseTs(b.completed_at) - parseTs(a.completed_at)
            ),
          };
        }

        if (table === 'app_settings' && eventType !== 'DELETE') {
          const incomingSettings = rowToSettings(newRow, prev.settings);
          if (parseTs(prev.settings.updated_at) > parseTs(incomingSettings.updated_at)) {
            return prev;
          }
          return { ...prev, settings: incomingSettings };
        }

        return prev;
      });
      setLastSyncedAt(new Date().toISOString());
    },
    [commitState]
  );

  // Initial sync, Realtime subscription, visibility/focus resync & online/offline handlers
  useEffect(() => {
    void syncNow({ force: true, showToastOnPush: true });

    const unsubscribeRealtime = subscribeToRealtimeChanges(
      applyRealtimeChange,
      (status) => setRealtimeStatus(status)
    );

    const handleOnline = async () => {
      setIsOnline(true);
      if (isSupabaseConfigured) {
        const res = await flushSyncQueue();
        setQueuedCount(res.remaining);
        if (res.synced > 0) onToast(`Synced ${res.synced} offline change(s)`, 'success');
        void syncNow({ force: true });
      }
    };
    const handleOffline = () => {
      setIsOnline(false);
      if (isSupabaseConfigured) setRealtimeStatus('offline');
    };
    const handleFocusOrVisible = () => {
      if (typeof document !== 'undefined' && document.visibilityState === 'hidden') return;
      void syncNow();
    };

    // Prune expired todos & reminders periodically while open (never flashcards or history)
    const pruneInterval = setInterval(() => {
      commitState((prev) => pruneExpiredFromState(prev));
      if (isSupabaseConfigured && (typeof navigator === 'undefined' || navigator.onLine)) {
        void pruneRemoteExpiredItems();
      }
    }, 5 * 60_000);

    window.addEventListener('online', handleOnline);
    window.addEventListener('offline', handleOffline);
    window.addEventListener('focus', handleFocusOrVisible);
    document.addEventListener('visibilitychange', handleFocusOrVisible);

    return () => {
      unsubscribeRealtime();
      clearInterval(pruneInterval);
      window.removeEventListener('online', handleOnline);
      window.removeEventListener('offline', handleOffline);
      window.removeEventListener('focus', handleFocusOrVisible);
      document.removeEventListener('visibilitychange', handleFocusOrVisible);
    };
  }, [applyRealtimeChange, commitState, onToast, syncNow]);

  const scheduleSync = useCallback(
    (key: string, table: string, keyCol: string, payload: Record<string, unknown>, immediate = false) => {
      if (!isSupabaseConfigured) return;
      if (debounceTimers.current[key]) clearTimeout(debounceTimers.current[key]);
      const exec = async () => {
        const ok = await pushOperation({ table, action: 'upsert', keyCol, payload });
        setQueuedCount(getQueuedSyncCount());
        if (ok) setLastSyncedAt(new Date().toISOString());
      };
      if (immediate) {
        void exec();
      } else {
        debounceTimers.current[key] = setTimeout(exec, 450);
      }
    },
    []
  );

  const scheduleDelete = useCallback((table: RealtimeTableName, keyCol: string, id: string) => {
    markKnownRemoteId(table, id, false);
    if (!isSupabaseConfigured) return;
    void pushOperation({ table, action: 'delete', keyCol, payload: { [keyCol]: id } }).then((ok) => {
      setQueuedCount(getQueuedSyncCount());
      if (ok) setLastSyncedAt(new Date().toISOString());
    });
  }, []);

  const syncSettings = useCallback(
    (nextSettings: RedAntState['settings']) => {
      scheduleSync('app_settings', 'app_settings', 'id', settingsToRow(nextSettings), true);
    },
    [scheduleSync]
  );

  const checkAndAdvanceStreak = useCallback(
    (journal: DailyJournalLog, settings: RedAntState['settings']): RedAntState['settings'] => {
      const pct = calculateDailyPct(journal, settings.skillGoals);
      const todayKey = journal.log_date;
      if (pct >= 70 && settings.lastStreakDate !== todayKey) {
        const yesterdayKey = getPreviousStudyDateKey(todayKey);
        const nextCount =
          settings.lastStreakDate === yesterdayKey || settings.streakCount === 0
            ? settings.streakCount + 1
            : 1;
        const updated = {
          ...settings,
          streakCount: nextCount,
          lastStreakDate: todayKey,
          updated_at: new Date().toISOString(),
        };
        onToast(`🔥 Streak incremented to ${nextCount}d!`, 'success');
        return updated;
      }
      return settings;
    },
    [onToast]
  );

  const advanceStreakIfEligible = useCallback(
    (pct: number) => {
      if (pct < 70) return;
      const curSettings = stateRef.current.settings;
      if (curSettings.lastStreakDate === studyDateKey) return;
      const yesterdayKey = getPreviousStudyDateKey(studyDateKey);
      const nextCount =
        curSettings.lastStreakDate === yesterdayKey || curSettings.streakCount === 0
          ? curSettings.streakCount + 1
          : 1;
      const updated = {
        ...curSettings,
        streakCount: nextCount,
        lastStreakDate: studyDateKey,
        updated_at: new Date().toISOString(),
      };
      commitState((prev) => ({ ...prev, settings: updated }));
      syncSettings(updated);
      onToast(`🔥 Daily streak updated to ${nextCount}d!`, 'success');
    },
    [studyDateKey, commitState, syncSettings, onToast]
  );

  // Settings actions
  const setTheme = useCallback(
    (theme: Theme) => {
      const nextSettings = {
        ...stateRef.current.settings,
        theme,
        updated_at: new Date().toISOString(),
      };
      commitState((prev) => ({ ...prev, settings: nextSettings }));
      syncSettings(nextSettings);
    },
    [commitState, syncSettings]
  );

  const setMode = useCallback(
    (mode: LangMode) => {
      const nextSettings = {
        ...stateRef.current.settings,
        mode,
        updated_at: new Date().toISOString(),
      };
      commitState((prev) => ({ ...prev, settings: nextSettings }));
      syncSettings(nextSettings);
    },
    [commitState, syncSettings]
  );

  const setIdleLockMinutes = useCallback(
    (mins: number) => {
      const nextSettings = {
        ...stateRef.current.settings,
        idleLockMinutes: mins,
        updated_at: new Date().toISOString(),
      };
      commitState((prev) => ({ ...prev, settings: nextSettings }));
      syncSettings(nextSettings);
    },
    [commitState, syncSettings]
  );

  const updateWidgetLayout = useCallback(
    (updater: (layout: WidgetConfig[]) => WidgetConfig[]) => {
      const nextSettings = {
        ...stateRef.current.settings,
        widgetLayout: updater(stateRef.current.settings.widgetLayout),
        updated_at: new Date().toISOString(),
      };
      commitState((prev) => ({ ...prev, settings: nextSettings }));
      syncSettings(nextSettings);
    },
    [commitState, syncSettings]
  );

  const syncRemoteOSBundle = useCallback(
    (payload: Record<string, unknown>) => {
      const cleanLayout = stateRef.current.settings.widgetLayout.filter(
        (w) => w.id !== '__os_bundle__'
      );
      const nextLayout = [
        ...cleanLayout,
        {
          id: '__os_bundle__',
          column: 'left' as const,
          size: '1x1' as const,
          order: 999,
          ...payload,
        },
      ] as unknown as WidgetConfig[];
      const nextSettings = {
        ...stateRef.current.settings,
        widgetLayout: nextLayout,
        updated_at: new Date().toISOString(),
      };
      commitState((prev) => ({ ...prev, settings: nextSettings }));
      syncSettings(nextSettings);
    },
    [commitState, syncSettings]
  );

  const cycleWidgetSize = useCallback(
    (widgetId: string) => {
      const order: WidgetSize[] = ['1x1', '2x1', '2x2'];
      updateWidgetLayout((layout) =>
        layout.map((w) => {
          if (w.id !== widgetId) return w;
          const nextSize = order[(order.indexOf(w.size) + 1) % order.length];
          return { ...w, size: nextSize };
        })
      );
    },
    [updateWidgetLayout]
  );

  const moveWidgetOrder = useCallback(
    (widgetId: string, dir: -1 | 1) => {
      updateWidgetLayout((layout) => {
        const target = layout.find((w) => w.id === widgetId);
        if (!target) return layout;
        const siblings = layout
          .filter((w) => w.column === target.column)
          .sort((a, b) => a.order - b.order);
        const idx = siblings.findIndex((w) => w.id === widgetId);
        const swapIdx = idx + dir;
        if (swapIdx < 0 || swapIdx >= siblings.length) return layout;
        const a = siblings[idx];
        const b = siblings[swapIdx];
        return layout.map((w) => {
          if (w.id === a.id) return { ...w, order: b.order };
          if (w.id === b.id) return { ...w, order: a.order };
          return w;
        });
      });
    },
    [updateWidgetLayout]
  );

  // Exams CRUD
  const saveExam = useCallback(
    (exam: ExamItem) => {
      const saved: ExamItem = { ...exam, updated_at: new Date().toISOString() };
      commitState((prev) => {
        const exists = prev.exams.some((e) => e.id === saved.id);
        return {
          ...prev,
          exams: exists
            ? prev.exams.map((e) => (e.id === saved.id ? saved : e))
            : [...prev.exams, saved],
        };
      });
      const dbRow = {
        id: saved.id,
        name: saved.name,
        exam_date: saved.exam_date,
        sort_order: saved.sort_order,
        updated_at: saved.updated_at,
      };
      scheduleSync('exam_' + saved.id, 'exams', 'id', dbRow as unknown as Record<string, unknown>, true);
      onToast('Exam countdown saved', 'success');
    },
    [commitState, scheduleSync, onToast]
  );

  const deleteExam = useCallback(
    (id: string) => {
      commitState((prev) => ({
        ...prev,
        exams: prev.exams.filter((e) => e.id !== id),
      }));
      scheduleDelete('exams', 'id', id);
      onToast('Exam countdown removed');
    },
    [commitState, scheduleDelete, onToast]
  );

  // Todos CRUD
  const upsertTodo = useCallback(
    (todo: Omit<TodoItem, 'id' | 'created_at' | 'done'> & { id?: string; done?: boolean }) => {
      const now = new Date().toISOString();
      const existing = todo.id ? stateRef.current.todos.find((t) => t.id === todo.id) : undefined;
      const saved: TodoItem = existing
        ? { ...existing, title: todo.title, link: todo.link, lang: todo.lang, updated_at: now }
        : {
            id: todo.id || uid('todo'),
            title: todo.title,
            link: todo.link,
            lang: todo.lang,
            done: false,
            created_at: now,
            updated_at: now,
          };

      commitState((prev) => ({
        ...prev,
        todos: existing
          ? prev.todos.map((t) => (t.id === saved.id ? saved : t))
          : [saved, ...prev.todos],
      }));
      scheduleSync('todo_' + saved.id, 'todos', 'id', saved as unknown as Record<string, unknown>, true);
      onToast(existing ? 'Task updated' : 'Task added');
    },
    [commitState, scheduleSync, onToast]
  );

  const toggleTodo = useCallback(
    (id: string) => {
      const prev = stateRef.current;
      const target = prev.todos.find((t) => t.id === id);
      if (!target) return;
      const now = new Date().toISOString();
      const nextDone = !target.done;
      const updated: TodoItem = { ...target, done: nextDone, updated_at: now };
      const curJ = prev.journals[studyDateKey] || createEmptyJournal(studyDateKey);
      const nextJ: DailyJournalLog = {
        ...curJ,
        todos_completed: Math.max(0, curJ.todos_completed + (nextDone ? 1 : -1)),
        updated_at: now,
      };

      commitState((p) => ({
        ...p,
        todos: p.todos.map((t) => (t.id === id ? updated : t)),
        journals: { ...p.journals, [studyDateKey]: nextJ },
      }));
      scheduleSync('todo_' + id, 'todos', 'id', updated as unknown as Record<string, unknown>, true);
      scheduleSync(
        'journal_' + studyDateKey,
        'daily_journals',
        'log_date',
        nextJ as unknown as Record<string, unknown>,
        true
      );
    },
    [commitState, scheduleSync, studyDateKey]
  );

  const deleteTodo = useCallback(
    (id: string) => {
      commitState((prev) => ({
        ...prev,
        todos: prev.todos.filter((t) => t.id !== id),
      }));
      scheduleDelete('todos', 'id', id);
    },
    [commitState, scheduleDelete]
  );

  const clearDoneTodos = useCallback(() => {
    const doneIds = stateRef.current.todos.filter((t) => t.done).map((t) => t.id);
    if (!doneIds.length) return;
    commitState((prev) => ({
      ...prev,
      todos: prev.todos.filter((t) => !t.done),
    }));
    doneIds.forEach((id) => scheduleDelete('todos', 'id', id));
    onToast('Cleared completed tasks');
  }, [commitState, scheduleDelete, onToast]);

  // Reminders CRUD
  const upsertReminder = useCallback(
    (rem: { id?: string; remind_time: string; label: string }) => {
      const now = new Date().toISOString();
      const existing = rem.id ? stateRef.current.reminders.find((r) => r.id === rem.id) : undefined;
      const saved: ReminderItem = existing
        ? {
            ...existing,
            remind_time: rem.remind_time,
            label: rem.label,
            triggered_date: '',
            updated_at: now,
          }
        : {
            id: rem.id || uid('rem'),
            remind_time: rem.remind_time,
            label: rem.label,
            triggered_date: '',
            created_at: now,
            updated_at: now,
          };

      commitState((prev) => ({
        ...prev,
        reminders: existing
          ? prev.reminders
              .map((r) => (r.id === saved.id ? saved : r))
              .sort((a, b) => a.remind_time.localeCompare(b.remind_time))
          : [...prev.reminders, saved].sort((a, b) => a.remind_time.localeCompare(b.remind_time)),
      }));
      scheduleSync('rem_' + saved.id, 'reminders', 'id', saved as unknown as Record<string, unknown>, true);
      onToast(existing ? 'Reminder updated' : 'Reminder set');
    },
    [commitState, scheduleSync, onToast]
  );

  const snoozeReminder = useCallback(
    (id: string, mins = 15) => {
      const target = stateRef.current.reminders.find((r) => r.id === id);
      if (!target) return;
      const [hh, mm] = target.remind_time.split(':').map(Number);
      const dt = new Date();
      dt.setHours(hh, mm + mins, 0, 0);
      const nextTime = `${String(dt.getHours()).padStart(2, '0')}:${String(dt.getMinutes()).padStart(2, '0')}`;
      const updated: ReminderItem = {
        ...target,
        remind_time: nextTime,
        triggered_date: '',
        updated_at: new Date().toISOString(),
      };
      commitState((prev) => ({
        ...prev,
        reminders: prev.reminders
          .map((r) => (r.id === id ? updated : r))
          .sort((a, b) => a.remind_time.localeCompare(b.remind_time)),
      }));
      scheduleSync('rem_' + id, 'reminders', 'id', updated as unknown as Record<string, unknown>, true);
      onToast(`Snoozed +${mins}m`);
    },
    [commitState, scheduleSync, onToast]
  );

  const markReminderTriggered = useCallback(
    (id: string, dateStr: string) => {
      const target = stateRef.current.reminders.find((r) => r.id === id);
      if (!target || target.triggered_date === dateStr) return;
      const updated: ReminderItem = {
        ...target,
        triggered_date: dateStr,
        updated_at: new Date().toISOString(),
      };
      commitState((prev) => ({
        ...prev,
        reminders: prev.reminders.map((r) => (r.id === id ? updated : r)),
      }));
      scheduleSync('rem_' + id, 'reminders', 'id', updated as unknown as Record<string, unknown>, true);
    },
    [commitState, scheduleSync]
  );

  const deleteReminder = useCallback(
    (id: string) => {
      commitState((prev) => ({
        ...prev,
        reminders: prev.reminders.filter((r) => r.id !== id),
      }));
      scheduleDelete('reminders', 'id', id);
    },
    [commitState, scheduleDelete]
  );

  // 4-Skill Targets
  const addSkillMinutes = useCallback(
    (skill: keyof SkillGoals, delta: number) => {
      const prev = stateRef.current;
      const now = new Date().toISOString();
      const curJ = prev.journals[studyDateKey] || createEmptyJournal(studyDateKey);
      const field = `${skill}_mins` as
        | 'reading_mins'
        | 'writing_mins'
        | 'listening_mins'
        | 'speaking_mins';
      const nextJ: DailyJournalLog = {
        ...curJ,
        [field]: Math.max(0, curJ[field] + delta),
        updated_at: now,
      };
      const nextSettings = checkAndAdvanceStreak(nextJ, prev.settings);

      commitState((p) => ({
        ...p,
        settings: nextSettings,
        journals: { ...p.journals, [studyDateKey]: nextJ },
      }));
      if (nextSettings !== prev.settings) syncSettings(nextSettings);
      scheduleSync(
        'journal_' + studyDateKey,
        'daily_journals',
        'log_date',
        nextJ as unknown as Record<string, unknown>,
        true
      );
      if (delta > 0) onToast(`+${delta}m logged to ${skill}`);
    },
    [studyDateKey, checkAndAdvanceStreak, commitState, syncSettings, scheduleSync, onToast]
  );

  const updateSkillGoals = useCallback(
    (skillGoals: SkillGoals) => {
      const prev = stateRef.current;
      const curJ = prev.journals[studyDateKey] || createEmptyJournal(studyDateKey);
      let nextSettings: RedAntState['settings'] = {
        ...prev.settings,
        skillGoals,
        updated_at: new Date().toISOString(),
      };
      nextSettings = checkAndAdvanceStreak(curJ, nextSettings);
      commitState((p) => ({ ...p, settings: nextSettings }));
      syncSettings(nextSettings);
      onToast('Skill goals updated', 'success');
    },
    [studyDateKey, checkAndAdvanceStreak, commitState, syncSettings, onToast]
  );

  // Journal & Night Wrap-Up
  const updateJournalField = useCallback(
    (patch: Partial<Pick<DailyJournalLog, 'mood' | 'morning_note' | 'night_note'>>) => {
      const prev = stateRef.current;
      const curJ = prev.journals[studyDateKey] || createEmptyJournal(studyDateKey);
      const nextJ: DailyJournalLog = {
        ...curJ,
        ...patch,
        updated_at: new Date().toISOString(),
      };
      commitState((p) => ({
        ...p,
        journals: { ...p.journals, [studyDateKey]: nextJ },
      }));
      const immediate = 'mood' in patch && Object.keys(patch).length === 1;
      scheduleSync(
        'journal_' + studyDateKey,
        'daily_journals',
        'log_date',
        nextJ as unknown as Record<string, unknown>,
        immediate
      );
    },
    [studyDateKey, commitState, scheduleSync]
  );

  const manualNightWrapUp = useCallback(() => {
    const prev = stateRef.current;
    const curJ = prev.journals[studyDateKey] || createEmptyJournal(studyDateKey);
    const nextJ: DailyJournalLog = {
      ...curJ,
      wrapped_up: true,
      updated_at: new Date().toISOString(),
    };
    const pct = calculateDailyPct(nextJ, prev.settings.skillGoals);
    const nextSettings = checkAndAdvanceStreak(nextJ, prev.settings);

    commitState((p) => ({
      ...p,
      settings: nextSettings,
      journals: { ...p.journals, [studyDateKey]: nextJ },
    }));
    if (nextSettings !== prev.settings) syncSettings(nextSettings);
    scheduleSync(
      'journal_' + studyDateKey,
      'daily_journals',
      'log_date',
      nextJ as unknown as Record<string, unknown>,
      true
    );
    if (pct < 70) {
      onToast(`Day wrapped at ${pct}% (need >= 70% to increment streak)`, 'alert');
    } else {
      onToast(`Night Wrap-Up complete (${pct}%)!`, 'success');
    }
  }, [studyDateKey, checkAndAdvanceStreak, commitState, syncSettings, scheduleSync, onToast]);

  // Vocab CRUD + 1-click Send to Flashcards (Saved permanently)
  const upsertVocab = useCallback(
    (entry: Omit<VocabEntry, 'id' | 'created_at'> & { id?: string }, alsoFlashcard = false) => {
      const now = new Date().toISOString();
      const existing = entry.id
        ? stateRef.current.vocabEntries.find((v) => v.id === entry.id)
        : undefined;
      const savedVocab: VocabEntry = existing
        ? {
            ...existing,
            word: entry.word,
            meaning: entry.meaning,
            sentence: entry.sentence,
            lang: entry.lang,
            updated_at: now,
          }
        : {
            id: uid('voc'),
            word: entry.word,
            meaning: entry.meaning,
            sentence: entry.sentence,
            lang: entry.lang,
            created_at: now,
            updated_at: now,
          };

      let savedCard: FlashcardItem | null = null;
      let duplicateCard: FlashcardItem | undefined;
      if (alsoFlashcard) {
        const parsed = splitGermanArtikel(entry.word, entry.lang);
        duplicateCard = findDuplicateCard(stateRef.current.flashcards, entry.word, entry.lang, parsed.artikel);
        if (!duplicateCard) {
          savedCard = {
            id: uid('fc'),
            prompt: entry.meaning,
            answer: entry.word,
            artikel: parsed.artikel,
            sentence: entry.sentence,
            lang: entry.lang,
            is_base: false,
            weak: true,
            review_count: 0,
            created_at: now,
            updated_at: now,
          };
        }
      }

      commitState((prev) => ({
        ...prev,
        vocabEntries: existing
          ? prev.vocabEntries.map((v) => (v.id === savedVocab.id ? savedVocab : v))
          : [savedVocab, ...prev.vocabEntries],
        flashcards: savedCard ? [savedCard, ...prev.flashcards] : prev.flashcards,
      }));

      scheduleSync(
        'voc_' + savedVocab.id,
        'vocab_entries',
        'id',
        savedVocab as unknown as Record<string, unknown>,
        true
      );
      if (savedCard) {
        scheduleSync(
          'fc_' + savedCard.id,
          'flashcards',
          'id',
          savedCard as unknown as Record<string, unknown>,
          true
        );
        onToast('Saved word & added to Flashcards!', 'success');
      } else if (duplicateCard) {
        onToast(`Saved vocab note — "${duplicateCard.answer}" is already in the dictionary!`, 'alert');
      } else {
        onToast('Vocab entry saved');
      }
    },
    [commitState, scheduleSync, onToast]
  );

  const pushVocabToFlashcard = useCallback(
    (vocab: VocabEntry): { ok: boolean; duplicate?: FlashcardItem } => {
      const parsed = splitGermanArtikel(vocab.word, vocab.lang);
      const duplicate = findDuplicateCard(stateRef.current.flashcards, vocab.word, vocab.lang, parsed.artikel);
      if (duplicate) {
        onToast(`Word already there in dictionary: "${duplicate.answer}"`, 'alert');
        return { ok: false, duplicate };
      }

      const now = new Date().toISOString();
      const card: FlashcardItem = {
        id: uid('fc'),
        prompt: vocab.meaning,
        answer: vocab.word,
        artikel: parsed.artikel,
        sentence: vocab.sentence,
        lang: vocab.lang,
        is_base: false,
        weak: true,
        review_count: 0,
        created_at: now,
        updated_at: now,
      };
      commitState((prev) => ({ ...prev, flashcards: [card, ...prev.flashcards] }));
      scheduleSync('fc_' + card.id, 'flashcards', 'id', card as unknown as Record<string, unknown>, true);
      onToast(`Added "${vocab.word}" to Flashcards`, 'success');
      return { ok: true };
    },
    [commitState, scheduleSync, onToast]
  );

  const deleteVocab = useCallback(
    (id: string) => {
      commitState((prev) => ({
        ...prev,
        vocabEntries: prev.vocabEntries.filter((v) => v.id !== id),
      }));
      scheduleDelete('vocab_entries', 'id', id);
    },
    [commitState, scheduleDelete]
  );

  // Flashcards CRUD + Quiz recording + Bulk import (Saved permanently)
  const upsertFlashcard = useCallback(
    (
      card: Omit<FlashcardItem, 'id' | 'created_at' | 'review_count' | 'weak'> & {
        id?: string;
        weak?: boolean;
      }
    ): { ok: boolean; duplicate?: FlashcardItem } => {
      const duplicate = findDuplicateCard(
        stateRef.current.flashcards,
        card.answer,
        card.lang,
        card.artikel,
        card.id
      );
      if (duplicate) {
        onToast(`Word already there in dictionary: "${duplicate.answer}"`, 'alert');
        return { ok: false, duplicate };
      }

      const now = new Date().toISOString();
      const existing = card.id
        ? stateRef.current.flashcards.find((c) => c.id === card.id)
        : undefined;
      const saved: FlashcardItem = existing
        ? {
            ...existing,
            prompt: card.prompt,
            answer: card.answer,
            artikel: card.artikel,
            sentence: card.sentence,
            lang: card.lang,
            pos: card.pos ?? existing.pos ?? '',
            plural_form: card.plural_form ?? existing.plural_form ?? '',
            level: card.level ?? existing.level ?? '',
            weak: card.weak ?? existing.weak,
            updated_at: now,
          }
        : {
            id: uid('fc'),
            prompt: card.prompt,
            answer: card.answer,
            artikel: card.artikel,
            sentence: card.sentence,
            lang: card.lang,
            pos: card.pos || '',
            plural_form: card.plural_form || '',
            level: card.level || 'Custom',
            is_base: false,
            weak: card.weak ?? true,
            review_count: 0,
            created_at: now,
            updated_at: now,
          };

      commitState((prev) => ({
        ...prev,
        flashcards: existing
          ? prev.flashcards.map((c) => (c.id === saved.id ? saved : c))
          : [saved, ...prev.flashcards],
      }));
      scheduleSync('fc_' + saved.id, 'flashcards', 'id', saved as unknown as Record<string, unknown>, true);
      onToast(existing ? 'Flashcard updated' : 'Flashcard added', 'success');
      return { ok: true };
    },
    [commitState, scheduleSync, onToast]
  );

  const deleteFlashcard = useCallback(
    (id: string) => {
      commitState((prev) => ({
        ...prev,
        flashcards: prev.flashcards.filter((c) => c.id !== id),
      }));
      scheduleDelete('flashcards', 'id', id);
    },
    [commitState, scheduleDelete]
  );

  const recordFlashcardResult = useCallback(
    (id: string, isCorrect: boolean) => {
      const prev = stateRef.current;
      const target = prev.flashcards.find((c) => c.id === id);
      if (!target) return;
      const now = new Date().toISOString();
      const weeklyCooldownMs = 7 * 24 * 60 * 60 * 1000;
      const updated: FlashcardItem = {
        ...target,
        weak: !isCorrect,
        review_count: (target.review_count || 0) + 1,
        last_reviewed_at: now,
        next_review_at: isCorrect ? new Date(Date.now() + weeklyCooldownMs).toISOString() : null,
        updated_at: now,
      };
      const curJ = prev.journals[studyDateKey] || createEmptyJournal(studyDateKey);
      const nextJ: DailyJournalLog = {
        ...curJ,
        flashcards_reviewed: curJ.flashcards_reviewed + 1,
        flashcards_correct: curJ.flashcards_correct + (isCorrect ? 1 : 0),
        updated_at: now,
      };

      commitState((p) => ({
        ...p,
        flashcards: p.flashcards.map((c) => (c.id === id ? updated : c)),
        journals: { ...p.journals, [studyDateKey]: nextJ },
      }));
      scheduleSync('fc_' + id, 'flashcards', 'id', updated as unknown as Record<string, unknown>, true);
      scheduleSync(
        'journal_' + studyDateKey,
        'daily_journals',
        'log_date',
        nextJ as unknown as Record<string, unknown>,
        true
      );
    },
    [studyDateKey, commitState, scheduleSync]
  );

  const bulkImportFlashcards = useCallback(
    (
      cards: Array<Omit<FlashcardItem, 'id' | 'created_at' | 'review_count'>>
    ): { added: number; skipped: number } => {
      const now = new Date().toISOString();
      const created: FlashcardItem[] = [];
      let skipped = 0;
      const workingPool = [...stateRef.current.flashcards];

      for (const c of cards) {
        const dup = findDuplicateCard(workingPool, c.answer, c.lang, c.artikel);
        if (dup) {
          skipped++;
          continue;
        }
        const item: FlashcardItem = {
          ...c,
          id: uid('fc'),
          is_base: false,
          level: c.level || 'Custom',
          review_count: 0,
          created_at: now,
          updated_at: now,
        };
        created.push(item);
        workingPool.push(item);
      }

      if (created.length > 0) {
        commitState((prev) => ({
          ...prev,
          flashcards: [...created, ...prev.flashcards],
        }));
        created.forEach((c) => {
          scheduleSync('fc_' + c.id, 'flashcards', 'id', c as unknown as Record<string, unknown>, true);
        });
      }

      if (created.length > 0 && skipped > 0) {
        onToast(`Imported ${created.length} new card(s) · Skipped ${skipped} already in dictionary`, 'success');
      } else if (created.length > 0) {
        onToast(`Imported ${created.length} flashcard(s)`, 'success');
      } else if (skipped > 0) {
        onToast(`All ${skipped} word(s) are already in the dictionary — nothing added`, 'alert');
      }
      return { added: created.length, skipped };
    },
    [commitState, scheduleSync, onToast]
  );

  // Writing Drafts CRUD (Saved permanently)
  const upsertDraft = useCallback(
    (draft: Omit<WritingDraft, 'id' | 'created_at' | 'updated_at'> & { id?: string }): WritingDraft => {
      const now = new Date().toISOString();
      const existing = draft.id
        ? stateRef.current.drafts.find((d) => d.id === draft.id)
        : undefined;
      const saved: WritingDraft = existing
        ? { ...existing, ...draft, updated_at: now }
        : { ...draft, id: uid('draft'), created_at: now, updated_at: now };

      commitState((prev) => ({
        ...prev,
        drafts: existing
          ? prev.drafts.map((d) => (d.id === saved.id ? saved : d))
          : [saved, ...prev.drafts],
      }));
      scheduleSync(
        'draft_' + saved.id,
        'writing_drafts',
        'id',
        saved as unknown as Record<string, unknown>,
        !existing
      );
      return saved;
    },
    [commitState, scheduleSync]
  );

  const deleteDraft = useCallback(
    (id: string) => {
      commitState((prev) => ({
        ...prev,
        drafts: prev.drafts.filter((d) => d.id !== id),
      }));
      scheduleDelete('writing_drafts', 'id', id);
    },
    [commitState, scheduleDelete]
  );

  // Mock Sessions (Saved permanently)
  const logMockSession = useCallback(
    (examType: 'ielts' | 'goethe', sectionName: string, durationMins: number) => {
      const prev = stateRef.current;
      const now = new Date().toISOString();
      const session: MockSession = {
        id: uid('mock'),
        exam_type: examType,
        section_name: sectionName,
        duration_mins: durationMins,
        completed_at: now,
      };
      const curJ = prev.journals[studyDateKey] || createEmptyJournal(studyDateKey);
      const lower = sectionName.toLowerCase();
      const skillField: keyof DailyJournalLog =
        lower.includes('listen') || lower.includes('hör')
          ? 'listening_mins'
          : lower.includes('read') || lower.includes('les')
            ? 'reading_mins'
            : lower.includes('writ') || lower.includes('schreib')
              ? 'writing_mins'
              : 'speaking_mins';

      const nextJ: DailyJournalLog = {
        ...curJ,
        mocks_completed: curJ.mocks_completed + 1,
        [skillField]: (curJ[skillField] as number) + durationMins,
        updated_at: now,
      };
      const nextSettings = checkAndAdvanceStreak(nextJ, prev.settings);

      commitState((p) => ({
        ...p,
        settings: nextSettings,
        mockSessions: [session, ...p.mockSessions],
        journals: { ...p.journals, [studyDateKey]: nextJ },
      }));
      if (nextSettings !== prev.settings) syncSettings(nextSettings);
      scheduleSync('mock_' + session.id, 'mock_sessions', 'id', session as unknown as Record<string, unknown>, true);
      scheduleSync(
        'journal_' + studyDateKey,
        'daily_journals',
        'log_date',
        nextJ as unknown as Record<string, unknown>,
        true
      );
      onToast(`Logged ${sectionName} (${durationMins}m) to Activity Log!`, 'success');
    },
    [studyDateKey, checkAndAdvanceStreak, commitState, syncSettings, scheduleSync, onToast]
  );

  return {
    state,
    studyDateKey,
    todayJournal,
    dailyPct,
    syncing,
    queuedCount,
    isOnline,
    realtimeStatus,
    lastSyncedAt,
    syncNow: () => syncNow({ force: true, showToastOnPush: true }),
    setTheme,
    setMode,
    setIdleLockMinutes,
    cycleWidgetSize,
    moveWidgetOrder,
    syncRemoteOSBundle,
    advanceStreakIfEligible,
    saveExam,
    deleteExam,
    upsertTodo,
    toggleTodo,
    deleteTodo,
    clearDoneTodos,
    upsertReminder,
    snoozeReminder,
    markReminderTriggered,
    deleteReminder,
    addSkillMinutes,
    updateSkillGoals,
    updateJournalField,
    manualNightWrapUp,
    upsertVocab,
    pushVocabToFlashcard,
    deleteVocab,
    upsertFlashcard,
    deleteFlashcard,
    recordFlashcardResult,
    bulkImportFlashcards,
    upsertDraft,
    deleteDraft,
    logMockSession,
    setMood: (mood: MoodType) => updateJournalField({ mood }),
  };
}

function splitGermanArtikel(word: string, lang: 'en' | 'de'): { artikel: string; base: string } {
  if (lang !== 'de') return { artikel: '', base: word.trim() };
  const m = word.trim().match(/^(der|die|das)\s+(.+)$/i);
  if (m) return { artikel: m[1].toLowerCase(), base: m[2].trim() };
  return { artikel: '', base: word.trim() };
}
