import React, { useMemo, useRef, useState } from 'react';
import {
  Check,
  Download,
  Headphones,
  Pencil,
  Play,
  Plus,
  RotateCcw,
  Trash2,
  Upload,
  Volume2,
  X,
} from 'lucide-react';
import type { FlashcardItem, LangMode } from '../types';

interface FlashcardsWorkspaceProps {
  cards: FlashcardItem[];
  defaultMode: LangMode;
  onUpsert: (
    card: Omit<FlashcardItem, 'id' | 'created_at' | 'review_count' | 'weak'> & {
      id?: string;
      weak?: boolean;
    }
  ) => void;
  onDelete: (id: string) => void;
  onRecordResult: (id: string, isCorrect: boolean) => void;
  onBulkImport: (
    cards: Array<Omit<FlashcardItem, 'id' | 'created_at' | 'review_count'>>
  ) => void;
  onClose: () => void;
}

type QuizLangFilter = 'en-de' | 'en' | 'de';

function levenshtein(a: string, b: string): number {
  const m = a.length;
  const n = b.length;
  const dp: number[][] = Array.from({ length: m + 1 }, () => Array(n + 1).fill(0));
  for (let i = 0; i <= m; i++) dp[i][0] = i;
  for (let j = 0; j <= n; j++) dp[0][j] = j;
  for (let i = 1; i <= m; i++) {
    for (let j = 1; j <= n; j++) {
      dp[i][j] =
        a[i - 1] === b[j - 1]
          ? dp[i - 1][j - 1]
          : 1 + Math.min(dp[i - 1][j], dp[i][j - 1], dp[i - 1][j - 1]);
    }
  }
  return dp[m][n];
}

function speakText(text: string, lang: 'en' | 'de') {
  if (typeof window === 'undefined' || !('speechSynthesis' in window)) return;
  window.speechSynthesis.cancel();
  const utter = new SpeechSynthesisUtterance(text);
  utter.lang = lang === 'de' ? 'de-DE' : 'en-GB';
  utter.rate = 0.94;
  window.speechSynthesis.speak(utter);
}

function buildWeightedDeck(
  cards: FlashcardItem[],
  filter: QuizLangFilter,
  count: 10 | 15 | 20
): FlashcardItem[] {
  const pool = cards.filter((c) => filter === 'en-de' || c.lang === filter);
  if (!pool.length) return [];

  const targetCount = Math.min(count, pool.length);
  const weakPool = [...pool.filter((c) => c.weak)].sort(() => Math.random() - 0.5);
  const masteredPool = [...pool.filter((c) => !c.weak)].sort(() => Math.random() - 0.5);

  const weakTarget = Math.round(targetCount * 0.6);
  const selected: FlashcardItem[] = [];

  selected.push(...weakPool.slice(0, weakTarget));
  const remAfterWeak = targetCount - selected.length;
  selected.push(...masteredPool.slice(0, remAfterWeak));

  if (selected.length < targetCount) {
    const usedIds = new Set(selected.map((s) => s.id));
    const extras = [...weakPool, ...masteredPool].filter((c) => !usedIds.has(c.id));
    selected.push(...extras.slice(0, targetCount - selected.length));
  }

  return selected.sort(() => Math.random() - 0.5);
}

interface EvalResult {
  correct: boolean;
  exact: boolean;
  caseWarning: boolean;
  artikelMismatch: boolean;
  expectedFull: string;
  message: string;
}

