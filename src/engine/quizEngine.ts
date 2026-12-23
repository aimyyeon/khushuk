import type { AppLanguage, QuizModuleType, RetentionItemRecord } from '../db/khusyukDb.js';
import type { FiqhClassification, KhusyukDataset, MazhabId } from '../types/domain.js';
import { MAZHAB_PROFILES, resolveRuleForMazhab } from './mazhabResolver.js';

export type FiqhBucket = 'rukun' | 'sunat_abad' | 'sunat_haiat';

export interface QuizChoice {
  id: string;
  label: string;
  arabic?: string;
}

export interface QuizQuestion {
  id: string;
  itemId: string;
  module: Exclude<QuizModuleType, 'mixed'>;
  promptBM: string;
  promptEN: string;
  arabicFocus?: string;
  sequencePreview?: Array<{ arabic: string; isBlank: boolean }>;
  choices: QuizChoice[];
  correctChoiceId: string;
  explanationBM: string;
  explanationEN: string;
  sourceCitation: string;
}

export interface QuizAnswerResult {
  questionId: string;
  itemId: string;
  module: Exclude<QuizModuleType, 'mixed'>;
  selectedChoiceId: string;
  isCorrect: boolean;
}

export interface GenerateQuizOptions {
  module: QuizModuleType;
  language: AppLanguage;
  activeMazhab?: MazhabId;
  maxQuestions?: number;
  retentionItems?: ReadonlyArray<RetentionItemRecord>;
  nowMs?: number;
  seed?: number;
}

/**
 * Maps a ruling to one of the three quiz sorting buckets.
 * Returns null for classifications that do not fit the Rukun / Sunat Ab'ad / Sunat Hai'at
 * scheme (a mazhab condition of validity or a neutral "not prescribed" ruling); such
 * records are omitted from fiqh sorting questions.
 */
export function toFiqhBucket(classification: FiqhClassification): FiqhBucket | null {
  if (
    classification === 'rukun_qalbi' ||
    classification === 'rukun_qauli' ||
    classification === 'rukun_fili' ||
    classification === 'wajib'
  ) {
    return 'rukun';
  }
  if (classification === 'sunat_abad') {
    return 'sunat_abad';
  }
  if (classification === 'sunat_haiat') {
    return 'sunat_haiat';
  }
  return null;
}

function createSeededRng(seed: number): () => number {
  let state = seed >>> 0;
  return () => {
    state = (1664525 * state + 1013904223) >>> 0;
    return state / 4294967296;
  };
}

function shuffleWithRng<T>(items: ReadonlyArray<T>, rng: () => number): T[] {
  const arr = [...items];
  for (let i = arr.length - 1; i > 0; i -= 1) {
    const j = Math.floor(rng() * (i + 1));
    const tmp = arr[i]!;
    arr[i] = arr[j]!;
    arr[j] = tmp;
  }
  return arr;
}

function buildWordMeaningQuestions(
  dataset: KhusyukDataset,
  language: AppLanguage,
  rng: () => number
): QuizQuestion[] {
  const allTokens = dataset.recitations.flatMap((rec) =>
    rec.tokens.map((token) => ({
      recitationId: rec.id,
      citation: rec.sourceCitation,
      titleBM: rec.titleBM,
      titleEN: rec.titleEN,
      token,
    }))
  );

  const uniqueMeanings = Array.from(
    new Set(allTokens.map((entry) => (language === 'bm' ? entry.token.literalBM : entry.token.literalEN)))
  );

  return allTokens.map((entry) => {
    const correctLabel = language === 'bm' ? entry.token.literalBM : entry.token.literalEN;
    const distractors = shuffleWithRng(
      uniqueMeanings.filter((m) => m !== correctLabel),
      rng
    ).slice(0, 3);

    const rawChoices: QuizChoice[] = [
      { id: 'correct', label: correctLabel },
      ...distractors.map((d, idx) => ({ id: `d_${idx}`, label: d })),
    ];

    const itemId = `word:${entry.recitationId}:${entry.token.position}`;
    return {
      id: `q_${itemId}`,
      itemId,
      module: 'word_meaning',
      promptBM: `Apakah maksud kalimah ini dalam ${entry.titleBM}?`,
      promptEN: `What is the meaning of this word in ${entry.titleEN}?`,
      arabicFocus: entry.token.arabic,
      choices: shuffleWithRng(rawChoices, rng),
      correctChoiceId: 'correct',
      explanationBM: `Harfiah: "${entry.token.literalBM}" — Konteks: ${entry.token.contextualBM}`,
      explanationEN: `Literal: "${entry.token.literalEN}" — Context: ${entry.token.contextualEN}`,
      sourceCitation: entry.citation,
    };
  });
}

