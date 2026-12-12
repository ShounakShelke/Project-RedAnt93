import rawMasterDeck from '../data/masterDeck.json';
import type { FlashcardItem } from '../types';

interface RawMasterEntry {
  id: string;
  code: string;
  lang: 'en' | 'de';
  answer: string;
  artikel: string;
  pos: string;
  plural_form: string;
  level: string;
  prompt: string;
}

const BASE_TIMESTAMP = '2026-12-12T00:00:00.000Z';

export const MASTER_DECK_CARDS: FlashcardItem[] = (rawMasterDeck as RawMasterEntry[]).map((e) => ({
  id: e.id,
  code: e.code,
  lang: e.lang,
  answer: e.answer,
  artikel: e.artikel || '',
  pos: e.pos || '',
  plural_form: e.plural_form || '',
  level: e.level || '',
  prompt: e.prompt,
  sentence: '',
  is_base: true,
  weak: true,
  review_count: 0,
  created_at: BASE_TIMESTAMP,
  updated_at: BASE_TIMESTAMP,
}));

export type PracticeDirection = 'meaning-to-word' | 'word-to-meaning' | 'dictation';
export type DeckFocus = 'smart' | 'weak' | 'custom' | 'level';

export interface JudgeResult {
  correct: boolean;
  exact: boolean;
  closeMatch: boolean;
  caseWarning: boolean;
  artikelMismatch: boolean;
  expectedFull: string;
  message: string;
}

export function formatFullWord(card: Pick<FlashcardItem, 'answer' | 'artikel' | 'lang'>): string {
  const ans = card.answer.trim();
  if (card.lang === 'de' && card.artikel && !/^(der|die|das)\s+/i.test(ans)) {
    return `${card.artikel} ${ans}`;
  }
  return ans;
}

function normalizeGermanParts(word: string, artikelHint?: string): { artikel: string; base: string } {
  const cleaned = word
    .trim()
    .replace(/\s*\(sich\)\s*/gi, ' ')
    .replace(/\s+/g, ' ')
    .trim();
  const m = cleaned.match(/^(der|die|das)\s+(.+)$/i);
  if (m) {
    return { artikel: m[1].toLowerCase(), base: m[2].trim().toLowerCase() };
  }
  const sichMatch = cleaned.match(/^sich\s+(.+)$/i);
  if (sichMatch) {
    return { artikel: '', base: sichMatch[1].trim().toLowerCase() };
  }
  return {
    artikel: (artikelHint || '').trim().toLowerCase(),
    base: cleaned.toLowerCase(),
  };
}

/**
 * Checks whether a word already exists in the current flashcard deck or bundled master dictionary.
 * Distinguishes German nouns that differ by Artikel (e.g. der See vs die See) when an Artikel is given.
 */
export function findDuplicateCard(
  cards: FlashcardItem[],
  candidateWord: string,
  lang: 'en' | 'de',
  artikelHint = '',
  excludeId?: string
): FlashcardItem | undefined {
  const trimmed = candidateWord.trim();
  if (!trimmed) return undefined;

  const pool = cards.length >= MASTER_DECK_CARDS.length ? cards : [...cards, ...MASTER_DECK_CARDS];

  if (lang === 'en') {
    const target = trimmed.replace(/\s+/g, ' ').toLowerCase();
    return pool.find(
      (c) =>
        c.id !== excludeId &&
        c.lang === 'en' &&
        c.answer.trim().replace(/\s+/g, ' ').toLowerCase() === target
    );
  }

  const cand = normalizeGermanParts(trimmed, artikelHint);
  if (!cand.base) return undefined;

  return pool.find((c) => {
    if (c.id === excludeId || c.lang !== 'de') return false;
    const existing = normalizeGermanParts(c.answer, c.artikel);
    if (existing.base !== cand.base) return false;
    // If both specify an article, require the article to match so "der See" and "die See" stay distinct.
    if (cand.artikel && existing.artikel) {
      return cand.artikel === existing.artikel;
    }
    return true;
  });
}

export function levenshtein(a: string, b: string): number {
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

const STOP_WORDS = new Set([
  'to',
  'the',
  'a',
  'an',
  'of',
  'in',
  'on',
  'at',
  'for',
  'with',
  'by',
  'from',
  'or',
  'and',
  'be',
  'is',
  'are',
  'as',
  'into',
  'about',
  'something',
  'someone',
  'oneself',
  'one',
  'very',
  'especially',
  'usually',
  'made',
  'having',
  'being',
  'state',
  'act',
  'person',
  'thing',
]);

function extractContentTokens(text: string): string[] {
  return text
    .toLowerCase()
    .replace(/\([^)]*\)/g, ' ')
    .replace(/[^a-zäöüß0-9\s-]/gi, ' ')
    .split(/[\s-]+/)
    .map((t) => t.trim())
    .filter((t) => t.length >= 2 && !STOP_WORDS.has(t));
}

