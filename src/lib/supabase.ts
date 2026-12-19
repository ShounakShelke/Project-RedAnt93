import {
  createClient,
  type RealtimeChannel,
  type RealtimePostgresChangesPayload,
  type SupabaseClient,
} from '@supabase/supabase-js';
import { isOlderThanFourDays } from './dateUtils';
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

const supabaseUrl =
  (import.meta.env.VITE_SUPABASE_URL as string | undefined)?.trim() ||
  'https://qkaqdautwirzgmtsmwgt.supabase.co';
const supabaseAnonKey =
  (import.meta.env.VITE_SUPABASE_ANON_KEY as string | undefined)?.trim() ||
  (import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY as string | undefined)?.trim() ||
  'sb_publishable_-uLRt3Xnc79lr-C1d659Kg__By92H2j';

export const isSupabaseConfigured = Boolean(
  supabaseUrl &&
    supabaseAnonKey &&
    !supabaseUrl.includes('your-project-id') &&
    !supabaseAnonKey.includes('your-supabase-anon-key')
);

export const supabase: SupabaseClient | null = isSupabaseConfigured
  ? createClient(supabaseUrl, supabaseAnonKey, {
      auth: { persistSession: false, autoRefreshToken: false },
      realtime: { params: { eventsPerSecond: 20 } },
    })
  : null;

// SHA-256 digest of access key for zero-plaintext offline prototype fallback
const FALLBACK_KEY_SHA256 = 'd56d84e81640abc87beee7838fab3765d4ea95264d4e958500172826e255d571';
const LOCAL_SEC_LOG_KEY = 'redant93_local_sec_logs_v1';
const SYNC_QUEUE_KEY = 'redant93_sync_queue_v1';
const KNOWN_REMOTE_IDS_KEY = 'redant93_known_remote_ids_v1';

export const REALTIME_TABLES = [
  'exams',
  'todos',
  'reminders',
  'vocab_entries',
  'flashcards',
  'daily_journals',
  'writing_drafts',
  'mock_sessions',
  'app_settings',
] as const;

export type RealtimeTableName = (typeof REALTIME_TABLES)[number];
export type RealtimeConnectionStatus = 'live' | 'connecting' | 'offline' | 'local';

interface LocalSecLog {
  attemptedAt: number;
  success: boolean;
  acknowledged: boolean;
}

type KnownRemoteMap = Partial<Record<RealtimeTableName, string[]>>;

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

function readKnownRemoteMap(): KnownRemoteMap {
  try {
    return JSON.parse(localStorage.getItem(KNOWN_REMOTE_IDS_KEY) || '{}') as KnownRemoteMap;
  } catch {
    return {};
  }
}

function writeKnownRemoteMap(map: KnownRemoteMap): void {
  try {
    localStorage.setItem(KNOWN_REMOTE_IDS_KEY, JSON.stringify(map));
  } catch {
    // Ignore storage quota errors
  }
}

