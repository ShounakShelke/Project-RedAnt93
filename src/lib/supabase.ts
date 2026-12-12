import { createClient, type SupabaseClient } from '@supabase/supabase-js';
import type {
  AppSettings,
  DailyJournalLog,
  ExamItem,
  FlashcardItem,
  MockSession,
  RedAntState,
  ReminderItem,
  TodoItem,
  VerifyAccessResult,
  VocabEntry,
  WritingDraft,
} from '../types';

const supabaseUrl = (import.meta.env.VITE_SUPABASE_URL as string | undefined)?.trim() || '';
const supabaseAnonKey = (import.meta.env.VITE_SUPABASE_ANON_KEY as string | undefined)?.trim() || '';

export const isSupabaseConfigured = Boolean(
  supabaseUrl &&
    supabaseAnonKey &&
    !supabaseUrl.includes('your-project-id') &&
    !supabaseAnonKey.includes('your-supabase-anon-key')
);

export const supabase: SupabaseClient | null = isSupabaseConfigured
  ? createClient(supabaseUrl, supabaseAnonKey, {
      auth: { persistSession: false, autoRefreshToken: false },
    })
  : null;

// SHA-256 digest of access key for zero-plaintext offline prototype fallback
const FALLBACK_KEY_SHA256 = 'd56d84e81640abc87beee7838fab3765d4ea95264d4e958500172826e255d571';
const LOCAL_SEC_LOG_KEY = 'redant93_local_sec_logs_v1';
const SYNC_QUEUE_KEY = 'redant93_sync_queue_v1';

interface LocalSecLog {
  attemptedAt: number;
  success: boolean;
  acknowledged: boolean;
}

async function sha256Hex(value: string): Promise<string> {
  const bytes = new TextEncoder().encode(value);
  const digest = await crypto.subtle.digest('SHA-256', bytes);
  return Array.from(new Uint8Array(digest))
    .map((b) => b.toString(16).padStart(2, '0'))
    .join('');
}

export async function verifyAccessKey(inputKey: string): Promise<VerifyAccessResult> {
  if (supabase) {
    try {
      const { data, error } = await supabase.rpc('verify_access', {
        input_key: inputKey,
        ua: typeof navigator !== 'undefined' ? navigator.userAgent : '',
      });
      if (!error && data) {
        return { ...(data as VerifyAccessResult), mode: 'supabase' };
      }
    } catch {
      // Fall through to offline verification if network is unavailable
    }
  }

  // Local prototype fallback with identical 5-attempt exponential lockout (1m -> 2m -> 4m -> 8m -> 30m)
  const now = Date.now();
  const oneHourAgo = now - 3600_000;
  let logs: LocalSecLog[] = [];
  try {
    logs = JSON.parse(localStorage.getItem(LOCAL_SEC_LOG_KEY) || '[]');
  } catch {
    logs = [];
  }

  const recentFails = logs.filter((l) => !l.success && l.attemptedAt > oneHourAgo);
  const lastFail = recentFails.length ? recentFails[recentFails.length - 1].attemptedAt : 0;

  if (recentFails.length >= 5 && lastFail) {
    const cooldownMins = Math.min(30, Math.pow(2, recentFails.length - 5));
    const unlockAt = lastFail + cooldownMins * 60_000;
    if (unlockAt > now) {
      return {
        ok: false,
        locked: true,
        cooldown_mins: cooldownMins,
        remaining_secs: Math.max(1, Math.ceil((unlockAt - now) / 1000)),
        attempts: recentFails.length,
        mode: 'local',
      };
    }
  }

  const hash = await sha256Hex(inputKey);
  if (hash === FALLBACK_KEY_SHA256) {
    const unack = logs.filter((l) => !l.success && !l.acknowledged);
    const updated = logs.map((l) => (!l.success && !l.acknowledged ? { ...l, acknowledged: true } : l));
    updated.push({ attemptedAt: now, success: true, acknowledged: true });
    localStorage.setItem(LOCAL_SEC_LOG_KEY, JSON.stringify(updated.slice(-100)));
    return {
      ok: true,
      locked: false,
      failed_alerts: unack.length,
      failed_timestamps: unack.map((u) => new Date(u.attemptedAt).toISOString()).reverse(),
      mode: 'local',
    };
  }

  logs.push({ attemptedAt: now, success: false, acknowledged: false });
  localStorage.setItem(LOCAL_SEC_LOG_KEY, JSON.stringify(logs.slice(-100)));
  return {
    ok: false,
    locked: false,
    attempts: recentFails.length + 1,
    mode: 'local',
  };
}

export interface SyncOp {
  id: string;
  table: string;
  action: 'upsert' | 'delete';
  keyCol: string;
  payload: Record<string, unknown>;
  createdAt: number;
}

export function getQueuedSyncCount(): number {
  try {
    const q: SyncOp[] = JSON.parse(localStorage.getItem(SYNC_QUEUE_KEY) || '[]');
    return q.length;
  } catch {
    return 0;
  }
}

export function enqueueSync(op: Omit<SyncOp, 'id' | 'createdAt'>): void {
  if (!supabase) return;
  try {
    const q: SyncOp[] = JSON.parse(localStorage.getItem(SYNC_QUEUE_KEY) || '[]');
    const filtered = q.filter(
      (item) => !(item.table === op.table && String(item.payload[item.keyCol]) === String(op.payload[op.keyCol]))
    );
    filtered.push({
      ...op,
      id: `${Date.now()}_${Math.random().toString(36).slice(2, 7)}`,
      createdAt: Date.now(),
    });
    localStorage.setItem(SYNC_QUEUE_KEY, JSON.stringify(filtered));
  } catch {
    // Ignore storage quota errors
  }
}

