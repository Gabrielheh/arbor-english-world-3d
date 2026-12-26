export type CEFRLevel = 'A1' | 'A2' | 'B1' | 'B2' | 'C1' | 'C2';

export const CEFR_ORDER: CEFRLevel[] = ['A1', 'A2', 'B1', 'B2', 'C1', 'C2'];

export type EnglishAccent = 'en-US';
export type SpeechSpeed = 'normal' | 'slow';
export type TimeOfDayMode = 'auto' | 'day' | 'dusk' | 'night';
export type ResolvedTimeOfDay = 'day' | 'dusk' | 'night';
export type TranslationVisibility = 'auto' | 'always' | 'hint';

export type SkillDomain = 'listening' | 'reading' | 'writing' | 'speaking';

export interface VocabItem {
  id: string;
  topicId: string;
  level: CEFRLevel;
  english: string;
  portuguese: string;
  ipa: string;
  partOfSpeech: string;
  exampleEn: string;
  examplePt: string;
  tip: string;
}

export interface Topic {
  id: string;
  titlePt: string;
  titleEn: string;
  description: string;
  levels: CEFRLevel[];
  category: 'vocabulary' | 'grammar' | 'conversation';
  estimatedMinutes: number;
}

export interface ListeningExercise {
  id: string;
  level: CEFRLevel;
  type: 'dictation' | 'comprehension';
  title: string;
  audioText: string;
  speakerNotes?: string;
  instructionPt?: string;
  question: string;
  questionPt?: string;
  options?: string[];
  correctAnswer: string;
  explanationPt: string;
  translationPt: string;
}

export interface ReadingPassage {
  id: string;
  level: CEFRLevel;
  title: string;
  titlePt?: string;
  text: string;
  glossary: { en: string; pt: string }[];
  questions: {
    id: string;
    question: string;
    questionPt?: string;
    options: string[];
    correctIndex: number;
    explanationPt: string;
  }[];
}

export interface WritingPrompt {
  id: string;
  level: CEFRLevel;
  title: string;
  instructionPt: string;
  promptEn: string;
  promptPt?: string;
  minWords: number;
  expectedKeywords: string[];
  grammarHintPt: string;
  sampleAnswer: string;
  sampleTranslationPt: string;
}

export interface SpeakingPrompt {
  id: string;
  level: CEFRLevel;
  category: string;
  phrase: string;
  translationPt: string;
  ipa: string;
  focusTipPt: string;
}

export type DiagnosticSkill = 'vocabulary' | 'grammar' | 'reading' | 'listening' | 'speaking';
export type DiagnosticQuestionType = 'multiple' | 'fill' | 'speaking';

export interface DiagnosticQuestion {
  id: string;
  level: CEFRLevel;
  skill: DiagnosticSkill;
  type?: DiagnosticQuestionType;
  instructionPt: string;
  prompt: string;
  translationPt?: string;
  passage?: string;
  passagePt?: string;
  audioText?: string;
  options?: string[];
  correctIndex?: number;
  acceptedAnswers?: string[];
  placeholderEn?: string;
  targetSpeech?: string;
  explanationPt: string;
}

export type WordMasteryStatus = 'new' | 'learning' | 'struggling' | 'mastered';

export interface WordProgress {
  wordId: string;
  reps: number;
  intervalDays: number;
  easeFactor: number;
  lapses: number;
  correctCount: number;
  errorCount: number;
  lastReviewedAt: number;
  dueAt: number;
  status: WordMasteryStatus;
}

export interface SkillStat {
  attempts: number;
  correct: number;
  scoreSum: number;
  lastPracticedAt: number | null;
}

export interface DiagnosticResult {
  completedAt: number;
  level: CEFRLevel;
  scorePercent: number;
  breakdown: Record<DiagnosticSkill, { asked: number; correct: number }>;
  speakingSkipped: boolean;
}

export type SessionMode = 'lesson' | 'review' | 'dictation' | 'weak-keys' | 'sentences' | 'quick';

export interface CustomModule {
  topic: Topic;
  words: VocabItem[];
  createdAt: number;
}

export interface WritingAiCorrection {
  original: string;
  suggestion: string;
  reasonPt: string;
}

export interface WritingAiFeedback {
  score: number;
  passed: boolean;
  summaryPt: string;
  correctedText: string;
  naturalAlternativeEn: string;
  naturalAlternativePt: string;
  strengthsPt: string[];
  corrections: WritingAiCorrection[];
}

export interface ConversationTurn {
  role: 'user' | 'tutor';
  textEn: string;
  translationPt?: string;
  tipPt?: string;
  correctionEn?: string;
}

export interface KeyStat {
  hits: number;
  errors: number;
}

export interface DailyActivityRecord {
  words: number;
  seconds: number;
  sessions: number;
}

export interface LessonCompletionRecord {
  topicId: string;
  completedAt: number;
  accuracy: number;
  wordsMastered: number;
  durationSeconds: number;
  wpm?: number;
  mode?: SessionMode;
}

export interface UserSettings {
  accent: EnglishAccent;
  speed: SpeechSpeed;
  useNeuralVoice: boolean;
  letterPronunciation: boolean;
  soundEffects: boolean;
  ambientVolume: number;
  ambientMuted: boolean;
  showTranslations: TranslationVisibility;
  timeOfDay: TimeOfDayMode;
  dailyGoalWords: number;
  weeklyGoalWords: number;
  cardsPerSession: 5 | 8 | 10 | 12;
  showKeyboard: boolean;
  showFingerHint: boolean;
}

export interface AppState {
  schemaVersion: number;
  cycleAnchorTimestamp: number;
  diagnostic: DiagnosticResult | null;
  level: CEFRLevel;
  wordProgress: Record<string, WordProgress>;
  completedTopics: string[];
  customModules: CustomModule[];
  completedExercises: {
    listening: string[];
    reading: string[];
    writing: string[];
    speaking: string[];
  };
  lessonHistory: LessonCompletionRecord[];
  skills: Record<SkillDomain, SkillStat>;
  keyStats: Record<string, KeyStat>;
  dailyActivity: Record<string, DailyActivityRecord>;
  totalCorrect: number;
  totalErrors: number;
  totalStudySeconds: number;
  streakDays: number;
  lastStudyDate: string | null;
  todayWordsPracticed: number;
  todayDate: string;
  celebratedDailyDate: string | null;
  settings: UserSettings;
}

export function cefrToIndex(level: CEFRLevel): number {
  return CEFR_ORDER.indexOf(level);
}

export function indexToCefr(index: number): CEFRLevel {
  const clamped = Math.max(0, Math.min(CEFR_ORDER.length - 1, Math.round(index)));
  return CEFR_ORDER[clamped];
}

export function getCefrLabelPt(level: CEFRLevel): string {
  switch (level) {
    case 'A1':
      return 'Iniciante';
    case 'A2':
      return 'Básico';
    case 'B1':
      return 'Intermediário';
    case 'B2':
      return 'Intermediário Alto';
    case 'C1':
      return 'Avançado';
    case 'C2':
      return 'Proficiente';
  }
}

export function resolveTimeOfDay(mode: TimeOfDayMode, date: Date = new Date()): ResolvedTimeOfDay {
  if (mode !== 'auto') return mode;
  const hour = date.getHours();
  if (hour >= 6 && hour < 17) return 'day';
  if (hour >= 17 && hour < 20) return 'dusk';
  return 'night';
}
