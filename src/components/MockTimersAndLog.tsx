import React, { useEffect, useMemo, useState } from 'react';
import {
  CheckCircle2,
  Flame,
  Moon,
  Pause,
  Play,
  RefreshCw,
  RotateCcw,
  ShieldCheck,
  X,
} from 'lucide-react';
import { formatReadableDate } from '../lib/dateUtils';
import { isSupabaseConfigured, type RealtimeConnectionStatus } from '../lib/supabase';
import type {
  AppSettings,
  DailyJournalLog,
  MockSession,
  SkillGoals,
  VocabEntry,
  WritingDraft,
} from '../types';

interface MockTimersModalProps {
  sessions: MockSession[];
  onCompleteMock: (examType: 'ielts' | 'goethe', sectionName: string, durationMins: number) => void;
  onClose: () => void;
}

const IELTS_SECTIONS = [
  { name: 'Listening', mins: 30 },
  { name: 'Reading', mins: 60 },
  { name: 'Writing', mins: 60 },
  { name: 'Speaking', mins: 14 },
];

const GOETHE_SECTIONS = [
  { name: 'Hören', mins: 30 },
  { name: 'Lesen', mins: 30 },
  { name: 'Schreiben', mins: 30 },
  { name: 'Sprechen', mins: 15 },
];

export const MockTimersModal: React.FC<MockTimersModalProps> = ({
  sessions,
  onCompleteMock,
  onClose,
}) => {
  const [selectedExam, setSelectedExam] = useState<'ielts' | 'goethe'>('ielts');
  const [activeSection, setActiveSection] = useState(IELTS_SECTIONS[0]);
  const [secondsLeft, setSecondsLeft] = useState(IELTS_SECTIONS[0].mins * 60);
  const [running, setRunning] = useState(false);

  useEffect(() => {
    if (!running) return;
    const t = setInterval(() => {
      setSecondsLeft((s) => {
        if (s <= 1) {
          setRunning(false);
          onCompleteMock(selectedExam, activeSection.name, activeSection.mins);
          return 0;
        }
        return s - 1;
      });
    }, 1000);
    return () => clearInterval(t);
  }, [running, selectedExam, activeSection, onCompleteMock]);

  const chooseSection = (exam: 'ielts' | 'goethe', sec: { name: string; mins: number }) => {
    setRunning(false);
    setSelectedExam(exam);
    setActiveSection(sec);
    setSecondsLeft(sec.mins * 60);
  };

  const mm = String(Math.floor(secondsLeft / 60)).padStart(2, '0');
  const ss = String(secondsLeft % 60).padStart(2, '0');

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between">
        <div>
          <h2 className="font-display text-xl font-bold tracking-tight">
            Official 4-Section Mock Timers
          </h2>
          <p className="text-xs text-[var(--ink-2)]">
            Auto-logs completed sessions to Activity Log &amp; Skill Targets
          </p>
        </div>
        <button type="button" onClick={onClose} className="chip-btn px-2.5 py-1.5">
          <X className="h-4 w-4" />
        </button>
      </div>

      {/* Active Countdown */}
      <div className="rounded-2xl border border-[var(--border-outer)] bg-[var(--surface-sub)] p-5 text-center">
        <div className="font-mono text-[11px] uppercase tracking-[0.14em] text-[var(--accent)]">
          {selectedExam === 'ielts' ? 'IELTS Academic' : 'Goethe-Zertifikat A2'} ·{' '}
          {activeSection.name} ({activeSection.mins}m)
        </div>
        <div className="mt-2 font-mono text-5xl font-bold tabular-nums tracking-tight">
          {mm}:{ss}
        </div>
        <div className="mt-4 flex flex-wrap justify-center gap-2">
          <button
            type="button"
            onClick={() => setRunning((r) => !r)}
            className="chip-btn accent px-4 py-2"
          >
            {running ? <Pause className="h-3.5 w-3.5" /> : <Play className="h-3.5 w-3.5" />}
            <span>{running ? 'Pause' : 'Start Section'}</span>
          </button>
          <button
            type="button"
            onClick={() => {
              setRunning(false);
              setSecondsLeft(activeSection.mins * 60);
            }}
            className="chip-btn px-3 py-2"
          >
            <RotateCcw className="h-3.5 w-3.5" />
            <span>Reset</span>
          </button>
          <button
            type="button"
            onClick={() => {
              setRunning(false);
              onCompleteMock(selectedExam, activeSection.name, activeSection.mins);
            }}
            className="chip-btn px-3.5 py-2 text-emerald-400"
          >
            <CheckCircle2 className="h-3.5 w-3.5" />
            <span>Complete &amp; Log</span>
          </button>
        </div>
      </div>

      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
        <div className="rounded-2xl border border-[var(--border-outer)] bg-[var(--surface-sub)] p-3.5">
          <div className="mb-2 font-display text-sm font-bold">IELTS Academic</div>
          <div className="grid grid-cols-2 gap-1.5">
            {IELTS_SECTIONS.map((s) => (
              <button
                key={s.name}
                type="button"
                onClick={() => chooseSection('ielts', s)}
                className={`chip-btn justify-between px-3 py-2 text-xs ${
                  selectedExam === 'ielts' && activeSection.name === s.name ? 'accent' : ''
                }`}
              >
                <span>{s.name}</span>
                <span className="font-mono">{s.mins}m</span>
              </button>
            ))}
          </div>
        </div>

        <div className="rounded-2xl border border-[var(--border-outer)] bg-[var(--surface-sub)] p-3.5">
          <div className="mb-2 font-display text-sm font-bold">Goethe-Zertifikat A2</div>
          <div className="grid grid-cols-2 gap-1.5">
            {GOETHE_SECTIONS.map((s) => (
              <button
                key={s.name}
                type="button"
                onClick={() => chooseSection('goethe', s)}
                className={`chip-btn justify-between px-3 py-2 text-xs ${
                  selectedExam === 'goethe' && activeSection.name === s.name ? 'accent' : ''
                }`}
              >
                <span>{s.name}</span>
                <span className="font-mono">{s.mins}m</span>
              </button>
            ))}
          </div>
        </div>
      </div>

      {sessions.length > 0 && (
        <div className="max-h-32 space-y-1.5 overflow-y-auto">
          {sessions.slice(0, 6).map((ms) => (
            <div key={ms.id} className="item-row py-1.5 text-xs">
              <span>
                <strong>{ms.exam_type.toUpperCase()}</strong> · {ms.section_name}
              </span>
              <span className="font-mono text-[11px] text-[var(--ink-3)]">
                {ms.duration_mins}m · {new Date(ms.completed_at).toLocaleDateString()}
              </span>
            </div>
          ))}
        </div>
      )}
    </div>
  );
};

