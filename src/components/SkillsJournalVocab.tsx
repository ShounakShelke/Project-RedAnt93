import React, { useEffect, useMemo, useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import {
  AlertCircle,
  Check,
  ChevronDown,
  ChevronUp,
  Layers,
  Pencil,
  Plus,
  Sparkles,
  Trash2,
  Volume2,
  X,
} from 'lucide-react';
import {
  findDuplicateCard,
  formatFullWord,
  getHourlyWordPair,
  getRevisitQueueCards,
} from '../lib/flashcardUtils';
import type {
  DailyJournalLog,
  FlashcardItem,
  LangMode,
  MoodType,
  SkillGoals,
  VocabEntry,
  WidgetSize,
} from '../types';

interface SkillsWidgetProps {
  journal: DailyJournalLog;
  goals: SkillGoals;
  dailyPct: number;
  editMode: boolean;
  widgetSize: WidgetSize;
  onCycleSize: () => void;
  onMove: (dir: -1 | 1) => void;
  onAddMinutes: (skill: keyof SkillGoals, delta: number) => void;
  onUpdateGoals: (goals: SkillGoals) => void;
}

const SKILLS: Array<{ key: keyof SkillGoals; label: string; field: keyof DailyJournalLog }> = [
  { key: 'reading', label: 'Reading', field: 'reading_mins' },
  { key: 'writing', label: 'Writing', field: 'writing_mins' },
  { key: 'listening', label: 'Listening', field: 'listening_mins' },
  { key: 'speaking', label: 'Speaking', field: 'speaking_mins' },
];

export const SkillsWidget: React.FC<SkillsWidgetProps> = ({
  journal,
  goals,
  dailyPct,
  editMode,
  widgetSize,
  onCycleSize,
  onMove,
  onAddMinutes,
  onUpdateGoals,
}) => {
  const [editingGoal, setEditingGoal] = useState<keyof SkillGoals | null>(null);
  const [goalInput, setGoalInput] = useState('');

  const totalDone =
    journal.reading_mins + journal.writing_mins + journal.listening_mins + journal.speaking_mins;
  const totalGoal = goals.reading + goals.writing + goals.listening + goals.speaking;

  const ringRadius = 15;
  const ringCircumference = 2 * Math.PI * ringRadius;
  const ringOffset = ringCircumference * (1 - dailyPct / 100);

  return (
    <section className={`glass glass-interactive p-5 ${editMode ? 'widget-jiggle' : ''}`}>
      <div className="mb-3.5 flex items-center justify-between gap-2">
        <div>
          <h2 className="font-display text-[17px] font-bold tracking-tight">4-Skill Targets</h2>
          <p className="font-mono text-[11px] text-[var(--ink-3)]">
            {totalDone}m / {totalGoal}m today ({Math.round((totalDone / 60) * 10) / 10}h)
          </p>
        </div>

        <div className="flex items-center gap-2">
          {editMode ? (
            <>
              <button type="button" onClick={onCycleSize} className="chip-btn px-2 py-1 text-[10px]">
                {widgetSize}
              </button>
              <button type="button" onClick={() => onMove(-1)} className="chip-btn p-1">
                <ChevronUp className="h-3.5 w-3.5" />
              </button>
              <button type="button" onClick={() => onMove(1)} className="chip-btn p-1">
                <ChevronDown className="h-3.5 w-3.5" />
              </button>
            </>
          ) : (
            <div className="flex items-center gap-2" title="Master Daily Target Progress">
              <svg width="38" height="38" className="-rotate-90">
                <circle
                  cx="19"
                  cy="19"
                  r={ringRadius}
                  fill="none"
                  stroke="var(--surface-sub)"
                  strokeWidth="3.5"
                />
                <circle
                  cx="19"
                  cy="19"
                  r={ringRadius}
                  fill="none"
                  stroke="var(--accent)"
                  strokeWidth="3.5"
                  strokeLinecap="round"
                  strokeDasharray={ringCircumference}
                  strokeDashoffset={ringOffset}
                  style={{ transition: 'stroke-dashoffset 0.5s ease' }}
                />
              </svg>
              <span className="font-mono text-xs font-bold text-[var(--ink)]">{dailyPct}%</span>
            </div>
          )}
        </div>
      </div>

      <div className="flex flex-col gap-3">
        {SKILLS.map((s) => {
          const done = journal[s.field] as number;
          const goal = goals[s.key] || 1;
          const pct = Math.min(100, Math.round((done / goal) * 100));

          return (
            <div key={s.key}>
              <div className="flex items-center justify-between text-xs">
                <span className="font-medium text-[var(--ink)]">{s.label}</span>
                <div className="flex items-center gap-1.5">
                  {editingGoal === s.key ? (
                    <form
                      onSubmit={(e) => {
                        e.preventDefault();
                        const val = Math.max(5, Math.min(480, Number(goalInput) || goal));
                        onUpdateGoals({ ...goals, [s.key]: val });
                        setEditingGoal(null);
                      }}
                      className="flex items-center gap-1"
                    >
                      <input
                        type="number"
                        min={5}
                        max={480}
                        value={goalInput}
                        onChange={(e) => setGoalInput(e.target.value)}
                        className="w-14 rounded border border-[var(--accent)] bg-[var(--surface-sub)] px-1.5 py-0.5 font-mono text-[11px] outline-none"
                        autoFocus
                      />
                      <button type="submit" className="text-emerald-400">
                        <Check className="h-3.5 w-3.5" />
                      </button>
                    </form>
                  ) : (
                    <>
                      <span className="font-mono text-[11px] text-[var(--ink-2)]">
                        {done}m / {goal}m
                      </span>
                      <button
                        type="button"
                        onClick={() => onAddMinutes(s.key, 15)}
                        className="lang-tag cursor-pointer hover:border-[var(--accent)] hover:text-[var(--accent)]"
                      >
                        +15m
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          setEditingGoal(s.key);
                          setGoalInput(String(goal));
                        }}
                        className="rounded p-0.5 text-[var(--ink-3)] hover:text-[var(--ink)]"
                        title={`Edit ${s.label} minute goal`}
                      >
                        <Pencil className="h-3 w-3" />
                      </button>
                    </>
                  )}
                </div>
              </div>
              <div className="bar-track mt-1.5">
                <div className="bar-fill" style={{ width: `${pct}%` }} />
              </div>
            </div>
          );
        })}
      </div>
    </section>
  );
};

