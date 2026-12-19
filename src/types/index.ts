export type Theme = 'dark' | 'light';
export type LangMode = 'en-de' | 'en' | 'de';
export type ClockFace = 'digital' | 'analog' | 'pomodoro';
export type ModalType =
  | 'todos'
  | 'apps'
  | 'reminders'
  | 'journal'
  | 'vocab'
  | 'skills'
  | 'quiz'
  | 'lab'
  | 'mocks'
  | 'log'
  | 'settings'
  | 'dsa'
  | 'mldl'
  | 'research'
  | 'semester'
  | 'notes'
  | 'resources'
  | 'google'
  | 'widgets'
  | null;
export type HomeMode = 'chill' | 'work';

export interface HomePreferences {
  homeMode: HomeMode;
  clock24h: boolean;
  clockScale: number; // 0.75 to 1.25
  clockOpacity: number; // 0.35 to 1.0
  showSeconds: boolean;
  nightDim: number; // 0 to 0.65
  showExamsChip: boolean;
  dockScale: number; // 0.8 to 1.35
  glassOpacity?: number; // 0.25 to 0.95
}

export type WidgetBoardShape = 'squircle' | 'pill' | 'sharp';
export type WidgetBoardSize = '1x1' | '2x1' | '1x2' | '2x2';
export type WidgetBoardKind =
  | 'clock'
  | 'todos'
  | 'reminders'
  | 'vocab'
  | 'skills'
  | 'exams'
  | 'pomodoro'
  | 'journal'
  | 'streak';

export interface WidgetBoardItem {
  id: string;
  kind: WidgetBoardKind;
  size: WidgetBoardSize;
  shape: WidgetBoardShape;
}
export type WidgetSize = '1x1' | '2x1' | '2x2';

export interface ExamItem {
  id: string;
  name: string;
  exam_date: string;
  sort_order: number;
  category?: string;
  color?: string;
  updated_at?: string;
}

export interface TodoItem {
  id: string;
  title: string;
  link: string;
  lang: LangMode;
  done: boolean;
  priority?: 'low' | 'med' | 'high';
  due_date?: string;
  google_task_id?: string;
  created_at: string;
  updated_at?: string;
}

export interface ReminderItem {
  id: string;
  remind_time: string;
  label: string;
  triggered_date: string;
  google_event_id?: string;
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

export type MoodType = 'Focused' | 'Locked In' | 'Creative' | 'Tired';

export interface DailySkillItem {
  id: string;
  name: string;
  current: number;
  target: number;
  unit: string;
  step: number;
  color: string;
  dateKey: string;
}

export interface CustomLanguage {
  code: string;
  name: string;
  color: string;
  level?: string;
}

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
  hidden?: boolean;
}

export interface AppSettings {
  theme: Theme;
  mode: LangMode;
  skillGoals: SkillGoals;
  streakCount: number;
  lastStreakDate: string;
  widgetLayout: WidgetConfig[];
  idleLockMinutes: number; // 0 = disabled
  vantaEnabled?: boolean;
  soundEnabled?: boolean;
  googleClientId?: string;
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

export interface DSAProblem {
  id: string;
  title: string;
  topic: 'Arrays' | 'Trees' | 'Graphs' | 'DP' | 'Strings' | 'Sliding Window' | 'Heap' | 'Backtracking';
  difficulty: 'Easy' | 'Medium' | 'Hard';
  status: 'Todo' | 'Solved' | 'Revisit';
  complexity: string;
  notes: string;
  code: string;
  url?: string;
}

export interface MLTrackItem {
  id: string;
  title: string;
  area: 'ML' | 'DL' | 'LLM' | 'RL' | 'Data';
  env: 'Local Mac' | 'Colab' | 'Kaggle' | 'RunPod';
  source: string;
  status: 'To Learn' | 'Implementing' | 'Mastered';
  tags: string[];
  url?: string;
}

export interface ResearchItem {
  id: string;
  title: string;
  kind: 'Paper' | 'Internship';
  stage: 'Literature' | 'Experiments' | 'Drafting' | 'Review' | 'Submitted';
  venueOrOrg: string;
  deadline: string;
  notes: string;
}

export interface SemesterCourse {
  id: string;
  code: string;
  name: string;
  credits: number;
  progress: number;
  targetGrade: string;
  nextDeadline: string;
}

export interface MindNote {
  id: string;
  title: string;
  category: string;
  content: string;
  starred?: boolean;
  updatedAt: string;
}
