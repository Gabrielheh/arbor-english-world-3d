import {
  CEFR_ORDER,
  type AppState,
  type CEFRLevel,
  type CustomModule,
  type DailyActivityRecord,
  type DiagnosticResult,
  type KeyStat,
  type UserSettings,
  type WordProgress,
} from './types';

const STORAGE_KEY = 'arbor_english_platform_v1';
const CURRENT_SCHEMA_VERSION = 5;

export function getTodayDateString(date: Date = new Date()): string {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, '0');
  const d = String(date.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

export const DEFAULT_SETTINGS: UserSettings = {
  accent: 'en-US',
  speed: 'normal',
  useNeuralVoice: true,
  letterPronunciation: false,
  soundEffects: true,
  ambientVolume: 0.22,
  ambientMuted: false,
  showTranslations: 'auto',
  timeOfDay: 'auto',
  dailyGoalWords: 12,
  weeklyGoalWords: 60,
  cardsPerSession: 8,
  showKeyboard: true,
  showFingerHint: true,
};

export function createDefaultAppState(level: CEFRLevel = 'A1'): AppState {
  const today = getTodayDateString();
  return {
    schemaVersion: CURRENT_SCHEMA_VERSION,
    cycleAnchorTimestamp: Date.now(),
    diagnostic: null,
    level,
    wordProgress: {},
    completedTopics: [],
    customModules: [],
    completedExercises: {
      listening: [],
      reading: [],
      writing: [],
      speaking: [],
    },
    lessonHistory: [],
    skills: {
      listening: { attempts: 0, correct: 0, scoreSum: 0, lastPracticedAt: null },
      reading: { attempts: 0, correct: 0, scoreSum: 0, lastPracticedAt: null },
      writing: { attempts: 0, correct: 0, scoreSum: 0, lastPracticedAt: null },
      speaking: { attempts: 0, correct: 0, scoreSum: 0, lastPracticedAt: null },
    },
    keyStats: {},
    dailyActivity: {},
    totalCorrect: 0,
    totalErrors: 0,
    totalStudySeconds: 0,
    streakDays: 0,
    lastStudyDate: null,
    todayWordsPracticed: 0,
    todayDate: today,
    celebratedDailyDate: null,
    settings: { ...DEFAULT_SETTINGS },
  };
}

function hydrateState(raw: Partial<AppState>): AppState {
  const defaults = createDefaultAppState();
  const today = getTodayDateString();
  const sameDay = raw.todayDate === today;
  const cycleAnchorTimestamp =
    typeof raw.cycleAnchorTimestamp === 'number' && Number.isFinite(raw.cycleAnchorTimestamp)
      ? raw.cycleAnchorTimestamp
      : defaults.cycleAnchorTimestamp;

  const rawSettings = raw.settings ?? ({} as Partial<UserSettings>);
  const ambientVolume =
    typeof rawSettings.ambientVolume === 'number' && Number.isFinite(rawSettings.ambientVolume)
      ? Math.max(0, Math.min(1, rawSettings.ambientVolume))
      : DEFAULT_SETTINGS.ambientVolume;

  const keyStats: Record<string, KeyStat> = {};
  if (raw.keyStats && typeof raw.keyStats === 'object') {
    for (const [k, v] of Object.entries(raw.keyStats)) {
      if (v && typeof v === 'object') {
        keyStats[k] = {
          hits: typeof v.hits === 'number' && Number.isFinite(v.hits) ? Math.max(0, v.hits) : 0,
          errors: typeof v.errors === 'number' && Number.isFinite(v.errors) ? Math.max(0, v.errors) : 0,
        };
      }
    }
  }

  const dailyActivity: Record<string, DailyActivityRecord> = {};
  if (raw.dailyActivity && typeof raw.dailyActivity === 'object') {
    for (const [dateKey, rec] of Object.entries(raw.dailyActivity)) {
      if (/^\d{4}-\d{2}-\d{2}$/.test(dateKey) && rec && typeof rec === 'object') {
        dailyActivity[dateKey] = {
          words: typeof rec.words === 'number' && Number.isFinite(rec.words) ? Math.max(0, rec.words) : 0,
          seconds:
            typeof rec.seconds === 'number' && Number.isFinite(rec.seconds)
              ? Math.max(0, rec.seconds)
              : 0,
          sessions:
            typeof rec.sessions === 'number' && Number.isFinite(rec.sessions)
              ? Math.max(0, rec.sessions)
              : 0,
        };
      }
    }
  }

  // Ensure existing today progress is mirrored if migrating from schema v2
  if (sameDay && (raw.todayWordsPracticed ?? 0) > 0 && !dailyActivity[today]) {
    dailyActivity[today] = {
      words: raw.todayWordsPracticed ?? 0,
      seconds: 0,
      sessions: (raw.lessonHistory ?? []).length > 0 ? 1 : 0,
    };
  }

  const customModules: CustomModule[] = [];
  if (Array.isArray(raw.customModules)) {
    for (const cm of raw.customModules.slice(0, 30)) {
      if (!cm || typeof cm !== 'object' || !cm.topic || !Array.isArray(cm.words)) continue;
      if (typeof cm.topic.id !== 'string' || typeof cm.topic.titlePt !== 'string') continue;
      const validWords = cm.words
        .filter(
          (w) =>
            w &&
            typeof w === 'object' &&
            typeof w.id === 'string' &&
            typeof w.english === 'string' &&
            typeof w.portuguese === 'string' &&
            typeof w.exampleEn === 'string'
        )
        .slice(0, 16)
        .map((w) => ({
          id: String(w.id).slice(0, 80),
          topicId: String(cm.topic.id).slice(0, 80),
          level: CEFR_ORDER.includes(w.level) ? w.level : 'A2',
          english: String(w.english).trim().slice(0, 120),
          portuguese: String(w.portuguese).trim().slice(0, 140),
          ipa: typeof w.ipa === 'string' ? w.ipa.slice(0, 120) : '',
          partOfSpeech: typeof w.partOfSpeech === 'string' ? w.partOfSpeech.slice(0, 40) : 'expressão',
          exampleEn: String(w.exampleEn).trim().slice(0, 260),
          examplePt: typeof w.examplePt === 'string' ? w.examplePt.trim().slice(0, 260) : '',
          tip: typeof w.tip === 'string' ? w.tip.trim().slice(0, 240) : '',
        }));
      if (validWords.length === 0) continue;
      const validLevels = Array.isArray(cm.topic.levels)
        ? cm.topic.levels.filter((lv): lv is CEFRLevel => CEFR_ORDER.includes(lv))
        : [];
      customModules.push({
        topic: {
          id: String(cm.topic.id).slice(0, 80),
          titlePt: String(cm.topic.titlePt).trim().slice(0, 90),
          titleEn:
            typeof cm.topic.titleEn === 'string'
              ? cm.topic.titleEn.trim().slice(0, 90)
              : String(cm.topic.titlePt).trim().slice(0, 90),
          description:
            typeof cm.topic.description === 'string'
              ? cm.topic.description.trim().slice(0, 240)
              : 'Módulo personalizado gerado por tema.',
          levels: validLevels.length > 0 ? validLevels : ['A2'],
          category:
            cm.topic.category === 'grammar' || cm.topic.category === 'conversation'
              ? cm.topic.category
              : 'vocabulary',
          estimatedMinutes:
            typeof cm.topic.estimatedMinutes === 'number' && Number.isFinite(cm.topic.estimatedMinutes)
              ? Math.max(3, Math.min(45, Math.round(cm.topic.estimatedMinutes)))
              : 10,
        },
        words: validWords,
        createdAt:
          typeof cm.createdAt === 'number' && Number.isFinite(cm.createdAt)
            ? cm.createdAt
            : Date.now(),
      });
    }
  }

  return {
    ...defaults,
    ...raw,
    level: raw.level && CEFR_ORDER.includes(raw.level) ? raw.level : defaults.level,
    schemaVersion: CURRENT_SCHEMA_VERSION,
    cycleAnchorTimestamp,
    customModules,
    completedExercises: {
      ...defaults.completedExercises,
      ...(raw.completedExercises ?? {}),
    },
    skills: {
      listening: { ...defaults.skills.listening, ...(raw.skills?.listening ?? {}) },
      reading: { ...defaults.skills.reading, ...(raw.skills?.reading ?? {}) },
      writing: { ...defaults.skills.writing, ...(raw.skills?.writing ?? {}) },
      speaking: { ...defaults.skills.speaking, ...(raw.skills?.speaking ?? {}) },
    },
    keyStats,
    dailyActivity,
    settings: {
      ...DEFAULT_SETTINGS,
      ...rawSettings,
      accent: 'en-US',
      useNeuralVoice:
        typeof rawSettings.useNeuralVoice === 'boolean'
          ? rawSettings.useNeuralVoice
          : DEFAULT_SETTINGS.useNeuralVoice,
      letterPronunciation:
        (raw.schemaVersion ?? 0) < 5
          ? false
          : typeof rawSettings.letterPronunciation === 'boolean'
            ? rawSettings.letterPronunciation
            : DEFAULT_SETTINGS.letterPronunciation,
      ambientVolume,
      ambientMuted:
        typeof rawSettings.ambientMuted === 'boolean'
          ? rawSettings.ambientMuted
          : DEFAULT_SETTINGS.ambientMuted,
      showTranslations:
        rawSettings.showTranslations === 'auto' ||
        rawSettings.showTranslations === 'always' ||
        rawSettings.showTranslations === 'hint'
          ? rawSettings.showTranslations
          : DEFAULT_SETTINGS.showTranslations,
      weeklyGoalWords:
        typeof rawSettings.weeklyGoalWords === 'number' && Number.isFinite(rawSettings.weeklyGoalWords)
          ? Math.max(10, Math.min(500, Math.round(rawSettings.weeklyGoalWords)))
          : DEFAULT_SETTINGS.weeklyGoalWords,
      cardsPerSession:
        rawSettings.cardsPerSession === 5 ||
        rawSettings.cardsPerSession === 8 ||
        rawSettings.cardsPerSession === 10 ||
        rawSettings.cardsPerSession === 12
          ? rawSettings.cardsPerSession
          : DEFAULT_SETTINGS.cardsPerSession,
      showKeyboard:
        typeof rawSettings.showKeyboard === 'boolean'
          ? rawSettings.showKeyboard
          : DEFAULT_SETTINGS.showKeyboard,
      showFingerHint:
        typeof rawSettings.showFingerHint === 'boolean'
          ? rawSettings.showFingerHint
          : DEFAULT_SETTINGS.showFingerHint,
    },
    todayDate: today,
    todayWordsPracticed: sameDay ? raw.todayWordsPracticed ?? 0 : 0,
    celebratedDailyDate:
      sameDay && typeof raw.celebratedDailyDate === 'string'
        ? raw.celebratedDailyDate
        : null,
  };
}

export function shouldTriggerDailyGoalCelebration(
  prevWordsToday: number,
  nextWordsToday: number,
  dailyGoalWords: number,
  celebratedDailyDate: string | null,
  todayDate: string
): boolean {
  if (dailyGoalWords <= 0) return false;
  if (celebratedDailyDate === todayDate) return false;
  return prevWordsToday < dailyGoalWords && nextWordsToday >= dailyGoalWords;
}

export function isTopicFullyCompleted(
  topicWordIds: string[],
  wordProgress: Record<string, WordProgress>
): boolean {
  if (topicWordIds.length === 0) return false;
  return topicWordIds.every((id) => {
    const wp = wordProgress[id];
    return Boolean(wp && (wp.correctCount > 0 || wp.status !== 'new'));
  });
}

export function mergeKeyStats(
  existing: Record<string, KeyStat>,
  delta: Record<string, KeyStat>
): Record<string, KeyStat> {
  const next: Record<string, KeyStat> = { ...existing };
  for (const [rawKey, stat] of Object.entries(delta)) {
    const key = rawKey.toLowerCase();
    if (!/^[a-z0-9' -]$/.test(key)) continue;
    const prev = next[key] ?? { hits: 0, errors: 0 };
    next[key] = {
      hits: prev.hits + Math.max(0, stat.hits),
      errors: prev.errors + Math.max(0, stat.errors),
    };
  }
  return next;
}

export interface WeakKeySummary {
  key: string;
  hits: number;
  errors: number;
  total: number;
  errorRate: number;
}

export function getWeakKeys(
  keyStats: Record<string, KeyStat>,
  minSamples = 2,
  limit = 8
): WeakKeySummary[] {
  const items: WeakKeySummary[] = [];
  for (const [key, stat] of Object.entries(keyStats)) {
    if (key === ' ') continue;
    const total = stat.hits + stat.errors;
    if (stat.errors <= 0 || total < minSamples) continue;
    items.push({
      key,
      hits: stat.hits,
      errors: stat.errors,
      total,
      errorRate: Math.round((stat.errors / total) * 100),
    });
  }
  items.sort((a, b) => {
    if (b.errorRate !== a.errorRate) return b.errorRate - a.errorRate;
    return b.errors - a.errors;
  });
  return items.slice(0, limit);
}

export function recordDailyActivity(
  dailyActivity: Record<string, DailyActivityRecord>,
  dateStr: string,
  delta: Partial<DailyActivityRecord>
): Record<string, DailyActivityRecord> {
  const prev = dailyActivity[dateStr] ?? { words: 0, seconds: 0, sessions: 0 };
  return {
    ...dailyActivity,
    [dateStr]: {
      words: prev.words + (delta.words ?? 0),
      seconds: prev.seconds + (delta.seconds ?? 0),
      sessions: prev.sessions + (delta.sessions ?? 0),
    },
  };
}

export interface CalendarDayCell {
  date: string;
  shortLabel: string;
  dayNum: number;
  words: number;
  seconds: number;
  sessions: number;
  isToday: boolean;
  intensity: 0 | 1 | 2 | 3 | 4;
}

export function getLastNDaysCalendar(
  dailyActivity: Record<string, DailyActivityRecord>,
  dailyGoalWords = 12,
  days = 28,
  referenceDate: Date = new Date()
): CalendarDayCell[] {
  const todayStr = getTodayDateString(referenceDate);
  const safeGoal = Math.max(1, dailyGoalWords);
  const cells: CalendarDayCell[] = [];

  for (let i = days - 1; i >= 0; i -= 1) {
    const d = new Date(referenceDate);
    d.setHours(12, 0, 0, 0);
    d.setDate(d.getDate() - i);
    const date = getTodayDateString(d);
    const rec = dailyActivity[date] ?? { words: 0, seconds: 0, sessions: 0 };
    const ratio = rec.words / safeGoal;
    let intensity: 0 | 1 | 2 | 3 | 4 = 0;
    if (rec.words > 0 || rec.sessions > 0) {
      if (ratio >= 1) intensity = 4;
      else if (ratio >= 0.65) intensity = 3;
      else if (ratio >= 0.3) intensity = 2;
      else intensity = 1;
    }

    const dayNum = d.getDate();
    const monthNum = d.getMonth() + 1;
    cells.push({
      date,
      shortLabel: `${String(dayNum).padStart(2, '0')}/${String(monthNum).padStart(2, '0')}`,
      dayNum,
      words: rec.words,
      seconds: rec.seconds,
      sessions: rec.sessions,
      isToday: date === todayStr,
      intensity,
    });
  }

  return cells;
}

export interface WeeklyProgressSummary {
  wordsThisWeek: number;
  goalWords: number;
  percent: number;
  activeDays: number;
  remaining: number;
}

/**
 * Computes the last 7-day rolling weekly word goal summary.
 */
export function getWeeklyProgressSummary(
  dailyActivity: Record<string, DailyActivityRecord>,
  weeklyGoalWords = 60,
  referenceDate: Date = new Date()
): WeeklyProgressSummary {
  const safeGoal = Math.max(1, weeklyGoalWords);
  let wordsThisWeek = 0;
  let activeDays = 0;

  for (let i = 0; i < 7; i += 1) {
    const d = new Date(referenceDate);
    d.setHours(12, 0, 0, 0);
    d.setDate(d.getDate() - i);
    const dateKey = getTodayDateString(d);
    const rec = dailyActivity[dateKey];
    if (rec) {
      wordsThisWeek += Math.max(0, rec.words);
      if (rec.words > 0 || rec.sessions > 0) {
        activeDays += 1;
      }
    }
  }

  const percent = Math.min(100, Math.round((wordsThisWeek / safeGoal) * 100));
  return {
    wordsThisWeek,
    goalWords: safeGoal,
    percent,
    activeDays,
    remaining: Math.max(0, safeGoal - wordsThisWeek),
  };
}

export function loadAppState(): AppState {
  if (typeof window === 'undefined' || !window.localStorage) {
    return createDefaultAppState();
  }
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) return createDefaultAppState();
    const parsed = JSON.parse(raw) as Partial<AppState>;
    if (!parsed || typeof parsed !== 'object') return createDefaultAppState();
    return hydrateState(parsed);
  } catch {
    return createDefaultAppState();
  }
}

export function saveAppState(state: AppState): void {
  if (typeof window === 'undefined' || !window.localStorage) return;
  try {
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
  } catch {
    // Ignore storage quota errors safely
  }
}

export function applyStudyActivityStreak(
  state: AppState,
  date: Date = new Date()
): Pick<AppState, 'streakDays' | 'lastStudyDate'> {
  const today = getTodayDateString(date);
  if (state.lastStudyDate === today) {
    return { streakDays: Math.max(1, state.streakDays), lastStudyDate: today };
  }

  const yesterdayDate = new Date(date);
  yesterdayDate.setDate(yesterdayDate.getDate() - 1);
  const yesterday = getTodayDateString(yesterdayDate);

  const nextStreak = state.lastStudyDate === yesterday ? state.streakDays + 1 : 1;
  return { streakDays: nextStreak, lastStudyDate: today };
}

export function applyDiagnosticCompletion(
  state: AppState,
  result: DiagnosticResult
): AppState {
  return {
    ...state,
    diagnostic: result,
    level: result.level,
  };
}

export function resetAppState(): AppState {
  const fresh = createDefaultAppState();
  saveAppState(fresh);
  return fresh;
}

export interface BackupEnvelope {
  app: 'arbor-english';
  exportedAt: string;
  schemaVersion: number;
  state: AppState;
}

export function exportAppStateJson(state: AppState): string {
  const payload: BackupEnvelope = {
    app: 'arbor-english',
    exportedAt: new Date().toISOString(),
    schemaVersion: CURRENT_SCHEMA_VERSION,
    state,
  };
  return JSON.stringify(payload, null, 2);
}

export function parseAndValidateBackupJson(
  rawText: string
):
  | {
      ok: true;
      state: AppState;
      summary: { words: number; customModules: number; history: number };
    }
  | { ok: false; error: string } {
  if (!rawText || typeof rawText !== 'string') {
    return { ok: false, error: 'O arquivo selecionado está vazio.' };
  }
  if (rawText.length > 2_000_000) {
    return { ok: false, error: 'Arquivo de backup grande demais (limite de 2 MB).' };
  }
  let parsed: unknown;
  try {
    parsed = JSON.parse(rawText);
  } catch {
    return { ok: false, error: 'Arquivo JSON inválido ou corrompido.' };
  }
  if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) {
    return { ok: false, error: 'Estrutura de backup não reconhecida.' };
  }
  const obj = parsed as Record<string, unknown>;
  let candidate: Partial<AppState> | null = null;
  if (obj.app === 'arbor-english' && obj.state && typeof obj.state === 'object') {
    candidate = obj.state as Partial<AppState>;
  } else if (typeof obj.schemaVersion === 'number' && obj.wordProgress && typeof obj.wordProgress === 'object') {
    // Allow importing a raw AppState snapshot as well
    candidate = obj as Partial<AppState>;
  }
  if (!candidate) {
    return { ok: false, error: 'Este arquivo não parece ser um backup válido do Arbor.' };
  }
  const hydrated = hydrateState(candidate);
  return {
    ok: true,
    state: hydrated,
    summary: {
      words: Object.keys(hydrated.wordProgress).length,
      customModules: hydrated.customModules.length,
      history: hydrated.lessonHistory.length,
    },
  };
}

