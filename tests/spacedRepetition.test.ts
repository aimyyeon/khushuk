import { describe, expect, it } from 'vitest';
import {
  computeNextReview,
  computeRetentionSummary,
} from '../src/engine/spacedRepetition.js';

const DAY_MS = 24 * 60 * 60 * 1000;

describe('Spaced Repetition Engine', () => {
  it('progresses intervals on consecutive correct recalls and resets on incorrect', () => {
    const t0 = 1_700_000_000_000;

    // 1st correct -> interval 1 day
    const r1 = computeNextReview(undefined, 'word:1', 'word_meaning', true, t0);
    expect(r1.repetitions).toBe(1);
    expect(r1.intervalDays).toBe(1);
    expect(r1.easeFactor).toBe(2.6);
    expect(r1.correctCount).toBe(1);
    expect(r1.nextReviewAt).toBe(t0 + DAY_MS);

    // 2nd correct -> interval 3 days
    const r2 = computeNextReview(r1, 'word:1', 'word_meaning', true, t0 + DAY_MS);
    expect(r2.repetitions).toBe(2);
    expect(r2.intervalDays).toBe(3);
    expect(r2.easeFactor).toBe(2.7);

    // 3rd correct -> interval = round(3 * 2.7) = 8 days
    const r3 = computeNextReview(r2, 'word:1', 'word_meaning', true, t0 + 4 * DAY_MS);
    expect(r3.repetitions).toBe(3);
    expect(r3.intervalDays).toBe(8);
    expect(r3.correctCount).toBe(3);

    // Incorrect resets repetitions to 0 and interval to 1 day
    const rFail = computeNextReview(r3, 'word:1', 'word_meaning', false, t0 + 12 * DAY_MS);
    expect(rFail.repetitions).toBe(0);
    expect(rFail.intervalDays).toBe(1);
    expect(rFail.incorrectCount).toBe(1);
    expect(rFail.easeFactor).toBe(2.6);

    // Ease factor clamps at minimum 1.3
    let low = rFail;
    for (let i = 0; i < 10; i += 1) {
      low = computeNextReview(low, 'word:1', 'word_meaning', false, t0 + (13 + i) * DAY_MS);
    }
    expect(low.easeFactor).toBe(1.3);
  });

  it('uses default timestamp when nowMs is omitted and summarizes retention accurately', () => {
    expect(computeRetentionSummary([])).toEqual({
      totalTracked: 0,
      dueNow: 0,
      masteredCount: 0,
      averageAccuracyPercent: 0,
    });

    const fresh = computeNextReview(undefined, 'fiqh:1', 'fiqh_sort', false);
    expect(fresh.lastReviewedAt).toBeGreaterThan(0);

    const now = 2_000_000_000_000;
    const summary = computeRetentionSummary(
      [
        {
          itemId: 'a',
          module: 'word_meaning',
          easeFactor: 2.8,
          intervalDays: 8,
          repetitions: 3,
          correctCount: 3,
          incorrectCount: 0,
          lastReviewedAt: now - DAY_MS,
          nextReviewAt: now + 7 * DAY_MS,
        },
        {
          itemId: 'b',
          module: 'fiqh_sort',
          easeFactor: 2.3,
          intervalDays: 1,
          repetitions: 0,
          correctCount: 1,
          incorrectCount: 1,
          lastReviewedAt: now - 2 * DAY_MS,
          nextReviewAt: now - DAY_MS, // due
        },
      ],
      now
    );

    expect(summary).toEqual({
      totalTracked: 2,
      dueNow: 1,
      masteredCount: 1,
      averageAccuracyPercent: 80,
    });

    // Edge case: item with 0 attempts
    const zeroAttempts = computeRetentionSummary(
      [
        {
          itemId: 'z',
          module: 'fill_blank',
          easeFactor: 2.5,
          intervalDays: 1,
          repetitions: 0,
          correctCount: 0,
          incorrectCount: 0,
          lastReviewedAt: now,
          nextReviewAt: now + DAY_MS,
        },
      ],
      now
    );
    expect(zeroAttempts.averageAccuracyPercent).toBe(0);
  });
});