interface ActivityLogModalProps {
  journals: Record<string, DailyJournalLog>;
  todayKey: string;
  todayJournal: DailyJournalLog;
  mockSessions: MockSession[];
  vocabEntries: VocabEntry[];
  drafts: WritingDraft[];
  onClose: () => void;
}

export const ActivityLogModal: React.FC<ActivityLogModalProps> = ({
  journals,
  todayKey,
  todayJournal,
  mockSessions,
  vocabEntries,
  drafts,
  onClose,
}) => {
  const [archiveTab, setArchiveTab] = useState<'logs' | 'mocks' | 'vocab' | 'drafts'>('logs');

  const entries = useMemo(() => {
    const merged = { ...journals, [todayKey]: todayJournal };
    return Object.values(merged).sort((a, b) => b.log_date.localeCompare(a.log_date));
  }, [journals, todayKey, todayJournal]);

  const weeklySummary = useMemo(() => {
    const sevenDaysAgo = new Date();
    sevenDaysAgo.setDate(sevenDaysAgo.getDate() - 7);
    const cutoff = sevenDaysAgo.toISOString().slice(0, 10);

    let totalMins = 0;
    let totalFlashcards = 0;
    let totalMocks = 0;
    for (const j of entries) {
      if (j.log_date >= cutoff) {
        totalMins += j.reading_mins + j.writing_mins + j.listening_mins + j.speaking_mins;
        totalFlashcards += j.flashcards_reviewed;
        totalMocks += j.mocks_completed;
      }
    }
    return {
      hours: (totalMins / 60).toFixed(1),
      flashcards: totalFlashcards,
      mocks: Math.max(
        totalMocks,
        mockSessions.filter((m) => m.completed_at.slice(0, 10) >= cutoff).length
      ),
    };
  }, [entries, mockSessions]);

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between">
        <div>
          <h2 className="font-display text-xl font-bold tracking-tight">History &amp; Archive</h2>
          <p className="text-xs text-[var(--ink-2)]">
            Saved journals, mocks, vocab &amp; writing drafts (only todos/reminders prune at 4d)
          </p>
        </div>
        <button type="button" onClick={onClose} className="chip-btn px-2.5 py-1.5">
          <X className="h-4 w-4" />
        </button>
      </div>

      {/* Weekly Summary Numbers (No charts, clean numbers as specified) */}
      <div className="grid grid-cols-3 gap-2.5">
        <div className="rounded-2xl border border-[var(--border-outer)] bg-[var(--surface-sub)] p-3.5 text-center">
          <div className="font-mono text-2xl font-bold text-[var(--accent)]">
            {weeklySummary.hours}h
          </div>
          <div className="mt-0.5 text-[11px] text-[var(--ink-2)]">Week Hours</div>
        </div>
        <div className="rounded-2xl border border-[var(--border-outer)] bg-[var(--surface-sub)] p-3.5 text-center">
          <div className="font-mono text-2xl font-bold text-[var(--ink)]">
            {weeklySummary.flashcards}
          </div>
          <div className="mt-0.5 text-[11px] text-[var(--ink-2)]">Flashcards</div>
        </div>
        <div className="rounded-2xl border border-[var(--border-outer)] bg-[var(--surface-sub)] p-3.5 text-center">
          <div className="font-mono text-2xl font-bold text-[var(--ink)]">
            {weeklySummary.mocks}
          </div>
          <div className="mt-0.5 text-[11px] text-[var(--ink-2)]">Mocks Done</div>
        </div>
      </div>

      <div className="flex flex-wrap gap-1.5">
        {[
          { id: 'logs' as const, label: `Daily Logs (${entries.length})` },
          { id: 'mocks' as const, label: `Mocks (${mockSessions.length})` },
          { id: 'vocab' as const, label: `Vocab (${vocabEntries.length})` },
          { id: 'drafts' as const, label: `Drafts (${drafts.length})` },
        ].map((t) => (
          <button
            key={t.id}
            type="button"
            onClick={() => setArchiveTab(t.id)}
            className={`chip-btn px-3 py-1.5 text-[11px] ${archiveTab === t.id ? 'accent' : ''}`}
          >
            {t.label}
          </button>
        ))}
      </div>

      <div className="max-h-[340px] space-y-2.5 overflow-y-auto pr-1">
        {archiveTab === 'logs' &&
          entries.map((j) => {
            const studyMins = j.reading_mins + j.writing_mins + j.listening_mins + j.speaking_mins;
            return (
              <div
                key={j.log_date}
                className="rounded-2xl border border-[var(--border-outer)] bg-[var(--surface-sub)] p-3.5"
              >
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex items-center gap-2">
                    <strong className="font-display text-sm">
                      {j.log_date === todayKey ? 'Today' : formatReadableDate(j.log_date)}
                    </strong>
                    <span className="lang-tag">{j.mood}</span>
                    {j.wrapped_up && <span className="lang-tag text-emerald-400">Wrapped</span>}
                  </div>
                  <span className="font-mono text-xs font-semibold text-[var(--accent)]">
                    {studyMins}m studied
                  </span>
                </div>
                <div className="mt-2 flex flex-wrap gap-3 font-mono text-[11px] text-[var(--ink-2)]">
                  <span>Todos: {j.todos_completed}</span>
                  <span>
                    Cards: {j.flashcards_correct}/{j.flashcards_reviewed}
                  </span>
                  <span>Mocks: {j.mocks_completed}</span>
                </div>
                {j.morning_note && (
                  <p className="mt-1.5 text-xs text-[var(--ink-2)]">
                    <span className="font-mono text-[10px] uppercase text-[var(--ink-3)]">AM: </span>
                    {j.morning_note}
                  </p>
                )}
                {j.night_note && (
                  <p className="mt-1 text-xs italic text-[var(--ink-3)]">
                    <span className="font-mono text-[10px] uppercase not-italic">PM: </span>
                    {j.night_note}
                  </p>
                )}
              </div>
            );
          })}

        {archiveTab === 'mocks' &&
          (mockSessions.length === 0 ? (
            <div className="py-6 text-center text-xs text-[var(--ink-3)]">
              No mock sessions archived yet.
            </div>
          ) : (
            mockSessions.map((ms) => (
              <div key={ms.id} className="item-row py-2 text-xs">
                <span>
                  <strong className="uppercase">{ms.exam_type}</strong> · {ms.section_name}
                </span>
                <span className="font-mono text-[11px] text-[var(--ink-3)]">
                  {ms.duration_mins}m · {new Date(ms.completed_at).toLocaleString()}
                </span>
              </div>
            ))
          ))}

        {archiveTab === 'vocab' &&
          (vocabEntries.length === 0 ? (
            <div className="py-6 text-center text-xs text-[var(--ink-3)]">
              No saved vocab entries yet.
            </div>
          ) : (
            vocabEntries.map((v) => (
              <div
                key={v.id}
                className="rounded-2xl border border-[var(--border-outer)] bg-[var(--surface-sub)] p-3 text-xs"
              >
                <div className="flex items-center justify-between gap-2">
                  <div>
                    <strong className="text-[var(--ink)]">{v.word}</strong>
                    <span className="text-[var(--ink-2)]"> — {v.meaning}</span>
                  </div>
                  <span className="lang-tag uppercase">{v.lang}</span>
                </div>
                {v.sentence && (
                  <p className="mt-1 text-[11px] italic text-[var(--ink-3)]">
                    &ldquo;{v.sentence}&rdquo;
                  </p>
                )}
              </div>
            ))
          ))}

        {archiveTab === 'drafts' &&
          (drafts.length === 0 ? (
            <div className="py-6 text-center text-xs text-[var(--ink-3)]">
              No writing drafts archived yet.
            </div>
          ) : (
            drafts.map((d) => (
              <div
                key={d.id}
                className="rounded-2xl border border-[var(--border-outer)] bg-[var(--surface-sub)] p-3 text-xs"
              >
                <div className="flex items-center justify-between gap-2">
                  <strong className="text-[var(--ink)]">{d.title}</strong>
                  <span className="font-mono text-[10px] text-[var(--ink-3)]">
                    {d.exam_type.toUpperCase()} · {d.word_count}w
                  </span>
                </div>
                {d.content && (
                  <p className="mt-1 line-clamp-3 text-[11px] text-[var(--ink-2)]">{d.content}</p>
                )}
              </div>
            ))
          ))}
      </div>
    </div>
  );
};

