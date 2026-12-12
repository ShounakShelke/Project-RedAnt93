export type Theme = 'dark' | 'light';
export type LangMode = 'en-de' | 'en' | 'de';
export type ClockFace = 'digital' | 'analog' | 'pomodoro';
export type ModalType = 'quiz' | 'lab' | 'mocks' | 'log' | 'settings' | null;
export type WidgetSize = '1x1' | '2x1' | '2x2';

export interface ExamItem {
  id: string;
  name: string;
  exam_date: string;
  sort_order: number;
  updated_at?: string;
}

export interface TodoItem {
  id: string;
  title: string;
  link: string;
  lang: LangMode;
  done: boolean;
  created_at: string;
  updated_at?: string;
}

export interface ReminderItem {
  id: string;
  remind_time: string;
  label: string;
  triggered_date: string;
  created_at: string;
  updated_at?: string;
}

export interface VocabEntry {
  id: string;
  word: string;
  meaning: string;
  sentence: string;
  lang: 'en' | 'de';
  created_at: string;
  updated_at?: string;
}

export interface FlashcardItem {
  id: string;
  prompt: string;
  answer: string;
  artikel: string;
  sentence: string;
  lang: 'en' | 'de';
  code?: string;
  pos?: string;
  plural_form?: string;
  level?: string;
  is_base?: boolean;
  weak: boolean;
  review_count: number;
  last_reviewed_at?: string;
  next_review_at?: string | null;
  created_at: string;
  updated_at?: string;
}

export type MoodType = 'Focused' | 'Locked In' | 'Tired';

export interface DailyJournalLog {
  log_date: string;
  mood: MoodType;
  morning_note: string;
  night_note: string;
  reading_mins: number;
  writing_mins: number;
  listening_mins: number;
  speaking_mins: number;
  todos_completed: number;
  flashcards_reviewed: number;
  flashcards_correct: number;
  mocks_completed: number;
  wrapped_up: boolean;
  updated_at?: string;
}

export interface WritingDraft {
  id: string;
  title: string;
  exam_type: 'ielts' | 'goethe';
  prompt_text: string;
  content: string;
  word_count: number;
  duration_secs: number;
  created_at: string;
  updated_at: string;
}

export interface MockSession {
  id: string;
  exam_type: 'ielts' | 'goethe';
  section_name: string;
  duration_mins: number;
  completed_at: string;
}

export interface SkillGoals {
  reading: number;
  writing: number;
  listening: number;
  speaking: number;
}

export interface WidgetConfig {
  id: string;
  column: 'left' | 'right';
  size: WidgetSize;
  order: number;
}

export interface AppSettings {
  theme: Theme;
  mode: LangMode;
  skillGoals: SkillGoals;
  streakCount: number;
  lastStreakDate: string;
  widgetLayout: WidgetConfig[];
  idleLockMinutes: number; // 0 = disabled
  updated_at?: string;
}

export interface SecurityAlertInfo {
  count: number;
  timestamps: string[];
}

export interface VerifyAccessResult {
  ok: boolean;
  locked?: boolean;
  cooldown_mins?: number;
  remaining_secs?: number;
  attempts?: number;
  failed_alerts?: number;
  failed_timestamps?: string[];
  mode?: 'supabase' | 'local';
}

export interface RedAntState {
  settings: AppSettings;
  exams: ExamItem[];
  todos: TodoItem[];
  reminders: ReminderItem[];
  vocabEntries: VocabEntry[];
  flashcards: FlashcardItem[];
  journals: Record<string, DailyJournalLog>;
  drafts: WritingDraft[];
  mockSessions: MockSession[];
}
