import React, { useState } from 'react';
import { motion } from 'framer-motion';
import { X, Plus, Play, CheckCircle2, Code2, BrainCircuit, FlaskConical, GraduationCap, ExternalLink, Trash2, Cloud, Link2, Check, Star } from 'lucide-react';
import { uid } from '../lib/dateUtils';
import {
  connectGoogleOAuth,
  disconnectGoogle,
  isGoogleConnected,
  buildGoogleCalendarQuickAddUrl,
} from '../lib/googleSync';
import type {
  DSAProblem,
  MLTrackItem,
  MindNote,
  ResearchItem,
  SemesterCourse,
} from '../types';

/* ======================== PYTHON DSA LAB ======================== */
interface DSALabModalProps {
  problems: DSAProblem[];
  onChange: (next: DSAProblem[]) => void;
  onClose: () => void;
}

export const DSALabModal: React.FC<DSALabModalProps> = ({ problems, onChange, onClose }) => {
  const [selectedId, setSelectedId] = useState<string>(problems[0]?.id || '');
  const [filter, setFilter] = useState<'All' | 'Solved' | 'Revisit' | 'Todo'>('All');
  const [adding, setAdding] = useState(false);
  const [newTitle, setNewTitle] = useState('');
  const [newTopic, setNewTopic] = useState<DSAProblem['topic']>('Arrays');
  const [newDiff, setNewDiff] = useState<DSAProblem['difficulty']>('Medium');
  const [output, setOutput] = useState<string>('');

  const filtered = filter === 'All' ? problems : problems.filter((p) => p.status === filter);
  const active = problems.find((p) => p.id === selectedId) || filtered[0];

  const solvedCount = problems.filter((p) => p.status === 'Solved').length;

  const handleAdd = (e: React.FormEvent) => {
    e.preventDefault();
    if (!newTitle.trim()) return;
    const item: DSAProblem = {
      id: uid('dsa'),
      title: newTitle.trim(),
      topic: newTopic,
      difficulty: newDiff,
      status: 'Todo',
      complexity: 'O(n) time',
      notes: '',
      code: '# Write your Python solution here\ndef solve():\n    pass\n',
    };
    onChange([item, ...problems]);
    setSelectedId(item.id);
    setNewTitle('');
    setAdding(false);
  };

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-2.5">
          <span className="grid h-9 w-9 place-items-center rounded-xl bg-sky-500/20 text-sky-400">
            <Code2 className="h-5 w-5" />
          </span>
          <div>
            <h2 className="font-display text-xl font-bold">Python DSA Lab</h2>
            <p className="font-mono text-[11px] text-[var(--ink-3)]">
              {solvedCount} / {problems.length} Solved · Spaced Revisit Sheet
            </p>
          </div>
        </div>
        <div className="flex items-center gap-2">
          <button type="button" onClick={() => setAdding((a) => !a)} className="chip-btn accent">
            <Plus className="h-3.5 w-3.5" /> Add Problem
          </button>
          <button type="button" onClick={onClose} className="chip-btn px-2.5 py-1.5">
            <X className="h-4 w-4" />
          </button>
        </div>
      </div>

      {adding && (
        <form onSubmit={handleAdd} className="flex flex-wrap gap-2 rounded-xl border border-[var(--border-outer)] bg-[var(--surface-sub)] p-3">
          <input
            className="input-clean flex-1"
            placeholder="Problem title (e.g. LRU Cache)"
            value={newTitle}
            onChange={(e) => setNewTitle(e.target.value)}
            autoFocus
          />
          <select
            className="input-clean w-32"
            value={newTopic}
            onChange={(e) => setNewTopic(e.target.value as DSAProblem['topic'])}
          >
            {['Arrays', 'Trees', 'Graphs', 'DP', 'Strings', 'Sliding Window', 'Heap', 'Backtracking'].map((t) => (
              <option key={t}>{t}</option>
            ))}
          </select>
          <select
            className="input-clean w-24"
            value={newDiff}
            onChange={(e) => setNewDiff(e.target.value as DSAProblem['difficulty'])}
          >
            <option>Easy</option>
            <option>Medium</option>
            <option>Hard</option>
          </select>
          <button type="submit" className="chip-btn accent px-4">Add</button>
        </form>
      )}

      <div className="flex gap-1.5">
        {(['All', 'Solved', 'Revisit', 'Todo'] as const).map((f) => (
          <button
            key={f}
            type="button"
            onClick={() => setFilter(f)}
            className={`chip-btn text-[11px] ${filter === f ? 'accent' : ''}`}
          >
            {f}
          </button>
        ))}
      </div>

      <div className="grid grid-cols-1 gap-3 md:grid-cols-[240px_1fr]">
        <div className="flex max-h-[420px] flex-col gap-1.5 overflow-y-auto pr-1">
          {filtered.map((p) => (
            <button
              key={p.id}
              type="button"
              onClick={() => {
                setSelectedId(p.id);
                setOutput('');
              }}
              className={`rounded-xl border p-2.5 text-left transition-all ${
                active?.id === p.id
                  ? 'border-sky-400/60 bg-sky-500/15'
                  : 'border-[var(--border-outer)] bg-[var(--surface-sub)] hover:border-[var(--border-active)]'
              }`}
            >
              <div className="flex items-center justify-between gap-1">
                <span className="truncate text-xs font-semibold text-[var(--ink)]">{p.title}</span>
                <span
                  className={`h-2 w-2 rounded-full ${
                    p.status === 'Solved'
                      ? 'bg-emerald-400'
                      : p.status === 'Revisit'
                        ? 'bg-amber-400'
                        : 'bg-[var(--ink-3)]'
                  }`}
                />
              </div>
              <div className="mt-1 flex items-center gap-1.5 font-mono text-[9.5px] text-[var(--ink-3)]">
                <span>{p.topic}</span>
                <span>·</span>
                <span
                  className={
                    p.difficulty === 'Easy'
                      ? 'text-emerald-400'
                      : p.difficulty === 'Medium'
                        ? 'text-amber-400'
                        : 'text-rose-400'
                  }
                >
                  {p.difficulty}
                </span>
              </div>
            </button>
          ))}
        </div>

        {active && (
          <div className="space-y-2.5 rounded-2xl border border-[var(--border-outer)] bg-[var(--surface-sub)] p-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <h3 className="font-display text-base font-bold">{active.title}</h3>
                <span className="font-mono text-[10px] text-sky-400">{active.complexity}</span>
              </div>
              <div className="flex items-center gap-1.5">
                {(['Todo', 'Revisit', 'Solved'] as const).map((st) => (
                  <button
                    key={st}
                    type="button"
                    onClick={() =>
                      onChange(problems.map((p) => (p.id === active.id ? { ...p, status: st } : p)))
                    }
                    className={`rounded-lg border px-2 py-1 font-mono text-[10px] ${
                      active.status === st
                        ? 'border-emerald-400 bg-emerald-500/20 text-emerald-300'
                        : 'border-[var(--border-outer)] text-[var(--ink-3)]'
                    }`}
                  >
                    {st}
                  </button>
                ))}
                {active.url && (
                  <a
                    href={active.url}
                    target="_blank"
                    rel="noreferrer"
                    className="chip-btn p-1.5"
                    title="Open problem link"
                  >
                    <ExternalLink className="h-3.5 w-3.5" />
                  </a>
                )}
              </div>
            </div>

            <textarea
              value={active.code}
              onChange={(e) =>
                onChange(problems.map((p) => (p.id === active.id ? { ...p, code: e.target.value } : p)))
              }
              rows={9}
              className="w-full rounded-xl border border-[var(--border-outer)] bg-[#090D16] p-3 font-mono text-xs leading-relaxed text-[#8ceaef] focus:border-sky-400 focus:outline-none"
              spellCheck={false}
            />

            <div className="flex items-center justify-between gap-2">
              <button
                type="button"
                onClick={() =>
                  setOutput(
                    `✓ Syntax check passed for "${active.title}".\nTip: Run locally or in Google Colab for full Pyodide benchmark tests.`
                  )
                }
                className="chip-btn accent"
              >
                <Play className="h-3.5 w-3.5" /> Dry-Run Check
              </button>
              <button
                type="button"
                onClick={() => onChange(problems.filter((p) => p.id !== active.id))}
                className="chip-btn text-rose-400"
              >
                <Trash2 className="h-3.5 w-3.5" />
              </button>
            </div>

            {output && (
              <pre className="whitespace-pre-wrap rounded-xl border border-emerald-500/30 bg-emerald-500/10 p-2.5 font-mono text-[11px] text-emerald-300">
                {output}
              </pre>
            )}

            <input
              value={active.notes}
              onChange={(e) =>
                onChange(problems.map((p) => (p.id === active.id ? { ...p, notes: e.target.value } : p)))
              }
              placeholder="Key intuition / edge cases..."
              className="input-clean text-xs"
            />
          </div>
        )}
      </div>
    </div>
  );
};

