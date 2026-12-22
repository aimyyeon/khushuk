import type { QuizModuleType, RetentionItemRecord } from '../db/khushukDb.js';

const MS_PER_DAY = 24 * 60 * 60 * 1000;
const MIN_EASE_FACTOR = 1.3;
const INITIAL_EASE_FACTOR = 2.5;

export interface RetentionSummary {
  totalTracked: number;
  dueNow: number;
  masteredCount: number;
  averageAccuracyPercent: number;
}

/**
 * Pure SM-2 inspired spaced-repetition update for Khushuk active recall items.
 */
export function computeNextReview(
  existing: RetentionItemRecord | undefined,
  itemId: string,
  module: Exclude<QuizModuleType, 'mixed'>,
  isCorrect: boolean,
  nowMs: number = Date.now()
): RetentionItemRecord {
  const prevEase = existing?.easeFactor ?? INITIAL_EASE_FACTOR;
  const prevReps = existing?.repetitions ?? 0;
  const prevInterval = existing?.intervalDays ?? 0;
  const prevCorrect = existing?.correctCount ?? 0;
  const prevIncorrect = existing?.incorrectCount ?? 0;

  if (!isCorrect) {
    const nextEase = Math.max(MIN_EASE_FACTOR, Number((prevEase - 0.2).toFixed(2)));
    return {
      itemId,
      module,
      easeFactor: nextEase,
      intervalDays: 1,
      repetitions: 0,
      correctCount: prevCorrect,
      incorrectCount: prevIncorrect + 1,
      lastReviewedAt: nowMs,
      nextReviewAt: nowMs + MS_PER_DAY,
    };
  }

  const nextReps = prevReps + 1;
  let nextInterval: number;
  if (nextReps === 1) {
    nextInterval = 1;
  } else if (nextReps === 2) {
    nextInterval = 3;
  } else {
    nextInterval = Math.max(1, Math.round(prevInterval * prevEase));
  }

  const nextEase = Number(Math.min(3.0, prevEase + 0.1).toFixed(2));

  return {
    itemId,
    module,
    easeFactor: nextEase,
    intervalDays: nextInterval,
    repetitions: nextReps,
    correctCount: prevCorrect + 1,
    incorrectCount: prevIncorrect,
    lastReviewedAt: nowMs,
    nextReviewAt: nowMs + nextInterval * MS_PER_DAY,
  };
}

export function computeRetentionSummary(
  items: ReadonlyArray<RetentionItemRecord>,
  nowMs: number = Date.now()
): RetentionSummary {
  if (items.length === 0) {
    return {
      totalTracked: 0,
      dueNow: 0,
      masteredCount: 0,
      averageAccuracyPercent: 0,
    };
  }

  let dueNow = 0;
  let masteredCount = 0;
  let totalCorrect = 0;
  let totalAttempts = 0;

  for (const item of items) {
    if (item.nextReviewAt <= nowMs) {
      dueNow += 1;
    }
    if (item.repetitions >= 3 && item.intervalDays >= 6) {
      masteredCount += 1;
    }
    totalCorrect += item.correctCount;
    totalAttempts += item.correctCount + item.incorrectCount;
  }

  const averageAccuracyPercent =
    totalAttempts === 0 ? 0 : Math.round((totalCorrect / totalAttempts) * 100);

  return {
    totalTracked: items.length,
    dueNow,
    masteredCount,
    averageAccuracyPercent,
  };
}
