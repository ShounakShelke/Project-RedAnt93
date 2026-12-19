import type {
  CustomLanguage,
  DSAProblem,
  DailySkillItem,
  MLTrackItem,
  MindNote,
  ResearchItem,
  SemesterCourse,
} from '../types';
import { getStudyDateKey } from './dateUtils';

const OS_STORAGE_KEY = 'redant93_os_v2';

export interface ArchiveEvent {
  id: string;
  kind: 'todo' | 'reminder' | 'alarm';
  title: string;
  notes?: string;
  dueDate?: string;
  dueTime?: string;
  action: 'completed' | 'archived' | 'snoozed' | 'dismissed' | 'fired';
  at: string;
}

export interface RedAntOSData {
  dailySkills: DailySkillItem[];
  languages: CustomLanguage[];
  dsaProblems: DSAProblem[];
  mlItems: MLTrackItem[];
  researchItems: ResearchItem[];
  courses: SemesterCourse[];
  notes: MindNote[];
  flashcardXP: number;
  detachedWidgets: string[];
  widgetPositions: Record<string, { x: number; y: number }>;
  hiddenWidgets: string[];
  todoMeta: Record<string, { notes?: string; dueDate?: string; dueTime?: string }>;
  reminderMeta: Record<string, { date?: string; notes?: string }>;
  examMeta: Record<string, { category?: string; color?: string }>;
  archiveHistory?: ArchiveEvent[];
  osUpdatedAt?: string;
}

export function getDefaultDailySkills(dateKey = getStudyDateKey()): DailySkillItem[] {
  return [
    {
      id: 'sk_reading',
      name: 'IELTS Reading',
      current: 0,
      target: 60,
      unit: 'min',
      step: 15,
      color: '#8ceaef',
      dateKey,
    },
    {
      id: 'sk_goethe',
      name: 'Goethe A2 Hören',
      current: 0,
      target: 45,
      unit: 'min',
      step: 15,
      color: '#f7d37b',
      dateKey,
    },
    {
      id: 'sk_dsa',
      name: 'Python DSA',
      current: 0,
      target: 4,
      unit: 'probs',
      step: 1,
      color: '#38bdf8',
      dateKey,
    },
    {
      id: 'sk_llm',
      name: 'ML / Paper Reading',
      current: 0,
      target: 2,
      unit: 'papers',
      step: 1,
      color: '#a78bfa',
      dateKey,
    },
  ];
}

export const DEFAULT_LANGUAGES: CustomLanguage[] = [
  { code: 'en', name: 'English', color: '#8ceaef', level: 'IELTS 8+' },
  { code: 'de', name: 'Deutsch', color: '#f7d37b', level: 'Goethe A2' },
  { code: 'ml', name: 'ML / AI Terms', color: '#a78bfa', level: 'Research' },
  { code: 'py', name: 'Python / DSA', color: '#38bdf8', level: 'LeetCode' },
];