function judgeMeaningAnswer(card: FlashcardItem, rawInput: string): JudgeResult {
  const expectedFull = card.prompt.trim();
  const userTrim = rawInput.trim();
  if (!userTrim) {
    return {
      correct: false,
      exact: false,
      closeMatch: false,
      caseWarning: false,
      artikelMismatch: false,
      expectedFull,
      message: `No answer entered. Meaning: "${expectedFull}". Queued for next round.`,
    };
  }

  const userClean = userTrim.toLowerCase().replace(/[^a-z0-9\s]/g, ' ').replace(/\s+/g, ' ').trim();
  const clauses = expectedFull
    .split(/[;,]/)
    .map((s) => s.replace(/\([^)]*\)/g, '').trim())
    .filter(Boolean);

  for (const clause of clauses) {
    const clauseClean = clause.toLowerCase().replace(/[^a-z0-9\s]/g, ' ').replace(/\s+/g, ' ').trim();
    const clauseNoTo = clauseClean.replace(/^to\s+/, '');
    const userNoTo = userClean.replace(/^to\s+/, '');
    if (userNoTo === clauseNoTo || (clauseNoTo.length >= 4 && levenshtein(userNoTo, clauseNoTo) <= 1)) {
      return {
        correct: true,
        exact: true,
        closeMatch: false,
        caseWarning: false,
        artikelMismatch: false,
        expectedFull,
        message: `Spot on! Meaning: "${expectedFull}"`,
      };
    }
  }

  const userTokens = extractContentTokens(userTrim);
  if (userTokens.length === 0) {
    return {
      correct: false,
      exact: false,
      closeMatch: false,
      caseWarning: false,
      artikelMismatch: false,
      expectedFull,
      message: `Too vague — expected "${expectedFull}". Queued for next round.`,
    };
  }

  // Evaluate against each semicolon clause so matching ONE valid sense is enough
  const semicolonClauses = expectedFull
    .split(';')
    .map((s) => s.trim())
    .filter(Boolean);

  let bestScore = 0;
  for (const sc of semicolonClauses) {
    const refTokens = extractContentTokens(sc);
    if (refTokens.length === 0) continue;

    let hits = 0;
    for (const ut of userTokens) {
      const matched = refTokens.some((rt) => {
        if (rt === ut) return true;
        if (rt.length >= 4 && ut.length >= 4 && (rt.startsWith(ut.slice(0, 4)) || ut.startsWith(rt.slice(0, 4)))) {
          return true;
        }
        const tol = rt.length >= 7 ? 2 : rt.length >= 5 ? 1 : 0;
        return levenshtein(ut, rt) <= tol;
      });
      if (matched) hits++;
    }

    const userPrecision = hits / userTokens.length;
    const refCoverage = hits / Math.min(refTokens.length, 3);
    const combined = (userPrecision + refCoverage) / 2;
    if (combined > bestScore) bestScore = combined;
  }

  if (bestScore >= 0.5) {
    return {
      correct: true,
      exact: false,
      closeMatch: true,
      caseWarning: false,
      artikelMismatch: false,
      expectedFull,
      message: `Good meaning match! Full definition: "${expectedFull}"`,
    };
  }

  return {
    correct: false,
    exact: false,
    closeMatch: false,
    caseWarning: false,
    artikelMismatch: false,
    expectedFull,
    message: `Not quite. Meaning: "${expectedFull}" — queued for next round.`,
  };
}

/**
 * Evaluates a learner's typed answer across Meaning->Word, Word->Meaning, and Dictation modes.
 */