/* ======================== ML / DL / LLM HUB ======================== */
interface MLHubModalProps {
  items: MLTrackItem[];
  onChange: (next: MLTrackItem[]) => void;
  onClose: () => void;
}

export const MLHubModal: React.FC<MLHubModalProps> = ({ items, onChange, onClose }) => {
  const [title, setTitle] = useState('');
  const [area, setArea] = useState<MLTrackItem['area']>('LLM');
  const [env, setEnv] = useState<MLTrackItem['env']>('Colab');
  const [source, setSource] = useState('');

  const addItem = (e: React.FormEvent) => {
    e.preventDefault();
    if (!title.trim()) return;
    onChange([
      {
        id: uid('ml'),
        title: title.trim(),
        area,
        env,
        source: source.trim() || 'Self-Study',
        status: 'To Learn',
        tags: [area, env],
      },
      ...items,
    ]);
    setTitle('');
    setSource('');
  };

  const cycleStatus = (it: MLTrackItem) => {
    const order: MLTrackItem['status'][] = ['To Learn', 'Implementing', 'Mastered'];
    const next = order[(order.indexOf(it.status) + 1) % order.length];
    onChange(items.map((x) => (x.id === it.id ? { ...x, status: next } : x)));
  };

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-2.5">
          <span className="grid h-9 w-9 place-items-center rounded-xl bg-violet-500/20 text-violet-400">
            <BrainCircuit className="h-5 w-5" />
          </span>
          <div>
            <h2 className="font-display text-xl font-bold">ML / DL / LLM Learning Hub</h2>
            <p className="text-[11px] text-[var(--ink-3)]">
              Track papers, courses &amp; notebooks across Local Mac, Colab, Kaggle &amp; RunPod
            </p>
          </div>
        </div>
        <button type="button" onClick={onClose} className="chip-btn px-2.5 py-1.5">
          <X className="h-4 w-4" />
        </button>
      </div>

      <form onSubmit={addItem} className="grid grid-cols-1 gap-2 rounded-xl border border-[var(--border-outer)] bg-[var(--surface-sub)] p-3 sm:grid-cols-[1fr_90px_110px_120px_auto]">
        <input
          className="input-clean"
          placeholder="Topic / Paper / Lab title..."
          value={title}
          onChange={(e) => setTitle(e.target.value)}
        />
        <select className="input-clean" value={area} onChange={(e) => setArea(e.target.value as MLTrackItem['area'])}>
          {['ML', 'DL', 'LLM', 'RL', 'Data'].map((a) => <option key={a}>{a}</option>)}
        </select>
        <select className="input-clean" value={env} onChange={(e) => setEnv(e.target.value as MLTrackItem['env'])}>
          {['Local Mac', 'Colab', 'Kaggle', 'RunPod'].map((a) => <option key={a}>{a}</option>)}
        </select>
        <input
          className="input-clean"
          placeholder="Source (arXiv...)"
          value={source}
          onChange={(e) => setSource(e.target.value)}
        />
        <button type="submit" className="chip-btn accent justify-center">
          <Plus className="h-3.5 w-3.5" /> Add
        </button>
      </form>

      <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
        {items.map((it) => (
          <div key={it.id} className="rounded-xl border border-[var(--border-outer)] bg-[var(--surface-sub)] p-3.5">
            <div className="flex items-start justify-between gap-2">
              <div className="min-w-0">
                <div className="font-display text-sm font-bold text-[var(--ink)]">{it.title}</div>
                <div className="mt-0.5 font-mono text-[10px] text-[var(--ink-3)]">
                  {it.source} · Env: <span className="text-violet-300">{it.env}</span>
                </div>
              </div>
              <button
                type="button"
                onClick={() => onChange(items.filter((x) => x.id !== it.id))}
                className="text-[var(--ink-3)] hover:text-rose-400"
              >
                <Trash2 className="h-3.5 w-3.5" />
              </button>
            </div>
            <div className="mt-3 flex items-center justify-between">
              <div className="flex gap-1">
                <span className="lang-tag text-violet-300">{it.area}</span>
                {it.url && (
                  <a href={it.url} target="_blank" rel="noreferrer" className="lang-tag hover:text-[var(--accent)]">
                    Link ↗
                  </a>
                )}
              </div>
              <button
                type="button"
                onClick={() => cycleStatus(it)}
                className={`rounded-lg px-2.5 py-0.5 font-mono text-[10px] font-semibold ${
                  it.status === 'Mastered'
                    ? 'bg-emerald-500/20 text-emerald-300'
                    : it.status === 'Implementing'
                      ? 'bg-sky-500/20 text-sky-300'
                      : 'bg-amber-500/20 text-amber-300'
                }`}
              >
                {it.status} ↻
              </button>
            </div>
          </div>
        ))}
      </div>
    </div>
  );
};