export const DEFAULT_DSA: DSAProblem[] = [
  {
    id: 'dsa_1',
    title: 'Two Sum',
    topic: 'Arrays',
    difficulty: 'Easy',
    status: 'Solved',
    complexity: 'O(n) time / O(n) space',
    notes: 'Hash map storing complement -> index.',
    code: 'def two_sum(nums, target):\n    seen = {}\n    for i, n in enumerate(nums):\n        if target - n in seen:\n            return [seen[target - n], i]\n        seen[n] = i\n',
    url: 'https://leetcode.com/problems/two-sum/',
  },
  {
    id: 'dsa_2',
    title: 'Longest Substring Without Repeating Characters',
    topic: 'Sliding Window',
    difficulty: 'Medium',
    status: 'Solved',
    complexity: 'O(n) time / O(min(n,m)) space',
    notes: 'Expand right pointer, shrink left when duplicate seen.',
    code: 'def length_of_longest(s):\n    seen = {}\n    l = best = 0\n    for r, ch in enumerate(s):\n        if ch in seen and seen[ch] >= l:\n            l = seen[ch] + 1\n        seen[ch] = r\n        best = max(best, r - l + 1)\n    return best\n',
    url: 'https://leetcode.com/problems/longest-substring-without-repeating-characters/',
  },
  {
    id: 'dsa_3',
    title: 'Number of Islands',
    topic: 'Graphs',
    difficulty: 'Medium',
    status: 'Revisit',
    complexity: 'O(R*C) time / O(R*C) space',
    notes: 'DFS/BFS flood fill from each unvisited land cell.',
    code: 'def num_islands(grid):\n    # Mark visited cells in-place with "0"\n    pass\n',
    url: 'https://leetcode.com/problems/number-of-islands/',
  },
  {
    id: 'dsa_4',
    title: 'Coin Change',
    topic: 'DP',
    difficulty: 'Medium',
    status: 'Todo',
    complexity: 'O(amount * len(coins))',
    notes: 'Bottom-up 1D DP array initialized to inf.',
    code: 'def coin_change(coins, amount):\n    dp = [float("inf")] * (amount + 1)\n    dp[0] = 0\n    for c in coins:\n        for a in range(c, amount + 1):\n            dp[a] = min(dp[a], dp[a - c] + 1)\n    return dp[amount] if dp[amount] != float("inf") else -1\n',
    url: 'https://leetcode.com/problems/coin-change/',
  },
];

export const DEFAULT_ML_ITEMS: MLTrackItem[] = [
  {
    id: 'ml_1',
    title: 'Attention Is All You Need (Re-implementation)',
    area: 'LLM',
    env: 'Colab',
    source: 'arXiv:1706.03762',
    status: 'Implementing',
    tags: ['Transformers', 'PyTorch', 'Multi-Head'],
    url: 'https://arxiv.org/abs/1706.03762',
  },
  {
    id: 'ml_2',
    title: 'LoRA & QLoRA Fine-Tuning Lab',
    area: 'LLM',
    env: 'Kaggle',
    source: 'HuggingFace PEFT',
    status: 'To Learn',
    tags: ['LoRA', 'Quantization', 'PEFT'],
    url: 'https://huggingface.co/docs/peft',
  },
  {
    id: 'ml_3',
    title: 'CNN & ResNet Ablation Study',
    area: 'DL',
    env: 'Local Mac',
    source: 'PyTorch Docs',
    status: 'Mastered',
    tags: ['Vision', 'MPS', 'ResNet'],
  },
];

export const DEFAULT_RESEARCH: ResearchItem[] = [
  {
    id: 'res_1',
    title: 'Literature Survey & Problem Framing',
    kind: 'Paper',
    stage: 'Literature',
    venueOrOrg: 'IEEE / arXiv Preprint',
    deadline: '2027-02-15',
    notes: 'Collect 15–20 benchmark papers and compare baselines.',
  },
  {
    id: 'res_2',
    title: 'AI Research Internship Applications',
    kind: 'Internship',
    stage: 'Drafting',
    venueOrOrg: 'Summer 2027 Cohort',
    deadline: '2027-01-31',
    notes: 'Tailor CV + GitHub portfolio with RedAnt93 & ML labs.',
  },
];

export const DEFAULT_COURSES: SemesterCourse[] = [
  {
    id: 'crs_1',
    code: 'CS-401',
    name: 'Deep Learning & Neural Nets',
    credits: 4,
    progress: 62,
    targetGrade: 'A+',
    nextDeadline: '2027-01-14',
  },
  {
    id: 'crs_2',
    code: 'CS-405',
    name: 'Design & Analysis of Algorithms',
    credits: 4,
    progress: 75,
    targetGrade: 'A',
    nextDeadline: '2027-01-20',
  },
  {
    id: 'crs_3',
    code: 'DE-201',
    name: 'German A2 Seminar',
    credits: 2,
    progress: 54,
    targetGrade: 'A',
    nextDeadline: '2027-01-10',
  },
];

