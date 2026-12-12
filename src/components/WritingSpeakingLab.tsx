import React, { useEffect, useRef, useState } from 'react';
import {
  ChevronDown,
  ChevronUp,
  Download,
  Mic,
  Pause,
  Play,
  Plus,
  RotateCcw,
  Shuffle,
  Square,
  Trash2,
  X,
} from 'lucide-react';
import type { WritingDraft } from '../types';

interface WritingSpeakingLabProps {
  drafts: WritingDraft[];
  onUpsertDraft: (
    draft: Omit<WritingDraft, 'id' | 'created_at' | 'updated_at'> & { id?: string }
  ) => WritingDraft;
  onDeleteDraft: (id: string) => void;
  onLogSkillMinutes: (skill: 'writing' | 'speaking', mins: number) => void;
  onClose: () => void;
}

const IELTS_TEMPLATES = [
  {
    title: 'IELTS Task 2 — Opinion / Discussion',
    prompt:
      'Some people think governments should invest heavily in public transport rather than building new roads. To what extent do you agree or disagree?',
    skeleton:
      'Introduction:\n- Paraphrase the prompt + clear thesis statement.\n\nBody Paragraph 1 (Main Argument):\n- Topic sentence + explanation + real-world example.\n\nBody Paragraph 2 (Counter/Second Point):\n- Topic sentence + nuance + supporting evidence.\n\nConclusion:\n- Restate thesis + concise summary.',
  },
  {
    title: 'IELTS Task 1 — Academic Data / Process',
    prompt:
      'Summarize the main trends and comparisons in the chart/table by selecting key features and making relevant comparisons (150+ words).',
    skeleton:
      'Introduction:\n- State what the visual represents (type, timeframe, units).\n\nOverview:\n- 2–3 key overall trends without specific numbers.\n\nBody Details 1 & 2:\n- Group data logically with accurate figures & comparisons.',
  },
];

const GOETHE_CONNECTORS = [
  { word: 'weil', rule: 'Verb goes to the END (Nebensatz): Ich lerne Deutsch, weil ich in Berlin arbeiten möchte.' },
  { word: 'deshalb', rule: 'Verb stays in POS 2 (Inversion): Ich habe morgen eine Prüfung, deshalb lerne ich heute.' },
  { word: 'trotzdem', rule: 'Verb stays in POS 2 (Concessive): Es regnet stark, trotzdem gehe ich spazieren.' },
  { word: 'obwohl', rule: 'Verb goes to the END (Nebensatz): Obwohl ich müde bin, mache ich weiter.' },
];

const SPEAKING_CUES = [
  {
    exam: 'IELTS Part 2',
    topic: 'Describe a skill you learned that took persistence.',
    bullets: ['What the skill is', 'Why you started learning it', 'What challenges you faced', 'How it changed your routine'],
  },
  {
    exam: 'IELTS Part 2',
    topic: 'Describe a place where you concentrate best.',
    bullets: ['Where it is', 'What it looks like', 'When you go there', 'Why it helps you focus'],
  },
  {
    exam: 'Goethe A2 Sprechen',
    topic: 'Teil 2: Mein Alltag und meine Lernziele',
    bullets: ['Wann stehen Sie auf?', 'Wie lernen Sie Deutsch?', 'Was machen Sie am Wochenende?', 'Warum brauchen Sie Deutsch?'],
  },
  {
    exam: 'Goethe A2 Sprechen',
    topic: 'Teil 3: Gemeinsam eine Reise nach München planen',
    bullets: ['Wann fahren wir?', 'Wie fahren wir (Zug oder Auto)?', 'Wo übernachten wir?', 'Was besuchen wir dort?'],
  },
];