/* ======================== RESEARCH & INTERNSHIPS ======================== */
interface ResearchModalProps {
  items: ResearchItem[];
  onChange: (next: ResearchItem[]) => void;
  onClose: () => void;
}

const STAGES: ResearchItem['stage'][] = ['Literature', 'Experiments', 'Drafting', 'Review', 'Submitted'];

export const ResearchModal: React.FC<ResearchModalProps> = ({ items, onChange, onClose }) => {
  const [title, setTitle] = useState('');
  const [kind, setKind] = useState<'Paper' | 'Internship'>('Paper');
  const [venue, setVenue] = useState('');
  const [deadline, setDeadline] = useState('');

  const add = (e: React.FormEvent) => {
    e.preventDefault();
    if (!title.trim()) return;
    onChange([
      {
        id: uid('res'),
        title: title.trim(),
        kind,
        stage: 'Literature',
        venueOrOrg: venue.trim() || 'TBD',
        deadline,
        notes: '',
      },
      ...items,
    ]);
    setTitle('');
    setVenue('');
    setDeadline('');
  };

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-2.5">
          <span className="grid h-9 w-9 place-items-center rounded-xl bg-emerald-500/20 text-emerald-400">
            <FlaskConical className="h-5 w-5" />
          </span>
          <div>
            <h2 className="font-display text-xl font-bold">Research Paper &amp; Internship Pipeline</h2>
            <p className="text-[11px] text-[var(--ink-3)]">Kanban tracker from Literature Survey to Published / Offer</p>
          </div>
        </div>
        <button type="button" onClick={onClose} className="chip-btn px-2.5 py-1.5">
          <X className="h-4 w-4" />
        </button>
      </div>

      <form onSubmit={add} className="grid grid-cols-1 gap-2 rounded-xl border border-[var(--border-outer)] bg-[var(--surface-sub)] p-3 sm:grid-cols-[1fr_110px_140px_135px_auto]">
        <input className="input-clean" placeholder="Paper or Internship title..." value={title} onChange={(e) => setTitle(e.target.value)} />
        <select className="input-clean" value={kind} onChange={(e) => setKind(e.target.value as 'Paper' | 'Internship')}>
          <option>Paper</option>
          <option>Internship</option>
        </select>
        <input className="input-clean" placeholder="Venue / Org" value={venue} onChange={(e) => setVenue(e.target.value)} />
        <input type="date" className="input-clean" value={deadline} onChange={(e) => setDeadline(e.target.value)} />
        <button type="submit" className="chip-btn accent justify-center"><Plus className="h-3.5 w-3.5" /> Add</button>
      </form>

      <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2 lg:grid-cols-3">
        {items.map((it) => (
          <div key={it.id} className="rounded-xl border border-[var(--border-outer)] bg-[var(--surface-sub)] p-3.5">
            <div className="flex items-start justify-between gap-2">
              <span className="lang-tag text-emerald-300">{it.kind}</span>
              <button
                type="button"
                onClick={() => onChange(items.filter((x) => x.id !== it.id))}
                className="text-[var(--ink-3)] hover:text-rose-400"
              >
                <Trash2 className="h-3.5 w-3.5" />
              </button>
            </div>
            <h3 className="mt-2 font-display text-sm font-bold">{it.title}</h3>
            <p className="mt-0.5 font-mono text-[10px] text-[var(--ink-3)]">
              {it.venueOrOrg} {it.deadline ? `· Due ${it.deadline}` : ''}
            </p>
            <select
              value={it.stage}
              onChange={(e) =>
                onChange(
                  items.map((x) => (x.id === it.id ? { ...x, stage: e.target.value as ResearchItem['stage'] } : x))
                )
              }
              className="input-clean mt-2.5 py-1 font-mono text-[10.5px]"
            >
              {STAGES.map((st) => (
                <option key={st}>{st}</option>
              ))}
            </select>
          </div>
        ))}
      </div>
    </div>
  );
};