export const DEFAULT_NOTES: MindNote[] = [
  {
    id: 'note_1',
    title: 'IELTS Writing Task 2 High-Band Structure',
    category: 'IELTS',
    content:
      '- **Intro:** Paraphrase prompt + clear thesis.\n- **Body 1:** Topic sentence -> Explain -> Specific example -> Link.\n- **Body 2:** Counter-perspective or second strong argument.\n- **Conclusion:** Synthesize position without new ideas.',
    updatedAt: new Date().toISOString(),
  },
  {
    id: 'note_2',
    title: 'Goethe A2 Connectors & Word Order',
    category: 'Deutsch',
    content:
      '- **weil / dass / obwohl** -> verb moves to the END.\n- **aber / und / oder / denn** -> Position 0 (normal order).\n- **deshalb / trotzdem** -> Position 1 (verb in Position 2).',
    updatedAt: new Date().toISOString(),
  },
];

export function loadOSData(): RedAntOSData {
  const today = getStudyDateKey();
  try {
    const raw = localStorage.getItem(OS_STORAGE_KEY);
    if (!raw) {
      return {
        dailySkills: getDefaultDailySkills(today),
        languages: DEFAULT_LANGUAGES,
        dsaProblems: DEFAULT_DSA,
        mlItems: DEFAULT_ML_ITEMS,
        researchItems: DEFAULT_RESEARCH,
        courses: DEFAULT_COURSES,
        notes: DEFAULT_NOTES,
        flashcardXP: 120,
        detachedWidgets: [],
        widgetPositions: {},
        hiddenWidgets: [],
        todoMeta: {},
        reminderMeta: {},
        examMeta: {},
      };
    }
    const parsed = JSON.parse(raw) as Partial<RedAntOSData>;
    const skills =
      Array.isArray(parsed.dailySkills) && parsed.dailySkills.length
        ? parsed.dailySkills.map((s) =>
            s.dateKey === today ? s : { ...s, current: 0, dateKey: today }
          )
        : getDefaultDailySkills(today);

    return {
      dailySkills: skills,
      languages:
        Array.isArray(parsed.languages) && parsed.languages.length
          ? parsed.languages
          : DEFAULT_LANGUAGES,
      dsaProblems: Array.isArray(parsed.dsaProblems) ? parsed.dsaProblems : DEFAULT_DSA,
      mlItems: Array.isArray(parsed.mlItems) ? parsed.mlItems : DEFAULT_ML_ITEMS,
      researchItems: Array.isArray(parsed.researchItems) ? parsed.researchItems : DEFAULT_RESEARCH,
      courses: Array.isArray(parsed.courses) ? parsed.courses : DEFAULT_COURSES,
      notes: Array.isArray(parsed.notes) ? parsed.notes : DEFAULT_NOTES,
      flashcardXP: typeof parsed.flashcardXP === 'number' ? parsed.flashcardXP : 120,
      detachedWidgets: Array.isArray(parsed.detachedWidgets) ? parsed.detachedWidgets : [],
      widgetPositions: parsed.widgetPositions || {},
      hiddenWidgets: Array.isArray(parsed.hiddenWidgets) ? parsed.hiddenWidgets : [],
      todoMeta: parsed.todoMeta || {},
      reminderMeta: parsed.reminderMeta || {},
      examMeta: parsed.examMeta || {},
      archiveHistory: Array.isArray(parsed.archiveHistory) ? parsed.archiveHistory : [],
      osUpdatedAt: parsed.osUpdatedAt,
    };
  } catch {
    return {
      dailySkills: getDefaultDailySkills(today),
      languages: DEFAULT_LANGUAGES,
      dsaProblems: DEFAULT_DSA,
      mlItems: DEFAULT_ML_ITEMS,
      researchItems: DEFAULT_RESEARCH,
      courses: DEFAULT_COURSES,
      notes: DEFAULT_NOTES,
      flashcardXP: 120,
      detachedWidgets: [],
      widgetPositions: {},
      hiddenWidgets: [],
      todoMeta: {},
      reminderMeta: {},
      examMeta: {},
      archiveHistory: [],
    };
  }
}

export function saveOSData(data: RedAntOSData) {
  try {
    localStorage.setItem(OS_STORAGE_KEY, JSON.stringify(data));
  } catch {
    // ignore storage quota errors
  }
}
