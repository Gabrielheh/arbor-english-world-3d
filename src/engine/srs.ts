import type { WordMasteryStatus, WordProgress } from './types';

const DAY_MS = 24 * 60 * 60 * 1000;
const MINUTE_MS = 60 * 1000;

export function createInitialWordProgress(wordId: string, now: number = Date.now()): WordProgress {
  return {
    wordId,
    reps: 0,
    intervalDays: 0,
    easeFactor: 2.5,
    lapses: 0,
    correctCount: 0,
    errorCount: 0,
    lastReviewedAt: 0,
    dueAt: now,
    status: 'new',
  };
}

/**
 * Classifies a word's mastery status based on SM-2 repetitions, errors, and lapses.
 */
export function classifyWordStatus(progress: WordProgress): WordMasteryStatus {
  if (progress.correctCount === 0 && progress.errorCount === 0 && progress.reps === 0) {
    return 'new';
  }
  const totalAttempts = progress.correctCount + progress.errorCount;
  const errorRate = totalAttempts > 0 ? progress.errorCount / totalAttempts : 0;

  if (progress.reps === 0 && progress.lapses >= 1) {
    return 'struggling';
  }
  if (progress.lapses >= 2 || (errorRate >= 0.35 && totalAttempts >= 2)) {
    if (progress.reps >= 4 && progress.intervalDays >= 14) {
      return 'mastered';
    }
    return 'struggling';
  }
  if (progress.reps >= 3 && progress.intervalDays >= 6 && errorRate < 0.25) {
    return 'mastered';
  }
  return 'learning';
}

/**
 * Updates SM-2 scheduling state for a word after a recall/typing attempt.
 * Quality scale:
 *   5 = effortless recall on first try
 *   4 = recalled correctly with slight hesitation
 *   3 = recalled after hint or minor typing typo
 *   2 = failed recall, almost knew it
 *   1 = completely missed
 */
export function updateWordReview(
  existing: WordProgress | undefined,
  wordId: string,
  quality: 1 | 2 | 3 | 4 | 5,
  now: number = Date.now()
): WordProgress {
  const prev = existing ?? createInitialWordProgress(wordId, now);
  let { reps, intervalDays, easeFactor, lapses, correctCount, errorCount } = prev;

  if (quality >= 3) {
    correctCount += 1;
    if (reps === 0) {
      intervalDays = quality === 5 ? 2 : 1;
    } else if (reps === 1) {
      intervalDays = quality === 5 ? 6 : 4;
    } else {
      intervalDays = Math.max(1, Math.round(intervalDays * easeFactor));
    }
    reps += 1;
    const dueAt = now + intervalDays * DAY_MS;
    easeFactor = Math.max(1.3, +(easeFactor + (0.1 - (5 - quality) * (0.08 + (5 - quality) * 0.02))).toFixed(2));

    const updated: WordProgress = {
      wordId,
      reps,
      intervalDays,
      easeFactor,
      lapses,
      correctCount,
      errorCount,
      lastReviewedAt: now,
      dueAt,
      status: 'learning',
    };
    updated.status = classifyWordStatus(updated);
    return updated;
  }

  // Failed recall: schedule soon so the learner reviews it frequently
  errorCount += 1;
  lapses += 1;
  reps = 0;
  intervalDays = 0;
  easeFactor = Math.max(1.3, +(easeFactor - 0.2).toFixed(2));
  const retryDelayMs = quality === 2 ? 15 * MINUTE_MS : 5 * MINUTE_MS;

  const updated: WordProgress = {
    wordId,
    reps,
    intervalDays,
    easeFactor,
    lapses,
    correctCount,
    errorCount,
    lastReviewedAt: now,
    dueAt: now + retryDelayMs,
    status: 'struggling',
  };
  updated.status = classifyWordStatus(updated);
  return updated;
}

/**
 * Computes priority score for ordering spaced repetition reviews.
 * Higher score = should appear earlier.
 */
export function getReviewPriority(progress: WordProgress, now: number = Date.now()): number {
  const isOverdue = progress.dueAt <= now;
  const overdueHours = Math.max(0, (now - progress.dueAt) / (60 * MINUTE_MS));
  const statusWeight =
    progress.status === 'struggling'
      ? 100
      : progress.status === 'learning'
        ? 45
        : progress.status === 'new'
          ? 20
          : 5;

  const lapseWeight = progress.lapses * 22;
  const overdueWeight = isOverdue ? 60 + Math.min(80, overdueHours * 1.5) : -30;
  return statusWeight + lapseWeight + overdueWeight;
}

export function getDueReviewWordIds(
  wordProgress: Record<string, WordProgress>,
  limit = 15,
  now: number = Date.now()
): string[] {
  const candidates = Object.values(wordProgress).filter(
    (wp) => wp.dueAt <= now || wp.status === 'struggling'
  );
  candidates.sort((a, b) => getReviewPriority(b, now) - getReviewPriority(a, now));
  return candidates.slice(0, limit).map((c) => c.wordId);
}

export function formatIntervalPt(days: number): string {
  if (days <= 0) return 'em alguns minutos';
  if (days === 1) return 'amanhã';
  if (days < 7) return `em ${days} dias`;
  if (days < 30) {
    const weeks = Math.round(days / 7);
    return weeks === 1 ? 'em 1 semana' : `em ${weeks} semanas`;
  }
  const months = Math.round(days / 30);
  return months === 1 ? 'em 1 mês' : `em ${months} meses`;
}

export interface DifficultyBuckets<T> {
  hard: T[];
  reinforcing: T[];
  consolidating: T[];
}

/**
 * Groups due review items into 3 actionable difficulty buckets so learners can
 * focus on their hardest words first.
 */
export function groupDueWordsByDifficulty<T extends { id: string }>(
  dueWords: T[],
  wordProgress: Record<string, WordProgress>
): DifficultyBuckets<T> {
  const hard: T[] = [];
  const reinforcing: T[] = [];
  const consolidating: T[] = [];

  for (const word of dueWords) {
    const wp = wordProgress[word.id];
    if (!wp) {
      reinforcing.push(word);
      continue;
    }
    if (wp.status === 'struggling' || wp.lapses > 0 || wp.errorCount > wp.correctCount) {
      hard.push(word);
    } else if (wp.reps <= 1) {
      reinforcing.push(word);
    } else {
      consolidating.push(word);
    }
  }

  return { hard, reinforcing, consolidating };
}