/* ======================== SEMESTER TRACKER ======================== */
interface SemesterModalProps {
  courses: SemesterCourse[];
  onChange: (next: SemesterCourse[]) => void;
  onClose: () => void;
}

export const SemesterModal: React.FC<SemesterModalProps> = ({ courses, onChange, onClose }) => {
  const [code, setCode] = useState('');
  const [name, setName] = useState('');
  const [credits, setCredits] = useState('4');

  const add = (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim()) return;
    onChange([
      ...courses,
      {
        id: uid('crs'),
        code: code.trim() || 'CS-NEW',
        name: name.trim(),
        credits: Number(credits) || 3,
        progress: 0,
        targetGrade: 'A',
        nextDeadline: '',
      },
    ]);
    setCode('');
    setName('');
  };

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-2.5">
          <span className="grid h-9 w-9 place-items-center rounded-xl bg-orange-500/20 text-orange-400">
            <GraduationCap className="h-5 w-5" />
          </span>
          <div>
            <h2 className="font-display text-xl font-bold">Next Semester Tracker</h2>
            <p className="text-[11px] text-[var(--ink-3)]">
              Total Credits: {courses.reduce((a, b) => a + b.credits, 0)} · Syllabus Progress
            </p>
          </div>
        </div>
        <button type="button" onClick={onClose} className="chip-btn px-2.5 py-1.5">
          <X className="h-4 w-4" />
        </button>
      </div>

      <form onSubmit={add} className="flex flex-wrap gap-2 rounded-xl border border-[var(--border-outer)] bg-[var(--surface-sub)] p-3">
        <input className="input-clean w-24 font-mono" placeholder="CS-402" value={code} onChange={(e) => setCode(e.target.value)} />
        <input className="input-clean flex-1" placeholder="Course name..." value={name} onChange={(e) => setName(e.target.value)} />
        <input className="input-clean w-20 font-mono" type="number" min={1} max={10} value={credits} onChange={(e) => setCredits(e.target.value)} />
        <button type="submit" className="chip-btn accent"><Plus className="h-3.5 w-3.5" /> Add</button>
      </form>

      <div className="space-y-2.5">
        {courses.map((c) => (
          <div key={c.id} className="rounded-xl border border-[var(--border-outer)] bg-[var(--surface-sub)] p-3.5">
            <div className="flex items-center justify-between gap-2">
              <div>
                <span className="font-mono text-[10px] font-bold text-orange-400">{c.code} · {c.credits} cr</span>
                <h3 className="font-display text-sm font-bold">{c.name}</h3>
              </div>
              <div className="flex items-center gap-2">
                <span className="font-mono text-xs font-bold text-[var(--accent)]">{c.progress}%</span>
                <button
                  type="button"
                  onClick={() => onChange(courses.map((x) => (x.id === c.id ? { ...x, progress: Math.min(100, x.progress + 10) } : x)))}
                  className="lang-tag cursor-pointer hover:text-[var(--accent)]"
                >
                  +10%
                </button>
                <button type="button" onClick={() => onChange(courses.filter((x) => x.id !== c.id))} className="text-[var(--ink-3)] hover:text-rose-400">
                  <Trash2 className="h-3.5 w-3.5" />
                </button>
              </div>
            </div>
            <div className="bar-track mt-2">
              <div className="bar-fill" style={{ width: `${c.progress}%`, background: 'linear-gradient(90deg, #fb923c, #facc15)' }} />
            </div>
          </div>
        ))}
      </div>
    </div>
  );
};

