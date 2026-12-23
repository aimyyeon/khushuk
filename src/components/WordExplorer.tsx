import { useEffect, useMemo, useRef, useState } from 'react';
import {
  AlertTriangle,
  AlignRight,
  BookOpen,
  Bookmark,
  ChevronLeft,
  ChevronRight,
  LayoutGrid,
  Sparkles,
  Volume2,
} from 'lucide-react';
import type { AppLanguage } from '../db/khushukDb.js';
import {
  computeAudioSyncCoverage,
  findActiveTokenPositionAtMs,
  getTokenSeekSeconds,
} from '../engine/audioSyncEngine.js';
import { getVariantTabLabel, resolvePreferredVariantId } from '../engine/datasetLoader.js';
import { buildReadingLines } from '../engine/lineReader.js';
import { resolveRuleForMazhab } from '../engine/mazhabResolver.js';
import type { FiqhRule, MazhabId, Recitation, WordToken } from '../types/domain.js';
import { FiqhBadge } from './FiqhBadge.js';

export interface WordExplorerProps {
  variants: Recitation[];
  language: AppLanguage;
  activeMazhab: MazhabId;
  activePrayerId?: string | null;
  showTransliteration: boolean;
  isBookmarked: (recitationId: string) => boolean;
  onToggleBookmark: (recitationId: string) => void;
  onInspectRule: (rule: FiqhRule, scope: 'posture' | 'recitation') => void;
}

type ReadingMode = 'lines' | 'words';

