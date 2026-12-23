import { useEffect, useRef, useState } from 'react';
import { Brain, CheckCircle2, ChevronRight, Clock, RotateCcw, Trophy, XCircle } from 'lucide-react';
import type {
  AppLanguage,
  QuizModuleType,
  QuizSessionRecord,
  RetentionItemRecord,
} from '../db/khushukDb.js';
import {
  evaluateQuizAnswer,
  generateActiveRecallQuiz,
  summarizeQuizResults,
  type QuizAnswerResult,
  type QuizQuestion,
} from '../engine/quizEngine.js';
import {
  computeNextReview,
  computeRetentionSummary,
} from '../engine/spacedRepetition.js';
import type { KhushukDataset, MazhabId } from '../types/domain.js';
import { scrollToStepTop } from './scrollHelpers.js';

const QUIZ_DURATION_SECONDS = 120;

export interface ActiveRecallQuizProps {
  dataset: KhushukDataset;
  language: AppLanguage;
  activeMazhab: MazhabId;
  retentionItems: RetentionItemRecord[];
  recentSessions: QuizSessionRecord[];
  onRecordRetention: (record: RetentionItemRecord) => Promise<void>;
  onCompleteSession: (session: Omit<QuizSessionRecord, 'id'>) => Promise<void>;
}

const MODULE_OPTIONS: Array<{
  id: QuizModuleType;
  labelBM: string;
  labelEN: string;
  descBM: string;
  descEN: string;
}> = [
  {
    id: 'mixed',
    labelBM: 'Latihan 2 Minit (Campuran)',
    labelEN: '2-Min Mixed Recall',
    descBM: 'Gabungan maksud kalimah, susunan bacaan & hukum fiqh.',
    descEN: 'Combines word meanings, fill-in-the-blank & fiqh sorting.',
  },
  {
    id: 'word_meaning',
    labelBM: 'Modul A: Kata ke Maksud',
    labelEN: 'Module A: Word-to-Meaning',
    descBM: 'Padankan kalimah Arab dengan maksud harfiah.',
    descEN: 'Match Arabic recitation words to their meaning.',
  },
  {
    id: 'fill_blank',
    labelBM: 'Modul B: Lengkapkan Bacaan',
    labelEN: 'Module B: Fill-in-the-Blank',
    descBM: 'Ingat semula kalimah yang hilang dalam urutan bacaan.',
    descEN: 'Retrieve the missing Arabic word in recitation sequence.',
  },
  {
    id: 'fiqh_sort',
    labelBM: 'Modul C: Pengelasan Fiqh',
    labelEN: 'Module C: Fiqh Sorting',
    descBM: 'Bezakan Rukun, Sunat Ab\'ad dan Sunat Hai\'at.',
    descEN: 'Classify Rukun vs. Sunat Ab\'ad vs. Sunat Hai\'at.',
  },
];

function formatTimer(seconds: number): string {
  const mins = Math.floor(seconds / 60);
  const secs = seconds % 60;
  return `${mins}:${secs.toString().padStart(2, '0')}`;
}