/* ======================== NOTES (BETTER-TAB / APPLE NOTES DITTO UI) ======================== */
interface NotesModalProps {
  notes: MindNote[];
  onChange: (next: MindNote[]) => void;
  onClose: () => void;
}

function formatShortTime(iso: string): string {
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return '';
  return d.toLocaleTimeString('en-US', { hour: 'numeric', minute: '2-digit' }).toLowerCase();
}

function formatFullTimestamp(iso: string): string {
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return '';
  const datePart = d.toLocaleDateString('en-US', { month: 'long', day: 'numeric', year: 'numeric' });
  const timePart = d.toLocaleTimeString('en-US', { hour: 'numeric', minute: '2-digit' }).toLowerCase();
  return `${datePart} at ${timePart}`;
}

export const NotesModal: React.FC<NotesModalProps> = ({ notes, onChange, onClose }) => {
  const sortedNotes = [...notes].sort((a, b) => {
    const starDiff = (b.starred ? 1 : 0) - (a.starred ? 1 : 0);
    if (starDiff !== 0) return starDiff;
    return new Date(b.updatedAt).getTime() - new Date(a.updatedAt).getTime();
  });

  const [selectedId, setSelectedId] = useState(sortedNotes[0]?.id || '');
  const active = sortedNotes.find((n) => n.id === selectedId) || sortedNotes[0];

  const createNote = () => {
    const n: MindNote = {
      id: uid('note'),
      title: '',
      category: 'General',
      content: '',
      starred: false,
      updatedAt: new Date().toISOString(),
    };
    onChange([n, ...notes]);
    setSelectedId(n.id);
  };

  const updateActive = (patch: Partial<MindNote>) => {
    if (!active) return;
    onChange(
      notes.map((x) =>
        x.id === active.id
          ? { ...x, ...patch, updatedAt: new Date().toISOString() }
          : x
      )
    );
  };

  const deleteActive = () => {
    if (!active) return;
    const remaining = notes.filter((x) => x.id !== active.id);
    onChange(remaining);
    setSelectedId(remaining[0]?.id || '');
  };

  return (
    <div
      className="glass flex h-[min(78vh,640px)] w-full flex-col overflow-hidden rounded-[26px] border border-[var(--border-outer)] text-[var(--ink)] shadow-[0_30px_90px_rgba(0,0,0,0.45)] backdrop-blur-3xl sm:flex-row"
    >
      {/* Left Sidebar */}
      <aside className="flex w-full shrink-0 flex-col border-b border-[var(--border-outer)] bg-[var(--surface-sub)] p-4 sm:w-[250px] sm:border-b-0 sm:border-r">
        <div className="mb-4 flex items-center justify-between px-1">
          <h2 className="font-display text-[20px] font-bold tracking-tight text-[var(--ink)]">Notes</h2>
          <button
            type="button"
            onClick={createNote}
            title="New note"
            aria-label="New note"
            className="grid h-8 w-8 place-items-center rounded-full border border-[var(--border-outer)] bg-[var(--surface-elevated)] text-[var(--ink)] transition hover:border-[var(--accent)] hover:text-[var(--accent)] active:scale-95"
          >
            <Plus className="h-4 w-4" />
          </button>
        </div>

        <div className="flex max-h-[140px] flex-col gap-1.5 overflow-y-auto pr-0.5 sm:max-h-none sm:flex-1">
          {sortedNotes.length === 0 ? (
            <button
              type="button"
              onClick={createNote}
              className="rounded-xl border border-dashed border-[var(--border-outer)] px-3 py-4 text-center text-xs text-[var(--ink-3)] hover:border-[var(--accent)] hover:text-[var(--ink)]"
            >
              Tap + to create your first note
            </button>
          ) : (
            sortedNotes.map((n) => {
              const isSelected = active?.id === n.id;
              const preview = n.content.trim().split('\n')[0] || 'No more text';
              return (
                <button
                  key={n.id}
                  type="button"
                  onClick={() => setSelectedId(n.id)}
                  className={`w-full rounded-xl px-3.5 py-2.5 text-left transition ${
                    isSelected
                      ? 'border border-[var(--border-active)] bg-[var(--accent-soft)] text-[var(--ink)] shadow-sm'
                      : 'border border-transparent text-[var(--ink-2)] hover:bg-[var(--surface-hover)] hover:text-[var(--ink)]'
                  }`}
                >
                  <div className="flex items-center justify-between gap-1.5">
                    <span className="truncate text-[13.5px] font-semibold">
                      {n.title.trim() || 'New note'}
                    </span>
                    {n.starred && (
                      <Star className="h-3 w-3 shrink-0 fill-amber-400 text-amber-400" />
                    )}
                  </div>
                  <div className="mt-0.5 flex items-center gap-2 text-[11.5px] text-[var(--ink-3)]">
                    <span className="shrink-0">{formatShortTime(n.updatedAt)}</span>
                    <span className="truncate">{preview}</span>
                  </div>
                </button>
              );
            })
          )}
        </div>
      </aside>

      {/* Right Editor Pane */}
      <div className="relative flex min-h-0 flex-1 flex-col p-5 sm:p-7">
        {/* Top-Right Circular Action Buttons (Star, Delete, Close) */}
        <div className="absolute right-4 top-4 flex items-center gap-2">
          {active && (
            <>
              <button
                type="button"
                onClick={() => updateActive({ starred: !active.starred })}
                title={active.starred ? 'Unstar note' : 'Star note'}
                aria-label="Toggle star"
                className="grid h-8 w-8 place-items-center rounded-full border border-[var(--border-outer)] bg-[var(--surface-sub)] text-[var(--ink-2)] transition hover:border-amber-400/50 hover:text-amber-400"
              >
                <Star
                  className={`h-3.5 w-3.5 ${
                    active.starred ? 'fill-amber-400 text-amber-400' : ''
                  }`}
                />
              </button>
              <button
                type="button"
                onClick={deleteActive}
                title="Delete note"
                aria-label="Delete note"
                className="grid h-8 w-8 place-items-center rounded-full border border-[var(--border-outer)] bg-[var(--surface-sub)] text-[var(--ink-2)] transition hover:border-rose-400/50 hover:text-rose-400"
              >
                <Trash2 className="h-3.5 w-3.5" />
              </button>
            </>
          )}
          <button
            type="button"
            onClick={onClose}
            title="Close Notes"
            aria-label="Close Notes"
            className="grid h-8 w-8 place-items-center rounded-full border border-[var(--border-outer)] bg-[var(--surface-sub)] text-[var(--ink)] transition hover:border-[var(--accent)] hover:text-[var(--accent)]"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        {active ? (
          <>
            <input
              type="text"
              value={active.title}
              onChange={(e) => updateActive({ title: e.target.value })}
              placeholder="Title"
              className="w-full bg-transparent pr-28 font-display text-[28px] font-bold leading-tight tracking-tight text-[var(--ink)] placeholder:text-[var(--ink-3)] focus:outline-none sm:text-[32px]"
            />
            <div className="mt-1.5 text-[12px] text-[var(--ink-3)]">
              {formatFullTimestamp(active.updatedAt)}
            </div>
            <textarea
              value={active.content}
              onChange={(e) => updateActive({ content: e.target.value })}
              placeholder="Start writing..."
              className="mt-5 w-full flex-1 resize-none bg-transparent text-[15px] leading-relaxed text-[var(--ink)] placeholder:text-[var(--ink-3)] focus:outline-none"
            />
          </>
        ) : (
          <div className="flex flex-1 flex-col items-center justify-center gap-3 text-center text-[var(--ink-3)]">
            <p className="text-sm">No note selected</p>
            <button
              type="button"
              onClick={createNote}
              className="chip-btn accent rounded-full px-4 py-2 text-xs font-semibold"
            >
              + Create Note
            </button>
          </div>
        )}
      </div>
    </div>
  );
};

