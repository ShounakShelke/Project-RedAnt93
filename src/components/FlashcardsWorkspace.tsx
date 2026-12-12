import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  AlertCircle,
  BookOpen,
  Check,
  Download,
  Headphones,
  Layers,
  Maximize2,
  Minimize2,
  Pencil,
  Play,
  Plus,
  RefreshCw,
  RotateCcw,
  SkipForward,
  Sparkles,
  Trash2,
  Upload,
  Volume2,
  X,
} from 'lucide-react';
import {
  buildStudyDeck,
  type DeckFocus,
  findDuplicateCard,
  formatFullWord,
  getRevisitQueueCards,
  isCardInWeeklyCooldown,
  judgeAnswer,
  type JudgeResult,
  type PracticeDirection,
} from '../lib/flashcardUtils';
import type { FlashcardItem, LangMode } from '../types';

interface FlashcardsWorkspaceProps {
  cards: FlashcardItem[];
  defaultMode: LangMode;
  isFullscreen?: boolean;
  onToggleFullscreen?: () => void;
  onUpsert: (
    card: Omit<FlashcardItem, 'id' | 'created_at' | 'review_count' | 'weak'> & {
      id?: string;
      weak?: boolean;
    }
  ) => { ok: boolean; duplicate?: FlashcardItem };
  onDelete: (id: string) => void;
  onRecordResult: (id: string, isCorrect: boolean) => void;
  onBulkImport: (
    cards: Array<Omit<FlashcardItem, 'id' | 'created_at' | 'review_count'>>
  ) => { added: number; skipped: number };
  onClose: () => void;
}

type QuizLangFilter = 'en-de' | 'en' | 'de';
type DictFilter = 'all' | 'de' | 'en' | 'weak' | 'mastered' | 'custom';

const LEVEL_OPTIONS = ['ALL', 'A1', 'A2', 'A2/B1', 'AWL', 'B2', 'C1', 'IELTS', 'Custom'];

function speakText(text: string, lang: 'en' | 'de', rate = 0.94) {
  if (typeof window === 'undefined' || !('speechSynthesis' in window)) return;
  window.speechSynthesis.cancel();
  const utter = new SpeechSynthesisUtterance(text);
  utter.lang = lang === 'de' ? 'de-DE' : 'en-GB';
  utter.rate = rate;
  window.speechSynthesis.speak(utter);
}