function buildFillBlankQuestions(
  dataset: KhusyukDataset,
  language: AppLanguage,
  rng: () => number
): QuizQuestion[] {
  const questions: QuizQuestion[] = [];
  const allArabicTokens = Array.from(
    new Set(dataset.recitations.flatMap((rec) => rec.tokens.map((t) => t.arabic)))
  );

  for (const rec of dataset.recitations) {
    if (rec.tokens.length < 2) {
      continue;
    }
    const targetIdx = Math.floor(rng() * rec.tokens.length);
    const target = rec.tokens[targetIdx]!;

    const distractors = shuffleWithRng(
      allArabicTokens.filter((a) => a !== target.arabic),
      rng
    ).slice(0, 3);

    const rawChoices: QuizChoice[] = [
      { id: 'correct', label: language === 'bm' ? target.literalBM : target.literalEN, arabic: target.arabic },
      ...distractors.map((arabic, idx) => ({
        id: `d_${idx}`,
        label: '',
        arabic,
      })),
    ];

    const itemId = `blank:${rec.id}:${target.position}`;
    questions.push({
      id: `q_${itemId}`,
      itemId,
      module: 'fill_blank',
      promptBM: `Lengkapkan kalimah yang hilang (bermaksud "${target.literalBM}") dalam ${rec.titleBM}:`,
      promptEN: `Complete the missing word (meaning "${target.literalEN}") in ${rec.titleEN}:`,
      sequencePreview: rec.tokens.map((t, idx) => ({
        arabic: t.arabic,
        isBlank: idx === targetIdx,
      })),
      choices: shuffleWithRng(rawChoices, rng),
      correctChoiceId: 'correct',
      explanationBM: `Kalimah tepat ialah ${target.arabic} (${target.contextualBM}).`,
      explanationEN: `The correct word is ${target.arabic} (${target.contextualEN}).`,
      sourceCitation: rec.sourceCitation,
    });
  }

  return questions;
}

function buildFiqhSortQuestions(
  dataset: KhusyukDataset,
  language: AppLanguage,
  activeMazhab: MazhabId
): QuizQuestion[] {
  const mazhabLabel =
    language === 'bm'
      ? MAZHAB_PROFILES[activeMazhab].labelBM
      : MAZHAB_PROFILES[activeMazhab].labelEN;

  const bucketChoices: QuizChoice[] =
    language === 'bm'
      ? [
          { id: 'rukun', label: 'Rukun / Wajib (Batal atau wajib ditampung)' },
          { id: 'sunat_abad', label: "Sunat Ab'ad (Tampung dengan Sujud Sahwi)" },
          { id: 'sunat_haiat', label: "Sunat Hai'at (Tidak perlu Sujud Sahwi)" },
        ]
      : [
          { id: 'rukun', label: 'Rukun / Wajib (Pillar — omission invalidates solat)' },
          { id: 'sunat_abad', label: "Sunat Ab'ad (Compensate with Sujud Sahwi)" },
          { id: 'sunat_haiat', label: "Sunat Hai'at (No Sujud Sahwi required)" },
        ];

  const questions: QuizQuestion[] = [];

  for (const step of dataset.steps) {
    const resolved = resolveRuleForMazhab(step.rulesByMazhab, activeMazhab);
    if (!resolved) {
      continue;
    }
    const rule = resolved.rule;
    const bucket = toFiqhBucket(rule.classification);
    if (bucket === null) {
      continue;
    }
    const itemId = `fiqh:${activeMazhab}:step:${step.id}`;
    questions.push({
      id: `q_${itemId}`,
      itemId,
      module: 'fiqh_sort',
      promptBM: `Apakah hukum ${mazhabLabel} bagi langkah "${step.nameBM}"?`,
      promptEN: `What is the ${mazhabLabel} ruling for the step "${step.nameEN}"?`,
      arabicFocus: step.arabicName,
      choices: bucketChoices,
      correctChoiceId: bucket,
      explanationBM: rule.summaryBM,
      explanationEN: rule.summaryEN,
      sourceCitation: rule.sourceCitation,
    });
  }

  for (const rec of dataset.recitations) {
    const resolved = resolveRuleForMazhab(rec.rulesByMazhab, activeMazhab);
    if (!resolved) {
      continue;
    }
    const rule = resolved.rule;
    const bucket = toFiqhBucket(rule.classification);
    if (bucket === null) {
      continue;
    }
    const itemId = `fiqh:${activeMazhab}:rec:${rec.id}`;
    questions.push({
      id: `q_${itemId}`,
      itemId,
      module: 'fiqh_sort',
      promptBM: `Apakah hukum ${mazhabLabel} bagi bacaan "${rec.titleBM}"?`,
      promptEN: `What is the ${mazhabLabel} ruling for the recitation "${rec.titleEN}"?`,
      arabicFocus: rec.fullArabic,
      choices: bucketChoices,
      correctChoiceId: bucket,
      explanationBM: rule.summaryBM,
      explanationEN: rule.summaryEN,
      sourceCitation: rule.sourceCitation,
    });
  }

  return questions;
}

