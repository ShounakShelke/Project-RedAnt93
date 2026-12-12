import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  fetchRemoteState,
  flushSyncQueue,
  getQueuedSyncCount,
  isSupabaseConfigured,
  pushOperation,
} from '../lib/supabase';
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
  { id: 'skills', column: 'right', size: '2x2', order: 0 },
  { id: 'journal', column: 'right', size: '2x1', order: 1 },
  { id: 'vocab', column: 'right', size: '2x2', order: 2 },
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

function loadInitialState(): RedAntState {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return DEFAULT_STATE;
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
      reminders: Array.isArray(parsed.reminders) ? parsed.reminders : [],
      vocabEntries: Array.isArray(parsed.vocabEntries) ? parsed.vocabEntries : [],
      flashcards: Array.isArray(parsed.flashcards) ? parsed.flashcards : [],
      journals: parsed.journals || {},
      drafts: Array.isArray(parsed.drafts) ? parsed.drafts : [],
      mockSessions: Array.isArray(parsed.mockSessions) ? parsed.mockSessions : [],
    };
    return merged;
  } catch {
    return DEFAULT_STATE;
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

export function useRedAntStore(onToast: (msg: string, tone?: 'default' | 'alert' | 'success') => void) {
  const [state, setState] = useState<RedAntState>(loadInitialState);
  const [syncing, setSyncing] = useState(false);
  const [queuedCount, setQueuedCount] = useState(getQueuedSyncCount);
  const [isOnline, setIsOnline] = useState(
    typeof navigator !== 'undefined' ? navigator.onLine : true
  );
  const debounceTimers = useRef<Record<string, ReturnType<typeof setTimeout>>>({});

  const studyDateKey = getStudyDateKey();
  const todayJournal = useMemo(
    () => state.journals[studyDateKey] || createEmptyJournal(studyDateKey),
    [state.journals, studyDateKey]
  );

  const dailyPct = useMemo(
    () => calculateDailyPct(todayJournal, state.settings.skillGoals),
    [todayJournal, state.settings.skillGoals]
  );

  // Persist locally on every state update
  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
    } catch {
      // Ignore storage quota errors
    }
  }, [state]);

  // Apply theme & mode to DOM
  useEffect(() => {
    const isDark = state.settings.theme === 'dark';
    document.documentElement.classList.toggle('dark', isDark);
    document.body.setAttribute('data-mode', state.settings.mode);
    const meta = document.querySelector('meta[name="theme-color"]');
    if (meta) meta.setAttribute('content', isDark ? '#000000' : '#f6f7f9');
  }, [state.settings.theme, state.settings.mode]);

  // Hydrate from Supabase on mount and listen to online/offline events
  useEffect(() => {
    let active = true;
    const syncRemote = async () => {
      if (!isSupabaseConfigured) return;
      setSyncing(true);
      const remote = await fetchRemoteState(state);
      if (active && remote) {
        setState((prev) => ({
          ...prev,
          ...remote,
          todos: (remote.todos ?? prev.todos).filter((t) => !isOlderThanFourDays(t.created_at)),
        }));
      }
      if (active) {
        setQueuedCount(getQueuedSyncCount());
        setSyncing(false);
      }
    };

    syncRemote();

    const handleOnline = async () => {
      setIsOnline(true);
      if (isSupabaseConfigured) {
        const res = await flushSyncQueue();
        setQueuedCount(res.remaining);
        if (res.synced > 0) onToast(`Synced ${res.synced} offline change(s)`, 'success');
      }
    };
    const handleOffline = () => setIsOnline(false);

    window.addEventListener('online', handleOnline);
    window.addEventListener('offline', handleOffline);
    return () => {
      active = false;
      window.removeEventListener('online', handleOnline);
      window.removeEventListener('offline', handleOffline);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const scheduleSync = useCallback(
    (key: string, table: string, keyCol: string, payload: Record<string, unknown>, immediate = false) => {
      if (!isSupabaseConfigured) return;
      if (debounceTimers.current[key]) clearTimeout(debounceTimers.current[key]);
      const exec = async () => {
        await pushOperation({ table, action: 'upsert', keyCol, payload });
        setQueuedCount(getQueuedSyncCount());
      };
      if (immediate) {
        void exec();
      } else {
        debounceTimers.current[key] = setTimeout(exec, 650);
      }
    },
    []
  );

  const scheduleDelete = useCallback((table: string, keyCol: string, id: string) => {
    if (!isSupabaseConfigured) return;
    void pushOperation({ table, action: 'delete', keyCol, payload: { [keyCol]: id } }).then(() => {
      setQueuedCount(getQueuedSyncCount());
    });
  }, []);

  const syncSettings = useCallback(
    (nextSettings: RedAntState['settings']) => {
      scheduleSync(
        'app_settings',
        'app_settings',
        'id',
        {
          id: 1,
          theme: nextSettings.theme,
          mode: nextSettings.mode,
          reading_goal: nextSettings.skillGoals.reading,
          writing_goal: nextSettings.skillGoals.writing,
          listening_goal: nextSettings.skillGoals.listening,
          speaking_goal: nextSettings.skillGoals.speaking,
          streak_count: nextSettings.streakCount,
          last_streak_date: nextSettings.lastStreakDate,
          widget_layout: nextSettings.widgetLayout,
          updated_at: new Date().toISOString(),
        },
        false
      );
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
        };
        onToast(`🔥 Streak incremented to ${nextCount}d!`, 'success');
        return updated;
      }
      return settings;
    },
    [onToast]
  );

  // Settings actions
  const setTheme = useCallback(
    (theme: Theme) => {
      setState((prev) => {
        const nextSettings = { ...prev.settings, theme };
        syncSettings(nextSettings);
        return { ...prev, settings: nextSettings };
      });
    },
    [syncSettings]
  );

  const setMode = useCallback(
    (mode: LangMode) => {
      setState((prev) => {
        const nextSettings = { ...prev.settings, mode };
        syncSettings(nextSettings);
        return { ...prev, settings: nextSettings };
      });
    },
    [syncSettings]
  );

  const setIdleLockMinutes = useCallback(
    (mins: number) => {
      setState((prev) => {
        const nextSettings = { ...prev.settings, idleLockMinutes: mins };
        syncSettings(nextSettings);
        return { ...prev, settings: nextSettings };
      });
    },
    [syncSettings]
  );

  const updateWidgetLayout = useCallback(
    (updater: (layout: WidgetConfig[]) => WidgetConfig[]) => {
      setState((prev) => {
        const nextSettings = {
          ...prev.settings,
          widgetLayout: updater(prev.settings.widgetLayout),
        };
        syncSettings(nextSettings);
        return { ...prev, settings: nextSettings };
      });
    },
    [syncSettings]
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
      setState((prev) => ({
        ...prev,
        exams: prev.exams.map((e) => (e.id === exam.id ? exam : e)),
      }));
      scheduleSync('exam_' + exam.id, 'exams', 'id', { ...exam, updated_at: new Date().toISOString() }, true);
      onToast('Exam countdown updated', 'success');
    },
    [scheduleSync, onToast]
  );

  // Todos CRUD
  const upsertTodo = useCallback(
    (todo: Omit<TodoItem, 'id' | 'created_at' | 'done'> & { id?: string; done?: boolean }) => {
      const isEdit = Boolean(todo.id);
      let saved!: TodoItem;
      setState((prev) => {
        const existing = isEdit ? prev.todos.find((t) => t.id === todo.id) : undefined;
        saved = existing
          ? { ...existing, title: todo.title, link: todo.link, lang: todo.lang }
          : {
              id: uid('todo'),
              title: todo.title,
              link: todo.link,
              lang: todo.lang,
              done: false,
              created_at: new Date().toISOString(),
            };
        const todos = existing
          ? prev.todos.map((t) => (t.id === saved.id ? saved : t))
          : [saved, ...prev.todos];
        return { ...prev, todos };
      });
      if (saved) {
        scheduleSync('todo_' + saved.id, 'todos', 'id', { ...saved, updated_at: new Date().toISOString() }, true);
      }
      onToast(isEdit ? 'Task updated' : 'Task added');
    },
    [scheduleSync, onToast]
  );

  const toggleTodo = useCallback(
    (id: string) => {
      setState((prev) => {
        const target = prev.todos.find((t) => t.id === id);
        if (!target) return prev;
        const nextDone = !target.done;
        const updated = { ...target, done: nextDone };
        const todos = prev.todos.map((t) => (t.id === id ? updated : t));
        const curJ = prev.journals[studyDateKey] || createEmptyJournal(studyDateKey);
        const nextJ = {
          ...curJ,
          todos_completed: Math.max(0, curJ.todos_completed + (nextDone ? 1 : -1)),
        };
        scheduleSync('todo_' + id, 'todos', 'id', { ...updated, updated_at: new Date().toISOString() }, true);
        scheduleSync(
          'journal_' + studyDateKey,
          'daily_journals',
          'log_date',
          { ...nextJ, updated_at: new Date().toISOString() },
          false
        );
        return {
          ...prev,
          todos,
          journals: { ...prev.journals, [studyDateKey]: nextJ },
        };
      });
    },
    [scheduleSync, studyDateKey]
  );

  const deleteTodo = useCallback(
    (id: string) => {
      setState((prev) => ({
        ...prev,
        todos: prev.todos.filter((t) => t.id !== id),
      }));
      scheduleDelete('todos', 'id', id);
    },
    [scheduleDelete]
  );

  const clearDoneTodos = useCallback(() => {
    setState((prev) => {
      const doneIds = prev.todos.filter((t) => t.done).map((t) => t.id);
      doneIds.forEach((id) => scheduleDelete('todos', 'id', id));
      return { ...prev, todos: prev.todos.filter((t) => !t.done) };
    });
    onToast('Cleared completed tasks');
  }, [scheduleDelete, onToast]);

  // Reminders CRUD
  const upsertReminder = useCallback(
    (rem: { id?: string; remind_time: string; label: string }) => {
      let saved!: ReminderItem;
      setState((prev) => {
        const existing = rem.id ? prev.reminders.find((r) => r.id === rem.id) : undefined;
        saved = existing
          ? { ...existing, remind_time: rem.remind_time, label: rem.label, triggered_date: '' }
          : {
              id: uid('rem'),
              remind_time: rem.remind_time,
              label: rem.label,
              triggered_date: '',
              created_at: new Date().toISOString(),
            };
        const reminders = existing
          ? prev.reminders.map((r) => (r.id === saved.id ? saved : r))
          : [...prev.reminders, saved].sort((a, b) => a.remind_time.localeCompare(b.remind_time));
        return { ...prev, reminders };
      });
      if (saved) {
        scheduleSync('rem_' + saved.id, 'reminders', 'id', { ...saved, updated_at: new Date().toISOString() }, true);
      }
      onToast(rem.id ? 'Reminder updated' : 'Reminder set');
    },
    [scheduleSync, onToast]
  );

  const snoozeReminder = useCallback(
    (id: string, mins = 15) => {
      setState((prev) => {
        const target = prev.reminders.find((r) => r.id === id);
        if (!target) return prev;
        const [hh, mm] = target.remind_time.split(':').map(Number);
        const dt = new Date();
        dt.setHours(hh, mm + mins, 0, 0);
        const nextTime = `${String(dt.getHours()).padStart(2, '0')}:${String(dt.getMinutes()).padStart(2, '0')}`;
        const updated: ReminderItem = { ...target, remind_time: nextTime, triggered_date: '' };
        scheduleSync('rem_' + id, 'reminders', 'id', { ...updated, updated_at: new Date().toISOString() }, true);
        return {
          ...prev,
          reminders: prev.reminders
            .map((r) => (r.id === id ? updated : r))
            .sort((a, b) => a.remind_time.localeCompare(b.remind_time)),
        };
      });
      onToast(`Snoozed +${mins}m`);
    },
    [scheduleSync, onToast]
  );

  const markReminderTriggered = useCallback(
    (id: string, dateStr: string) => {
      setState((prev) => {
        const target = prev.reminders.find((r) => r.id === id);
        if (!target || target.triggered_date === dateStr) return prev;
        const updated = { ...target, triggered_date: dateStr };
        scheduleSync('rem_' + id, 'reminders', 'id', { ...updated, updated_at: new Date().toISOString() }, true);
        return {
          ...prev,
          reminders: prev.reminders.map((r) => (r.id === id ? updated : r)),
        };
      });
    },
    [scheduleSync]
  );

  const deleteReminder = useCallback(
    (id: string) => {
      setState((prev) => ({
        ...prev,
        reminders: prev.reminders.filter((r) => r.id !== id),
      }));
      scheduleDelete('reminders', 'id', id);
    },
    [scheduleDelete]
  );

  // 4-Skill Targets
  const addSkillMinutes = useCallback(
    (skill: keyof SkillGoals, delta: number) => {
      setState((prev) => {
        const curJ = prev.journals[studyDateKey] || createEmptyJournal(studyDateKey);
        const field = `${skill}_mins` as
          | 'reading_mins'
          | 'writing_mins'
          | 'listening_mins'
          | 'speaking_mins';
        const nextJ: DailyJournalLog = {
          ...curJ,
          [field]: Math.max(0, curJ[field] + delta),
        };
        const nextSettings = checkAndAdvanceStreak(nextJ, prev.settings);
        if (nextSettings !== prev.settings) syncSettings(nextSettings);
        scheduleSync(
          'journal_' + studyDateKey,
          'daily_journals',
          'log_date',
          { ...nextJ, updated_at: new Date().toISOString() },
          true
        );
        return {
          ...prev,
          settings: nextSettings,
          journals: { ...prev.journals, [studyDateKey]: nextJ },
        };
      });
      if (delta > 0) onToast(`+${delta}m logged to ${skill}`);
    },
    [studyDateKey, checkAndAdvanceStreak, syncSettings, scheduleSync, onToast]
  );

  const updateSkillGoals = useCallback(
    (skillGoals: SkillGoals) => {
      setState((prev) => {
        const curJ = prev.journals[studyDateKey] || createEmptyJournal(studyDateKey);
        let nextSettings = { ...prev.settings, skillGoals };
        nextSettings = checkAndAdvanceStreak(curJ, nextSettings);
        syncSettings(nextSettings);
        return { ...prev, settings: nextSettings };
      });
      onToast('Skill goals updated', 'success');
    },
    [studyDateKey, checkAndAdvanceStreak, syncSettings, onToast]
  );

  // Journal & Night Wrap-Up
  const updateJournalField = useCallback(
    (patch: Partial<Pick<DailyJournalLog, 'mood' | 'morning_note' | 'night_note'>>) => {
      setState((prev) => {
        const curJ = prev.journals[studyDateKey] || createEmptyJournal(studyDateKey);
        const nextJ: DailyJournalLog = { ...curJ, ...patch };
        scheduleSync(
          'journal_' + studyDateKey,
          'daily_journals',
          'log_date',
          { ...nextJ, updated_at: new Date().toISOString() },
          false
        );
        return {
          ...prev,
          journals: { ...prev.journals, [studyDateKey]: nextJ },
        };
      });
    },
    [studyDateKey, scheduleSync]
  );

  const manualNightWrapUp = useCallback(() => {
    setState((prev) => {
      const curJ = prev.journals[studyDateKey] || createEmptyJournal(studyDateKey);
      const nextJ: DailyJournalLog = { ...curJ, wrapped_up: true };
      const pct = calculateDailyPct(nextJ, prev.settings.skillGoals);
      const nextSettings = checkAndAdvanceStreak(nextJ, prev.settings);
      if (nextSettings !== prev.settings) syncSettings(nextSettings);
      scheduleSync(
        'journal_' + studyDateKey,
        'daily_journals',
        'log_date',
        { ...nextJ, updated_at: new Date().toISOString() },
        true
      );
      if (pct < 70) {
        onToast(`Day wrapped at ${pct}% (need >= 70% to increment streak)`, 'alert');
      } else {
        onToast(`Night Wrap-Up complete (${pct}%)!`, 'success');
      }
      return {
        ...prev,
        settings: nextSettings,
        journals: { ...prev.journals, [studyDateKey]: nextJ },
      };
    });
  }, [studyDateKey, checkAndAdvanceStreak, syncSettings, scheduleSync, onToast]);

  // Vocab CRUD + 1-click Send to Flashcards
  const upsertVocab = useCallback(
    (entry: Omit<VocabEntry, 'id' | 'created_at'> & { id?: string }, alsoFlashcard = false) => {
      let savedVocab!: VocabEntry;
      let savedCard: FlashcardItem | null = null;
      setState((prev) => {
        const existing = entry.id ? prev.vocabEntries.find((v) => v.id === entry.id) : undefined;
        savedVocab = existing
          ? {
              ...existing,
              word: entry.word,
              meaning: entry.meaning,
              sentence: entry.sentence,
              lang: entry.lang,
            }
          : {
              id: uid('voc'),
              word: entry.word,
              meaning: entry.meaning,
              sentence: entry.sentence,
              lang: entry.lang,
              created_at: new Date().toISOString(),
            };
        const vocabEntries = existing
          ? prev.vocabEntries.map((v) => (v.id === savedVocab.id ? savedVocab : v))
          : [savedVocab, ...prev.vocabEntries];

        let flashcards = prev.flashcards;
        if (alsoFlashcard) {
          const parsed = splitGermanArtikel(entry.word, entry.lang);
          savedCard = {
            id: uid('fc'),
            prompt: entry.meaning,
            answer: entry.word,
            artikel: parsed.artikel,
            sentence: entry.sentence,
            lang: entry.lang,
            weak: true,
            review_count: 0,
            created_at: new Date().toISOString(),
          };
          flashcards = [savedCard, ...prev.flashcards];
        }
        return { ...prev, vocabEntries, flashcards };
      });
      if (savedVocab) {
        scheduleSync('voc_' + savedVocab.id, 'vocab_entries', 'id', { ...savedVocab, updated_at: new Date().toISOString() }, true);
      }
      if (savedCard) {
        scheduleSync('fc_' + (savedCard as FlashcardItem).id, 'flashcards', 'id', { ...(savedCard as FlashcardItem), updated_at: new Date().toISOString() }, true);
      }
      onToast(alsoFlashcard ? 'Saved word & pushed to Flashcards!' : 'Vocab entry saved');
    },
    [scheduleSync, onToast]
  );

  const pushVocabToFlashcard = useCallback(
    (vocab: VocabEntry) => {
      const parsed = splitGermanArtikel(vocab.word, vocab.lang);
      const card: FlashcardItem = {
        id: uid('fc'),
        prompt: vocab.meaning,
        answer: vocab.word,
        artikel: parsed.artikel,
        sentence: vocab.sentence,
        lang: vocab.lang,
        weak: true,
        review_count: 0,
        created_at: new Date().toISOString(),
      };
      setState((prev) => ({ ...prev, flashcards: [card, ...prev.flashcards] }));
      scheduleSync('fc_' + card.id, 'flashcards', 'id', { ...card, updated_at: new Date().toISOString() }, true);
      onToast(`Added "${vocab.word}" to Flashcards`, 'success');
    },
    [scheduleSync, onToast]
  );

  const deleteVocab = useCallback(
    (id: string) => {
      setState((prev) => ({
        ...prev,
        vocabEntries: prev.vocabEntries.filter((v) => v.id !== id),
      }));
      scheduleDelete('vocab_entries', 'id', id);
    },
    [scheduleDelete]
  );

  // Flashcards CRUD + Quiz recording + Bulk import
  const upsertFlashcard = useCallback(
    (card: Omit<FlashcardItem, 'id' | 'created_at' | 'review_count' | 'weak'> & { id?: string; weak?: boolean }) => {
      let saved!: FlashcardItem;
      setState((prev) => {
        const existing = card.id ? prev.flashcards.find((c) => c.id === card.id) : undefined;
        saved = existing
          ? {
              ...existing,
              prompt: card.prompt,
              answer: card.answer,
              artikel: card.artikel,
              sentence: card.sentence,
              lang: card.lang,
              weak: card.weak ?? existing.weak,
            }
          : {
              id: uid('fc'),
              prompt: card.prompt,
              answer: card.answer,
              artikel: card.artikel,
              sentence: card.sentence,
              lang: card.lang,
              weak: card.weak ?? true,
              review_count: 0,
              created_at: new Date().toISOString(),
            };
        const flashcards = existing
          ? prev.flashcards.map((c) => (c.id === saved.id ? saved : c))
          : [saved, ...prev.flashcards];
        return { ...prev, flashcards };
      });
      if (saved) {
        scheduleSync('fc_' + saved.id, 'flashcards', 'id', { ...saved, updated_at: new Date().toISOString() }, true);
      }
      onToast(card.id ? 'Flashcard updated' : 'Flashcard added');
    },
    [scheduleSync, onToast]
  );

  const deleteFlashcard = useCallback(
    (id: string) => {
      setState((prev) => ({
        ...prev,
        flashcards: prev.flashcards.filter((c) => c.id !== id),
      }));
      scheduleDelete('flashcards', 'id', id);
    },
    [scheduleDelete]
  );

  const recordFlashcardResult = useCallback(
    (id: string, isCorrect: boolean) => {
      setState((prev) => {
        const target = prev.flashcards.find((c) => c.id === id);
        if (!target) return prev;
        const updated: FlashcardItem = {
          ...target,
          weak: !isCorrect,
          review_count: (target.review_count || 0) + 1,
          last_reviewed_at: new Date().toISOString(),
        };
        const curJ = prev.journals[studyDateKey] || createEmptyJournal(studyDateKey);
        const nextJ: DailyJournalLog = {
          ...curJ,
          flashcards_reviewed: curJ.flashcards_reviewed + 1,
          flashcards_correct: curJ.flashcards_correct + (isCorrect ? 1 : 0),
        };
        scheduleSync('fc_' + id, 'flashcards', 'id', { ...updated, updated_at: new Date().toISOString() }, true);
        scheduleSync(
          'journal_' + studyDateKey,
          'daily_journals',
          'log_date',
          { ...nextJ, updated_at: new Date().toISOString() },
          false
        );
        return {
          ...prev,
          flashcards: prev.flashcards.map((c) => (c.id === id ? updated : c)),
          journals: { ...prev.journals, [studyDateKey]: nextJ },
        };
      });
    },
    [studyDateKey, scheduleSync]
  );

  const bulkImportFlashcards = useCallback(
    (cards: Array<Omit<FlashcardItem, 'id' | 'created_at' | 'review_count'>>) => {
      const now = new Date().toISOString();
      const created: FlashcardItem[] = cards.map((c) => ({
        ...c,
        id: uid('fc'),
        review_count: 0,
        created_at: now,
      }));
      setState((prev) => ({
        ...prev,
        flashcards: [...created, ...prev.flashcards],
      }));
      created.forEach((c) => {
        scheduleSync('fc_' + c.id, 'flashcards', 'id', { ...c, updated_at: now }, true);
      });
      onToast(`Imported ${created.length} flashcard(s)`, 'success');
    },
    [scheduleSync, onToast]
  );

  // Writing Drafts CRUD
  const upsertDraft = useCallback(
    (draft: Omit<WritingDraft, 'id' | 'created_at' | 'updated_at'> & { id?: string }) => {
      const now = new Date().toISOString();
      let saved!: WritingDraft;
      setState((prev) => {
        const existing = draft.id ? prev.drafts.find((d) => d.id === draft.id) : undefined;
        saved = existing
          ? { ...existing, ...draft, updated_at: now }
          : { ...draft, id: uid('draft'), created_at: now, updated_at: now };
        const drafts = existing
          ? prev.drafts.map((d) => (d.id === saved.id ? saved : d))
          : [saved, ...prev.drafts];
        return { ...prev, drafts };
      });
      if (saved) {
        scheduleSync('draft_' + saved.id, 'writing_drafts', 'id', saved as unknown as Record<string, unknown>, false);
      }
      return saved;
    },
    [scheduleSync]
  );

  const deleteDraft = useCallback(
    (id: string) => {
      setState((prev) => ({
        ...prev,
        drafts: prev.drafts.filter((d) => d.id !== id),
      }));
      scheduleDelete('writing_drafts', 'id', id);
    },
    [scheduleDelete]
  );

  // Mock Sessions
  const logMockSession = useCallback(
    (examType: 'ielts' | 'goethe', sectionName: string, durationMins: number) => {
      const session: MockSession = {
        id: uid('mock'),
        exam_type: examType,
        section_name: sectionName,
        duration_mins: durationMins,
        completed_at: new Date().toISOString(),
      };
      setState((prev) => {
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
        };
        const nextSettings = checkAndAdvanceStreak(nextJ, prev.settings);
        if (nextSettings !== prev.settings) syncSettings(nextSettings);

        scheduleSync('mock_' + session.id, 'mock_sessions', 'id', session as unknown as Record<string, unknown>, true);
        scheduleSync(
          'journal_' + studyDateKey,
          'daily_journals',
          'log_date',
          { ...nextJ, updated_at: new Date().toISOString() },
          true
        );

        return {
          ...prev,
          settings: nextSettings,
          mockSessions: [session, ...prev.mockSessions],
          journals: { ...prev.journals, [studyDateKey]: nextJ },
        };
      });
      onToast(`Logged ${sectionName} (${durationMins}m) to Activity Log!`, 'success');
    },
    [studyDateKey, checkAndAdvanceStreak, syncSettings, scheduleSync, onToast]
  );

  return {
    state,
    studyDateKey,
    todayJournal,
    dailyPct,
    syncing,
    queuedCount,
    isOnline,
    setTheme,
    setMode,
    setIdleLockMinutes,
    cycleWidgetSize,
    moveWidgetOrder,
    saveExam,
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