interface SettingsModalProps {
  settings: AppSettings;
  dailyPct: number;
  queuedCount: number;
  syncing: boolean;
  realtimeStatus: RealtimeConnectionStatus;
  lastSyncedAt: string | null;
  onSyncNow: () => void;
  onUpdateGoals: (goals: SkillGoals) => void;
  onSetIdleLock: (mins: number) => void;
  onManualWrapUp: () => void;
  onClose: () => void;
}

export const SettingsModal: React.FC<SettingsModalProps> = ({
  settings,
  dailyPct,
  queuedCount,
  syncing,
  realtimeStatus,
  lastSyncedAt,
  onSyncNow,
  onUpdateGoals,
  onSetIdleLock,
  onManualWrapUp,
  onClose,
}) => {
  const [goals, setGoals] = useState(settings.skillGoals);

  const statusLabel = !isSupabaseConfigured
    ? 'Local Prototype Fallback Mode'
    : realtimeStatus === 'live'
      ? 'Supabase Realtime Live (Side-by-Side Active)'
      : realtimeStatus === 'connecting'
        ? 'Connecting to Supabase Realtime...'
        : 'Supabase Cloud Sync (Offline / Reconnecting)';

  const statusDetail = !isSupabaseConfigured
    ? 'Set VITE_SUPABASE_URL & VITE_SUPABASE_ANON_KEY in .env.local'
    : queuedCount > 0
      ? `${queuedCount} pending item(s) in offline queue`
      : lastSyncedAt
        ? `Last synced ${new Date(lastSyncedAt).toLocaleTimeString()}`
        : 'Ready to sync across devices';

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between">
        <div>
          <h2 className="font-display text-xl font-bold tracking-tight">
            Sprint Settings &amp; Wrap-Up
          </h2>
          <p className="text-xs text-[var(--ink-2)]">
            4h+ Daily Sprint Goals · Streak Rules · Realtime Cloud Sync
          </p>
        </div>
        <button type="button" onClick={onClose} className="chip-btn px-2.5 py-1.5">
          <X className="h-4 w-4" />
        </button>
      </div>

      {/* Supabase Sync Indicator */}
      <div className="flex flex-wrap items-center justify-between gap-2 rounded-2xl border border-[var(--border-outer)] bg-[var(--surface-sub)] p-3.5 text-xs">
        <div className="flex items-center gap-2.5">
          <ShieldCheck
            className={`h-4 w-4 ${
              isSupabaseConfigured
                ? realtimeStatus === 'live'
                  ? 'text-emerald-400'
                  : 'text-sky-400'
                : 'text-amber-400'
            }`}
          />
          <div>
            <div className="font-semibold">{statusLabel}</div>
            <div className="text-[11px] text-[var(--ink-3)]">{statusDetail}</div>
          </div>
        </div>
        {isSupabaseConfigured && (
          <button
            type="button"
            onClick={onSyncNow}
            disabled={syncing}
            className="chip-btn px-3 py-1.5 text-[11px]"
          >
            <RefreshCw className={`h-3 w-3 ${syncing ? 'animate-spin' : ''}`} />
            <span>{syncing ? 'Syncing...' : 'Sync Now'}</span>
          </button>
        )}
      </div>

      {/* Night Wrap-Up & Streak */}
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-[var(--border-outer)] bg-[var(--surface-sub)] p-3.5">
        <div className="flex items-center gap-2.5">
          <Flame className="h-5 w-5 text-orange-500" />
          <div>
            <div className="text-sm font-semibold">
              Current Streak: {settings.streakCount} day(s)
            </div>
            <div className="text-[11px] text-[var(--ink-2)]">
              Today&apos;s Progress: {dailyPct}% (requires &gt;= 70% · 02:00 AM cutoff)
            </div>
          </div>
        </div>
        <button type="button" onClick={onManualWrapUp} className="chip-btn accent px-3.5 py-2">
          <Moon className="h-3.5 w-3.5" />
          <span>Night Wrap-Up</span>
        </button>
      </div>

      {/* Daily Minute Goals */}
      <div className="space-y-2 rounded-2xl border border-[var(--border-outer)] bg-[var(--surface-sub)] p-3.5">
        <div className="text-xs font-semibold">Daily Minute Goals per Skill</div>
        <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-4">
          {(['reading', 'writing', 'listening', 'speaking'] as const).map((k) => (
            <div key={k}>
              <label className="mb-1 block text-[11px] capitalize text-[var(--ink-2)]">{k}</label>
              <input
                type="number"
                min={5}
                max={480}
                value={goals[k]}
                onChange={(e) => setGoals({ ...goals, [k]: Number(e.target.value) || 30 })}
                className="input-clean font-mono"
              />
            </div>
          ))}
        </div>
        <button
          type="button"
          onClick={() => onUpdateGoals(goals)}
          className="chip-btn accent mt-2 w-full justify-center py-2"
        >
          Save Daily Goals
        </button>
      </div>

      {/* Optional Idle Lock Screen Timeout */}
      <div className="flex items-center justify-between rounded-2xl border border-[var(--border-outer)] bg-[var(--surface-sub)] p-3.5 text-xs">
        <div>
          <div className="font-semibold">Auto Lock Screen Idle Timeout</div>
          <div className="text-[11px] text-[var(--ink-3)]">
            Automatically show 24/7 MacBook-style Lock Screen when idle
          </div>
        </div>
        <select
          value={settings.idleLockMinutes}
          onChange={(e) => onSetIdleLock(Number(e.target.value))}
          className="input-clean w-28"
        >
          <option value={0}>Off</option>
          <option value={5}>5 min</option>
          <option value={15}>15 min</option>
          <option value={30}>30 min</option>
        </select>
      </div>
    </div>
  );
};