function prioritizeBySpacedRepetition(
  questions: QuizQuestion[],
  retentionItems: ReadonlyArray<RetentionItemRecord>,
  nowMs: number,
  rng: () => number
): QuizQuestion[] {
  const retentionMap = new Map(retentionItems.map((r) => [r.itemId, r]));

  const due: QuizQuestion[] = [];
  const unseen: QuizQuestion[] = [];
  const scheduledFuture: QuizQuestion[] = [];

  for (const q of questions) {
    const record = retentionMap.get(q.itemId);
    if (!record) {
      unseen.push(q);
    } else if (record.nextReviewAt <= nowMs) {
      due.push(q);
    } else {
      scheduledFuture.push(q);
    }
  }

  due.sort((a, b) => {
    const ra = retentionMap.get(a.itemId)!;
    const rb = retentionMap.get(b.itemId)!;
    return ra.nextReviewAt - rb.nextReviewAt;
  });

  return [...due, ...shuffleWithRng(unseen, rng), ...shuffleWithRng(scheduledFuture, rng)];
}

export function generateActiveRecallQuiz(
  dataset: KhusyukDataset,
  options: GenerateQuizOptions
): QuizQuestion[] {
  const maxQuestions = options.maxQuestions ?? 8;
  const nowMs = options.nowMs ?? Date.now();
  const rng = createSeededRng(options.seed ?? nowMs);
  const retentionItems = options.retentionItems ?? [];

  const activeMazhab = options.activeMazhab ?? 'syafii';

  let pool: QuizQuestion[] = [];
  if (options.module === 'word_meaning' || options.module === 'mixed') {
    pool = pool.concat(buildWordMeaningQuestions(dataset, options.language, rng));
  }
  if (options.module === 'fill_blank' || options.module === 'mixed') {
    pool = pool.concat(buildFillBlankQuestions(dataset, options.language, rng));
  }
  if (options.module === 'fiqh_sort' || options.module === 'mixed') {
    pool = pool.concat(buildFiqhSortQuestions(dataset, options.language, activeMazhab));
  }

  const prioritized = prioritizeBySpacedRepetition(pool, retentionItems, nowMs, rng);
  return prioritized.slice(0, maxQuestions);
}

export function evaluateQuizAnswer(
  question: QuizQuestion,
  selectedChoiceId: string
): QuizAnswerResult {
  return {
    questionId: question.id,
    itemId: question.itemId,
    module: question.module,
    selectedChoiceId,
    isCorrect: selectedChoiceId === question.correctChoiceId,
  };
}

export function summarizeQuizResults(results: ReadonlyArray<QuizAnswerResult>): {
  totalQuestions: number;
  correctAnswers: number;
  scorePercent: number;
} {
  const totalQuestions = results.length;
  const correctAnswers = results.filter((r) => r.isCorrect).length;
  const scorePercent = totalQuestions === 0 ? 0 : Math.round((correctAnswers / totalQuestions) * 100);
  return { totalQuestions, correctAnswers, scorePercent };
}