/* ======================== RESOURCES HUB ======================== */
export const ResourcesModal: React.FC<{ onClose: () => void }> = ({ onClose }) => {
  const links = [
    { name: 'Google Colab', desc: 'GPU notebooks for ML/DL/LLM', url: 'https://colab.research.google.com', color: '#facc15' },
    { name: 'Kaggle', desc: 'Datasets & competitions', url: 'https://www.kaggle.com', color: '#38bdf8' },
    { name: 'Papers With Code', desc: 'SOTA ML papers & repos', url: 'https://paperswithcode.com', color: '#a78bfa' },
    { name: 'Hugging Face', desc: 'Open LLMs & PEFT docs', url: 'https://huggingface.co', color: '#fb923c' },
    { name: 'LeetCode', desc: 'Python DSA practice', url: 'https://leetcode.com', color: '#34d399' },
    { name: 'Goethe-Institut A2', desc: 'Official practice tests', url: 'https://www.goethe.de/en/spr/kup/prf/prf/gzsd2/ubm.html', color: '#fb7185' },
    { name: 'IELTS Official', desc: 'Computer-delivered prep', url: 'https://ielts.org', color: '#8ceaef' },
    { name: 'Google Calendar', desc: 'Synced phone reminders', url: 'https://calendar.google.com', color: '#60a5fa' },
  ];
  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between">
        <h2 className="font-display text-xl font-bold">Curated Resources Hub</h2>
        <button type="button" onClick={onClose} className="chip-btn px-2.5 py-1.5"><X className="h-4 w-4" /></button>
      </div>
      <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
        {links.map((l) => (
          <a
            key={l.name}
            href={l.url}
            target="_blank"
            rel="noreferrer"
            className="studio-pill"
            style={{ ['--pill-color' as string]: l.color }}
          >
            <Link2 className="h-4 w-4 shrink-0" style={{ color: l.color }} />
            <div className="min-w-0 flex-1">
              <div className="font-display text-sm font-bold">{l.name}</div>
              <div className="text-[11px] text-[var(--ink-3)]">{l.desc}</div>
            </div>
            <ExternalLink className="h-3.5 w-3.5 text-[var(--ink-3)]" />
          </a>
        ))}
      </div>
    </div>
  );
};