function evaluateAnswer(card: FlashcardItem, rawInput: string): EvalResult {
  const expectedFull =
    card.lang === 'de' && card.artikel && !/^(der|die|das)\s+/i.test(card.answer.trim())
      ? `${card.artikel} ${card.answer.trim()}`
      : card.answer.trim();
  const userTrim = rawInput.trim();

  if (card.lang === 'de') {
    const expMatch = expectedFull.match(/^(der|die|das)\s+(.+)$/i);
    const usrMatch = userTrim.match(/^(der|die|das)\s+(.+)$/i);

    if (expMatch) {
      const expArt = expMatch[1].toLowerCase();
      const expWord = expMatch[2].trim();
      if (!usrMatch) {
        return {
          correct: false,
          exact: false,
          caseWarning: false,
          artikelMismatch: true,
          expectedFull,
          message: `Missing German Artikel (${expArt}). Expected "${expectedFull}".`,
        };
      }
      const usrArt = usrMatch[1].toLowerCase();
      const usrWord = usrMatch[2].trim();
      if (usrArt !== expArt) {
        return {
          correct: false,
          exact: false,
          caseWarning: false,
          artikelMismatch: true,
          expectedFull,
          message: `Wrong Artikel "${usrArt}" — expected "${expArt} ${expWord}".`,
        };
      }
      if (usrWord === expWord) {
        return {
          correct: true,
          exact: true,
          caseWarning: false,
          artikelMismatch: false,
          expectedFull,
          message: `Exact match: ${expectedFull}`,
        };
      }
      if (usrWord.toLowerCase() === expWord.toLowerCase()) {
        return {
          correct: true,
          exact: false,
          caseWarning: true,
          artikelMismatch: false,
          expectedFull,
          message: `Correct word & Artikel, watch German capitalization: "${expectedFull}"`,
        };
      }
      return {
        correct: false,
        exact: false,
        caseWarning: false,
        artikelMismatch: false,
        expectedFull,
        message: `Spelling mismatch. Expected "${expectedFull}".`,
      };
    }

    if (userTrim === expectedFull) {
      return {
        correct: true,
        exact: true,
        caseWarning: false,
        artikelMismatch: false,
        expectedFull,
        message: `Exact match: ${expectedFull}`,
      };
    }
    if (userTrim.toLowerCase() === expectedFull.toLowerCase()) {
      return {
        correct: true,
        exact: false,
        caseWarning: true,
        artikelMismatch: false,
        expectedFull,
        message: `Correct! Watch capitalization: "${expectedFull}"`,
      };
    }
    return {
      correct: false,
      exact: false,
      caseWarning: false,
      artikelMismatch: false,
      expectedFull,
      message: `Expected "${expectedFull}" — flagged to Weak Bank.`,
    };
  }

  // English fuzzy match
  const uLow = userTrim.toLowerCase();
  const eLow = expectedFull.toLowerCase();
  if (uLow === eLow) {
    return {
      correct: true,
      exact: true,
      caseWarning: false,
      artikelMismatch: false,
      expectedFull,
      message: `Exact match: ${expectedFull}`,
    };
  }
  const dist = levenshtein(uLow, eLow);
  const tolerance = eLow.length >= 7 ? 2 : eLow.length >= 4 ? 1 : 0;
  if (dist <= tolerance && uLow.length > 0) {
    return {
      correct: true,
      exact: false,
      caseWarning: false,
      artikelMismatch: false,
      expectedFull,
      message: `Fuzzy match accepted (${dist} typo). Exact: "${expectedFull}"`,
    };
  }
  return {
    correct: false,
    exact: false,
    caseWarning: false,
    artikelMismatch: false,
    expectedFull,
    message: `Expected "${expectedFull}" — flagged to Weak Bank.`,
  };
}