/** Track IDs known to exist on Supabase so local-only additions upload and remote deletes stay deleted. */
export function markKnownRemoteId(table: RealtimeTableName, id: string, present: boolean): void {
  const map = readKnownRemoteMap();
  const next = new Set(map[table] || []);
  if (present) {
    next.add(id);
  } else {
    next.delete(id);
  }
  map[table] = Array.from(next);
  writeKnownRemoteMap(map);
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

async function executeSyncOp(op: Pick<SyncOp, 'table' | 'action' | 'keyCol' | 'payload'>): Promise<void> {
  if (!supabase) throw new Error('Supabase not configured');
  if (op.action === 'upsert') {
    const { error } = await supabase.from(op.table).upsert(op.payload, { onConflict: op.keyCol });
    if (error) throw error;
    markKnownRemoteId(op.table as RealtimeTableName, String(op.payload[op.keyCol]), true);
  } else {
    const keyVal = String(op.payload[op.keyCol]);
    const { error } = await supabase.from(op.table).delete().eq(op.keyCol, keyVal);
    if (error) throw error;
    markKnownRemoteId(op.table as RealtimeTableName, keyVal, false);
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
      await executeSyncOp(op);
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
    await executeSyncOp(op);
    return true;
  } catch {
    enqueueSync(op);
    return false;
  }
}

/** Auto-prune ONLY todos and reminders older than 4 days in Supabase. */
export async function pruneRemoteExpiredItems(): Promise<void> {
  if (!supabase) return;
  try {
    const { error } = await supabase.rpc('prune_expired_items');
    if (error) {
      await supabase.rpc('prune_old_todos');
    }
  } catch {
    // Ignore if offline or RPC is missing
  }
}

export function settingsToRow(settings: AppSettings): Record<string, unknown> {
  return {
    id: 1,
    theme: settings.theme,
    mode: settings.mode,
    reading_goal: settings.skillGoals.reading,
    writing_goal: settings.skillGoals.writing,
    listening_goal: settings.skillGoals.listening,
    speaking_goal: settings.skillGoals.speaking,
    streak_count: settings.streakCount,
    last_streak_date: settings.lastStreakDate,
    widget_layout: settings.widgetLayout,
    idle_lock_minutes: settings.idleLockMinutes,
    updated_at: settings.updated_at || new Date().toISOString(),
  };
}

export function rowToSettings(row: Record<string, unknown>, fallback: AppSettings): AppSettings {
  const layout = row.widget_layout;
  return {
    ...fallback,
    theme: row.theme === 'light' ? 'light' : 'dark',
    mode: (row.mode as AppSettings['mode']) || fallback.mode,
    skillGoals: {
      reading: Number(row.reading_goal) || fallback.skillGoals.reading,
      writing: Number(row.writing_goal) || fallback.skillGoals.writing,
      listening: Number(row.listening_goal) || fallback.skillGoals.listening,
      speaking: Number(row.speaking_goal) || fallback.skillGoals.speaking,
    },
    streakCount: Number(row.streak_count) || 0,
    lastStreakDate: typeof row.last_streak_date === 'string' ? row.last_streak_date : '',
    widgetLayout: Array.isArray(layout) && layout.length ? layout : fallback.widgetLayout,
    idleLockMinutes:
      typeof row.idle_lock_minutes === 'number'
        ? row.idle_lock_minutes
        : Number(row.idle_lock_minutes ?? fallback.idleLockMinutes) || 0,
    updated_at: typeof row.updated_at === 'string' ? row.updated_at : fallback.updated_at,
  };
}

function parseTs(iso?: string): number {
  if (!iso) return 0;
  const t = new Date(iso).getTime();
  return Number.isNaN(t) ? 0 : t;
}

interface MergeCollectionOptions<T> {
  table: RealtimeTableName;
  keyCol: string;
  localItems: T[];
  remoteItems: T[];
  knownIds: Set<string>;
  getKey: (item: T) => string;
  getTimestamp: (item: T) => number;
  shouldExpire?: (item: T) => boolean;
  shouldUploadMissing?: (item: T) => boolean;
  sortItems?: (a: T, b: T) => number;
}

function mergeCollection<T>(opts: MergeCollectionOptions<T>): {
  merged: T[];
  toUpload: T[];
  nextKnownIds: string[];
} {
  const remoteMap = new Map<string, T>();
  for (const r of opts.remoteItems) {
    if (opts.shouldExpire?.(r)) continue;
    remoteMap.set(opts.getKey(r), r);
  }

  const localMap = new Map<string, T>();
  for (const l of opts.localItems) {
    if (opts.shouldExpire?.(l)) continue;
    localMap.set(opts.getKey(l), l);
  }

  const mergedMap = new Map<string, T>();
  const toUpload: T[] = [];

  for (const [id, remoteItem] of remoteMap.entries()) {
    const localItem = localMap.get(id);
    if (!localItem) {
      mergedMap.set(id, remoteItem);
      continue;
    }
    const localTs = opts.getTimestamp(localItem);
    const remoteTs = opts.getTimestamp(remoteItem);
    if (localTs > remoteTs) {
      mergedMap.set(id, localItem);
      toUpload.push(localItem);
    } else {
      mergedMap.set(id, remoteItem);
    }
  }

  for (const [id, localItem] of localMap.entries()) {
    if (remoteMap.has(id)) continue;
    // Upload items created locally before Supabase connected or while offline; drop items deleted remotely.
    const canUpload = !opts.knownIds.has(id) && (opts.shouldUploadMissing ? opts.shouldUploadMissing(localItem) : true);
    if (canUpload) {
      mergedMap.set(id, localItem);
      toUpload.push(localItem);
    }
  }

  const merged = Array.from(mergedMap.values());
  if (opts.sortItems) merged.sort(opts.sortItems);
  return {
    merged,
    toUpload,
    nextKnownIds: merged.map(opts.getKey),
  };
}

async function fetchAllFlashcards(): Promise<{ data: FlashcardItem[] | null; error: unknown }> {
  if (!supabase) return { data: null, error: null };
  const pageSize = 1000;
  const all: FlashcardItem[] = [];
  for (let from = 0; ; from += pageSize) {
    const { data, error } = await supabase
      .from('flashcards')
      .select('*')
      .order('created_at', { ascending: false })
      .order('id', { ascending: true })
      .range(from, from + pageSize - 1);
    if (error) return { data: null, error };
    if (!data || data.length === 0) break;
    all.push(...(data as FlashcardItem[]));
    if (data.length < pageSize) break;
  }
  return { data: all, error: null };
}

/**
 * Performs a two-way merge between local state and Supabase:
 * - Prunes expired todos and reminders (> 4 days) while preserving flashcards & all history.
 * - Pushes local-only additions (such as items added before Supabase was linked) up to Supabase.
 * - Pulls remote updates and removes items deleted on other devices.
 */
export async function syncAndMergeState(
  localState: RedAntState
): Promise<{ state: RedAntState; pushedCount: number } | null> {
  if (!supabase || (typeof navigator !== 'undefined' && !navigator.onLine)) return null;

  try {
    await pruneRemoteExpiredItems();
    await flushSyncQueue();

    const [examsRes, todosRes, remRes, vocabRes, journalRes, draftsRes, mocksRes, settingsRes] =
      await Promise.all([
        supabase.from('exams').select('*').order('sort_order', { ascending: true }),
        supabase.from('todos').select('*').order('created_at', { ascending: false }),
        supabase.from('reminders').select('*').order('remind_time', { ascending: true }),
        supabase.from('vocab_entries').select('*').order('created_at', { ascending: false }),
        supabase.from('daily_journals').select('*').order('log_date', { ascending: false }).limit(3650),
        supabase.from('writing_drafts').select('*').order('updated_at', { ascending: false }),
        supabase.from('mock_sessions').select('*').order('completed_at', { ascending: false }).limit(3650),
        supabase.from('app_settings').select('*').eq('id', 1).maybeSingle(),
      ]);

    // Fetch large flashcards collection separately with safe error guard so it never blocks core sync
    const fcRes = await fetchAllFlashcards().catch(() => ({ data: null, error: true }));

    const known = readKnownRemoteMap();
    const nextKnown: KnownRemoteMap = { ...known };
    const uploadOps: Array<Omit<SyncOp, 'id' | 'createdAt'>> = [];

    const examsMerge = mergeCollection<ExamItem>({
      table: 'exams',
      keyCol: 'id',
      localItems: localState.exams,
      remoteItems: !examsRes.error && examsRes.data ? (examsRes.data as ExamItem[]) : [],
      knownIds: new Set(known.exams || []),
      getKey: (e) => e.id,
      getTimestamp: (e) => parseTs(e.updated_at),
      shouldUploadMissing: (e) => Boolean(e.exam_date),
      sortItems: (a, b) => a.sort_order - b.sort_order,
    });
    nextKnown.exams = examsMerge.nextKnownIds;
    examsMerge.toUpload.forEach((e) =>
      uploadOps.push({
        table: 'exams',
        action: 'upsert',
        keyCol: 'id',
        payload: { ...e, updated_at: e.updated_at || new Date().toISOString() },
      })
    );

    const todosMerge = mergeCollection<TodoItem>({
      table: 'todos',
      keyCol: 'id',
      localItems: localState.todos,
      remoteItems: !todosRes.error && todosRes.data ? (todosRes.data as TodoItem[]) : [],
      knownIds: new Set(known.todos || []),
      getKey: (t) => t.id,
      getTimestamp: (t) => parseTs(t.updated_at || t.created_at),
      shouldExpire: (t) => isOlderThanFourDays(t.created_at),
      sortItems: (a, b) => parseTs(b.created_at) - parseTs(a.created_at),
    });
    nextKnown.todos = todosMerge.nextKnownIds;
    todosMerge.toUpload.forEach((t) =>
      uploadOps.push({
        table: 'todos',
        action: 'upsert',
        keyCol: 'id',
        payload: { ...t, updated_at: t.updated_at || t.created_at || new Date().toISOString() },
      })
    );

    const remindersMerge = mergeCollection<ReminderItem>({
      table: 'reminders',
      keyCol: 'id',
      localItems: localState.reminders,
      remoteItems: !remRes.error && remRes.data ? (remRes.data as ReminderItem[]) : [],
      knownIds: new Set(known.reminders || []),
      getKey: (r) => r.id,
      getTimestamp: (r) => parseTs(r.updated_at || r.created_at),
      shouldExpire: (r) => isOlderThanFourDays(r.created_at),
      sortItems: (a, b) => a.remind_time.localeCompare(b.remind_time),
    });
    nextKnown.reminders = remindersMerge.nextKnownIds;
    remindersMerge.toUpload.forEach((r) =>
      uploadOps.push({
        table: 'reminders',
        action: 'upsert',
        keyCol: 'id',
        payload: { ...r, updated_at: r.updated_at || r.created_at || new Date().toISOString() },
      })
    );

    const vocabMerge = mergeCollection<VocabEntry>({
      table: 'vocab_entries',
      keyCol: 'id',
      localItems: localState.vocabEntries,
      remoteItems: !vocabRes.error && vocabRes.data ? (vocabRes.data as VocabEntry[]) : [],
      knownIds: new Set(known.vocab_entries || []),
      getKey: (v) => v.id,
      getTimestamp: (v) => parseTs(v.updated_at || v.created_at),
      sortItems: (a, b) => parseTs(b.created_at) - parseTs(a.created_at),
    });
    nextKnown.vocab_entries = vocabMerge.nextKnownIds;
    vocabMerge.toUpload.forEach((v) =>
      uploadOps.push({
        table: 'vocab_entries',
        action: 'upsert',
        keyCol: 'id',
        payload: { ...v, updated_at: v.updated_at || v.created_at || new Date().toISOString() },
      })
    );

    const flashcardsMerge = mergeCollection<FlashcardItem>({
      table: 'flashcards',
      keyCol: 'id',
      localItems: localState.flashcards,
      remoteItems: !fcRes.error && fcRes.data ? (fcRes.data as FlashcardItem[]) : [],
      knownIds: new Set(known.flashcards || []),
      getKey: (c) => c.id,
      getTimestamp: (c) => parseTs(c.updated_at || c.last_reviewed_at || c.created_at),
      sortItems: (a, b) => parseTs(b.created_at) - parseTs(a.created_at),
    });
    nextKnown.flashcards = flashcardsMerge.nextKnownIds;
    flashcardsMerge.toUpload.forEach((c) =>
      uploadOps.push({
        table: 'flashcards',
        action: 'upsert',
        keyCol: 'id',
        payload: { ...c, updated_at: c.updated_at || c.created_at || new Date().toISOString() },
      })
    );

    const journalsMerge = mergeCollection<DailyJournalLog>({
      table: 'daily_journals',
      keyCol: 'log_date',
      localItems: Object.values(localState.journals),
      remoteItems: !journalRes.error && journalRes.data ? (journalRes.data as DailyJournalLog[]) : [],
      knownIds: new Set(known.daily_journals || []),
      getKey: (j) => j.log_date,
      getTimestamp: (j) => parseTs(j.updated_at),
      sortItems: (a, b) => b.log_date.localeCompare(a.log_date),
    });
    nextKnown.daily_journals = journalsMerge.nextKnownIds;
    journalsMerge.toUpload.forEach((j) =>
      uploadOps.push({
        table: 'daily_journals',
        action: 'upsert',
        keyCol: 'log_date',
        payload: { ...j, updated_at: j.updated_at || new Date().toISOString() },
      })
    );

    const draftsMerge = mergeCollection<WritingDraft>({
      table: 'writing_drafts',
      keyCol: 'id',
      localItems: localState.drafts,
      remoteItems: !draftsRes.error && draftsRes.data ? (draftsRes.data as WritingDraft[]) : [],
      knownIds: new Set(known.writing_drafts || []),
      getKey: (d) => d.id,
      getTimestamp: (d) => parseTs(d.updated_at || d.created_at),
      sortItems: (a, b) => parseTs(b.updated_at || b.created_at) - parseTs(a.updated_at || a.created_at),
    });
    nextKnown.writing_drafts = draftsMerge.nextKnownIds;
    draftsMerge.toUpload.forEach((d) =>
      uploadOps.push({
        table: 'writing_drafts',
        action: 'upsert',
        keyCol: 'id',
        payload: d as unknown as Record<string, unknown>,
      })
    );

    const mocksMerge = mergeCollection<MockSession>({
      table: 'mock_sessions',
      keyCol: 'id',
      localItems: localState.mockSessions,
      remoteItems: !mocksRes.error && mocksRes.data ? (mocksRes.data as MockSession[]) : [],
      knownIds: new Set(known.mock_sessions || []),
      getKey: (m) => m.id,
      getTimestamp: (m) => parseTs(m.completed_at),
      sortItems: (a, b) => parseTs(b.completed_at) - parseTs(a.completed_at),
    });
    nextKnown.mock_sessions = mocksMerge.nextKnownIds;
    mocksMerge.toUpload.forEach((m) =>
      uploadOps.push({
        table: 'mock_sessions',
        action: 'upsert',
        keyCol: 'id',
        payload: m as unknown as Record<string, unknown>,
      })
    );

    let mergedSettings = localState.settings;
    if (!settingsRes.error) {
      if (settingsRes.data) {
        const remoteSettings = rowToSettings(settingsRes.data as Record<string, unknown>, localState.settings);
        const localTs = parseTs(localState.settings.updated_at);
        const remoteTs = parseTs(remoteSettings.updated_at);
        // Prefer remote DB whenever remote is newer OR equal OR local has never synced
        if (localTs > remoteTs && remoteTs > 0 && localState.settings.streakCount >= remoteSettings.streakCount) {
          mergedSettings = localState.settings;
          uploadOps.push({
            table: 'app_settings',
            action: 'upsert',
            keyCol: 'id',
            payload: settingsToRow(localState.settings),
          });
        } else {
          mergedSettings = remoteSettings;
        }
      } else {
        uploadOps.push({
          table: 'app_settings',
          action: 'upsert',
          keyCol: 'id',
          payload: settingsToRow(localState.settings),
        });
      }
      nextKnown.app_settings = ['1'];
    }

    writeKnownRemoteMap(nextKnown);

    let pushedCount = 0;
    if (uploadOps.length > 0) {
      const results = await Promise.all(uploadOps.map((op) => pushOperation(op)));
      pushedCount = results.filter(Boolean).length;
    }

    const journalMap: Record<string, DailyJournalLog> = {};
    for (const j of journalsMerge.merged) {
      journalMap[j.log_date] = j;
    }

    return {
      state: {
        settings: mergedSettings,
        exams: examsMerge.merged.length ? examsMerge.merged : localState.exams,
        todos: todosMerge.merged,
        reminders: remindersMerge.merged,
        vocabEntries: vocabMerge.merged,
        flashcards: flashcardsMerge.merged,
        journals: journalMap,
        drafts: draftsMerge.merged,
        mockSessions: mocksMerge.merged,
      },
      pushedCount,
    };
  } catch {
    return null;
  }
}

export function subscribeToRealtimeChanges(
  onChange: (
    table: RealtimeTableName,
    payload: RealtimePostgresChangesPayload<Record<string, unknown>>
  ) => void,
  onStatus?: (status: RealtimeConnectionStatus) => void
): () => void {
  if (!supabase) {
    onStatus?.('local');
    return () => {};
  }

  onStatus?.('connecting');

  let channel: RealtimeChannel = supabase.channel('redant93-realtime-sync');
  for (const table of REALTIME_TABLES) {
    channel = channel.on(
      'postgres_changes',
      { event: '*', schema: 'public', table },
      (payload) => {
        onChange(table, payload as RealtimePostgresChangesPayload<Record<string, unknown>>);
      }
    );
  }

  channel.subscribe((status) => {
    if (status === 'SUBSCRIBED') {
      onStatus?.('live');
    } else if (status === 'CHANNEL_ERROR' || status === 'TIMED_OUT' || status === 'CLOSED') {
      onStatus?.('offline');
    } else {
      onStatus?.('connecting');
    }
  });

  return () => {
    void supabase?.removeChannel(channel);
  };
}