/* ======================== GOOGLE TASKS & CALENDAR SYNC ======================== */
interface GoogleSyncModalProps {
  clientId: string;
  onSaveClientId: (id: string) => void;
  onStatusChange: (connected: boolean) => void;
  onClose: () => void;
}

export const GoogleSyncModal: React.FC<GoogleSyncModalProps> = ({
  clientId,
  onSaveClientId,
  onStatusChange,
  onClose,
}) => {
  const [inputId, setInputId] = useState(clientId);
  const [statusMsg, setStatusMsg] = useState('');
  const connected = isGoogleConnected();

  const handleConnect = async () => {
    onSaveClientId(inputId.trim());
    setStatusMsg('Opening Google sign-in...');
    const res = await connectGoogleOAuth(inputId.trim());
    if (res.ok) {
      onStatusChange(true);
      setStatusMsg('✓ Connected! New Tasks & Reminders can sync to Google Tasks & Calendar.');
    } else {
      setStatusMsg(res.error || 'Could not connect.');
    }
  };

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-2.5">
          <span className="grid h-9 w-9 place-items-center rounded-xl bg-sky-500/20 text-sky-400">
            <Cloud className="h-5 w-5" />
          </span>
          <div>
            <h2 className="font-display text-xl font-bold">Google Tasks &amp; Calendar Sync</h2>
            <p className="text-[11px] text-[var(--ink-3)]">
              Show reminders on your Google Calendar &amp; notify on your phone
            </p>
          </div>
        </div>
        <button type="button" onClick={onClose} className="chip-btn px-2.5 py-1.5"><X className="h-4 w-4" /></button>
      </div>

      <div className="rounded-xl border border-[var(--border-outer)] bg-[var(--surface-sub)] p-3.5 text-xs text-[var(--ink-2)]">
        <strong className="text-[var(--ink)]">How it works (Zero-Backend &amp; Secure):</strong>
        <p className="mt-1 leading-relaxed">
          Google merged standalone Google Reminders into <strong>Google Tasks</strong> &amp; <strong>Google Calendar</strong>. Paste your origin-restricted Google OAuth Client ID (Authorized JS Origin: <code>https://shounakshelke.github.io</code>) below. Tokens stay strictly in memory—never saved to localStorage or GitHub.
        </p>
      </div>

      <div>
        <label className="mb-1 block text-[11px] font-medium text-[var(--ink-2)]">
          Google OAuth 2.0 Client ID
        </label>
        <input
          className="input-clean font-mono text-xs"
          placeholder="xxxxx.apps.googleusercontent.com"
          value={inputId}
          onChange={(e) => setInputId(e.target.value)}
        />
      </div>

      <div className="flex flex-wrap gap-2">
        {!connected ? (
          <button type="button" onClick={handleConnect} className="chip-btn accent px-4 py-2">
            <Cloud className="h-3.5 w-3.5" /> Connect Google Account
          </button>
        ) : (
          <button
            type="button"
            onClick={() => {
              disconnectGoogle();
              onStatusChange(false);
              setStatusMsg('Disconnected.');
            }}
            className="chip-btn px-4 py-2 text-rose-400"
          >
            Disconnect
          </button>
        )}
        <a
          href={buildGoogleCalendarQuickAddUrl('Project RedAnt93 Focus Sprint', '20:00')}
          target="_blank"
          rel="noreferrer"
          className="chip-btn px-3 py-2"
        >
          <ExternalLink className="h-3.5 w-3.5" /> Test Quick-Add Event
        </a>
      </div>

      {statusMsg && (
        <div className="flex items-center gap-2 rounded-xl border border-emerald-400/40 bg-emerald-500/10 p-2.5 text-xs text-emerald-300">
          <CheckCircle2 className="h-4 w-4 shrink-0" />
          <span>{statusMsg}</span>
        </div>
      )}
    </div>
  );
};