export function judgeAnswer(
  card: FlashcardItem,
  rawInput: string,
  direction: PracticeDirection
): JudgeResult {
  if (direction === 'word-to-meaning') {
    return judgeMeaningAnswer(card, rawInput);
  }

  const expectedFull = formatFullWord(card);
  const userTrim = rawInput.trim();

  if (!userTrim) {
    return {
      correct: false,
      exact: false,
      closeMatch: false,
      caseWarning: false,
      artikelMismatch: false,
      expectedFull,
      message: `Skipped / blank — expected "${expectedFull}". Queued for next round.`,
    };
  }

  if (card.lang === 'de') {
    // Handle reflexive markers like "freuen (sich)" or "sich freuen"
    const expClean = expectedFull.replace(/\s*\(sich\)\s*/gi, '').trim();
    const expNoSich = expClean.replace(/^sich\s+/i, '').trim();
    const usrNoSich = userTrim.replace(/\s*\(sich\)\s*/gi, '').replace(/^sich\s+/i, '').trim();

    const expMatch = expClean.match(/^(der|die|das)\s+(.+)$/i);
    const usrMatch = userTrim.match(/^(der|die|das)\s+(.+)$/i);

    if (expMatch) {
      const expArt = expMatch[1].toLowerCase();
      const expWord = expMatch[2].trim();
      if (!usrMatch) {
        return {
          correct: false,
          exact: false,
          closeMatch: false,
          caseWarning: false,
          artikelMismatch: true,
          expectedFull,
          message: `Missing German Artikel (${expArt}). Expected "${expectedFull}" — queued for next round.`,
        };
      }
      const usrArt = usrMatch[1].toLowerCase();
      const usrWord = usrMatch[2].trim();
      if (usrArt !== expArt) {
        return {
          correct: false,
          exact: false,
          closeMatch: false,
          caseWarning: false,
          artikelMismatch: true,
          expectedFull,
          message: `Wrong Artikel "${usrArt}" — expected "${expectedFull}". Queued for next round.`,
        };
      }
      if (usrWord === expWord) {
        return {
          correct: true,
          exact: true,
          closeMatch: false,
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
          closeMatch: true,
          caseWarning: true,
          artikelMismatch: false,
          expectedFull,
          message: `Correct word & Artikel, watch German noun capitalization: "${expectedFull}"`,
        };
      }
      const dist = levenshtein(usrWord.toLowerCase(), expWord.toLowerCase());
      if (expWord.length >= 6 && dist <= 1) {
        return {
          correct: true,
          exact: false,
          closeMatch: true,
          caseWarning: false,
          artikelMismatch: false,
          expectedFull,
          message: `Almost exact (1 letter off). Exact spelling: "${expectedFull}"`,
        };
      }
      return {
        correct: false,
        exact: false,
        closeMatch: false,
        caseWarning: false,
        artikelMismatch: false,
        expectedFull,
        message: `Spelling mismatch — expected "${expectedFull}". Queued for next round.`,
      };
    }

    // Non-noun German entries (verbs, adjectives, prepositions, phrases)
    if (
      userTrim === expectedFull ||
      userTrim === expClean ||
      usrNoSich === expNoSich
    ) {
      return {
        correct: true,
        exact: true,
        closeMatch: false,
        caseWarning: false,
        artikelMismatch: false,
        expectedFull,
        message: `Exact match: ${expectedFull}`,
      };
    }
    if (
      userTrim.toLowerCase() === expectedFull.toLowerCase() ||
      usrNoSich.toLowerCase() === expNoSich.toLowerCase()
    ) {
      return {
        correct: true,
        exact: false,
        closeMatch: true,
        caseWarning: true,
        artikelMismatch: false,
        expectedFull,
        message: `Correct! Watch capitalization: "${expectedFull}"`,
      };
    }
    const dist = levenshtein(usrNoSich.toLowerCase(), expNoSich.toLowerCase());
    if (expNoSich.length >= 6 && dist <= 1) {
      return {
        correct: true,
        exact: false,
        closeMatch: true,
        caseWarning: false,
        artikelMismatch: false,
        expectedFull,
        message: `Close match (1 typo). Exact: "${expectedFull}"`,
      };
    }
    return {
      correct: false,
      exact: false,
      closeMatch: false,
      caseWarning: false,
      artikelMismatch: false,
      expectedFull,
      message: `Expected "${expectedFull}" — queued for next round.`,
    };
  }

  // English word match with fuzzy tolerance
  const uLow = userTrim.toLowerCase();
  const eLow = expectedFull.toLowerCase();
  if (uLow === eLow) {
    return {
      correct: true,
      exact: true,
      closeMatch: false,
      caseWarning: false,
      artikelMismatch: false,
      expectedFull,
      message: `Exact match: ${expectedFull}`,
    };
  }
  const dist = levenshtein(uLow, eLow);
  const tolerance = eLow.length >= 8 ? 2 : eLow.length >= 5 ? 1 : 0;
  if (dist <= tolerance) {
    return {
      correct: true,
      exact: false,
      closeMatch: true,
      caseWarning: false,
      artikelMismatch: false,
      expectedFull,
      message: `Accepted (${dist} typo). Exact spelling: "${expectedFull}"`,
    };
  }
  return {
    correct: false,
    exact: false,
    closeMatch: false,
    caseWarning: false,
    artikelMismatch: false,
    expectedFull,
    message: `Expected "${expectedFull}" — queued for next round.`,
  };
}

function shuffle<T>(arr: T[]): T[] {
  const copy = [...arr];
  for (let i = copy.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [copy[i], copy[j]] = [copy[j], copy[i]];
  }
  return copy;
}