interface JournalWidgetProps {
  journal: DailyJournalLog;
  editMode: boolean;
  widgetSize: WidgetSize;
  onCycleSize: () => void;
  onMove: (dir: -1 | 1) => void;
  onChangeField: (patch: Partial<Pick<DailyJournalLog, 'mood' | 'morning_note' | 'night_note'>>) => void;
}

const MOODS: MoodType[] = ['Focused', 'Locked In', 'Tired'];

export const JournalWidget: React.FC<JournalWidgetProps> = ({
  journal,
  editMode,
  widgetSize,
  onCycleSize,
  onMove,
  onChangeField,
}) => {
  const [phase, setPhase] = useState<'morning' | 'night'>('morning');

  return (
    <section className={`glass glass-interactive p-5 ${editMode ? 'widget-jiggle' : ''}`}>
      <div className="mb-3 flex items-center justify-between gap-2">
        <h2 className="font-display text-[17px] font-bold tracking-tight">Daily Journal</h2>
        <div className="flex items-center gap-1.5">
          {editMode ? (
            <>
              <button type="button" onClick={onCycleSize} className="chip-btn px-2 py-1 text-[10px]">
                {widgetSize}
              </button>
              <button type="button" onClick={() => onMove(-1)} className="chip-btn p-1">
                <ChevronUp className="h-3.5 w-3.5" />
              </button>
              <button type="button" onClick={() => onMove(1)} className="chip-btn p-1">
                <ChevronDown className="h-3.5 w-3.5" />
              </button>
            </>
          ) : (
            <div className="seg">
              <button
                type="button"
                onClick={() => setPhase('morning')}
                className={`seg-btn px-2.5 py-1 text-[11px] ${
                  phase === 'morning' ? 'active bg-[var(--ink)]' : ''
                }`}
              >
                AM
              </button>
              <button
                type="button"
                onClick={() => setPhase('night')}
                className={`seg-btn px-2.5 py-1 text-[11px] ${
                  phase === 'night' ? 'active bg-[var(--ink)]' : ''
                }`}
              >
                PM
              </button>
            </div>
          )}
        </div>
      </div>

      {/* Mood Selector */}
      <div className="mb-2.5 flex flex-wrap gap-1.5">
        {MOODS.map((mood) => {
          const active = journal.mood === mood;
          return (
            <button
              key={mood}
              type="button"
              onClick={() => onChangeField({ mood })}
              className={`chip-btn px-2.5 py-1 text-[11px] ${active ? 'accent' : ''}`}
            >
              <span>{mood}</span>
            </button>
          );
        })}
      </div>

      <textarea
        rows={widgetSize === '2x2' ? 4 : 3}
        value={phase === 'morning' ? journal.morning_note : journal.night_note}
        onChange={(e) =>
          onChangeField(
            phase === 'morning' ? { morning_note: e.target.value } : { night_note: e.target.value }
          )
        }
        placeholder={
          phase === 'morning'
            ? 'Morning sprint intention & weak areas to attack...'
            : 'Night reflection: what improved & tomorrow’s priority...'
        }
        className="input-clean resize-none"
      />
    </section>
  );
};