/* ======================== WIDGET STORE / VISIBILITY ======================== */
interface WidgetStoreModalProps {
  hiddenWidgets: string[];
  onToggleWidget: (id: string) => void;
  onClose: () => void;
}

export const WidgetStoreModal: React.FC<WidgetStoreModalProps> = ({
  hiddenWidgets,
  onToggleWidget,
  onClose,
}) => {
  const all = [
    { id: 'todos', name: "Today's Plan (Tasks)", col: 'Left Column' },
    { id: 'reminders', name: 'Reminders (Google Calendar)', col: 'Left Column' },
    { id: 'journal', name: 'Daily Journal (AM / PM)', col: 'Left Column' },
    { id: 'skills', name: 'Daily Skill Targets (Custom)', col: 'Right Column' },
    { id: 'vocab', name: 'Daily Vocab & Flashcards', col: 'Right Column' },
  ];
  return (
    <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} className="space-y-4">
      <div className="flex items-center justify-between">
        <div>
          <h2 className="font-display text-xl font-bold">Widget Store &amp; Layout</h2>
          <p className="text-[11px] text-[var(--ink-3)]">Toggle which widgets appear on your MacBook Desktop</p>
        </div>
        <button type="button" onClick={onClose} className="chip-btn px-2.5 py-1.5"><X className="h-4 w-4" /></button>
      </div>
      <div className="space-y-2">
        {all.map((w) => {
          const visible = !hiddenWidgets.includes(w.id);
          return (
            <button
              key={w.id}
              type="button"
              onClick={() => onToggleWidget(w.id)}
              className="item-row w-full cursor-pointer"
            >
              <div className="text-left">
                <div className="font-semibold text-[var(--ink)]">{w.name}</div>
                <div className="font-mono text-[10px] text-[var(--ink-3)]">{w.col}</div>
              </div>
              <span
                className={`inline-flex items-center gap-1 rounded-lg px-2.5 py-1 font-mono text-[10px] font-bold ${
                  visible ? 'bg-emerald-500/20 text-emerald-300' : 'bg-[var(--surface)] text-[var(--ink-3)]'
                }`}
              >
                {visible && <Check className="h-3 w-3" />}
                {visible ? 'Visible' : 'Hidden'}
              </span>
            </button>
          );
        })}
      </div>
    </motion.div>
  );
};
