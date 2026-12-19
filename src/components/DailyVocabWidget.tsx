import React, { useMemo, useState } from 'react';
import {
  ChevronDown,
  ChevronUp,
  Layers,
  RotateCw,
  Sparkles,
  Volume2,
  Zap,
} from 'lucide-react';
import { playChime, spawnConfettiBurst } from '../lib/soundAndFx';
import type { CustomLanguage, FlashcardItem, WidgetSize } from '../types';

interface DailyVocabWidgetProps {
  flashcards: FlashcardItem[];
  languages: CustomLanguage[];
  xp: number;
  soundEnabled: boolean;
  editMode: boolean;
  widgetSize: WidgetSize;
  onCycleSize: () => void;
  onMove: (dir: -1 | 1) => void;
  onGainXP: (delta: number) => void;
  onOpenStudio: () => void;
  onRecordResult: (id: string, remembered: boolean) => void;
}

export const DailyVocabWidget: React.FC<DailyVocabWidgetProps> = ({
  flashcards,
  languages,
  xp,
  soundEnabled,
  editMode,
  widgetSize,
  onCycleSize,
  onMove,
  onGainXP,
  onOpenStudio,
  onRecordResult,
}) => {
  const [selectedLang, setSelectedLang] = useState<string>('all');
  const [flipped, setFlipped] = useState(false);
  const [idx, setIdx] = useState(0);
  const [combo, setCombo] = useState(0);

  const deck = useMemo(() => {
    const filtered =
      selectedLang === 'all' ? flashcards : flashcards.filter((c) => c.lang === selectedLang);
    return filtered.length ? filtered : flashcards;
  }, [flashcards, selectedLang]);

  const card = deck[idx % Math.max(1, deck.length)];

  const speak = (text: string, lang: string) => {
    try {
      if (!('speechSynthesis' in window)) return;
      const u = new SpeechSynthesisUtterance(text);
      u.lang = lang === 'de' ? 'de-DE' : 'en-US';
      u.rate = 0.92;
      window.speechSynthesis.cancel();
      window.speechSynthesis.speak(u);
    } catch {
      // ignore
    }
  };

  const handleRate = (good: boolean, e: React.MouseEvent<HTMLButtonElement>) => {
    if (!card) return;
    onRecordResult(card.id, good);
    if (good) {
      const nextCombo = combo + 1;
      setCombo(nextCombo);
      const earned = 10 + Math.min(20, nextCombo * 2);
      onGainXP(earned);
      if (soundEnabled) playChime(nextCombo % 3 === 0 ? 'streak' : 'pop');
      if (nextCombo % 5 === 0) spawnConfettiBurst(e.currentTarget, 18);
    } else {
      setCombo(0);
    }
    setFlipped(false);
    setIdx((i) => (i + 1) % Math.max(1, deck.length));
  };

  const xpLevel = Math.floor(xp / 200) + 1;
  const xpProgress = Math.round(((xp % 200) / 200) * 100);

  return (
    <section className={`glass glass-interactive p-5 ${editMode ? 'widget-jiggle' : ''}`}>
      <div className="mb-3 flex items-center justify-between gap-2">
        <div>
          <div className="flex items-center gap-1.5">
            <Layers className="h-4 w-4 text-[#facc15]" />
            <h2 className="font-display text-[17px] font-bold tracking-tight">
              Daily Vocab &amp; Flashcards
            </h2>
          </div>
          <div className="mt-0.5 flex items-center gap-2 font-mono text-[10.5px] text-[var(--ink-3)]">
            <span className="text-[#facc15]">LVL {xpLevel}</span>
            <span>·</span>
            <span>{xp} XP</span>
            {combo >= 2 && (
              <span className="inline-flex items-center gap-0.5 rounded bg-orange-500/20 px-1.5 py-[1px] font-bold text-orange-400">
                <Zap className="h-2.5 w-2.5" /> {combo}x Combo
              </span>
            )}
          </div>
        </div>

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
            <button
              type="button"
              onClick={onOpenStudio}
              className="chip-btn px-2.5 py-1 text-[11px]"
            >
              <Sparkles className="h-3 w-3 text-[#facc15]" />
              <span>Studio</span>
            </button>
          )}
        </div>
      </div>

      {/* XP Bar */}
      <div className="bar-track mb-3 h-1.5">
        <div
          className="bar-fill"
          style={{
            width: `${xpProgress}%`,
            background: 'linear-gradient(90deg, #facc15, #fb923c)',
          }}
        />
      </div>

      {/* Language filter chips */}
      <div className="mb-3 flex flex-wrap gap-1">
        <button
          type="button"
          onClick={() => {
            setSelectedLang('all');
            setFlipped(false);
          }}
          className={`rounded-md border px-2 py-0.5 font-mono text-[9.5px] uppercase transition-colors ${
            selectedLang === 'all'
              ? 'border-[var(--accent)] bg-[var(--accent-soft)] text-[var(--accent)]'
              : 'border-[var(--border-outer)] text-[var(--ink-3)] hover:text-[var(--ink)]'
          }`}
        >
          All
        </button>
        {languages.map((l) => (
          <button
            key={l.code}
            type="button"
            onClick={() => {
              setSelectedLang(l.code);
              setFlipped(false);
            }}
            className={`rounded-md border px-2 py-0.5 font-mono text-[9.5px] uppercase transition-colors ${
              selectedLang === l.code
                ? 'border-[var(--accent)] bg-[var(--accent-soft)] text-[var(--accent)]'
                : 'border-[var(--border-outer)] text-[var(--ink-3)] hover:text-[var(--ink)]'
            }`}
          >
            {l.name}
          </button>
        ))}
      </div>

      {/* Interactive 3D Flip Flashcard */}
      {card ? (
        <div className="perspective-1000">
          <div
            onClick={() => setFlipped((f) => !f)}
            className={`preserve-3d relative min-h-[136px] cursor-pointer rounded-2xl border border-[var(--border-outer)] bg-[var(--surface-sub)] p-4 transition-transform duration-500 ${
              flipped ? 'rotate-y-180' : ''
            }`}
          >
            {/* Front */}
            <div className="backface-hidden flex min-h-[104px] flex-col justify-between">
              <div className="flex items-center justify-between">
                <span className="lang-tag">
                  {card.lang} {card.level ? `· ${card.level}` : ''}
                </span>
                <button
                  type="button"
                  onClick={(e) => {
                    e.stopPropagation();
                    speak(card.prompt, card.lang);
                  }}
                  className="rounded-lg p-1 text-[var(--ink-3)] hover:bg-[var(--surface)] hover:text-[var(--accent)]"
                  title="Pronounce"
                >
                  <Volume2 className="h-3.5 w-3.5" />
                </button>
              </div>
              <div className="my-2 text-center font-display text-[20px] font-bold tracking-tight text-[var(--ink)]">
                {card.artikel ? `${card.artikel} ` : ''}
                {card.prompt}
              </div>
              <div className="flex items-center justify-center gap-1 font-mono text-[9.5px] uppercase tracking-wider text-[var(--ink-3)]">
                <RotateCw className="h-2.5 w-2.5" />
                <span>Tap card to flip</span>
              </div>
            </div>

            {/* Back */}
            <div className="backface-hidden rotate-y-180 absolute inset-0 flex flex-col justify-between rounded-2xl bg-[var(--surface-elevated)] p-4">
              <div className="flex items-center justify-between">
                <span className="font-mono text-[9.5px] uppercase text-[var(--accent)]">Meaning</span>
                <span className="font-mono text-[9.5px] text-[var(--ink-3)]">
                  #{ (idx % deck.length) + 1 } / {deck.length}
                </span>
              </div>
              <div className="text-center">
                <div className="font-display text-[17px] font-bold text-[var(--ink)]">
                  {card.answer}
                </div>
                {card.sentence && (
                  <p className="mt-1 line-clamp-2 text-[11px] italic text-[var(--ink-2)]">
                    “{card.sentence}”
                  </p>
                )}
              </div>
              <div className="text-center font-mono text-[9px] text-[var(--ink-3)]">
                Rate below to earn XP
              </div>
            </div>
          </div>

          <div className="mt-2.5 grid grid-cols-3 gap-1.5">
            <button
              type="button"
              onClick={(e) => handleRate(false, e)}
              className="chip-btn justify-center py-1.5 text-[11px] text-rose-400 hover:border-rose-400/50"
            >
              Again
            </button>
            <button
              type="button"
              onClick={(e) => handleRate(true, e)}
              className="chip-btn justify-center py-1.5 text-[11px] text-emerald-400 hover:border-emerald-400/50"
            >
              Good +10
            </button>
            <button
              type="button"
              onClick={(e) => handleRate(true, e)}
              className="chip-btn accent justify-center py-1.5 text-[11px]"
            >
              Easy ⚡
            </button>
          </div>
        </div>
      ) : (
        <div className="py-6 text-center text-xs text-[var(--ink-3)]">
          No flashcards yet — open Studio to add cards!
        </div>
      )}
    </section>
  );
};