export function ActiveRecallQuiz({
  dataset,
  language,
  activeMazhab,
  retentionItems,
  recentSessions,
  onRecordRetention,
  onCompleteSession,
}: ActiveRecallQuizProps) {
  const [selectedModule, setSelectedModule] = useState<QuizModuleType>('mixed');
  const [questions, setQuestions] = useState<QuizQuestion[]>([]);
  const [currentIndex, setCurrentIndex] = useState(0);
  const [selectedChoice, setSelectedChoice] = useState<string | null>(null);
  const [results, setResults] = useState<QuizAnswerResult[]>([]);
  const [remainingSec, setRemainingSec] = useState(QUIZ_DURATION_SECONDS);
  const [phase, setPhase] = useState<'idle' | 'active' | 'finished'>('idle');
  const quizCardRef = useRef<HTMLElement | null>(null);

  const retentionSummary = computeRetentionSummary(retentionItems);

  useEffect(() => {
    if (phase !== 'active') {
      return;
    }
    if (remainingSec <= 0) {
      finishSession(results, QUIZ_DURATION_SECONDS);
      return;
    }
    const timer = window.setInterval(() => {
      setRemainingSec((prev) => Math.max(0, prev - 1));
    }, 1000);
    return () => window.clearInterval(timer);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [phase, remainingSec]);

  const startQuiz = (module: QuizModuleType) => {
    const generated = generateActiveRecallQuiz(dataset, {
      module,
      language,
      activeMazhab,
      maxQuestions: 8,
      retentionItems,
    });
    setSelectedModule(module);
    setQuestions(generated);
    setCurrentIndex(0);
    setSelectedChoice(null);
    setResults([]);
    setRemainingSec(QUIZ_DURATION_SECONDS);
    setPhase(generated.length > 0 ? 'active' : 'idle');
  };

  const finishSession = async (
    finalResults: QuizAnswerResult[],
    elapsedSeconds: number
  ) => {
    setPhase('finished');
    const summary = summarizeQuizResults(finalResults);
    if (summary.totalQuestions > 0) {
      await onCompleteSession({
        completedAt: Date.now(),
        module: selectedModule,
        totalQuestions: summary.totalQuestions,
        correctAnswers: summary.correctAnswers,
        durationSec: Math.max(1, elapsedSeconds),
        scorePercent: summary.scorePercent,
      });
    }
  };

  const handleAnswer = async (choiceId: string) => {
    if (selectedChoice !== null) return;
    const currentQuestion = questions[currentIndex];
    if (!currentQuestion) return;

    const evaluated = evaluateQuizAnswer(currentQuestion, choiceId);
    setSelectedChoice(choiceId);
    const updatedResults = [...results, evaluated];
    setResults(updatedResults);

    const existing = retentionItems.find((item) => item.itemId === currentQuestion.itemId);
    const nextRecord = computeNextReview(
      existing,
      currentQuestion.itemId,
      currentQuestion.module,
      evaluated.isCorrect
    );
    await onRecordRetention(nextRecord);
  };

  const handleNext = () => {
    if (currentIndex + 1 >= questions.length) {
      void finishSession(results, QUIZ_DURATION_SECONDS - remainingSec);
      scrollToStepTop(quizCardRef.current);
      return;
    }
    setCurrentIndex((prev) => prev + 1);
    setSelectedChoice(null);
    scrollToStepTop(quizCardRef.current);
  };

  const currentQuestion = questions[currentIndex];
  const timerPercent = Math.round((remainingSec / QUIZ_DURATION_SECONDS) * 100);

  return (
    <div className="space-y-4 sm:space-y-5">
      {/* Retention Stats Bar */}
      <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-4 sm:gap-3">
        <div className="rounded-2xl border border-slate-200 bg-white p-3 shadow-sm sm:p-3.5">
          <p className="text-[0.6875rem] font-medium text-slate-500 sm:text-xs">
            {language === 'bm' ? 'Item Dijejak' : 'Items Tracked'}
          </p>
          <p className="mt-0.5 text-xl font-bold text-slate-900 sm:mt-1 sm:text-2xl">
            {retentionSummary.totalTracked}
          </p>
        </div>
        <div className="rounded-2xl border border-slate-200 bg-white p-3 shadow-sm sm:p-3.5">
          <p className="text-[0.6875rem] font-medium text-slate-500 sm:text-xs">
            {language === 'bm' ? 'Perlu Ulangkaji' : 'Due for Review'}
          </p>
          <p className="mt-0.5 text-xl font-bold text-amber-600 sm:mt-1 sm:text-2xl">
            {retentionSummary.dueNow}
          </p>
        </div>
        <div className="rounded-2xl border border-slate-200 bg-white p-3 shadow-sm sm:p-3.5">
          <p className="text-[0.6875rem] font-medium text-slate-500 sm:text-xs">
            {language === 'bm' ? 'Dikuasai' : 'Mastered'}
          </p>
          <p className="mt-0.5 text-xl font-bold text-emerald-700 sm:mt-1 sm:text-2xl">
            {retentionSummary.masteredCount}
          </p>
        </div>
        <div className="rounded-2xl border border-slate-200 bg-white p-3 shadow-sm sm:p-3.5">
          <p className="text-[0.6875rem] font-medium text-slate-500 sm:text-xs">
            {language === 'bm' ? 'Ketepatan Purata' : 'Avg Accuracy'}
          </p>
          <p className="mt-0.5 text-xl font-bold text-teal-700 sm:mt-1 sm:text-2xl">
            {retentionSummary.averageAccuracyPercent}%
          </p>
        </div>
      </div>

      {/* Idle: Launchpad */}
      {phase === 'idle' && (
        <section className="rounded-2xl border border-teal-200 bg-white p-4 shadow-sm sm:p-6">
          <div className="flex items-center gap-2 text-teal-700">
            <Brain className="h-5 w-5 shrink-0" />
            <span className="text-xs font-bold uppercase tracking-wider">
              {language === 'bm'
                ? 'Latihan Ingatan Aktif Pra-Solat (2 Minit)'
                : 'Pre-Prayer Active Recall Engine (2 Minutes)'}
            </span>
          </div>
          <h2 className="mt-2 text-lg font-bold text-slate-900 sm:text-xl">
            {language === 'bm'
              ? 'Mantapkan Maksud Sebelum Masuk Waktu Solat'
              : 'Internalize Meanings Before You Stand for Solat'}
          </h2>
          <p className="mt-1 text-sm text-slate-600">
            {language === 'bm'
              ? 'Pilih modul latihan ringkas 2 minit. Jadual ulangkaji berkala (spaced repetition) disimpan secara tempatan pada peranti anda.'
              : 'Choose a 2-minute retrieval drill. Your spaced-repetition schedule and scores persist locally in your browser.'}
          </p>

          <div className="mt-4 grid gap-2.5 sm:mt-5 sm:grid-cols-2 sm:gap-3">
            {MODULE_OPTIONS.map((mod) => (
              <button
                key={mod.id}
                type="button"
                onClick={() => startQuiz(mod.id)}
                disabled={dataset.recitations.length === 0 && dataset.steps.length === 0}
                className="flex min-h-[68px] flex-col items-start justify-center rounded-xl border border-slate-200 bg-slate-50/70 p-3.5 text-left transition active:scale-[0.99] hover:border-teal-500 hover:bg-teal-50/60 disabled:cursor-not-allowed disabled:opacity-50 sm:p-4"
              >
                <span className="text-sm font-bold text-slate-900">
                  {language === 'bm' ? mod.labelBM : mod.labelEN}
                </span>
                <span className="mt-1 text-xs leading-relaxed text-slate-600">
                  {language === 'bm' ? mod.descBM : mod.descEN}
                </span>
              </button>
            ))}
          </div>
        </section>
      )}

      {/* Active Quiz Session */}
      {phase === 'active' && currentQuestion && (
        <div className={selectedChoice !== null ? 'pb-44 md:pb-28' : undefined}>
          <section
            ref={quizCardRef}
            className="scroll-mt-24 rounded-2xl border border-slate-200 bg-white p-4 shadow-sm sm:p-6"
          >
          <div className="flex items-center justify-between gap-3 pb-2.5">
            <span className="text-xs font-bold uppercase tracking-wide text-teal-700">
              {language === 'bm'
                ? `Soalan ${currentIndex + 1} / ${questions.length}`
                : `Question ${currentIndex + 1} / ${questions.length}`}
            </span>
            <span className="inline-flex items-center gap-1.5 rounded-full bg-slate-100 px-3 py-1 text-xs font-bold text-slate-800">
              <Clock className="h-3.5 w-3.5 text-teal-700" />
              {formatTimer(remainingSec)}
            </span>
          </div>
          <div className="h-1.5 w-full overflow-hidden rounded-full bg-slate-100">
            <div
              className="h-full rounded-full bg-teal-600 transition-all duration-500"
              style={{ width: `${timerPercent}%` }}
            />
          </div>

          <h3 className="mt-4 text-base font-bold text-slate-900">
            {language === 'bm' ? currentQuestion.promptBM : currentQuestion.promptEN}
          </h3>

          {currentQuestion.arabicFocus && (
            <div className="mt-4 rounded-xl border border-slate-100 bg-slate-50 p-3.5 text-center sm:p-4">
              <p
                dir="rtl"
                lang="ar"
                className="font-arabic text-3xl leading-[2.1] text-slate-900"
              >
                {currentQuestion.arabicFocus}
              </p>
            </div>
          )}

          {currentQuestion.sequencePreview && (
            <div
              dir="rtl"
              className="mt-4 flex flex-wrap justify-center gap-2 rounded-xl border border-slate-100 bg-slate-50 p-3.5 sm:p-4"
            >
              {currentQuestion.sequencePreview.map((slot, idx) => (
                <span
                  key={idx}
                  dir="rtl"
                  lang="ar"
                  className={`rounded-lg px-3 py-1.5 font-arabic text-2xl leading-[1.9] ${
                    slot.isBlank
                      ? 'border-2 border-dashed border-amber-500 bg-amber-50 text-amber-800'
                      : 'bg-white text-slate-900 ring-1 ring-slate-200'
                  }`}
                >
                  {slot.isBlank ? '______' : slot.arabic}
                </span>
              ))}
            </div>
          )}

          <div className="mt-4 grid gap-2.5 sm:mt-5 sm:grid-cols-2">
            {currentQuestion.choices.map((choice) => {
              const isPicked = selectedChoice === choice.id;
              const isCorrect = choice.id === currentQuestion.correctChoiceId;
              let btnStyle =
                'border-slate-200 bg-white hover:border-teal-400 hover:bg-teal-50/40 text-slate-800';

              if (selectedChoice !== null) {
                if (isCorrect) {
                  btnStyle = 'border-emerald-500 bg-emerald-50 text-emerald-950 ring-2 ring-emerald-500/20';
                } else if (isPicked) {
                  btnStyle = 'border-red-500 bg-red-50 text-red-950 ring-2 ring-red-500/20';
                } else {
                  btnStyle = 'border-slate-200 bg-slate-50 text-slate-400';
                }
              }

              return (
                <button
                  key={choice.id}
                  type="button"
                  disabled={selectedChoice !== null}
                  onClick={() => void handleAnswer(choice.id)}
                  className={`min-h-[52px] rounded-xl border p-3.5 text-left text-sm font-semibold transition active:scale-[0.99] ${btnStyle}`}
                >
                  {choice.arabic ? (
                    <span
                      dir="rtl"
                      lang="ar"
                      className="block text-right font-arabic text-2xl leading-[1.9]"
                    >
                      {choice.arabic}
                    </span>
                  ) : (
                    <span>{choice.label}</span>
                  )}
                </button>
              );
            })}
          </div>

          {selectedChoice !== null && (
            <div
              data-testid="quiz-next-dock"
              className="fixed inset-x-0 bottom-[calc(4.6rem+env(safe-area-inset-bottom))] z-30 px-3 md:bottom-4 md:px-4"
            >
              <div
                className={`khushuk-drawer-enter mx-auto flex max-w-5xl flex-col gap-2.5 rounded-2xl border p-3.5 shadow-2xl backdrop-blur-md sm:flex-row sm:items-center sm:justify-between sm:gap-4 sm:p-4 ${
                  selectedChoice === currentQuestion.correctChoiceId
                    ? 'border-emerald-300 bg-emerald-50/95'
                    : 'border-red-300 bg-red-50/95'
                }`}
              >
                <div className="min-w-0 flex-1">
                  <div className="flex items-center gap-2 text-sm font-bold">
                    {selectedChoice === currentQuestion.correctChoiceId ? (
                      <>
                        <CheckCircle2 className="h-5 w-5 shrink-0 text-emerald-600" />
                        <span className="text-emerald-900">
                          {language === 'bm' ? 'Tepat!' : 'Correct!'}
                        </span>
                      </>
                    ) : (
                      <>
                        <XCircle className="h-5 w-5 shrink-0 text-red-600" />
                        <span className="text-red-900">
                          {language === 'bm' ? 'Cuba ingat lagi' : 'Keep practicing'}
                        </span>
                      </>
                    )}
                  </div>
                  <p className="mt-1 text-xs leading-relaxed text-slate-800 sm:text-sm">
                    {language === 'bm'
                      ? currentQuestion.explanationBM
                      : currentQuestion.explanationEN}
                  </p>
                  <p className="mt-0.5 truncate text-[0.6875rem] text-slate-600">
                    {language === 'bm' ? 'Rujukan:' : 'Source:'} {currentQuestion.sourceCitation}
                  </p>
                </div>

                <button
                  type="button"
                  onClick={handleNext}
                  className="inline-flex min-h-[44px] w-full shrink-0 items-center justify-center gap-1.5 rounded-xl bg-teal-700 px-5 py-2.5 text-sm font-bold text-white shadow-sm transition active:scale-[0.98] hover:bg-teal-800 sm:w-auto"
                >
                  <span>
                    {currentIndex + 1 >= questions.length
                      ? language === 'bm'
                        ? 'Lihat Keputusan'
                        : 'View Summary'
                      : language === 'bm'
                        ? 'Soalan Seterusnya'
                        : 'Next Question'}
                  </span>
                  <ChevronRight className="h-4 w-4 shrink-0" aria-hidden="true" />
                </button>
              </div>
            </div>
          )}
          </section>
        </div>
      )}

      {/* Finished Summary */}
      {phase === 'finished' && (
        <section className="rounded-2xl border border-emerald-200 bg-white p-5 text-center shadow-sm sm:p-6">
          <Trophy className="mx-auto h-10 w-10 text-amber-500" />
          <h3 className="mt-3 text-xl font-bold text-slate-900">
            {language === 'bm' ? 'Sesi Ingatan Aktif Selesai!' : 'Active Recall Complete!'}
          </h3>
          {(() => {
            const summary = summarizeQuizResults(results);
            return (
              <p className="mt-1 text-sm text-slate-600">
                {language === 'bm'
                  ? `Skor anda: ${summary.correctAnswers} / ${summary.totalQuestions} (${summary.scorePercent}%)`
                  : `Your score: ${summary.correctAnswers} / ${summary.totalQuestions} (${summary.scorePercent}%)`}
              </p>
            );
          })()}

          <div className="mt-5 flex flex-col justify-center gap-2.5 sm:flex-row sm:gap-3">
            <button
              type="button"
              onClick={() => startQuiz(selectedModule)}
              className="inline-flex min-h-[44px] items-center justify-center gap-1.5 rounded-xl bg-teal-700 px-4 py-2 text-sm font-semibold text-white active:scale-[0.98] hover:bg-teal-800"
            >
              <RotateCcw className="h-4 w-4" />
              <span>{language === 'bm' ? 'Ulang Latihan' : 'Drill Again'}</span>
            </button>
            <button
              type="button"
              onClick={() => setPhase('idle')}
              className="min-h-[44px] rounded-xl border border-slate-200 bg-white px-4 py-2 text-sm font-semibold text-slate-700 active:scale-[0.98] hover:bg-slate-50"
            >
              {language === 'bm' ? 'Tukar Modul' : 'Change Module'}
            </button>
          </div>
        </section>
      )}

      {/* Recent Local Quiz History */}
      {recentSessions.length > 0 && (
        <section className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm">
          <h3 className="text-xs font-bold uppercase tracking-wide text-slate-500">
            {language === 'bm' ? 'Rekod Sesi Terkini (Simpanan Tempatan)' : 'Recent Sessions (Local Storage)'}
          </h3>
          <div className="mt-3 divide-y divide-slate-100">
            {recentSessions.slice(0, 5).map((session) => (
              <div
                key={session.id ?? session.completedAt}
                className="flex items-center justify-between py-2 text-xs text-slate-700"
              >
                <span className="font-semibold">{session.module}</span>
                <span>
                  {session.correctAnswers}/{session.totalQuestions} ({session.scorePercent}%) •{' '}
                  {session.durationSec}s
                </span>
              </div>
            ))}
          </div>
        </section>
      )}
    </div>
  );
}