export async function flushSyncQueue(): Promise<{ synced: number; remaining: number }> {
  if (!supabase || (typeof navigator !== 'undefined' && !navigator.onLine)) {
    return { synced: 0, remaining: getQueuedSyncCount() };
  }

  let queue: SyncOp[] = [];
  try {
    queue = JSON.parse(localStorage.getItem(SYNC_QUEUE_KEY) || '[]');
  } catch {
    queue = [];
  }

  if (!queue.length) return { synced: 0, remaining: 0 };

  const failed: SyncOp[] = [];
  let synced = 0;

  for (const op of queue) {
    try {
      if (op.action === 'upsert') {
        const { error } = await supabase.from(op.table).upsert(op.payload, { onConflict: op.keyCol });
        if (error) throw error;
      } else {
        const { error } = await supabase.from(op.table).delete().eq(op.keyCol, op.payload[op.keyCol]);
        if (error) throw error;
      }
      synced++;
    } catch {
      failed.push(op);
    }
  }

  localStorage.setItem(SYNC_QUEUE_KEY, JSON.stringify(failed));
  return { synced, remaining: failed.length };
}

export async function pushOperation(op: Omit<SyncOp, 'id' | 'createdAt'>): Promise<boolean> {
  if (!supabase) return false;
  if (typeof navigator !== 'undefined' && !navigator.onLine) {
    enqueueSync(op);
    return false;
  }
  try {
    if (op.action === 'upsert') {
      const { error } = await supabase.from(op.table).upsert(op.payload, { onConflict: op.keyCol });
      if (error) throw error;
    } else {
      const { error } = await supabase.from(op.table).delete().eq(op.keyCol, op.payload[op.keyCol]);
      if (error) throw error;
    }
    return true;
  } catch {
    enqueueSync(op);
    return false;
  }
}

export async function pruneRemoteTodos(): Promise<void> {
  if (!supabase) return;
  try {
    await supabase.rpc('prune_old_todos');
  } catch {
    // Ignore if offline or function missing
  }
}

export async function fetchRemoteState(fallback: RedAntState): Promise<Partial<RedAntState> | null> {
  if (!supabase) return null;
  try {
    await pruneRemoteTodos();
    await flushSyncQueue();

    const [examsRes, todosRes, remRes, vocabRes, fcRes, journalRes, draftsRes, mocksRes, settingsRes] =
      await Promise.all([
        supabase.from('exams').select('*').order('sort_order', { ascending: true }),
        supabase.from('todos').select('*').order('created_at', { ascending: false }),
        supabase.from('reminders').select('*').order('remind_time', { ascending: true }),
        supabase.from('vocab_entries').select('*').order('created_at', { ascending: false }),
        supabase.from('flashcards').select('*').order('created_at', { ascending: false }),
        supabase.from('daily_journals').select('*').order('log_date', { ascending: false }).limit(60),
        supabase.from('writing_drafts').select('*').order('updated_at', { ascending: false }),
        supabase.from('mock_sessions').select('*').order('completed_at', { ascending: false }).limit(100),
        supabase.from('app_settings').select('*').eq('id', 1).maybeSingle(),
      ]);

    const result: Partial<RedAntState> = {};

    if (!examsRes.error && examsRes.data && examsRes.data.length > 0) {
      result.exams = examsRes.data as ExamItem[];
    }
    if (!todosRes.error && todosRes.data) {
      result.todos = todosRes.data as TodoItem[];
    }
    if (!remRes.error && remRes.data) {
      result.reminders = remRes.data as ReminderItem[];
    }
    if (!vocabRes.error && vocabRes.data) {
      result.vocabEntries = vocabRes.data as VocabEntry[];
    }
    if (!fcRes.error && fcRes.data) {
      result.flashcards = fcRes.data as FlashcardItem[];
    }
    if (!journalRes.error && journalRes.data) {
      const map: Record<string, DailyJournalLog> = {};
      for (const row of journalRes.data as DailyJournalLog[]) {
        map[row.log_date] = row;
      }
      result.journals = map;
    }
    if (!draftsRes.error && draftsRes.data) {
      result.drafts = draftsRes.data as WritingDraft[];
    }
    if (!mocksRes.error && mocksRes.data) {
      result.mockSessions = mocksRes.data as MockSession[];
    }
    if (!settingsRes.error && settingsRes.data) {
      const s = settingsRes.data;
      const mergedSettings: AppSettings = {
        ...fallback.settings,
        theme: s.theme === 'light' ? 'light' : 'dark',
        mode: s.mode || fallback.settings.mode,
        skillGoals: {
          reading: Number(s.reading_goal) || fallback.settings.skillGoals.reading,
          writing: Number(s.writing_goal) || fallback.settings.skillGoals.writing,
          listening: Number(s.listening_goal) || fallback.settings.skillGoals.listening,
          speaking: Number(s.speaking_goal) || fallback.settings.skillGoals.speaking,
        },
        streakCount: Number(s.streak_count) || 0,
        lastStreakDate: s.last_streak_date || '',
        widgetLayout: Array.isArray(s.widget_layout) && s.widget_layout.length
          ? s.widget_layout
          : fallback.settings.widgetLayout,
      };
      result.settings = mergedSettings;
    }

    return result;
  } catch {
    return null;
  }
}