/**
 * True when a mastered card is within its 7-day ("once a week") review cooldown.
 */
export function isCardInWeeklyCooldown(card: FlashcardItem, nowMs = Date.now()): boolean {
  if (card.weak) return false;
  const nextIso = card.next_review_at;
  if (nextIso) {
    const nextMs = Date.parse(nextIso);
    if (!Number.isNaN(nextMs)) return nextMs > nowMs;
  }
  if (card.last_reviewed_at) {
    const lastMs = Date.parse(card.last_reviewed_at);
    if (!Number.isNaN(lastMs)) {
      return lastMs + 7 * 24 * 60 * 60 * 1000 > nowMs;
    }
  }
  return false;
}

/**
 * Persistent Revisit QB ("revisit wala qb"): words missed or skipped and queued to return.
 */
export function getRevisitQueueCards(cards: FlashcardItem[]): FlashcardItem[] {
  return cards.filter((c) => c.weak && c.review_count > 0);
}

/**
 * Deterministically selects 1 English and 1 Deutsch word for the current UTC hour so
 * every device synced with Supabase displays the exact same hourly wordbank pair.
 */
export function getHourlyWordPair(
  cards: FlashcardItem[],
  nowMs = Date.now()
): { en: FlashcardItem | null; de: FlashcardItem | null; hourSlot: number } {
  const hourSlot = Math.floor(nowMs / 3600_000);
  const pool = cards.length > 0 ? cards : MASTER_DECK_CARDS;

  const pickByLang = (lang: 'en' | 'de', primeStride: number): FlashcardItem | null => {
    const filtered = pool
      .filter((c) => c.lang === lang)
      .sort((a, b) => (a.code || a.id).localeCompare(b.code || b.id));
    if (filtered.length === 0) return null;
    const idx = ((hourSlot * primeStride) % filtered.length + filtered.length) % filtered.length;
    return filtered[idx];
  };

  return {
    en: pickByLang('en', 131),
    de: pickByLang('de', 173),
    hourSlot,
  };
}

export function buildStudyDeck(
  cards: FlashcardItem[],
  opts: {
    langFilter: 'en-de' | 'en' | 'de';
    focus: DeckFocus;
    levelFilter: string;
    count: number;
  }
): FlashcardItem[] {
  const nowMs = Date.now();
  let pool = cards.filter((c) => opts.langFilter === 'en-de' || c.lang === opts.langFilter);

  if (opts.focus === 'custom') {
    pool = pool.filter((c) => !c.is_base);
  } else if (opts.focus === 'weak') {
    const revisit = pool.filter((c) => c.weak && c.review_count > 0);
    pool = revisit.length > 0 ? revisit : pool.filter((c) => c.weak);
  } else if (opts.focus === 'level' && opts.levelFilter !== 'ALL') {
    pool = pool.filter((c) => (c.level || '') === opts.levelFilter);
  }

  if (pool.length === 0) return [];

  // Respect 7-day weekly interval for mastered cards unless user explicitly drills custom list or nothing else is due
  if (opts.focus !== 'custom') {
    const duePool = pool.filter((c) => !isCardInWeeklyCooldown(c, nowMs));
    if (duePool.length > 0) {
      pool = duePool;
    }
  }

  const target = Math.min(opts.count, pool.length);

  if (opts.focus !== 'smart') {
    const revisitQB = shuffle(pool.filter((c) => c.weak && c.review_count > 0));
    const rest = shuffle(pool.filter((c) => !(c.weak && c.review_count > 0)));
    return shuffle([...revisitQB, ...rest].slice(0, target));
  }

  // Smart weighted mix: prioritize Revisit QB (missed/skipped) -> fresh words -> overdue weekly reviews
  const revisitQB = shuffle(pool.filter((c) => c.weak && c.review_count > 0));
  const freshDue = shuffle(pool.filter((c) => c.weak && c.review_count === 0));
  const weeklyDue = shuffle(pool.filter((c) => !c.weak));

  const picked: FlashcardItem[] = [];
  const revisitQuota = Math.min(revisitQB.length, Math.round(target * 0.5));
  const freshQuota = Math.round((target - revisitQuota) * 0.8);

  picked.push(...revisitQB.slice(0, revisitQuota));
  picked.push(...freshDue.slice(0, freshQuota));
  picked.push(...weeklyDue.slice(0, target - picked.length));

  if (picked.length < target) {
    const used = new Set(picked.map((c) => c.id));
    const remaining = shuffle(pool.filter((c) => !used.has(c.id)));
    picked.push(...remaining.slice(0, target - picked.length));
  }

  return shuffle(picked);
}
