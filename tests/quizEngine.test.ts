import { describe, expect, it } from 'vitest';
import {
  evaluateQuizAnswer,
  generateActiveRecallQuiz,
  summarizeQuizResults,
  toFiqhBucket,
} from '../src/engine/quizEngine.js';
import { createSyntheticDataset } from './fixtures/syntheticDataset.js';

describe('Active Recall Quiz Engine', () => {
  it('maps FiqhClassification to the three quiz sorting buckets', () => {
    expect(toFiqhBucket('rukun_qalbi')).toBe('rukun');
    expect(toFiqhBucket('rukun_qauli')).toBe('rukun');
    expect(toFiqhBucket('rukun_fili')).toBe('rukun');
    expect(toFiqhBucket('wajib')).toBe('rukun');
    expect(toFiqhBucket('sunat_abad')).toBe('sunat_abad');
    expect(toFiqhBucket('sunat_haiat')).toBe('sunat_haiat');
    expect(toFiqhBucket('syarat')).toBeNull();
    expect(toFiqhBucket('tidak_disunatkan')).toBeNull();
  });

  it('omits steps and recitations whose ruling has no rukun/sunat bucket', () => {
    const dataset = createSyntheticDataset();
    dataset.steps[0]!.rulesByMazhab.syafii!.classification = 'syarat';
    dataset.recitations[0]!.rulesByMazhab.syafii!.classification = 'tidak_disunatkan';

    const questions = generateActiveRecallQuiz(dataset, {
      module: 'fiqh_sort',
      language: 'en',
      seed: 1,
    });
    expect(questions).toHaveLength(2);
    expect(questions.some((q) => q.itemId.includes('sample_step_two'))).toBe(false);
    expect(questions.some((q) => q.itemId.includes('sample_recitation_primary'))).toBe(false);
  });

  it('generates Module A (word_meaning), Module B (fill_blank), Module C (fiqh_sort), and mixed quizzes in BM & EN', () => {
    const dataset = createSyntheticDataset();

    const modABM = generateActiveRecallQuiz(dataset, {
      module: 'word_meaning',
      language: 'bm',
      seed: 42,
    });
    expect(modABM.length).toBe(3);
    expect(modABM[0]!.promptBM).toContain('Apakah maksud');

    const modAEN = generateActiveRecallQuiz(dataset, {
      module: 'word_meaning',
      language: 'en',
      seed: 42,
    });
    expect(modAEN.length).toBe(3);
    expect(modAEN[0]!.choices.some((c) => c.id === 'correct')).toBe(true);

    // Module B only includes recitations with >= 2 tokens
    const modBBM = generateActiveRecallQuiz(dataset, {
      module: 'fill_blank',
      language: 'bm',
      seed: 7,
    });
    expect(modBBM).toHaveLength(1);
    expect(modBBM[0]!.sequencePreview?.some((s) => s.isBlank)).toBe(true);

    const modBEN = generateActiveRecallQuiz(dataset, {
      module: 'fill_blank',
      language: 'en',
      seed: 7,
    });
    expect(modBEN).toHaveLength(1);

    const modCBM = generateActiveRecallQuiz(dataset, {
      module: 'fiqh_sort',
      language: 'bm',
      seed: 1,
    });
    expect(modCBM).toHaveLength(4); // 2 steps + 2 recitations

    const modCEN = generateActiveRecallQuiz(dataset, {
      module: 'fiqh_sort',
      language: 'en',
      seed: 1,
    });
    expect(modCEN[0]!.choices[0]!.label).toContain('Pillar');

    const mixed = generateActiveRecallQuiz(dataset, {
      module: 'mixed',
      language: 'en',
      maxQuestions: 5,
      seed: 99,
    });
    expect(mixed).toHaveLength(5);
  });

  it('prioritizes due items first, unseen second, and future scheduled items last', () => {
    const dataset = createSyntheticDataset();
    const now = 1_700_000_000_000;

    const quiz = generateActiveRecallQuiz(dataset, {
      module: 'fiqh_sort',
      language: 'en',
      nowMs: now,
      seed: 10,
      retentionItems: [
        {
          itemId: 'fiqh:syafii:step:sample_step_two',
          module: 'fiqh_sort',
          easeFactor: 2.5,
          intervalDays: 1,
          repetitions: 1,
          correctCount: 1,
          incorrectCount: 0,
          lastReviewedAt: now - 20_000,
          nextReviewAt: now - 5_000, // due (earlier)
        },
        {
          itemId: 'fiqh:syafii:rec:sample_recitation_alt',
          module: 'fiqh_sort',
          easeFactor: 2.5,
          intervalDays: 1,
          repetitions: 1,
          correctCount: 1,
          incorrectCount: 0,
          lastReviewedAt: now - 10_000,
          nextReviewAt: now - 1_000, // due (later)
        },
        {
          itemId: 'fiqh:syafii:step:sample_step_one',
          module: 'fiqh_sort',
          easeFactor: 2.6,
          intervalDays: 5,
          repetitions: 2,
          correctCount: 2,
          incorrectCount: 0,
          lastReviewedAt: now - 1_000,
          nextReviewAt: now + 999_999, // future
        },
      ],
    });

    expect(quiz[0]!.itemId).toBe('fiqh:syafii:step:sample_step_two');
    expect(quiz[1]!.itemId).toBe('fiqh:syafii:rec:sample_recitation_alt');
    expect(quiz[quiz.length - 1]!.itemId).toBe('fiqh:syafii:step:sample_step_one');
  });

  it('skips steps/recitations missing syafii rules gracefully and evaluates/summarizes answers', () => {
    const dataset = createSyntheticDataset();
    dataset.steps[0]!.rulesByMazhab = {};
    dataset.recitations[0]!.rulesByMazhab = {};

    const questions = generateActiveRecallQuiz(dataset, {
      module: 'fiqh_sort',
      language: 'bm',
    });
    expect(questions).toHaveLength(2);

    const r1 = evaluateQuizAnswer(questions[0]!, questions[0]!.correctChoiceId);
    const r2 = evaluateQuizAnswer(questions[1]!, 'wrong_choice');
    expect(r1.isCorrect).toBe(true);
    expect(r2.isCorrect).toBe(false);

    expect(summarizeQuizResults([r1, r2])).toEqual({
      totalQuestions: 2,
      correctAnswers: 1,
      scorePercent: 50,
    });
    expect(summarizeQuizResults([])).toEqual({
      totalQuestions: 0,
      correctAnswers: 0,
      scorePercent: 0,
    });
  });
});