export function WordExplorer({
  variants,
  language,
  activeMazhab,
  activePrayerId,
  showTransliteration,
  isBookmarked,
  onToggleBookmark,
  onInspectRule,
}: WordExplorerProps) {
  const preferredVariantId = resolvePreferredVariantId(variants, activeMazhab, activePrayerId);
  const defaultVariant =
    variants.find((v) => v.id === preferredVariantId) ??
    variants.find((v) => v.isDefaultVariant) ??
    variants[0];
  const [selectedVariantId, setSelectedVariantId] = useState<string>(defaultVariant?.id ?? '');
  const [readingMode, setReadingMode] = useState<ReadingMode>('lines');
  const activeRecitation =
    variants.find((v) => v.id === selectedVariantId) ?? defaultVariant;

  const [selectedTokenPos, setSelectedTokenPos] = useState<number | null>(
    activeRecitation?.tokens[0]?.position ?? null
  );
  const [focusedLineNumber, setFocusedLineNumber] = useState<number>(1);
  const [audioSyncedPos, setAudioSyncedPos] = useState<number | null>(null);
  const audioRef = useRef<HTMLAudioElement | null>(null);

  useEffect(() => {
    setSelectedVariantId(preferredVariantId);
    const nextRec = variants.find((v) => v.id === preferredVariantId) ?? variants[0];
    setSelectedTokenPos(nextRec?.tokens[0]?.position ?? null);
    setFocusedLineNumber(1);
    setAudioSyncedPos(null);
  }, [preferredVariantId, variants]);

  const readingLines = useMemo(
    () => (activeRecitation ? buildReadingLines(activeRecitation) : []),
    [activeRecitation]
  );

  if (!activeRecitation) {
    return null;
  }

  const resolvedRule = resolveRuleForMazhab(activeRecitation.rulesByMazhab, activeMazhab);
  const activeRule = resolvedRule?.rule;
  const syncCoverage = computeAudioSyncCoverage(activeRecitation.tokens);
  const activeTokenIndex = activeRecitation.tokens.findIndex(
    (t) => t.position === selectedTokenPos
  );
  const activeToken: WordToken | undefined =
    activeTokenIndex >= 0 ? activeRecitation.tokens[activeTokenIndex] : undefined;
  const bookmarked = isBookmarked(activeRecitation.id);

  const handleVariantChange = (nextRec: Recitation) => {
    setSelectedVariantId(nextRec.id);
    setSelectedTokenPos(nextRec.tokens[0]?.position ?? null);
    setFocusedLineNumber(1);
    setAudioSyncedPos(null);
  };

  const syncLineForToken = (tokenPosition: number) => {
    const matchedLine = readingLines.find((line) =>
      line.tokens.some((t) => t.position === tokenPosition)
    );
    if (matchedLine) {
      setFocusedLineNumber(matchedLine.lineNumber);
    }
  };

  const handleAudioTimeUpdate = () => {
    if (!audioRef.current || !syncCoverage.isWordSyncAvailable) return;
    const ms = Math.round(audioRef.current.currentTime * 1000);
    const matchedPos = findActiveTokenPositionAtMs(activeRecitation.tokens, ms);
    setAudioSyncedPos(matchedPos);
    if (matchedPos !== null) {
      setSelectedTokenPos(matchedPos);
      syncLineForToken(matchedPos);
    }
  };

  const handleWordSelect = (token: WordToken, lineNumber?: number) => {
    setSelectedTokenPos(token.position);
    if (lineNumber !== undefined) {
      setFocusedLineNumber(lineNumber);
    } else {
      syncLineForToken(token.position);
    }
    const seekSec = getTokenSeekSeconds(token);
    if (seekSec !== null && audioRef.current && activeRecitation.audioUrl) {
      audioRef.current.currentTime = seekSec;
    }
  };

  const handleStepToken = (delta: -1 | 1) => {
    if (activeRecitation.tokens.length === 0) return;
    const baseIndex = activeTokenIndex >= 0 ? activeTokenIndex : 0;
    const nextIdx = Math.min(
      Math.max(0, baseIndex + delta),
      activeRecitation.tokens.length - 1
    );
    const nextToken = activeRecitation.tokens[nextIdx];
    if (nextToken) {
      handleWordSelect(nextToken);
    }
  };

  const khushukNote =
    language === 'bm' ? activeRecitation.khushukNoteBM : activeRecitation.khushukNoteEN;
  const isMultiLine = readingLines.length > 1;

  return (
    <article className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm sm:p-5">
      {/* Header: Recitation Title, Variant Tabs, Reading Mode Switch, Fiqh Badge & Bookmark */}
      <div className="flex flex-wrap items-start justify-between gap-2.5">
        <div className="min-w-0 flex-1">
          <h3 className="text-base font-bold text-slate-900">
            {language === 'bm' ? activeRecitation.titleBM : activeRecitation.titleEN}
          </h3>
          {variants.length > 1 && (
            <div className="mt-2 flex flex-wrap gap-1.5" role="tablist">
              {variants.map((variant) => (
                <button
                  key={variant.id}
                  type="button"
                  role="tab"
                  aria-selected={variant.id === activeRecitation.id}
                  onClick={() => handleVariantChange(variant)}
                  className={`min-h-[34px] rounded-lg px-3 py-1 text-xs font-medium transition active:scale-[0.98] ${
                    variant.id === activeRecitation.id
                      ? 'bg-teal-700 text-white'
                      : 'bg-slate-100 text-slate-700 hover:bg-slate-200'
                  }`}
                >
                  {getVariantTabLabel(variant, language)}
                </button>
              ))}
            </div>
          )}
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {activeRule && (
            <FiqhBadge
              rule={activeRule}
              scope="recitation"
              language={language}
              onInspect={onInspectRule}
            />
          )}
          <button
            type="button"
            onClick={() => onToggleBookmark(activeRecitation.id)}
            className={`inline-flex min-h-[38px] min-w-[38px] items-center justify-center rounded-xl border p-2 transition active:scale-[0.96] sm:min-h-0 sm:min-w-0 sm:rounded-lg sm:p-1.5 ${
              bookmarked
                ? 'border-amber-300 bg-amber-50 text-amber-700'
                : 'border-slate-200 text-slate-500 hover:bg-slate-50 hover:text-slate-800'
            }`}
            aria-label={
              bookmarked
                ? language === 'bm'
                  ? 'Buang tanda buku bacaan'
                  : 'Remove recitation bookmark'
                : language === 'bm'
                  ? 'Tanda buku bacaan'
                  : 'Bookmark recitation'
            }
          >
            <Bookmark className="h-4 w-4" fill={bookmarked ? 'currentColor' : 'none'} />
          </button>
        </div>
      </div>

      {/* Reading View Switch (Line-by-Line Default vs Word-by-Word Grid) */}
      {activeRecitation.tokens.length > 0 && (
        <div className="mt-3 flex flex-wrap items-center justify-between gap-2 border-t border-slate-100 pt-3">
          <div
            className="inline-flex rounded-xl bg-slate-100 p-0.5 text-xs font-bold"
            role="group"
            aria-label={language === 'bm' ? 'Mod bacaan maksud' : 'Meaning reading mode'}
          >
            <button
              type="button"
              onClick={() => setReadingMode('lines')}
              aria-pressed={readingMode === 'lines'}
              className={`inline-flex min-h-[32px] items-center gap-1.5 rounded-lg px-2.5 py-1 transition ${
                readingMode === 'lines'
                  ? 'bg-white text-teal-800 shadow-sm'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              <AlignRight className="h-3.5 w-3.5" aria-hidden="true" />
              <span>{language === 'bm' ? 'Baris demi Baris' : 'Line by Line'}</span>
            </button>
            <button
              type="button"
              onClick={() => setReadingMode('words')}
              aria-pressed={readingMode === 'words'}
              className={`inline-flex min-h-[32px] items-center gap-1.5 rounded-lg px-2.5 py-1 transition ${
                readingMode === 'words'
                  ? 'bg-white text-teal-800 shadow-sm'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              <LayoutGrid className="h-3.5 w-3.5" aria-hidden="true" />
              <span>{language === 'bm' ? 'Kata demi Kata' : 'Word by Word'}</span>
            </button>
          </div>

          <p className="text-[0.6875rem] text-slate-500">
            {language === 'bm'
              ? 'Ketik mana-mana kalimah Arab untuk semak maksud terperinci'
              : 'Tap any Arabic word to inspect its literal & contextual meaning'}
          </p>
        </div>
      )}

      {/* Opt-In Rumi Disclaimer (shown once when Rumi is enabled) */}
      {showTransliteration && (
        <div className="mt-3 flex items-start gap-2 rounded-xl border border-amber-200 bg-amber-50 p-2.5 text-xs text-amber-900">
          <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-amber-700" />
          <p>
            {language === 'bm'
              ? 'Peringatan: Transliterasi Rumi tidak dapat mewakili makhraj huruf dan kadar mad Arab dengan tepat. Utamakan tulisan Arab bersama audio bacaan manusia yang disahkan.'
              : 'Disclaimer: Latin transliteration cannot accurately represent Arabic makhraj (articulation points) or elongated vowels (mad). Rely on Arabic script paired with verified human audio.'}
          </p>
        </div>
      )}

      {/* Verified Human Audio (shown cleanly only when an authenticated recording is linked) */}
      {activeRecitation.audioUrl && (
        <div className="mt-3 flex flex-col gap-2 rounded-xl border border-slate-200 bg-slate-50/70 px-3.5 py-2.5 sm:flex-row sm:flex-wrap sm:items-center">
          <Volume2 className="h-4 w-4 shrink-0 text-teal-700" aria-hidden="true" />
          <audio
            ref={audioRef}
            controls
            preload="none"
            src={activeRecitation.audioUrl}
            onTimeUpdate={handleAudioTimeUpdate}
            onEnded={() => setAudioSyncedPos(null)}
            className="h-10 w-full min-w-0 sm:h-8 sm:flex-1"
            aria-label={
              language === 'bm'
                ? 'Audio bacaan manusia disahkan'
                : 'Verified human recitation audio'
            }
          />
          {syncCoverage.isWordSyncAvailable && (
            <span className="self-start rounded-full bg-teal-50 px-2.5 py-0.5 text-[0.6875rem] font-semibold text-teal-800 ring-1 ring-teal-200 sm:self-auto">
              {language === 'bm'
                ? `Segerak Kata ${syncCoverage.coveragePercent}%`
                : `Word Sync ${syncCoverage.coveragePercent}%`}
            </span>
          )}
        </div>
      )}

      {/* Primary View: Line-by-Line Reading of Meaning */}
      {readingMode === 'lines' ? (
        <div className="mt-3.5 space-y-2.5" data-testid="line-by-line-reader">
          {readingLines.map((line) => {
            const isFocusedLine = isMultiLine && line.lineNumber === focusedLineNumber;
            const lineMeaning = language === 'bm' ? line.meaningBM : line.meaningEN;

            return (
              <div
                key={line.lineNumber}
                onClick={() => setFocusedLineNumber(line.lineNumber)}
                className={`rounded-xl border p-3.5 transition sm:p-4 ${
                  isFocusedLine
                    ? 'border-teal-300 bg-teal-50/40 shadow-sm'
                    : 'border-slate-100 bg-slate-50/70 hover:border-slate-200'
                }`}
              >
                <div className="flex items-start justify-between gap-2">
                  {isMultiLine && (
                    <span
                      className={`mt-1 inline-flex h-6 min-w-[1.5rem] shrink-0 items-center justify-center rounded-full px-1.5 text-[0.6875rem] font-bold ${
                        isFocusedLine
                          ? 'bg-teal-700 text-white'
                          : 'bg-white text-slate-500 ring-1 ring-slate-200'
                      }`}
                    >
                      {line.lineNumber}
                    </span>
                  )}

                  {/* Flowing RTL Arabic Line with Tappable Individual Words */}
                  <div
                    dir="rtl"
                    lang="ar"
                    className="flex flex-1 flex-wrap justify-start gap-x-1.5 gap-y-1 text-right font-arabic text-2xl leading-[2.3] text-slate-900 sm:text-3xl sm:leading-[2.25]"
                  >
                    {line.tokens.length > 0 ? (
                      line.tokens.map((token) => {
                        const isSelected = token.position === activeToken?.position;
                        const isAudioSynced = token.position === audioSyncedPos;
                        return (
                          <button
                            key={token.position}
                            type="button"
                            dir="rtl"
                            lang="ar"
                            onClick={(e) => {
                              e.stopPropagation();
                              handleWordSelect(token, line.lineNumber);
                            }}
                            className={`rounded-lg px-1.5 py-0.5 font-arabic transition ${
                              isAudioSynced
                                ? 'arabic-audio-synced text-teal-950'
                                : isSelected
                                  ? 'bg-teal-100 text-teal-950 ring-1 ring-teal-400'
                                  : 'hover:bg-teal-50 hover:text-teal-900'
                            }`}
                          >
                            {token.arabic}
                          </button>
                        );
                      })
                    ) : (
                      <span>{line.arabic}</span>
                    )}
                  </div>
                </div>

                {showTransliteration && line.transliteration && (
                  <p className="mt-2 border-t border-slate-200/70 pt-2 text-xs italic text-slate-600 sm:text-sm">
                    {line.transliteration}
                  </p>
                )}

                <p className="mt-2 border-t border-slate-200/70 pt-2 text-sm leading-relaxed text-slate-700">
                  {lineMeaning}
                </p>
              </div>
            );
          })}

          {/* Complete Literary Translation Summary for Multi-Line Recitations */}
          {isMultiLine && (
            <div className="rounded-xl border border-slate-200/80 bg-white px-3.5 py-3">
              <p className="text-[0.6875rem] font-bold uppercase tracking-wide text-slate-500">
                {language === 'bm' ? 'Terjemahan Penuh' : 'Full Translation'}
              </p>
              <p className="mt-1 text-sm leading-relaxed text-slate-700">
                {language === 'bm'
                  ? activeRecitation.fullTranslationBM
                  : activeRecitation.fullTranslationEN}
              </p>
            </div>
          )}
        </div>
      ) : (
        /* Secondary View: Word-by-Word Interlinear Chip Grid */
        <div className="mt-3.5" data-testid="word-by-word-grid">
          <div dir="rtl" className="flex flex-wrap gap-2">
            {activeRecitation.tokens.map((token) => {
              const isSelected = token.position === activeToken?.position;
              const isAudioSynced = token.position === audioSyncedPos;
              return (
                <button
                  key={token.position}
                  type="button"
                  onClick={() => handleWordSelect(token)}
                  className={`group flex min-h-[52px] min-w-[60px] flex-col items-center justify-center rounded-xl border px-3 py-2 transition active:scale-[0.97] ${
                    isAudioSynced
                      ? 'arabic-audio-synced'
                      : isSelected
                        ? 'arabic-chip-active border-teal-600 bg-teal-50 ring-2 ring-teal-500/20'
                        : 'border-slate-200 bg-white hover:border-teal-300 hover:bg-slate-50'
                  }`}
                >
                  <span
                    dir="rtl"
                    lang="ar"
                    className="font-arabic text-xl leading-[2.0] text-slate-900"
                  >
                    {token.arabic}
                  </span>
                  <span dir="ltr" className="mt-0.5 text-[0.6875rem] font-medium text-slate-600">
                    {language === 'bm' ? token.literalBM : token.literalEN}
                  </span>
                </button>
              );
            })}
          </div>
        </div>
      )}

      {/* Selected Word Inspector Panel with Prev/Next Word Stepper */}
      {activeToken && (
        <div
          className="mt-3.5 rounded-xl border border-teal-200 bg-teal-50/40 p-3.5 sm:p-4"
          aria-live="polite"
        >
          <div className="flex flex-wrap items-center justify-between gap-2 border-b border-teal-100 pb-2.5">
            <span
              dir="rtl"
              lang="ar"
              className="font-arabic text-2xl leading-[2.0] text-teal-950"
            >
              {activeToken.arabic}
            </span>

            <div className="flex flex-wrap items-center gap-2">
              {activeToken.rootArabic && (
                <div className="flex items-center gap-1.5 rounded-lg bg-white px-2.5 py-1 text-xs text-slate-700 ring-1 ring-slate-200">
                  <span className="font-medium text-slate-500">
                    {language === 'bm' ? 'Kata Akar:' : 'Root:'}
                  </span>
                  <span dir="rtl" lang="ar" className="font-arabic text-base text-slate-900">
                    {activeToken.rootArabic}
                  </span>
                </div>
              )}

              {activeRecitation.tokens.length > 1 && (
                <div className="inline-flex items-center gap-1 rounded-lg bg-white p-0.5 ring-1 ring-slate-200">
                  <button
                    type="button"
                    disabled={activeTokenIndex <= 0}
                    onClick={() => handleStepToken(-1)}
                    aria-label={language === 'bm' ? 'Kalimah terdahulu' : 'Previous word'}
                    className="inline-flex h-8 w-8 items-center justify-center rounded-md text-slate-600 transition hover:bg-slate-100 disabled:opacity-35"
                  >
                    <ChevronLeft className="h-4 w-4" />
                  </button>
                  <span className="px-1 text-[0.6875rem] font-bold text-slate-600">
                    {activeTokenIndex + 1}/{activeRecitation.tokens.length}
                  </span>
                  <button
                    type="button"
                    disabled={activeTokenIndex >= activeRecitation.tokens.length - 1}
                    onClick={() => handleStepToken(1)}
                    aria-label={language === 'bm' ? 'Kalimah berikutnya' : 'Next word'}
                    className="inline-flex h-8 w-8 items-center justify-center rounded-md text-slate-600 transition hover:bg-slate-100 disabled:opacity-35"
                  >
                    <ChevronRight className="h-4 w-4" />
                  </button>
                </div>
              )}
            </div>
          </div>

          <div className="mt-3 grid gap-3 sm:grid-cols-2">
            <div>
              <p className="text-[0.6875rem] font-semibold uppercase tracking-wide text-slate-500">
                {language === 'bm' ? 'Maksud Harfiah' : 'Literal Meaning'}
              </p>
              <p className="mt-0.5 text-sm font-semibold text-slate-900">
                {language === 'bm' ? activeToken.literalBM : activeToken.literalEN}
              </p>
            </div>
            <div>
              <p className="text-[0.6875rem] font-semibold uppercase tracking-wide text-slate-500">
                {language === 'bm' ? 'Maksud Konteks' : 'Contextual Meaning'}
              </p>
              <p className="mt-0.5 text-sm text-slate-800">
                {language === 'bm' ? activeToken.contextualBM : activeToken.contextualEN}
              </p>
            </div>
          </div>

          {showTransliteration && activeToken.transliteration && (
            <p className="mt-2 text-xs italic text-slate-600">
              Rumi: {activeToken.transliteration}
            </p>
          )}
        </div>
      )}

      {/* Khushuk Reflection Note (placed calmly below the reading lines) */}
      {khushukNote && (
        <div className="mt-3.5 rounded-xl border border-emerald-200/80 bg-gradient-to-r from-emerald-50 to-teal-50/70 p-3.5">
          <div className="flex items-center gap-1.5 text-xs font-bold uppercase tracking-wide text-teal-800">
            <Sparkles className="h-3.5 w-3.5 text-amber-600" />
            <span>{language === 'bm' ? 'Refleksi Khushuk' : 'Khushuk Reflection'}</span>
          </div>
          <p className="mt-1 text-sm leading-relaxed text-slate-800">{khushukNote}</p>
        </div>
      )}

      {/* Primary Textual Source Provenance Footer */}
      <div className="mt-3.5 flex items-start gap-2 rounded-xl border border-slate-100 bg-slate-50/80 px-3 py-2 text-[0.6875rem] leading-relaxed text-slate-600">
        <BookOpen className="mt-0.5 h-3.5 w-3.5 shrink-0 text-teal-700" aria-hidden="true" />
        <p className="min-w-0 flex-1">
          <span className="font-semibold text-slate-700">
            {language === 'bm' ? 'Sumber Bacaan:' : 'Textual Source:'}
          </span>{' '}
          {activeRecitation.sourceCitation}
        </p>
      </div>
    </article>
  );
}