interface VocabWidgetProps {
  entries: VocabEntry[];
  flashcards: FlashcardItem[];
  mode: LangMode;
  editMode: boolean;
  widgetSize: WidgetSize;
  onCycleSize: () => void;
  onMove: (dir: -1 | 1) => void;
  onUpsert: (
    entry: Omit<VocabEntry, 'id' | 'created_at'> & { id?: string },
    alsoFlashcard: boolean
  ) => void;
  onPushToFlashcard: (entry: VocabEntry) => void;
  onDelete: (id: string) => void;
  onOpenFlashcards: () => void;
}

function speakWord(text: string, lang: 'en' | 'de') {
  if (typeof window === 'undefined' || !('speechSynthesis' in window)) return;
  window.speechSynthesis.cancel();
  const utter = new SpeechSynthesisUtterance(text);
  utter.lang = lang === 'de' ? 'de-DE' : 'en-GB';
  utter.rate = 0.94;
  window.speechSynthesis.speak(utter);
}

export const VocabWidget: React.FC<VocabWidgetProps> = ({
  entries,
  flashcards,
  mode,
  editMode,
  widgetSize,
  onCycleSize,
  onMove,
  onUpsert,
  onPushToFlashcard,
  onDelete,
  onOpenFlashcards,
}) => {
  const [formOpen, setFormOpen] = useState(false);
  const [editingId, setEditingId] = useState<string | undefined>(undefined);
  const [word, setWord] = useState('');
  const [meaning, setMeaning] = useState('');
  const [sentence, setSentence] = useState('');
  const [lang, setLang] = useState<'en' | 'de'>(mode === 'en' ? 'en' : 'de');
  const [nowMs, setNowMs] = useState(() => Date.now());

  useEffect(() => {
    const id = window.setInterval(() => setNowMs(Date.now()), 30_000);
    return () => window.clearInterval(id);
  }, []);

  const hourlyPair = useMemo(() => getHourlyWordPair(flashcards, nowMs), [flashcards, nowMs]);
  const revisitCount = useMemo(() => getRevisitQueueCards(flashcards).length, [flashcards]);
  const minsLeft = 60 - Math.floor((nowMs % 3600_000) / 60_000);

  const visible = entries.filter((v) => mode === 'en-de' || v.lang === mode);
  const dictMatch = useMemo(
    () => (word.trim() ? findDuplicateCard(flashcards, word, lang) : undefined),
    [flashcards, word, lang]
  );

  const openNew = () => {
    setEditingId(undefined);
    setWord('');
    setMeaning('');
    setSentence('');
    setLang(mode === 'en' ? 'en' : 'de');
    setFormOpen((o) => !o);
  };

  const openEdit = (v: VocabEntry) => {
    setEditingId(v.id);
    setWord(v.word);
    setMeaning(v.meaning);
    setSentence(v.sentence);
    setLang(v.lang);
    setFormOpen(true);
  };

  const handleSave = (alsoCard: boolean) => {
    if (!word.trim() || !meaning.trim()) return;
    onUpsert(
      {
        id: editingId,
        word: word.trim(),
        meaning: meaning.trim(),
        sentence: sentence.trim(),
        lang,
      },
      alsoCard
    );
    setFormOpen(false);
  };

  return (
    <section className={`glass glass-interactive p-5 ${editMode ? 'widget-jiggle' : ''}`}>
      <div className="mb-3.5 flex items-center justify-between gap-2">
        <div className="min-w-0">
          <h2 className="font-display text-[17px] font-bold tracking-tight">
            Daily Vocab &amp; Flashcards
          </h2>
          <p className="text-[11px] text-[var(--ink-3)]">
            Hourly EN + DE · next in {minsLeft}m
            {revisitCount > 0 ? ` · ${revisitCount} Revisit QB` : ''}
          </p>
        </div>

        <div className="flex shrink-0 items-center gap-1.5">
          {editMode ? (
            <>
              <button type="button" onClick={onCycleSize} className="chip-btn px-2 py-1 text-[10px]">
                {widgetSize}
              </button>
              <button type="button" onClick={() => onMove(-1)} className="chip-btn p-1">
                <ChevronUp className="h-3.5 w-3.5" />
              </button>
              <button type="button" onClick={() => onMove(1)} className="chip-btn p-1">
                <ChevronDown className="h-3.5 w-3.5" />
              </button>
            </>
          ) : (
            <>
              <button
                type="button"
                onClick={openNew}
                className="chip-btn px-2 py-1.5"
                title="Add word / flashcard"
                aria-label="Add word or flashcard"
              >
                <Plus className="h-3.5 w-3.5" />
              </button>
              <button
                type="button"
                onClick={onOpenFlashcards}
                className="chip-btn accent px-3 py-1.5 text-[11px] font-semibold"
              >
                <Layers className="h-3.5 w-3.5" />
                <span>Flashcards</span>
              </button>
            </>
          )}
        </div>
      </div>

      {/* Hourly Rotated Pair: English then Deutsch stacked one below another */}
      <div className="mb-3 space-y-2">
        {[
          { label: 'EN', card: hourlyPair.en },
          { label: 'DE', card: hourlyPair.de },
        ].map(({ label, card }) =>
          card ? (
            <div
              key={`${label}-${card.id}`}
              className="rounded-xl border border-[var(--border-outer)] bg-[var(--surface-sub)] px-3.5 py-2.5 transition-colors hover:border-[var(--accent)]/40"
            >
              <div className="mb-1 flex items-center justify-between gap-2">
                <div className="flex items-center gap-1.5">
                  <span className="lang-tag">{label}</span>
                  {card.level && <span className="lang-tag">{card.level}</span>}
                  {card.pos && (
                    <span className="font-mono text-[10px] text-[var(--ink-3)]">{card.pos}</span>
                  )}
                </div>
                <button
                  type="button"
                  onClick={() => speakWord(formatFullWord(card), card.lang)}
                  className="rounded-md p-1 text-[var(--ink-3)] transition-colors hover:text-[var(--ink)]"
                  title={`Listen (${label})`}
                  aria-label={`Listen to ${label} hourly word`}
                >
                  <Volume2 className="h-3.5 w-3.5" />
                </button>
              </div>
              <div className="font-display text-[15px] font-bold leading-snug text-[var(--ink)]">
                {formatFullWord(card)}
              </div>
              <div className="mt-0.5 text-xs leading-relaxed text-[var(--ink-2)]">{card.prompt}</div>
            </div>
          ) : null
        )}
      </div>

      <AnimatePresence initial={false}>
        {formOpen && (
          <motion.div
            initial={{ opacity: 0, height: 0 }}
            animate={{ opacity: 1, height: 'auto' }}
            exit={{ opacity: 0, height: 0 }}
            className="mb-3 space-y-2 overflow-hidden rounded-xl border border-[var(--border-outer)] bg-[var(--surface-sub)] p-3"
          >
            <input
              type="text"
              value={word}
              onChange={(e) => setWord(e.target.value)}
              placeholder="Word (e.g., der Tisch / mitigate)"
              className="input-clean"
              autoFocus
            />
            {dictMatch && (
              <div className="flex items-center gap-1.5 rounded-lg border border-amber-500/40 bg-amber-500/10 px-2.5 py-1.5 text-[11px] text-amber-300">
                <AlertCircle className="h-3.5 w-3.5 shrink-0" />
                <span className="truncate">
                  Already in dictionary: <strong>{formatFullWord(dictMatch)}</strong> — {dictMatch.prompt}
                </span>
              </div>
            )}
            <input
              type="text"
              value={meaning}
              onChange={(e) => setMeaning(e.target.value)}
              placeholder="Meaning / Translation"
              className="input-clean"
            />
            <textarea
              rows={2}
              value={sentence}
              onChange={(e) => setSentence(e.target.value)}
              placeholder="Optional hint or example sentence..."
              className="input-clean resize-none"
            />
            <div className="flex flex-wrap items-center gap-2">
              <select
                value={lang}
                onChange={(e) => setLang(e.target.value as 'en' | 'de')}
                className="input-clean w-28"
              >
                <option value="de">Deutsch</option>
                <option value="en">English</option>
              </select>
              <button
                type="button"
                onClick={() => handleSave(false)}
                className="chip-btn flex-1 justify-center py-2"
              >
                <Check className="h-3.5 w-3.5" />
                <span>Save Note</span>
              </button>
              <button
                type="button"
                onClick={() => handleSave(true)}
                className="chip-btn accent flex-1 justify-center py-2"
              >
                <Sparkles className="h-3.5 w-3.5" />
                <span>+ Flashcard</span>
              </button>
              <button type="button" onClick={() => setFormOpen(false)} className="chip-btn p-2">
                <X className="h-3.5 w-3.5" />
              </button>
            </div>
          </motion.div>
        )}
      </AnimatePresence>

      {visible.length > 0 && (
        <div
          className={`flex flex-col gap-1.5 overflow-y-auto border-t border-[var(--border-outer)] pt-2.5 pr-0.5 ${
            widgetSize === '1x1' ? 'max-h-[110px]' : widgetSize === '2x1' ? 'max-h-[160px]' : 'max-h-[240px]'
          }`}
        >
          <div className="font-mono text-[10px] uppercase tracking-wider text-[var(--ink-3)]">
            Your Custom Notes ({visible.length})
          </div>
          {visible.map((v) => (
            <div key={v.id} className="item-row group flex-col items-stretch gap-1">
              <div className="flex items-center justify-between gap-2">
                <div className="min-w-0 truncate">
                  <strong className="text-[var(--ink)]">{v.word}</strong>
                  <span className="mx-1.5 text-[var(--ink-3)]">·</span>
                  <span className="text-xs text-[var(--ink-2)]">{v.meaning}</span>
                </div>
                <div className="flex shrink-0 items-center gap-1">
                  <button
                    type="button"
                    onClick={() => onPushToFlashcard(v)}
                    className="lang-tag cursor-pointer hover:border-[var(--accent)] hover:text-[var(--accent)]"
                    title="Send to Flashcards"
                  >
                    + Card
                  </button>
                  <button
                    type="button"
                    onClick={() => openEdit(v)}
                    className="rounded-md p-1 text-[var(--ink-3)] hover:text-[var(--ink)]"
                    aria-label="Edit word"
                  >
                    <Pencil className="h-3 w-3" />
                  </button>
                  <button
                    type="button"
                    onClick={() => onDelete(v.id)}
                    className="rounded-md p-1 text-[var(--ink-3)] hover:text-red-400"
                    aria-label="Delete word"
                  >
                    <Trash2 className="h-3 w-3" />
                  </button>
                </div>
              </div>
              {v.sentence && (
                <div className="text-[11px] italic text-[var(--ink-2)]">&ldquo;{v.sentence}&rdquo;</div>
              )}
            </div>
          ))}
        </div>
      )}
    </section>
  );
};