export const FlashcardsWorkspace: React.FC<FlashcardsWorkspaceProps> = ({
  cards,
  defaultMode,
  onUpsert,
  onDelete,
  onRecordResult,
  onBulkImport,
  onClose,
}) => {
  const [tab, setTab] = useState<'manage' | 'quiz' | 'import'>('manage');
  const [editingId, setEditingId] = useState<string | undefined>(undefined);
  const [prompt, setPrompt] = useState('');
  const [answer, setAnswer] = useState('');
  const [artikel, setArtikel] = useState('');
  const [sentence, setSentence] = useState('');
  const [lang, setLang] = useState<'en' | 'de'>(defaultMode === 'en' ? 'en' : 'de');
  const [search, setSearch] = useState('');

  // Quiz state
  const [quizFilter, setQuizFilter] = useState<QuizLangFilter>(defaultMode);
  const [quizCount, setQuizCount] = useState<10 | 15 | 20>(10);
  const [dictationMode, setDictationMode] = useState(false);
  const [deck, setDeck] = useState<FlashcardItem[]>([]);
  const [quizIdx, setQuizIdx] = useState(0);
  const [quizInput, setQuizInput] = useState('');
  const [evalRes, setEvalRes] = useState<EvalResult | null>(null);
  const [score, setScore] = useState({ correct: 0, total: 0 });
  const [quizFinished, setQuizFinished] = useState(false);

  // Import state
  const [importText, setImportText] = useState('');
  const fileRef = useRef<HTMLInputElement>(null);
  const quizInputRef = useRef<HTMLInputElement>(null);

  const weakCount = useMemo(() => cards.filter((c) => c.weak).length, [cards]);
  const filteredCards = useMemo(() => {
    const q = search.trim().toLowerCase();
    if (!q) return cards;
    return cards.filter(
      (c) =>
        c.prompt.toLowerCase().includes(q) ||
        c.answer.toLowerCase().includes(q) ||
        c.sentence.toLowerCase().includes(q)
    );
  }, [cards, search]);

  const resetForm = () => {
    setEditingId(undefined);
    setPrompt('');
    setAnswer('');
    setArtikel('');
    setSentence('');
  };

  const handleSaveCard = (e: React.FormEvent) => {
    e.preventDefault();
    if (!prompt.trim() || !answer.trim()) return;
    onUpsert({
      id: editingId,
      prompt: prompt.trim(),
      answer: answer.trim(),
      artikel: lang === 'de' ? artikel.trim().toLowerCase() : '',
      sentence: sentence.trim(),
      lang,
    });
    resetForm();
  };

  const startEditCard = (c: FlashcardItem) => {
    setEditingId(c.id);
    setPrompt(c.prompt);
    setAnswer(c.answer);
    setArtikel(c.artikel);
    setSentence(c.sentence);
    setLang(c.lang);
    setTab('manage');
  };

  const beginQuiz = () => {
    const generated = buildWeightedDeck(cards, quizFilter, quizCount);
    setDeck(generated);
    setQuizIdx(0);
    setQuizInput('');
    setEvalRes(null);
    setScore({ correct: 0, total: 0 });
    setQuizFinished(false);
    setTab('quiz');
    if (generated[0] && dictationMode) {
      const fullWord =
        generated[0].lang === 'de' && generated[0].artikel
          ? `${generated[0].artikel} ${generated[0].answer}`
          : generated[0].answer;
      setTimeout(() => speakText(fullWord, generated[0].lang), 180);
    }
  };

  const submitQuizAnswer = () => {
    const card = deck[quizIdx];
    if (!card || evalRes) return;
    const res = evaluateAnswer(card, quizInput);
    setEvalRes(res);
    onRecordResult(card.id, res.correct);
    setScore((s) => ({
      correct: s.correct + (res.correct ? 1 : 0),
      total: s.total + 1,
    }));
  };

  const nextQuizCard = () => {
    if (quizIdx + 1 < deck.length) {
      const nextIdx = quizIdx + 1;
      setQuizIdx(nextIdx);
      setQuizInput('');
      setEvalRes(null);
      if (dictationMode && deck[nextIdx]) {
        const fullWord =
          deck[nextIdx].lang === 'de' && deck[nextIdx].artikel
            ? `${deck[nextIdx].artikel} ${deck[nextIdx].answer}`
            : deck[nextIdx].answer;
        setTimeout(() => speakText(fullWord, deck[nextIdx].lang), 160);
      }
      setTimeout(() => quizInputRef.current?.focus(), 60);
    } else {
      setQuizFinished(true);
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
      const rows = ['prompt,answer,artikel,sentence,lang,weak'];
      for (const c of cards) {
        rows.push([esc(c.prompt), esc(c.answer), esc(c.artikel), esc(c.sentence), c.lang, String(c.weak)].join(','));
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

      // CSV parser (supports quoted fields)
      const lines = text.split(/\r?\n/).filter((l) => l.trim());
      const start = lines[0]?.toLowerCase().includes('prompt') ? 1 : 0;
      const imported: Array<Omit<FlashcardItem, 'id' | 'created_at' | 'review_count'>> = [];
      for (let i = start; i < lines.length; i++) {
        const cols = lines[i]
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

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <h2 className="font-display text-xl font-bold tracking-tight">
            Flashcards &amp; Revision ({cards.length})
          </h2>
          <p className="text-xs text-[var(--ink-2)]">
            {weakCount} Weak Bank · {cards.length - weakCount} Mastered · 60/40 Weighted Quiz
          </p>
        </div>

        <div className="flex items-center gap-2">
          <div className="seg">
            <button
              type="button"
              onClick={() => setTab('manage')}
              className={`seg-btn ${tab === 'manage' ? 'active bg-[var(--ink)]' : ''}`}
            >
              Cards
            </button>
            <button
              type="button"
              onClick={beginQuiz}
              className={`seg-btn ${tab === 'quiz' ? 'active bg-[var(--ink)]' : ''}`}
            >
              Quiz
            </button>
            <button
              type="button"
              onClick={() => setTab('import')}
              className={`seg-btn ${tab === 'import' ? 'active bg-[var(--ink)]' : ''}`}
            >
              CSV / JSON
            </button>
          </div>
          <button type="button" onClick={onClose} className="chip-btn px-2.5 py-1.5">
            <X className="h-4 w-4" />
          </button>
        </div>
      </div>

      {tab === 'manage' && (
        <div className="space-y-4">
          <form
            onSubmit={handleSaveCard}
            className="space-y-2.5 rounded-2xl border border-[var(--border-outer)] bg-[var(--surface-sub)] p-3.5"
          >
            <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
              <input
                type="text"
                value={prompt}
                onChange={(e) => setPrompt(e.target.value)}
                placeholder="Prompt / Meaning (e.g., the table)"
                className="input-clean"
              />
              <input
                type="text"
                value={answer}
                onChange={(e) => setAnswer(e.target.value)}
                placeholder="Answer (e.g., Tisch / mitigate)"
                className="input-clean"
              />
            </div>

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
                <button type="submit" className="chip-btn accent px-4 py-1.5">
                  <Plus className="h-3.5 w-3.5" />
                  <span>{editingId ? 'Update Card' : 'Add Flashcard'}</span>
                </button>
              </div>
            </div>
          </form>

          {/* Quiz launcher bar */}
          <div className="flex flex-wrap items-center justify-between gap-2 rounded-2xl border border-[var(--border-outer)] bg-[var(--surface-sub)] px-3.5 py-2.5">
            <div className="flex flex-wrap items-center gap-2">
              <select
                value={quizFilter}
                onChange={(e) => setQuizFilter(e.target.value as QuizLangFilter)}
                className="input-clean w-auto py-1.5 text-xs"
              >
                <option value="en-de">Mixed (En-De)</option>
                <option value="de">Deutsch Only</option>
                <option value="en">English Only</option>
              </select>
              <select
                value={quizCount}
                onChange={(e) => setQuizCount(Number(e.target.value) as 10 | 15 | 20)}
                className="input-clean w-auto py-1.5 text-xs"
              >
                <option value={10}>10 Cards</option>
                <option value={15}>15 Cards</option>
                <option value={20}>20 Cards</option>
              </select>
              <button
                type="button"
                onClick={() => setDictationMode((d) => !d)}
                className={`chip-btn px-2.5 py-1 text-[11px] ${dictationMode ? 'accent' : ''}`}
                title="Listen & Type Dictation Mode"
              >
                <Headphones className="h-3.5 w-3.5" />
                <span>Dictation</span>
              </button>
            </div>
            <button type="button" onClick={beginQuiz} className="chip-btn accent px-4 py-1.5">
              <Play className="h-3.5 w-3.5" />
              <span>Start Revision</span>
            </button>
          </div>

          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search cards..."
            className="input-clean"
          />

          <div className="max-h-[250px] space-y-2 overflow-y-auto pr-1">
            {filteredCards.length === 0 ? (
              <div className="py-6 text-center text-xs text-[var(--ink-3)]">
                No flashcards yet. Add cards above or import via CSV/JSON.
              </div>
            ) : (
              filteredCards.map((c) => {
                const fullAnswer =
                  c.lang === 'de' && c.artikel && !/^(der|die|das)\s+/i.test(c.answer)
                    ? `${c.artikel} ${c.answer}`
                    : c.answer;
                return (
                  <div key={c.id} className="item-row">
                    <div className="min-w-0 flex-1">
                      <div className="flex items-center gap-2">
                        <strong className="truncate text-[var(--ink)]">{fullAnswer}</strong>
                        <span className="text-[var(--ink-3)]">←</span>
                        <span className="truncate text-xs text-[var(--ink-2)]">{c.prompt}</span>
                      </div>
                      {c.sentence && (
                        <div className="mt-0.5 truncate text-[11px] italic text-[var(--ink-3)]">
                          &ldquo;{c.sentence}&rdquo;
                        </div>
                      )}
                    </div>
                    <div className="flex shrink-0 items-center gap-1">
                      <span
                        className={`lang-tag ${
                          c.weak ? 'border-red-500/40 text-red-400' : 'border-emerald-500/40 text-emerald-400'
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
                      >
                        <Pencil className="h-3.5 w-3.5" />
                      </button>
                      <button
                        type="button"
                        onClick={() => onDelete(c.id)}
                        className="rounded p-1 text-[var(--ink-3)] hover:text-red-400"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </button>
                    </div>
                  </div>
                );
              })
            )}
          </div>
        </div>
      )}

      {tab === 'quiz' && (
        <div className="space-y-4">
          {deck.length === 0 ? (
            <div className="rounded-2xl border border-[var(--border-outer)] bg-[var(--surface-sub)] p-8 text-center">
              <p className="text-sm text-[var(--ink-2)]">
                No cards match the selected language filter ({quizFilter.toUpperCase()}).
              </p>
              <button
                type="button"
                onClick={() => setTab('manage')}
                className="chip-btn accent mt-4 px-4 py-2"
              >
                Add Cards First
              </button>
            </div>
          ) : quizFinished ? (
            <div className="rounded-2xl border border-[var(--border-outer)] bg-[var(--surface-sub)] p-8 text-center">
              <div className="font-mono text-4xl font-bold text-[var(--accent)]">
                {score.correct}/{score.total}
              </div>
              <h3 className="mt-2 font-display text-xl font-bold">Revision Session Complete</h3>
              <p className="mt-1 text-xs text-[var(--ink-2)]">
                Missed cards were automatically flagged to tomorrow&apos;s Weak Bank.
              </p>
              <div className="mt-5 flex justify-center gap-2">
                <button type="button" onClick={beginQuiz} className="chip-btn accent px-4 py-2">
                  <RotateCcw className="h-3.5 w-3.5" />
                  <span>New Weighted Set</span>
                </button>
                <button type="button" onClick={() => setTab('manage')} className="chip-btn px-4 py-2">
                  Back to Deck
                </button>
              </div>
            </div>
          ) : activeCard ? (
            <div className="space-y-3 rounded-2xl border border-[var(--border-outer)] bg-[var(--surface-sub)] p-5">
              <div className="flex items-center justify-between text-xs">
                <span className="font-mono text-[var(--ink-2)]">
                  CARD {quizIdx + 1} / {deck.length} · {activeCard.lang.toUpperCase()}
                  {activeCard.weak ? ' · WEAK BANK' : ''}
                </span>
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => {
                      const fullWord =
                        activeCard.lang === 'de' && activeCard.artikel
                          ? `${activeCard.artikel} ${activeCard.answer}`
                          : activeCard.answer;
                      speakText(fullWord, activeCard.lang);
                    }}
                    className="chip-btn px-2.5 py-1 text-[11px]"
                  >
                    <Volume2 className="h-3.5 w-3.5" />
                    <span>Speak</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => setDictationMode((d) => !d)}
                    className={`chip-btn px-2.5 py-1 text-[11px] ${dictationMode ? 'accent' : ''}`}
                  >
                    <Headphones className="h-3.5 w-3.5" />
                    <span>{dictationMode ? 'Listen Mode' : 'Prompt Mode'}</span>
                  </button>
                </div>
              </div>

              <div className="py-2">
                {dictationMode ? (
                  <div className="text-sm text-[var(--ink-2)]">
                    Listen &amp; type what you hear ({activeCard.lang === 'de' ? 'include der/die/das' : 'English'}):
                  </div>
                ) : (
                  <div className="font-display text-2xl font-bold text-[var(--ink)]">
                    {activeCard.prompt}
                  </div>
                )}
                {activeCard.sentence && !dictationMode && (
                  <p className="mt-1 text-xs italic text-[var(--ink-3)]">
                    Context: &ldquo;{activeCard.sentence}&rdquo;
                  </p>
                )}
              </div>

              <input
                ref={quizInputRef}
                type="text"
                value={quizInput}
                onChange={(e) => setQuizInput(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === 'Enter') {
                    if (evalRes) nextQuizCard();
                    else submitQuizAnswer();
                  }
                }}
                placeholder={
                  activeCard.lang === 'de'
                    ? 'Type Artikel + Wort (e.g. der Tisch)...'
                    : 'Type English answer...'
                }
                className="input-clean font-mono"
                autoFocus
              />

              {/* One-click German Umlaut Bar */}
              <div className="flex flex-wrap gap-1.5">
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

              {evalRes && (
                <div
                  className={`rounded-xl border px-3.5 py-2.5 text-xs font-medium ${
                    evalRes.correct
                      ? evalRes.caseWarning
                        ? 'border-amber-500/45 bg-amber-500/12 text-amber-300'
                        : 'border-emerald-500/45 bg-emerald-500/12 text-emerald-400'
                      : 'border-red-500/45 bg-red-500/12 text-red-400'
                  }`}
                >
                  {evalRes.message}
                </div>
              )}

              <div className="flex items-center justify-between pt-2">
                <span className="font-mono text-xs text-[var(--ink-2)]">
                  Score: {score.correct}/{score.total}
                </span>
                <div className="flex gap-2">
                  {!evalRes ? (
                    <button
                      type="button"
                      onClick={submitQuizAnswer}
                      className="chip-btn accent px-4 py-2"
                    >
                      <Check className="h-3.5 w-3.5" />
                      <span>Check Answer</span>
                    </button>
                  ) : (
                    <button
                      type="button"
                      onClick={nextQuizCard}
                      className="chip-btn accent px-4 py-2"
                    >
                      <span>{quizIdx + 1 < deck.length ? 'Next Card →' : 'Finish Quiz'}</span>
                    </button>
                  )}
                </div>
              </div>
            </div>
          ) : null}
        </div>
      )}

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
            Import Pasted Cards
          </button>
        </div>
      )}
    </div>
  );
};