export const WritingSpeakingLab: React.FC<WritingSpeakingLabProps> = ({
  drafts,
  onUpsertDraft,
  onDeleteDraft,
  onLogSkillMinutes,
  onClose,
}) => {
  const [tab, setTab] = useState<'writing' | 'speaking'>('writing');

  // Writing state
  const [activeDraftId, setActiveDraftId] = useState<string | undefined>(drafts[0]?.id);
  const [examType, setExamType] = useState<'ielts' | 'goethe'>(drafts[0]?.exam_type || 'ielts');
  const [title, setTitle] = useState(drafts[0]?.title || 'Untitled Sprint Draft');
  const [promptText, setPromptText] = useState(drafts[0]?.prompt_text || IELTS_TEMPLATES[0].prompt);
  const [content, setContent] = useState(drafts[0]?.content || '');
  const [showConnectors, setShowConnectors] = useState(true);
  const [writeSec, setWriteSec] = useState(40 * 60);
  const [writeRunning, setWriteRunning] = useState(false);

  // Speaking state
  const [cueIdx, setCueIdx] = useState(0);
  const [speakPhase, setSpeakPhase] = useState<'idle' | 'prep' | 'speak'>('idle');
  const [speakSec, setSpeakSec] = useState(60);
  const [recording, setRecording] = useState(false);
  const [audioUrl, setAudioUrl] = useState<string | null>(null);
  const [micError, setMicError] = useState('');
  const mediaRecRef = useRef<MediaRecorder | null>(null);
  const chunksRef = useRef<BlobPart[]>([]);

  const wordCount = content.trim() ? content.trim().split(/\s+/).length : 0;

  // Writing timer
  useEffect(() => {
    if (!writeRunning) return;
    const t = setInterval(() => {
      setWriteSec((s) => {
        if (s <= 1) {
          setWriteRunning(false);
          return 0;
        }
        return s - 1;
      });
    }, 1000);
    return () => clearInterval(t);
  }, [writeRunning]);

  // Speaking prep/speak timer
  useEffect(() => {
    if (speakPhase === 'idle') return;
    const t = setInterval(() => {
      setSpeakSec((s) => {
        if (s <= 1) {
          if (speakPhase === 'prep') {
            setSpeakPhase('speak');
            return 120;
          }
          setSpeakPhase('idle');
          return 0;
        }
        return s - 1;
      });
    }, 1000);
    return () => clearInterval(t);
  }, [speakPhase]);

  const handleContentChange = (val: string) => {
    setContent(val);
    const wc = val.trim() ? val.trim().split(/\s+/).length : 0;
    const saved = onUpsertDraft({
      id: activeDraftId,
      title: title.trim() || 'Untitled Draft',
      exam_type: examType,
      prompt_text: promptText,
      content: val,
      word_count: wc,
      duration_secs: 0,
    });
    if (!activeDraftId) setActiveDraftId(saved.id);
  };

  const createNewDraft = () => {
    const saved = onUpsertDraft({
      title: `Draft ${drafts.length + 1}`,
      exam_type: examType,
      prompt_text: promptText,
      content: '',
      word_count: 0,
      duration_secs: 0,
    });
    setActiveDraftId(saved.id);
    setTitle(saved.title);
    setContent('');
  };

  const loadDraft = (d: WritingDraft) => {
    setActiveDraftId(d.id);
    setExamType(d.exam_type);
    setTitle(d.title);
    setPromptText(d.prompt_text);
    setContent(d.content);
  };

  const startRecording = async () => {
    setMicError('');
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      const mr = new MediaRecorder(stream);
      chunksRef.current = [];
      mr.ondataavailable = (ev) => {
        if (ev.data.size > 0) chunksRef.current.push(ev.data);
      };
      mr.onstop = () => {
        const blob = new Blob(chunksRef.current, { type: 'audio/webm' });
        if (audioUrl) URL.revokeObjectURL(audioUrl);
        setAudioUrl(URL.createObjectURL(blob));
        stream.getTracks().forEach((tr) => tr.stop());
      };
      mr.start();
      mediaRecRef.current = mr;
      setRecording(true);
    } catch {
      setMicError('Microphone permission denied or unavailable in this browser.');
    }
  };

  const stopRecording = () => {
    if (mediaRecRef.current && mediaRecRef.current.state !== 'inactive') {
      mediaRecRef.current.stop();
    }
    setRecording(false);
  };

  const cue = SPEAKING_CUES[cueIdx];

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <h2 className="font-display text-xl font-bold tracking-tight">
            Writing &amp; Speaking Lab
          </h2>
          <p className="text-xs text-[var(--ink-2)]">
            IELTS Task 1/2 · Goethe A2 Connectors · Local Mic Recorder
          </p>
        </div>
        <div className="flex items-center gap-2">
          <div className="seg">
            <button
              type="button"
              onClick={() => setTab('writing')}
              className={`seg-btn ${tab === 'writing' ? 'active bg-[var(--ink)]' : ''}`}
            >
              Writing Pad
            </button>
            <button
              type="button"
              onClick={() => setTab('speaking')}
              className={`seg-btn ${tab === 'speaking' ? 'active bg-[var(--ink)]' : ''}`}
            >
              Speaking Sim
            </button>
          </div>
          <button type="button" onClick={onClose} className="chip-btn px-2.5 py-1.5">
            <X className="h-4 w-4" />
          </button>
        </div>
      </div>

      {tab === 'writing' ? (
        <div className="space-y-3">
          {/* Timer & Draft Controls */}
          <div className="flex flex-wrap items-center justify-between gap-2 rounded-2xl border border-[var(--border-outer)] bg-[var(--surface-sub)] px-3.5 py-2.5">
            <div className="flex flex-wrap items-center gap-2">
              <span className="font-mono text-base font-bold tabular-nums text-[var(--accent)]">
                {String(Math.floor(writeSec / 60)).padStart(2, '0')}:
                {String(writeSec % 60).padStart(2, '0')}
              </span>
              <button
                type="button"
                onClick={() => setWriteRunning((r) => !r)}
                className="chip-btn accent px-3 py-1 text-[11px]"
              >
                {writeRunning ? <Pause className="h-3 w-3" /> : <Play className="h-3 w-3" />}
                <span>{writeRunning ? 'Pause' : 'Start'}</span>
              </button>
              {[20, 30, 40].map((m) => (
                <button
                  key={m}
                  type="button"
                  onClick={() => {
                    setWriteRunning(false);
                    setWriteSec(m * 60);
                  }}
                  className="chip-btn px-2.5 py-1 text-[11px]"
                >
                  {m}m
                </button>
              ))}
            </div>
            <div className="flex items-center gap-2">
              <span className="font-mono text-xs text-[var(--ink-2)]">{wordCount} words</span>
              <button
                type="button"
                onClick={() => onLogSkillMinutes('writing', 20)}
                className="chip-btn px-2.5 py-1 text-[11px]"
              >
                +20m Writing
              </button>
              <button type="button" onClick={createNewDraft} className="chip-btn px-2.5 py-1 text-[11px]">
                <Plus className="h-3 w-3" />
                <span>New Draft</span>
              </button>
            </div>
          </div>

          {/* IELTS Templates + Exam toggle */}
          <div className="flex flex-wrap items-center gap-2">
            <select
              value={examType}
              onChange={(e) => setExamType(e.target.value as 'ielts' | 'goethe')}
              className="input-clean w-auto text-xs"
            >
              <option value="ielts">IELTS Writing</option>
              <option value="goethe">Goethe A2 Schreiben</option>
            </select>
            {IELTS_TEMPLATES.map((tpl) => (
              <button
                key={tpl.title}
                type="button"
                onClick={() => {
                  setTitle(tpl.title);
                  setPromptText(tpl.prompt);
                  handleContentChange(content ? content : tpl.skeleton);
                }}
                className="chip-btn px-2.5 py-1 text-[11px]"
              >
                {tpl.title}
              </button>
            ))}
          </div>

          <input
            type="text"
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            placeholder="Draft title..."
            className="input-clean font-semibold"
          />

          <div className="rounded-xl border border-[var(--border-outer)] bg-[var(--surface-sub)] px-3 py-2 text-xs text-[var(--ink-2)]">
            <strong>Prompt:</strong> {promptText}
          </div>

          <textarea
            rows={7}
            value={content}
            onChange={(e) => handleContentChange(e.target.value)}
            placeholder="Write distraction-free... Auto-saved to Supabase/local cache."
            className="input-clean font-body text-sm leading-relaxed"
          />

          {/* Collapsible Goethe A2 Connector Cheat Sheet */}
          <div className="rounded-2xl border border-[var(--border-outer)] bg-[var(--surface-sub)] p-3">
            <button
              type="button"
              onClick={() => setShowConnectors((s) => !s)}
              className="flex w-full items-center justify-between text-left text-xs font-semibold"
            >
              <span>Goethe A2 Connector Cheat Sheet (weil · deshalb · trotzdem · obwohl)</span>
              {showConnectors ? <ChevronUp className="h-4 w-4" /> : <ChevronDown className="h-4 w-4" />}
            </button>
            {showConnectors && (
              <div className="mt-2.5 grid grid-cols-1 gap-1.5 sm:grid-cols-2">
                {GOETHE_CONNECTORS.map((c) => (
                  <div key={c.word} className="rounded-xl bg-[var(--surface)] px-2.5 py-2 text-[11px]">
                    <strong className="text-[var(--accent)]">{c.word}</strong>
                    <div className="mt-0.5 text-[var(--ink-2)]">{c.rule}</div>
                  </div>
                ))}
              </div>
            )}
          </div>

          {/* Saved Drafts */}
          {drafts.length > 0 && (
            <div className="space-y-1.5">
              <div className="text-[11px] font-semibold uppercase tracking-wider text-[var(--ink-3)]">
                Saved Drafts ({drafts.length})
              </div>
              <div className="max-h-28 space-y-1 overflow-y-auto">
                {drafts.map((d) => (
                  <div key={d.id} className="item-row py-1.5">
                    <button
                      type="button"
                      onClick={() => loadDraft(d)}
                      className="flex flex-1 items-center justify-between text-left text-xs"
                    >
                      <span className="truncate font-medium">{d.title}</span>
                      <span className="font-mono text-[10px] text-[var(--ink-3)]">
                        {d.word_count}w
                      </span>
                    </button>
                    <button
                      type="button"
                      onClick={() => onDeleteDraft(d.id)}
                      className="ml-2 text-[var(--ink-3)] hover:text-red-400"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </button>
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>
      ) : (
        <div className="space-y-4">
          <div className="rounded-2xl border border-[var(--border-outer)] bg-[var(--surface-sub)] p-4">
            <div className="mb-2 flex items-center justify-between">
              <span className="lang-tag">{cue.exam}</span>
              <button
                type="button"
                onClick={() => setCueIdx((i) => (i + 1) % SPEAKING_CUES.length)}
                className="chip-btn px-2.5 py-1 text-[11px]"
              >
                <Shuffle className="h-3 w-3" />
                <span>Next Cue Card</span>
              </button>
            </div>
            <h3 className="font-display text-lg font-bold text-[var(--ink)]">{cue.topic}</h3>
            <ul className="mt-2 list-disc space-y-1 pl-5 text-xs text-[var(--ink-2)]">
              {cue.bullets.map((b) => (
                <li key={b}>{b}</li>
              ))}
            </ul>
          </div>

          <div className="flex flex-wrap items-center justify-between gap-2 rounded-2xl border border-[var(--border-outer)] bg-[var(--surface-sub)] p-4">
            <div>
              <div className="font-mono text-[10px] uppercase tracking-widest text-[var(--ink-3)]">
                {speakPhase === 'prep'
                  ? '1m Preparation'
                  : speakPhase === 'speak'
                    ? '2m Speaking'
                    : 'Cue Timer Ready'}
              </div>
              <div className="font-mono text-3xl font-bold tabular-nums text-[var(--ink)]">
                {String(Math.floor(speakSec / 60)).padStart(2, '0')}:
                {String(speakSec % 60).padStart(2, '0')}
              </div>
            </div>

            <div className="flex flex-wrap gap-2">
              <button
                type="button"
                onClick={() => {
                  setSpeakPhase('prep');
                  setSpeakSec(60);
                }}
                className="chip-btn px-3 py-2"
              >
                1m Prep
              </button>
              <button
                type="button"
                onClick={() => {
                  setSpeakPhase('speak');
                  setSpeakSec(120);
                }}
                className="chip-btn px-3 py-2"
              >
                2m Speak
              </button>
              <button
                type="button"
                onClick={() => {
                  setSpeakPhase('idle');
                  setSpeakSec(60);
                }}
                className="chip-btn p-2"
              >
                <RotateCcw className="h-3.5 w-3.5" />
              </button>
            </div>
          </div>

          <div className="space-y-3 rounded-2xl border border-[var(--border-outer)] bg-[var(--surface-sub)] p-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <div className="text-sm font-semibold">Local Mic Recorder</div>
                <div className="text-[11px] text-[var(--ink-3)]">
                  Audio stays strictly in browser memory — never uploaded.
                </div>
              </div>
              <div className="flex gap-2">
                {!recording ? (
                  <button type="button" onClick={startRecording} className="chip-btn accent px-4 py-2">
                    <Mic className="h-3.5 w-3.5" />
                    <span>Record</span>
                  </button>
                ) : (
                  <button
                    type="button"
                    onClick={stopRecording}
                    className="chip-btn border-red-500/50 bg-red-500/20 px-4 py-2 text-red-300"
                  >
                    <Square className="h-3.5 w-3.5 fill-current" />
                    <span>Stop</span>
                  </button>
                )}
                <button
                  type="button"
                  onClick={() => onLogSkillMinutes('speaking', 15)}
                  className="chip-btn px-3 py-2"
                >
                  +15m Speaking
                </button>
              </div>
            </div>

            {micError && <div className="text-xs text-red-400">{micError}</div>}

            {audioUrl && (
              <div className="flex flex-wrap items-center gap-3 pt-1">
                <audio controls src={audioUrl} className="h-9 flex-1" />
                <a
                  href={audioUrl}
                  download={`redant93-speaking-${Date.now()}.webm`}
                  className="chip-btn px-3 py-1.5 text-xs"
                >
                  <Download className="h-3.5 w-3.5" />
                  <span>.webm</span>
                </a>
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
};
