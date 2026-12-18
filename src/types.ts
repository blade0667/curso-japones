export type RouteView = 'trilha' | 'aula' | 'kana' | 'flashcards' | 'progresso';

export type JlptLevel = 'N5' | 'N4' | 'N3' | 'N2' | 'N1';

export interface CourseModule {
  id: number;
  title: string;
  jlpt: JlptLevel;
  lessonIds: number[];
}

export interface LessonIndexItem {
  id: number;
  slug: string;
  moduleId: number;
  moduleTitle: string;
  jlpt: JlptLevel;
  title: string;
  summary: string;
  estimatedMinutes: number;
  stepCount: number;
  quizCount: number;
  vocabCount: number;
}

export interface CourseIndex {
  title: string;
  totalLessons: number;
  modules: CourseModule[];
  lessons: LessonIndexItem[];
}

export interface VocabItem {
  jp: string;
  romaji?: string;
  pt: string;
  note?: string;
}

export interface EverydayExample {
  context: string;
  jp: string;
  romaji: string;
  pt: string;
  tokens?: string[];
}

export interface DialogueLine {
  speaker: string;
  jp: string;
  romaji: string;
  pt: string;
}

export interface DialogueBlock {
  scenario: string;
  lines: DialogueLine[];
}

export interface QuizQuestion {
  id: string;
  mode?: 'choice' | 'listening' | 'builder';
  question: string;
  promptJp?: string;
  promptRomaji?: string;
  promptPt?: string;
  options: string[];
  correctIndex: number;
  builderTokens?: string[];
  builderShuffled?: string[];
  feedbackCorrect: string;
  feedbackWrong: string;
}

export interface LessonSectionBlock {
  type: 'paragraph' | 'list' | 'table' | 'subheading';
  text?: string;
  items?: string[];
  headers?: string[];
  rows?: string[][];
}

export interface LessonStep {
  id: string;
  kind:
    | 'abertura'
    | 'conceito'
    | 'tabela'
    | 'vocabulario'
    | 'exemplos'
    | 'dialogo'
    | 'cultura'
    | 'pratica'
    | 'resumo';
  title: string;
  lead?: string;
  blocks?: LessonSectionBlock[];
  previewItems?: VocabItem[];
  vocabItems?: VocabItem[];
  examples?: EverydayExample[];
  dialogue?: DialogueBlock;
  quiz?: QuizQuestion;
}

export interface RawSection {
  title: string;
  blocks: LessonSectionBlock[];
}

export interface LessonData {
  id: number;
  slug: string;
  moduleId: number;
  moduleTitle: string;
  jlpt: JlptLevel;
  title: string;
  summary: string;
  estimatedMinutes: number;
  vocab: VocabItem[];
  quizCount: number;
  steps: LessonStep[];
  rawSections: RawSection[];
}

export interface FlashcardItem {
  id: string;
  lessonId: number;
  moduleId: number;
  jp: string;
  romaji?: string;
  pt: string;
  note?: string;
}

export interface KanjiItem {
  char: string;
  meaning: string;
  readings: string;
  examples: string;
  lessonId: number;
  jlpt?: 'N5' | 'N4';
}

export interface SrsCardState {
  interval: number;
  ease: number;
  reps: number;
  dueAt: string;
}

export interface LessonProgressEntry {
  completedAt: string;
  bestScore: number;
  totalQuestions: number;
}

export interface AppPrefs {
  showRomaji: boolean;
  soundEnabled: boolean;
  theme: 'light' | 'dark';
}

export interface ProgressState {
  version: 1;
  completedLessons: Record<number, LessonProgressEntry>;
  lessonLastStep: Record<number, number>;
  srsCards: Record<string, SrsCardState>;
  studyDays: string[];
  prefs: AppPrefs;
}