export const FlashcardsWorkspace: React.FC<FlashcardsWorkspaceProps> = ({
  cards,
  defaultMode,
  isFullscreen = false,
  onToggleFullscreen,
  onUpsert,
  onDelete,
  onRecordResult,
  onBulkImport,
  onClose,
}) => {
  const [tab, setTab] = useState<'quiz' | 'manage' | 'import'>('quiz');
  const [sessionStarted, setSessionStarted] = useState(false);

  // Manage / Add Form state
  const [editingId, setEditingId] = useState<string | undefined>(undefined);
  const [prompt, setPrompt] = useState('');
  const [answer, setAnswer] = useState('');
  const [artikel, setArtikel] = useState('');
  const [sentence, setSentence] = useState('');
  const [lang, setLang] = useState<'en' | 'de'>(defaultMode === 'en' ? 'en' : 'de');
  const [dupError, setDupError] = useState<FlashcardItem | null>(null);
  const [search, setSearch] = useState('');
  const [dictFilter, setDictFilter] = useState<DictFilter>('all');
  const [dictLevel, setDictLevel] = useState<string>('ALL');
  const [visibleLimit, setVisibleLimit] = useState(50);

  // Gemini Notebook Quiz & Multi-Round Re-Ask state
  const [quizFilter, setQuizFilter] = useState<QuizLangFilter>(defaultMode);
  const [direction, setDirection] = useState<PracticeDirection>('meaning-to-word');
  const [focus, setFocus] = useState<DeckFocus>('smart');
  const [levelFilter, setLevelFilter] = useState<string>('ALL');
  const [quizCount, setQuizCount] = useState<10 | 15 | 20 | 30>(15);

  const [deck, setDeck] = useState<FlashcardItem[]>(() =>
    buildStudyDeck(cards, {
      langFilter: defaultMode,
      focus: 'smart',
      levelFilter: 'ALL',
      count: 15,
    })
  );
  const [quizIdx, setQuizIdx] = useState(0);
  const [roundNum, setRoundNum] = useState(1);
  const [roundMissed, setRoundMissed] = useState<FlashcardItem[]>([]);
  const [endRequeuedIds, setEndRequeuedIds] = useState<Set<string>>(() => new Set());
  const [quizInput, setQuizInput] = useState('');
  const [evalRes, setEvalRes] = useState<JudgeResult | null>(null);
  const [revealedWithoutSubmit, setRevealedWithoutSubmit] = useState(false);
  const [wasSkipped, setWasSkipped] = useState(false);
  const [cardDecisionCorrect, setCardDecisionCorrect] = useState<boolean | null>(null);
  const [score, setScore] = useState({ correct: 0, total: 0 });
  const [roundFinished, setRoundFinished] = useState(false);

  // Import state
  const [importText, setImportText] = useState('');
  const fileRef = useRef<HTMLInputElement>(null);
  const quizInputRef = useRef<HTMLInputElement>(null);

  const weakCount = useMemo(() => cards.filter((c) => c.weak).length, [cards]);
  const revisitQBCount = useMemo(() => getRevisitQueueCards(cards).length, [cards]);
  const weeklyCooldownCount = useMemo(
    () => cards.filter((c) => isCardInWeeklyCooldown(c)).length,
    [cards]
  );
  const masteredCount = cards.length - weakCount;
  const customCount = useMemo(() => cards.filter((c) => !c.is_base).length, [cards]);

  // Live duplicate detection while user types a new word
  const liveDuplicate = useMemo(() => {
    if (!answer.trim()) return undefined;
    return findDuplicateCard(cards, answer, lang, artikel, editingId);
  }, [cards, answer, lang, artikel, editingId]);

  const filteredCards = useMemo(() => {
    const q = search.trim().toLowerCase();
    return cards.filter((c) => {
      if (dictFilter === 'de' && c.lang !== 'de') return false;
      if (dictFilter === 'en' && c.lang !== 'en') return false;
      if (dictFilter === 'weak' && !c.weak) return false;
      if (dictFilter === 'mastered' && c.weak) return false;
      if (dictFilter === 'custom' && c.is_base) return false;
      if (dictLevel !== 'ALL' && (c.level || '') !== dictLevel) return false;
      if (!q) return true;
      return (
        c.prompt.toLowerCase().includes(q) ||
        c.answer.toLowerCase().includes(q) ||
        (c.code || '').toLowerCase().includes(q) ||
        (c.level || '').toLowerCase().includes(q) ||
        c.sentence.toLowerCase().includes(q)
      );
    });
  }, [cards, search, dictFilter, dictLevel]);

  useEffect(() => {
    setVisibleLimit(50);
  }, [search, dictFilter, dictLevel]);

  const speakCardAudio = (card: FlashcardItem, rate = 0.92) => {
    speakText(formatFullWord(card), card.lang, rate);
  };

  const resetForm = () => {
    setEditingId(undefined);
    setPrompt('');
    setAnswer('');
    setArtikel('');
    setSentence('');
    setDupError(null);
  };

  const handleSaveCard = (e: React.FormEvent) => {
    e.preventDefault();
    if (!prompt.trim() || !answer.trim()) return;
    const res = onUpsert({
      id: editingId,
      prompt: prompt.trim(),
      answer: answer.trim(),
      artikel: lang === 'de' ? artikel.trim().toLowerCase() : '',
      sentence: sentence.trim(),
      lang,
    });
    if (!res.ok) {
      setDupError(res.duplicate || liveDuplicate || null);
      return;
    }
    resetForm();
  };

  const startEditCard = (c: FlashcardItem) => {
    setEditingId(c.id);
    setPrompt(c.prompt);
    setAnswer(c.answer);
    setArtikel(c.artikel);
    setSentence(c.sentence);
    setLang(c.lang);
    setDupError(null);
    setTab('manage');
  };

  const startRoundWithDeck = (
    nextDeck: FlashcardItem[],
    nextRoundNumber: number,
    dirOverride?: PracticeDirection,
    enterPractice = true
  ) => {
    const activeDir = dirOverride || direction;
    setDeck(nextDeck);
    setQuizIdx(0);
    setRoundNum(nextRoundNumber);
    setRoundMissed([]);
    setEndRequeuedIds(new Set());
    setQuizInput('');
    setEvalRes(null);
    setRevealedWithoutSubmit(false);
    setWasSkipped(false);
    setCardDecisionCorrect(null);
    setScore({ correct: 0, total: 0 });
    setRoundFinished(false);
    if (enterPractice) setSessionStarted(true);
    setTab('quiz');
    if (enterPractice && nextDeck[0] && activeDir === 'dictation') {
      setTimeout(() => speakCardAudio(nextDeck[0]), 180);
    }
    if (enterPractice) {
      setTimeout(() => quizInputRef.current?.focus(), 80);
    }
  };

  const beginFreshSession = (opts?: {
    langFilter?: QuizLangFilter;
    focus?: DeckFocus;
    levelFilter?: string;
    count?: 10 | 15 | 20 | 30;
    direction?: PracticeDirection;
    startImmediately?: boolean;
  }) => {
    const lf = opts?.langFilter ?? quizFilter;
    const fc = opts?.focus ?? focus;
    const lv = opts?.levelFilter ?? levelFilter;
    const ct = opts?.count ?? quizCount;
    const dr = opts?.direction ?? direction;

    const generated = buildStudyDeck(cards, {
      langFilter: lf,
      focus: fc,
      levelFilter: lv,
      count: ct,
    });
    startRoundWithDeck(generated, 1, dr, opts?.startImmediately ?? true);
  };

  const startNextMissedRound = () => {
    if (roundMissed.length === 0) return;
    const reshuffled = [...roundMissed].sort(() => Math.random() - 0.5);
    startRoundWithDeck(reshuffled, roundNum + 1, undefined, true);
  };

  const recordOutcome = (card: FlashcardItem, isCorrect: boolean, alreadyCounted: boolean) => {
    onRecordResult(card.id, isCorrect);
    setCardDecisionCorrect(isCorrect);
    if (!alreadyCounted) {
      setScore((s) => ({
        correct: s.correct + (isCorrect ? 1 : 0),
        total: s.total + 1,
      }));
    } else if (cardDecisionCorrect !== null && cardDecisionCorrect !== isCorrect) {
      setScore((s) => ({
        ...s,
        correct: Math.max(0, s.correct + (isCorrect ? 1 : -1)),
      }));
    }

    setRoundMissed((prev) => {
      const without = prev.filter((m) => m.id !== card.id);
      return isCorrect ? without : [...without, card];
    });
  };

  const submitQuizAnswer = () => {
    const card = deck[quizIdx];
    if (!card || evalRes || revealedWithoutSubmit) return;
    const res = judgeAnswer(card, quizInput, direction);
    setWasSkipped(false);
    setEvalRes(res);
    recordOutcome(card, res.correct, false);
  };

  const handleSkipCard = () => {
    const card = deck[quizIdx];
    if (!card || evalRes || revealedWithoutSubmit) return;
    setRevealedWithoutSubmit(true);
    setWasSkipped(true);
    recordOutcome(card, false, false);
    // Duolingo-style: reveal answer and push skipped card to the end of today's list (once per card) + Revisit QB
    if (!endRequeuedIds.has(card.id)) {
      setEndRequeuedIds((prev) => {
        const next = new Set(prev);
        next.add(card.id);
        return next;
      });
      setDeck((prev) => [...prev, card]);
    }
  };

  const nextQuizCard = () => {
    if (quizIdx + 1 < deck.length) {
      const nextIdx = quizIdx + 1;
      setQuizIdx(nextIdx);
      setQuizInput('');
      setEvalRes(null);
      setRevealedWithoutSubmit(false);
      setWasSkipped(false);
      setCardDecisionCorrect(null);
      if (direction === 'dictation' && deck[nextIdx]) {
        setTimeout(() => speakCardAudio(deck[nextIdx]), 160);
      }
      setTimeout(() => quizInputRef.current?.focus(), 60);
    } else {
      setRoundFinished(true);
    }
  };

  const exportData = (fmt: 'json' | 'csv') => {
    let content = '';
    let mime = 'application/json';
    let ext = 'json';
    if (fmt === 'json') {
      content = JSON.stringify(cards, null, 2);
    } else {
      mime = 'text/csv';
      ext = 'csv';
      const esc = (s: string) => `"${(s || '').replace(/"/g, '""')}"`;
      const rows = ['prompt,answer,artikel,sentence,lang,level,pos,plural_form,weak'];
      for (const c of cards) {
        rows.push(
          [
            esc(c.prompt),
            esc(c.answer),
            esc(c.artikel),
            esc(c.sentence),
            c.lang,
            esc(c.level || ''),
            esc(c.pos || ''),
            esc(c.plural_form || ''),
            String(c.weak),
          ].join(',')
        );
      }
      content = rows.join('\n');
    }
    const blob = new Blob([content], { type: mime });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `redant93-flashcards.${ext}`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const parseAndImport = (raw: string) => {
    const text = raw.trim();
    if (!text) return;
    try {
      if (text.startsWith('[') || text.startsWith('{')) {
        const parsed = JSON.parse(text);
        const arr = Array.isArray(parsed) ? parsed : [parsed];
        const valid = arr
          .filter((x) => x.prompt && x.answer)
          .map((x) => ({
            prompt: String(x.prompt),
            answer: String(x.answer),
            artikel: String(x.artikel || ''),
            sentence: String(x.sentence || ''),
            lang: (x.lang === 'en' ? 'en' : 'de') as 'en' | 'de',
            weak: x.weak !== undefined ? Boolean(x.weak) : true,
          }));
        if (valid.length) {
          onBulkImport(valid);
          setImportText('');
          setTab('manage');
        }
        return;
      }

      const lines = text.split(/\r?\n/).filter((l) => l.trim());
      const start = lines[0]?.toLowerCase().includes('prompt') ? 1 : 0;
      const imported: Array<Omit<FlashcardItem, 'id' | 'created_at' | 'review_count'>> = [];
      for (let i = start; i < lines.length; i++) {
        const cols =
          lines[i]
            .match(/(".*?"|[^",\s]+)(?=\s*,|\s*$)/g)
            ?.map((c) => c.replace(/^"|"$/g, '').replace(/""/g, '"')) || lines[i].split(',');
        if (cols.length >= 2 && cols[0].trim() && cols[1].trim()) {
          imported.push({
            prompt: cols[0].trim(),
            answer: cols[1].trim(),
            artikel: (cols[2] || '').trim(),
            sentence: (cols[3] || '').trim(),
            lang: cols[4]?.trim() === 'en' ? 'en' : 'de',
            weak: cols[5]?.trim() === 'false' ? false : true,
          });
        }
      }
      if (imported.length) {
        onBulkImport(imported);
        setImportText('');
        setTab('manage');
      }
    } catch {
      // Ignore malformed parse silently
    }
  };

  const activeCard = deck[quizIdx];
  const isRevealed = Boolean(evalRes) || revealedWithoutSubmit;
  const progressPct = deck.length ? Math.round(((quizIdx + (isRevealed ? 1 : 0)) / deck.length) * 100) : 0;

  return (
    <div className={isFullscreen ? 'mx-auto flex min-h-full max-w-[820px] flex-col justify-between space-y-4' : 'space-y-4'}>
      {/* Header */}
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <h2 className="font-display text-xl font-bold tracking-tight">
            Notebook Flashcards ({cards.length.toLocaleString()})
          </h2>
          <p className="text-xs text-[var(--ink-2)]">
            {revisitQBCount} Revisit QB · {weeklyCooldownCount} Weekly Mastered · {customCount} Custom
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-1.5">
          <button
            type="button"
            onClick={() => {
              resetForm();
              setTab('manage');
            }}
            className="chip-btn px-2.5 py-1.5"
            title="Quick Add Flashcard"
            aria-label="Add flashcard"
          >
            <Plus className="h-3.5 w-3.5" />
          </button>
          <div className="seg">
            <button
              type="button"
              onClick={() => setTab('quiz')}
              className={`seg-btn ${tab === 'quiz' ? 'active bg-[var(--ink)]' : ''}`}
            >
              Study &amp; Quiz
            </button>
            <button
              type="button"
              onClick={() => setTab('manage')}
              className={`seg-btn ${tab === 'manage' ? 'active bg-[var(--ink)]' : ''}`}
            >
              Dictionary &amp; Add
            </button>
            <button
              type="button"
              onClick={() => setTab('import')}
              className={`seg-btn ${tab === 'import' ? 'active bg-[var(--ink)]' : ''}`}
            >
              CSV / JSON
            </button>
          </div>
          {onToggleFullscreen && (
            <button
              type="button"
              onClick={onToggleFullscreen}
              className="chip-btn px-2.5 py-1.5"
              title={isFullscreen ? 'Exit Fullscreen' : 'Fullscreen Practice'}
              aria-label={isFullscreen ? 'Exit Fullscreen' : 'Enter Fullscreen'}
            >
              {isFullscreen ? <Minimize2 className="h-3.5 w-3.5" /> : <Maximize2 className="h-3.5 w-3.5" />}
            </button>
          )}
          <button type="button" onClick={onClose} className="chip-btn px-2.5 py-1.5" aria-label="Close">
            <X className="h-4 w-4" />
          </button>
        </div>
      </div>

      {/* TAB 1: LAUNCH SCREEN (WHITE START BUTTON) OR DUOLINGO/NOTEBOOK PRACTICE */}
      {tab === 'quiz' && (
        <div className="space-y-3.5">
          {/* Compact Session Builder Bar */}
          <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-[var(--border-outer)] bg-[var(--surface-sub)] p-2.5">
            <div className="flex flex-wrap items-center gap-1.5">
              <select
                value={quizFilter}
                onChange={(e) => {
                  const val = e.target.value as QuizLangFilter;
                  setQuizFilter(val);
                  beginFreshSession({ langFilter: val, startImmediately: sessionStarted });
                }}
                className="input-clean w-auto py-1.5 text-xs"
              >
                <option value="en-de">General (En + De)</option>
                <option value="de">Deutsch Only</option>
                <option value="en">English Only</option>
              </select>

              <select
                value={direction}
                onChange={(e) => {
                  const val = e.target.value as PracticeDirection;
                  setDirection(val);
                  beginFreshSession({ direction: val, startImmediately: sessionStarted });
                }}
                className="input-clean w-auto py-1.5 text-xs"
              >
                <option value="meaning-to-word">Meaning → Type Word</option>
                <option value="word-to-meaning">Word → Type Meaning</option>
                <option value="dictation">Listen &amp; Type</option>
              </select>

              <select
                value={focus}
                onChange={(e) => {
                  const val = e.target.value as DeckFocus;
                  setFocus(val);
                  beginFreshSession({ focus: val, startImmediately: sessionStarted });
                }}
                className="input-clean w-auto py-1.5 text-xs"
              >
                <option value="smart">Smart Mix (Due + Revisit QB)</option>
                <option value="weak">Revisit QB ({revisitQBCount})</option>
                <option value="level">By Level</option>
                <option value="custom">Custom Words</option>
              </select>

              {focus === 'level' && (
                <select
                  value={levelFilter}
                  onChange={(e) => {
                    const val = e.target.value;
                    setLevelFilter(val);
                    beginFreshSession({ levelFilter: val, startImmediately: sessionStarted });
                  }}
                  className="input-clean w-auto py-1.5 text-xs"
                >
                  {LEVEL_OPTIONS.map((lv) => (
                    <option key={lv} value={lv}>
                      {lv === 'ALL' ? 'All Levels' : lv}
                    </option>
                  ))}
                </select>
              )}

              <select
                value={quizCount}
                onChange={(e) => {
                  const val = Number(e.target.value) as 10 | 15 | 20 | 30;
                  setQuizCount(val);
                  beginFreshSession({ count: val, startImmediately: sessionStarted });
                }}
                className="input-clean w-auto py-1.5 text-xs"
              >
                <option value={10}>10 Cards</option>
                <option value={15}>15 Cards</option>
                <option value={20}>20 Cards</option>
                <option value={30}>30 Cards</option>
              </select>
            </div>

            {sessionStarted && (
              <button
                type="button"
                onClick={() => beginFreshSession({ startImmediately: true })}
                className="chip-btn accent px-3 py-1.5 text-xs"
                title="Generate a new shuffled study set"
              >
                <RefreshCw className="h-3.5 w-3.5" />
                <span>New Set</span>
              </button>
            )}
          </div>

          {!sessionStarted ? (
            /* Launch Screen with White Start Button & + Add Sign */
            <div className="space-y-5 rounded-xl border border-[var(--border-outer)] bg-[var(--surface-sub)] p-6 text-center sm:p-8">
              <div className="inline-flex items-center gap-1.5 rounded-md bg-[var(--accent-soft)] px-3 py-1 font-mono text-[11px] font-semibold text-[var(--accent)]">
                <Sparkles className="h-3.5 w-3.5" />
                <span>Ready · {deck.length} Cards Queued</span>
              </div>

              <div className="space-y-1">
                <h3 className="font-display text-2xl font-bold tracking-tight text-[var(--ink)]">
                  Gemini Notebook × Duolingo Session
                </h3>
                <p className="mx-auto max-w-md text-xs leading-relaxed text-[var(--ink-2)]">
                  Right answers schedule once a week (7d). Wrong answers go to the Revisit QB for
                  the next round. Skip reveals the answer and replays it at the end of today&apos;s
                  list.
                </p>
              </div>

              <div className="mx-auto grid max-w-lg grid-cols-3 gap-2.5 text-left">
                <div className="rounded-xl border border-[var(--border-outer)] bg-[var(--surface)] p-3">
                  <div className="font-mono text-[10px] uppercase text-[var(--ink-3)]">
                    Revisit QB
                  </div>
                  <div className="mt-0.5 font-mono text-lg font-bold text-amber-400">
                    {revisitQBCount}
                  </div>
                </div>
                <div className="rounded-xl border border-[var(--border-outer)] bg-[var(--surface)] p-3">
                  <div className="font-mono text-[10px] uppercase text-[var(--ink-3)]">
                    7d Mastered
                  </div>
                  <div className="mt-0.5 font-mono text-lg font-bold text-emerald-400">
                    {weeklyCooldownCount}
                  </div>
                </div>
                <div className="rounded-xl border border-[var(--border-outer)] bg-[var(--surface)] p-3">
                  <div className="font-mono text-[10px] uppercase text-[var(--ink-3)]">
                    Total Bank
                  </div>
                  <div className="mt-0.5 font-mono text-lg font-bold text-[var(--ink)]">
                    {cards.length.toLocaleString()}
                  </div>
                </div>
              </div>

              <div className="flex flex-wrap items-center justify-center gap-3 pt-1">
                <button
                  type="button"
                  onClick={() => {
                    resetForm();
                    setTab('manage');
                  }}
                  className="chip-btn px-4 py-3 text-xs font-semibold"
                >
                  <Plus className="h-4 w-4" />
                  <span>Add Flashcard</span>
                </button>
                <button
                  type="button"
                  onClick={() => beginFreshSession({ startImmediately: true })}
                  className="inline-flex cursor-pointer items-center gap-2 rounded-lg border border-black/15 bg-white px-7 py-3 text-sm font-bold text-[#09090b] shadow-[0_10px_28px_rgba(255,255,255,0.2)] transition-transform hover:-translate-y-0.5 hover:bg-zinc-100 active:scale-[0.98]"
                >
                  <Play className="h-4 w-4 fill-current" />
                  <span>Start</span>
                </button>
              </div>
            </div>
          ) : deck.length === 0 ? (
            <div className="rounded-xl border border-[var(--border-outer)] bg-[var(--surface-sub)] p-8 text-center">
              <p className="text-sm text-[var(--ink-2)]">
                No cards match this filter ({quizFilter === 'en-de' ? 'General' : quizFilter.toUpperCase()} · {focus}).
              </p>
              <button
                type="button"
                onClick={() => {
                  setFocus('smart');
                  setLevelFilter('ALL');
                  beginFreshSession({ focus: 'smart', levelFilter: 'ALL', startImmediately: true });
                }}
                className="chip-btn accent mt-4 px-4 py-2"
              >
                Switch to Smart Mix
              </button>
            </div>
          ) : roundFinished ? (
            <div className="space-y-4 rounded-xl border border-[var(--border-outer)] bg-[var(--surface-sub)] p-6 text-center">
              <div className="inline-flex items-center gap-1.5 rounded-md bg-[var(--accent-soft)] px-3 py-1 font-mono text-[11px] font-semibold text-[var(--accent)]">
                <Sparkles className="h-3.5 w-3.5" />
                <span>Round {roundNum} Complete</span>
              </div>

              <div className="font-mono text-4xl font-bold text-[var(--ink)]">
                {score.correct} / {score.total}
              </div>

              {roundMissed.length > 0 ? (
                <>
                  <p className="text-xs text-[var(--ink-2)]">
                    <strong>{roundMissed.length}</strong> word{roundMissed.length > 1 ? 's' : ''} in
                    your <strong>Revisit QB</strong> — ready for <strong>Round {roundNum + 1}</strong>:
                  </p>
                  <div className="mx-auto max-h-40 max-w-lg space-y-1.5 overflow-y-auto text-left">
                    {roundMissed.map((m) => (
                      <div key={m.id} className="item-row py-1.5 text-xs">
                        <strong className="text-[var(--ink)]">{formatFullWord(m)}</strong>
                        <span className="truncate text-[var(--ink-2)]">{m.prompt}</span>
                      </div>
                    ))}
                  </div>
                  <div className="flex flex-wrap justify-center gap-2 pt-2">
                    <button
                      type="button"
                      onClick={startNextMissedRound}
                      className="chip-btn accent px-5 py-2.5 text-xs font-semibold"
                    >
                      <Play className="h-3.5 w-3.5" />
                      <span>
                        Start Round {roundNum + 1} (Re-ask {roundMissed.length} Missed/Skipped)
                      </span>
                    </button>
                    <button
                      type="button"
                      onClick={() => beginFreshSession({ startImmediately: true })}
                      className="chip-btn px-4 py-2.5 text-xs"
                    >
                      <RotateCcw className="h-3.5 w-3.5" />
                      <span>Fresh Batch</span>
                    </button>
                  </div>
                </>
              ) : (
                <>
                  <p className="text-xs text-emerald-400">
                    All words mastered! Scheduled for once-a-week (7-day) review in Supabase.
                  </p>
                  <div className="flex flex-wrap justify-center gap-2 pt-2">
                    <button
                      type="button"
                      onClick={() => beginFreshSession({ startImmediately: true })}
                      className="chip-btn accent px-5 py-2.5 text-xs font-semibold"
                    >
                      <Sparkles className="h-3.5 w-3.5" />
                      <span>Practice Next {quizCount} Words</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => setTab('manage')}
                      className="chip-btn px-4 py-2.5 text-xs"
                    >
                      <BookOpen className="h-3.5 w-3.5" />
                      <span>Browse Dictionary</span>
                    </button>
                  </div>
                </>
              )}
            </div>
          ) : activeCard ? (
            <div className="space-y-4 rounded-xl border border-[var(--border-outer)] bg-[var(--surface-sub)] p-5">
              {/* Top Meta & Progress */}
              <div className="space-y-2">
                <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
                  <div className="flex flex-wrap items-center gap-1.5">
                    <span
                      className={`rounded-md px-2.5 py-0.5 font-mono text-[10px] font-semibold ${
                        roundNum > 1
                          ? 'bg-amber-500/20 text-amber-300'
                          : 'bg-[var(--accent-soft)] text-[var(--accent)]'
                      }`}
                    >
                      {roundNum > 1 ? `ROUND ${roundNum} · REVISIT` : `ROUND 1`}
                    </span>
                    <span className="font-mono text-[11px] text-[var(--ink-2)]">
                      {quizIdx + 1} / {deck.length}
                    </span>
                    {activeCard.code && <span className="lang-tag">{activeCard.code}</span>}
                    {activeCard.level && <span className="lang-tag">{activeCard.level}</span>}
                    <span className="lang-tag uppercase">{activeCard.lang}</span>
                    {roundMissed.length > 0 && (
                      <span className="rounded-md bg-amber-500/15 px-2 py-0.5 font-mono text-[10px] text-amber-400">
                        Revisit QB: {roundMissed.length}
                      </span>
                    )}
                  </div>

                  <div className="flex items-center gap-1.5">
                    <button
                      type="button"
                      onClick={() => speakCardAudio(activeCard, 0.92)}
                      className="chip-btn px-2.5 py-1 text-[11px]"
                      title="Listen (Normal Speed)"
                    >
                      <Volume2 className="h-3.5 w-3.5" />
                      <span>Speak</span>
                    </button>
                    {direction === 'dictation' && (
                      <button
                        type="button"
                        onClick={() => speakCardAudio(activeCard, 0.72)}
                        className="chip-btn px-2.5 py-1 text-[11px]"
                        title="Listen Slowly"
                      >
                        <Headphones className="h-3.5 w-3.5" />
                        <span>Slow</span>
                      </button>
                    )}
                  </div>
                </div>

                <div className="bar-track h-1.5">
                  <div className="bar-fill" style={{ width: `${progressPct}%` }} />
                </div>
              </div>

              {/* ---------------- TOP BOX: WORD + HINT ---------------- */}
              <div className="rounded-xl border border-[var(--border-outer)] bg-[var(--surface)] p-6 text-center">
                {direction === 'dictation' && !isRevealed ? (
                  <div className="space-y-2 py-2">
                    <div className="font-display text-lg font-semibold text-[var(--ink)]">
                      Listen &amp; Type What You Hear
                    </div>
                    <p className="text-xs text-[var(--ink-2)]">
                      (Hint:{' '}
                      {[
                        activeCard.pos,
                        activeCard.level,
                        activeCard.lang === 'de' ? 'Include der / die / das' : 'English spelling',
                      ]
                        .filter(Boolean)
                        .join(' · ')}
                      )
                    </p>
                    <button
                      type="button"
                      onClick={() => speakCardAudio(activeCard)}
                      className="chip-btn accent mx-auto mt-2 px-4 py-2 text-xs"
                    >
                      <Volume2 className="h-4 w-4" />
                      <span>Play Audio</span>
                    </button>
                  </div>
                ) : direction === 'word-to-meaning' ? (
                  <div className="space-y-1.5">
                    <div className="font-display text-2xl font-bold text-[var(--ink)] sm:text-3xl">
                      {formatFullWord(activeCard)}
                    </div>
                    <div className="text-xs text-[var(--ink-2)]">
                      (
                      {[
                        activeCard.pos && `POS: ${activeCard.pos}`,
                        activeCard.plural_form && `Forms: ${activeCard.plural_form}`,
                        activeCard.sentence && `Context: "${activeCard.sentence}"`,
                      ]
                        .filter(Boolean)
                        .join(' · ') ||
                        `Hint: Type ${activeCard.lang === 'de' ? 'English' : 'English'} meaning in your own words`}
                      )
                    </div>
                  </div>
                ) : (
                  <div className="space-y-1.5">
                    <div className="font-display text-xl font-bold leading-snug text-[var(--ink)] sm:text-2xl">
                      {activeCard.prompt}
                    </div>
                    <div className="text-xs text-[var(--ink-2)]">
                      (Hint:{' '}
                      {[
                        activeCard.lang === 'de' ? 'Deutsch (+ der/die/das)' : 'English word',
                        activeCard.pos,
                        activeCard.level,
                        activeCard.sentence && `"${activeCard.sentence}"`,
                      ]
                        .filter(Boolean)
                        .join(' · ')}
                      )
                    </div>
                  </div>
                )}
              </div>

              {/* ---------------- MIDDLE BOX: THEME-ADAPTABLE LIQUID GLASS ANSWER SPACE ---------------- */}
              <div className="glass rounded-xl p-4 transition-colors focus-within:border-[var(--accent)]">
                <label className="mb-1.5 block font-mono text-[10px] uppercase tracking-[0.14em] text-[var(--ink-3)]">
                  Your Answer
                </label>
                <input
                  ref={quizInputRef}
                  type="text"
                  value={quizInput}
                  disabled={isRevealed}
                  onChange={(e) => setQuizInput(e.target.value)}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter') {
                      if (isRevealed) nextQuizCard();
                      else submitQuizAnswer();
                    }
                  }}
                  placeholder={
                    direction === 'word-to-meaning'
                      ? 'Type meaning in your own words...'
                      : activeCard.lang === 'de'
                        ? 'Type German word (e.g. der Tisch / abfahren)...'
                        : 'Type English word...'
                  }
                  className="w-full bg-transparent font-mono text-base text-[var(--ink)] placeholder:text-[var(--ink-3)] focus:outline-none sm:text-lg"
                  autoFocus
                />

                {activeCard.lang === 'de' && direction !== 'word-to-meaning' && !isRevealed && (
                  <div className="mt-3 flex flex-wrap gap-1.5 border-t border-[var(--border-outer)] pt-2.5">
                    {['ä', 'ö', 'ü', 'ß', 'Ä', 'Ö', 'Ü'].map((ch) => (
                      <button
                        key={ch}
                        type="button"
                        onClick={() => {
                          setQuizInput((v) => v + ch);
                          quizInputRef.current?.focus();
                        }}
                        className="chip-btn px-2.5 py-1 font-mono text-xs"
                      >
                        {ch}
                      </button>
                    ))}
                  </div>
                )}
              </div>

              {/* ---------------- REVEALED VERDICT + NOTEBOOK BACK ---------------- */}
              {isRevealed && (
                <div className="space-y-2.5">
                  <div
                    className={`rounded-xl border px-3.5 py-2.5 text-xs font-medium ${
                      cardDecisionCorrect
                        ? evalRes?.caseWarning || evalRes?.closeMatch
                          ? 'border-amber-500/45 bg-amber-500/12 text-amber-300'
                          : 'border-emerald-500/45 bg-emerald-500/12 text-emerald-400'
                        : wasSkipped
                          ? 'border-amber-500/45 bg-amber-500/12 text-amber-300'
                          : 'border-red-500/45 bg-red-500/12 text-red-400'
                    }`}
                  >
                    {evalRes
                      ? cardDecisionCorrect
                        ? `${evalRes.message} · Scheduled for 7-day weekly review.`
                        : `${evalRes.message} · Saved to Revisit QB.`
                      : wasSkipped
                        ? 'Skipped — answer revealed & moved to end of today’s list + Revisit QB.'
                        : cardDecisionCorrect
                          ? 'Marked as Known! Scheduled for 7-day weekly review.'
                          : 'Saved to Revisit QB for next round.'}
                  </div>

                  <div className="rounded-xl border border-[var(--border-outer)] bg-[var(--surface)] p-4 text-xs">
                    <div className="flex flex-wrap items-baseline justify-between gap-2">
                      <div>
                        <span className="font-mono text-[10px] uppercase text-[var(--ink-3)]">
                          Correct Answer:{' '}
                        </span>
                        <strong className="font-display text-base text-[var(--ink)]">
                          {formatFullWord(activeCard)}
                        </strong>
                        {activeCard.plural_form && (
                          <span className="ml-2 font-mono text-[11px] text-[var(--ink-2)]">
                            ({activeCard.plural_form})
                          </span>
                        )}
                      </div>
                      <button
                        type="button"
                        onClick={() => speakCardAudio(activeCard)}
                        className="chip-btn px-2 py-1 text-[10px]"
                      >
                        <Volume2 className="h-3 w-3" />
                        <span>Hear</span>
                      </button>
                    </div>
                    <div className="mt-1.5 text-[var(--ink-2)]">
                      <span className="font-mono text-[10px] uppercase text-[var(--ink-3)]">
                        Meaning:{' '}
                      </span>
                      {activeCard.prompt}
                    </div>
                    {activeCard.sentence && (
                      <div className="mt-1 italic text-[var(--ink-3)]">
                        &ldquo;{activeCard.sentence}&rdquo;
                      </div>
                    )}
                  </div>
                </div>
              )}

              {/* ---------------- BOTTOM CORNERS: SKIP (LEFT) | CHECK / NEXT (RIGHT) ---------------- */}
              <div className="flex items-center justify-between gap-3 pt-1">
                {!isRevealed ? (
                  <>
                    <button
                      type="button"
                      onClick={handleSkipCard}
                      className="chip-btn px-4 py-2.5 text-xs font-semibold"
                      title="Reveal answer and move to end of today's list + Revisit QB"
                    >
                      <SkipForward className="h-3.5 w-3.5" />
                      <span>Skip</span>
                    </button>

                    <button
                      type="button"
                      onClick={submitQuizAnswer}
                      className="chip-btn accent px-5 py-2.5 text-xs font-semibold"
                    >
                      <Check className="h-3.5 w-3.5" />
                      <span>Check</span>
                    </button>
                  </>
                ) : (
                  <>
                    {cardDecisionCorrect ? (
                      <button
                        type="button"
                        onClick={() => recordOutcome(activeCard, false, true)}
                        className="chip-btn px-3.5 py-2 text-xs text-amber-300"
                      >
                        <Layers className="h-3.5 w-3.5" />
                        <span>Send to Revisit QB</span>
                      </button>
                    ) : (
                      <button
                        type="button"
                        onClick={() => recordOutcome(activeCard, true, true)}
                        className="chip-btn px-3.5 py-2 text-xs text-emerald-400"
                      >
                        <Check className="h-3.5 w-3.5" />
                        <span>I Knew It (7d Pass)</span>
                      </button>
                    )}

                    <button
                      type="button"
                      onClick={nextQuizCard}
                      className="chip-btn accent px-5 py-2.5 text-xs font-semibold"
                    >
                      <span>
                        {quizIdx + 1 < deck.length
                          ? 'Next →'
                          : roundMissed.length > 0
                            ? `Review Round ${roundNum} →`
                            : 'Finish →'}
                      </span>
                    </button>
                  </>
                )}
              </div>
            </div>
          ) : null}
        </div>
      )}

      {/* TAB 2: DICTIONARY BROWSER + ADD WORD WITH DUPLICATE GUARD */}
      {tab === 'manage' && (
        <div className="space-y-3.5">
          <form
            onSubmit={handleSaveCard}
            className="space-y-2.5 rounded-xl border border-[var(--border-outer)] bg-[var(--surface-sub)] p-3.5"
          >
            <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
              <input
                type="text"
                value={answer}
                onChange={(e) => {
                  setAnswer(e.target.value);
                  setDupError(null);
                }}
                placeholder="Word / Answer (e.g., der Tisch / mitigate)"
                className="input-clean"
              />
              <input
                type="text"
                value={prompt}
                onChange={(e) => setPrompt(e.target.value)}
                placeholder="Meaning / Prompt (e.g., the table)"
                className="input-clean"
              />
            </div>

            {(dupError || liveDuplicate) && (
              <div className="flex items-start gap-2 rounded-xl border border-amber-500/45 bg-amber-500/12 px-3 py-2 text-xs text-amber-300">
                <AlertCircle className="mt-0.5 h-3.5 w-3.5 shrink-0" />
                <div>
                  <strong>Word already there in dictionary:</strong>{' '}
                  {formatFullWord(dupError || liveDuplicate!)} — {(dupError || liveDuplicate!).prompt}
                  {(dupError || liveDuplicate!).code ? ` [${(dupError || liveDuplicate!).code}]` : ''}
                  {'. Duplicate will not be added.'}
                </div>
              </div>
            )}

            <div className="grid grid-cols-1 gap-2 sm:grid-cols-3">
              <select
                value={lang}
                onChange={(e) => setLang(e.target.value as 'en' | 'de')}
                className="input-clean"
              >
                <option value="de">Deutsch (de-DE)</option>
                <option value="en">English (en-GB)</option>
              </select>

              {lang === 'de' && (
                <select
                  value={artikel}
                  onChange={(e) => setArtikel(e.target.value)}
                  className="input-clean"
                >
                  <option value="">No Artikel / Verb / Adj</option>
                  <option value="der">der (Maskulin)</option>
                  <option value="die">die (Feminin / Pl.)</option>
                  <option value="das">das (Neutrum)</option>
                </select>
              )}

              <input
                type="text"
                value={sentence}
                onChange={(e) => setSentence(e.target.value)}
                placeholder="Example sentence (optional)"
                className={`input-clean ${lang === 'en' ? 'sm:col-span-2' : ''}`}
              />
            </div>

            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex flex-wrap gap-1">
                {['ä', 'ö', 'ü', 'ß', 'Ä', 'Ö', 'Ü'].map((ch) => (
                  <button
                    key={ch}
                    type="button"
                    onClick={() => setAnswer((a) => a + ch)}
                    className="chip-btn px-2 py-1 font-mono text-xs"
                  >
                    {ch}
                  </button>
                ))}
              </div>
              <div className="flex gap-2">
                {editingId && (
                  <button type="button" onClick={resetForm} className="chip-btn px-3 py-1.5">
                    Cancel
                  </button>
                )}
                <button
                  type="submit"
                  disabled={Boolean(liveDuplicate)}
                  className="chip-btn accent px-4 py-1.5 disabled:opacity-45"
                >
                  <Plus className="h-3.5 w-3.5" />
                  <span>{editingId ? 'Update Card' : 'Add Flashcard'}</span>
                </button>
              </div>
            </div>
          </form>

          {/* Dictionary Filters */}
          <div className="flex flex-wrap items-center gap-1.5">
            {(
              [
                ['all', `All (${cards.length.toLocaleString()})`],
                ['de', 'Deutsch'],
                ['en', 'English'],
                ['weak', `Weak (${weakCount.toLocaleString()})`],
                ['mastered', `Mastered (${masteredCount.toLocaleString()})`],
                ['custom', `Custom (${customCount})`],
              ] as Array<[DictFilter, string]>
            ).map(([id, label]) => (
              <button
                key={id}
                type="button"
                onClick={() => setDictFilter(id)}
                className={`chip-btn px-2.5 py-1 text-[11px] ${dictFilter === id ? 'accent' : ''}`}
              >
                {label}
              </button>
            ))}

            <select
              value={dictLevel}
              onChange={(e) => setDictLevel(e.target.value)}
              className="input-clean ml-auto w-auto py-1 text-xs"
            >
              {LEVEL_OPTIONS.map((lv) => (
                <option key={lv} value={lv}>
                  {lv === 'ALL' ? 'All Levels' : lv}
                </option>
              ))}
            </select>
          </div>

          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search 5,541+ words, meanings, levels (A1, AWL, IELTS), or codes (DE-0001)..."
            className="input-clean"
          />

          <div className="max-h-[260px] space-y-2 overflow-y-auto pr-1">
            {filteredCards.length === 0 ? (
              <div className="py-6 text-center text-xs text-[var(--ink-3)]">
                No matching flashcards found.
              </div>
            ) : (
              <>
                {filteredCards.slice(0, visibleLimit).map((c) => {
                  const fullAnswer = formatFullWord(c);
                  return (
                    <div key={c.id} className="item-row">
                      <div className="min-w-0 flex-1">
                        <div className="flex flex-wrap items-center gap-1.5">
                          <strong className="text-[var(--ink)]">{fullAnswer}</strong>
                          {c.plural_form && (
                            <span className="font-mono text-[10px] text-[var(--ink-3)]">
                              ({c.plural_form})
                            </span>
                          )}
                          <span className="text-[var(--ink-3)]">←</span>
                          <span className="text-xs text-[var(--ink-2)]">{c.prompt}</span>
                        </div>
                        {c.sentence && (
                          <div className="mt-0.5 truncate text-[11px] italic text-[var(--ink-3)]">
                            &ldquo;{c.sentence}&rdquo;
                          </div>
                        )}
                      </div>
                      <div className="flex shrink-0 items-center gap-1">
                        {c.level && <span className="lang-tag">{c.level}</span>}
                        <span
                          className={`lang-tag ${
                            c.weak
                              ? 'border-red-500/40 text-red-400'
                              : 'border-emerald-500/40 text-emerald-400'
                          }`}
                        >
                          {c.weak ? 'Weak' : 'Mastered'}
                        </span>
                        <span className="lang-tag">{c.lang}</span>
                        <button
                          type="button"
                          onClick={() => speakText(fullAnswer, c.lang)}
                          className="rounded p-1 text-[var(--ink-3)] hover:text-[var(--accent)]"
                          title="Listen (TTS)"
                        >
                          <Volume2 className="h-3.5 w-3.5" />
                        </button>
                        <button
                          type="button"
                          onClick={() => startEditCard(c)}
                          className="rounded p-1 text-[var(--ink-3)] hover:text-[var(--ink)]"
                          title="Edit / Add personal sentence"
                        >
                          <Pencil className="h-3.5 w-3.5" />
                        </button>
                        {!c.is_base && (
                          <button
                            type="button"
                            onClick={() => onDelete(c.id)}
                            className="rounded p-1 text-[var(--ink-3)] hover:text-red-400"
                            title="Delete custom card"
                          >
                            <Trash2 className="h-3.5 w-3.5" />
                          </button>
                        )}
                      </div>
                    </div>
                  );
                })}
                {filteredCards.length > visibleLimit && (
                  <button
                    type="button"
                    onClick={() => setVisibleLimit((v) => v + 50)}
                    className="chip-btn w-full justify-center py-2 text-xs"
                  >
                    Show 50 more ({filteredCards.length - visibleLimit} remaining)
                  </button>
                )}
              </>
            )}
          </div>
        </div>
      )}

      {/* TAB 3: BULK CSV / JSON IMPORT & EXPORT */}
      {tab === 'import' && (
        <div className="space-y-3">
          <div className="flex flex-wrap gap-2">
            <button type="button" onClick={() => exportData('json')} className="chip-btn px-3.5 py-2">
              <Download className="h-3.5 w-3.5" />
              <span>Export JSON</span>
            </button>
            <button type="button" onClick={() => exportData('csv')} className="chip-btn px-3.5 py-2">
              <Download className="h-3.5 w-3.5" />
              <span>Export CSV</span>
            </button>
            <button
              type="button"
              onClick={() => fileRef.current?.click()}
              className="chip-btn accent px-3.5 py-2"
            >
              <Upload className="h-3.5 w-3.5" />
              <span>Upload CSV / JSON File</span>
            </button>
            <input
              ref={fileRef}
              type="file"
              accept=".csv,.json,.txt"
              className="hidden"
              onChange={(e) => {
                const file = e.target.files?.[0];
                if (!file) return;
                file.text().then((txt) => parseAndImport(txt));
              }}
            />
          </div>

          <p className="text-[11px] text-[var(--ink-3)]">
            Duplicates already present in the 5,541-word dictionary or your custom deck are automatically skipped.
          </p>

          <textarea
            rows={6}
            value={importText}
            onChange={(e) => setImportText(e.target.value)}
            placeholder={`Paste CSV (prompt,answer,artikel,sentence,lang) or JSON array:\n"the table","Tisch","der","Der Tisch ist groß.","de"`}
            className="input-clean font-mono text-xs"
          />
          <button
            type="button"
            onClick={() => parseAndImport(importText)}
            className="chip-btn accent w-full justify-center py-2.5"
          >
            Import New Cards (Auto-Skip Duplicates)
          </button>
        </div>
      )}
    </div>
  );
};
