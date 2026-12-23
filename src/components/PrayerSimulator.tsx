import { useEffect, useMemo, useRef, useState } from 'react';
import {
  AlertTriangle,
  ArrowDownUp,
  BookOpen,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  Heart,
  Pause,
  Play,
  Repeat,
  RotateCcw,
  Volume1,
  Volume2,
} from 'lucide-react';
import type { AppLanguage } from '../db/khushukDb.js';
import { getVariantTabLabel } from '../engine/datasetLoader.js';
import { getStandingHandPosture } from '../engine/mazhabResolver.js';
import {
  buildPrayerSimulationScript,
  getCueDurationForPace,
  type CueVoiceMode,
  type SimulationCue,
  type SimulationPace,
} from '../engine/prayerSimulator.js';
import type { FiqhRule, KhushukDataset, MazhabId, PrayerTemplate } from '../types/domain.js';
import { FiqhBadge } from './FiqhBadge.js';
import { PostureDiagram2D } from './PostureDiagram2D.js';
import { scrollToStepTop } from './scrollHelpers.js';

export interface PrayerSimulatorProps {
  dataset: KhushukDataset;
  prayer: PrayerTemplate;
  language: AppLanguage;
  activeMazhab: MazhabId;
  showTransliteration: boolean;
  onInspectRule: (rule: FiqhRule, scope: 'posture' | 'recitation') => void;
}

function getVoiceModeMeta(mode: CueVoiceMode, language: AppLanguage) {
  if (mode === 'heart') {
    return {
      label: language === 'bm' ? 'Dalam Hati' : 'In Heart',
      className: 'bg-purple-50 text-purple-800 ring-purple-200',
      Icon: Heart,
    };
  }
  if (mode === 'audible') {
    return {
      label: language === 'bm' ? 'Jelas / Jahar' : 'Audible',
      className: 'bg-teal-50 text-teal-800 ring-teal-200',
      Icon: Volume2,
    };
  }
  return {
    label: language === 'bm' ? 'Perlahan (Sirr)' : 'Quietly (Sirr)',
    className: 'bg-slate-100 text-slate-700 ring-slate-200',
    Icon: Volume1,
  };
}

export function PrayerSimulator({
  dataset,
  prayer,
  language,
  activeMazhab,
  showTransliteration,
  onInspectRule,
}: PrayerSimulatorProps) {
  const [variantOverrides, setVariantOverrides] = useState<Record<string, string>>({});
  const [cueIndex, setCueIndex] = useState(0);
  const [isPlaying, setIsPlaying] = useState(false);
  const [pace, setPace] = useState<SimulationPace>('normal');
  const [inspectedTokenPos, setInspectedTokenPos] = useState<number | null>(null);
  const cueTopRef = useRef<HTMLDivElement | null>(null);

  const cues = useMemo(
    () => buildPrayerSimulationScript(dataset, prayer, activeMazhab, variantOverrides),
    [dataset, prayer, activeMazhab, variantOverrides]
  );

  // Reset position when switching prayer or mazhab
  useEffect(() => {
    setCueIndex(0);
    setIsPlaying(false);
    setInspectedTokenPos(null);
  }, [prayer.id, activeMazhab]);

  const clampedIndex = cues.length > 0 ? Math.min(Math.max(0, cueIndex), cues.length - 1) : 0;
  const currentCue: SimulationCue | undefined = cues[clampedIndex];
  const isLastCue = cues.length > 0 && clampedIndex === cues.length - 1;
  const handPosture = getStandingHandPosture(activeMazhab);

  // Visual auto-advance teleprompter timer (zero synthetic voice / TTS)
  useEffect(() => {
    if (!isPlaying || !currentCue) return;
    if (clampedIndex >= cues.length - 1) {
      setIsPlaying(false);
      return;
    }

    const delayMs = getCueDurationForPace(currentCue.durationMs, pace);
    const timer = window.setTimeout(() => {
      setCueIndex((prev) => {
        if (prev >= cues.length - 1) {
          setIsPlaying(false);
          return prev;
        }
        return prev + 1;
      });
      setInspectedTokenPos(null);
    }, delayMs);

    return () => window.clearTimeout(timer);
  }, [isPlaying, clampedIndex, cues.length, currentCue, pace]);

  // Group full script timeline by rakaat
  const timelineByRakaat = useMemo(() => {
    const grouped = new Map<number, SimulationCue[]>();
    for (const cue of cues) {
      const list = grouped.get(cue.rakaatIndex) ?? [];
      list.push(cue);
      grouped.set(cue.rakaatIndex, list);
    }
    return Array.from(grouped.entries());
  }, [cues]);

  if (!currentCue) {
    return (
      <div className="rounded-2xl border border-slate-200 bg-white p-6 text-center text-sm text-slate-600">
        {language === 'bm'
          ? 'Tiada skrip bacaan tersedia untuk solat ini.'
          : 'No spoken recitation script available for this prayer.'}
      </div>
    );
  }

  const progressPercent = Math.round(((clampedIndex + 1) / cues.length) * 100);
  const voiceMeta = getVoiceModeMeta(currentCue.voiceMode, language);
  const VoiceIcon = voiceMeta.Icon;
  const inspectedToken =
    inspectedTokenPos !== null
      ? currentCue.recitation.tokens.find((t) => t.position === inspectedTokenPos)
      : undefined;

  const handleSelectCue = (nextIndex: number) => {
    setCueIndex(Math.min(Math.max(0, nextIndex), cues.length - 1));
    setInspectedTokenPos(null);
    scrollToStepTop(cueTopRef.current);
  };

  const handleRestart = () => {
    setIsPlaying(false);
    setCueIndex(0);
    setInspectedTokenPos(null);
    scrollToStepTop(cueTopRef.current);
  };

  const handleTogglePlay = () => {
    if (isLastCue) {
      setCueIndex(0);
      setInspectedTokenPos(null);
      setIsPlaying(true);
    } else {
      setIsPlaying((prev) => !prev);
    }
  };

  return (
    <div className="space-y-4 sm:space-y-5" data-testid="prayer-simulator">
      {/* Beginner Simulation Intro & Progress Header */}
      <div className="rounded-2xl border border-teal-200 bg-gradient-to-br from-teal-50/90 via-white to-emerald-50/50 p-3.5 shadow-sm sm:p-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <p className="text-xs font-bold uppercase tracking-wide text-teal-800">
              {language === 'bm'
                ? 'Simulasi Bacaan Solat Penuh (Termasuk Setiap Takbir Intiqal)'
                : 'Full Prayer Recitation Simulation (Including Every Transition Takbir)'}
            </p>
            <p className="mt-0.5 text-xs text-slate-600">
              {language === 'bm'
                ? 'Direka untuk pemula yang baru belajar urutan bacaan dari Niat hingga Salam Kedua. Latihan pra-solat sahaja.'
                : 'Designed for beginners learning the complete spoken sequence from Niat to Second Salam. Pre-prayer practice only.'}
            </p>
          </div>
          <span className="rounded-full bg-teal-700 px-3 py-1 text-xs font-bold text-white">
            {language === 'bm'
              ? `Rakaat ${currentCue.rakaatIndex}/${prayer.rakaatCount} • ${clampedIndex + 1}/${cues.length}`
              : `Rak'ah ${currentCue.rakaatIndex}/${prayer.rakaatCount} • ${clampedIndex + 1}/${cues.length}`}
          </span>
        </div>

        <div className="mt-3 h-2 w-full overflow-hidden rounded-full bg-teal-100">
          <div
            className="h-full rounded-full bg-teal-600 transition-all duration-300"
            style={{ width: `${progressPercent}%` }}
          />
        </div>

        {/* Transport Controls + Visual Teleprompter Pace */}
        <div className="mt-3 flex flex-wrap items-center justify-between gap-2">
          <div className="flex flex-wrap items-center gap-1.5">
            <button
              type="button"
              onClick={handleTogglePlay}
              className="inline-flex min-h-[40px] items-center gap-1.5 rounded-xl bg-teal-700 px-3.5 py-2 text-xs font-bold text-white shadow-sm transition active:scale-[0.98] hover:bg-teal-800"
            >
              {isPlaying ? <Pause className="h-3.5 w-3.5" /> : <Play className="h-3.5 w-3.5" />}
              <span>
                {isPlaying
                  ? language === 'bm'
                    ? 'Jeda Simulasi'
                    : 'Pause Simulation'
                  : isLastCue
                    ? language === 'bm'
                      ? 'Mula Semula'
                      : 'Replay Simulation'
                    : language === 'bm'
                      ? 'Mula Auto-Langkah'
                      : 'Start Auto-Step'}
              </span>
            </button>
            <button
              type="button"
              onClick={handleRestart}
              aria-label={language === 'bm' ? 'Ulang dari awal' : 'Restart simulation'}
              className="inline-flex min-h-[40px] items-center gap-1 rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs font-semibold text-slate-700 transition active:scale-[0.98] hover:bg-slate-50"
            >
              <RotateCcw className="h-3.5 w-3.5" />
              <span>{language === 'bm' ? 'Mula Awal' : 'Reset'}</span>
            </button>
          </div>

          <div
            className="inline-flex items-center gap-1 rounded-xl border border-slate-200 bg-white p-1 text-[0.6875rem] font-bold"
            role="group"
            aria-label={language === 'bm' ? 'Kelajuan simulasi' : 'Simulation pace'}
          >
            {(['slow', 'normal', 'fast'] as const).map((option) => (
              <button
                key={option}
                type="button"
                onClick={() => setPace(option)}
                className={`min-h-[30px] rounded-lg px-2.5 py-1 transition ${
                  pace === option
                    ? 'bg-teal-700 text-white'
                    : 'text-slate-600 hover:bg-slate-100'
                }`}
              >
                {option === 'slow'
                  ? language === 'bm'
                    ? 'Perlahan'
                    : 'Slow'
                  : option === 'normal'
                    ? language === 'bm'
                      ? 'Sederhana'
                      : 'Normal'
                    : language === 'bm'
                      ? 'Laju'
                      : 'Fast'}
              </button>
            ))}
          </div>
        </div>
        {/* Prominent Rakaah Skipper & Step Cue Selector inside Simulator */}
        <div
          data-testid="simulator-quick-jump"
          className="mt-3 space-y-2 rounded-xl border border-teal-200/80 bg-white/90 p-2.5 sm:p-3"
        >
          <div className="flex flex-wrap items-center gap-1.5">
            <span className="text-[0.6875rem] font-extrabold uppercase tracking-wide text-teal-900">
              {language === 'bm' ? 'Lompat Rakaat:' : 'Skip to Rakaah:'}
            </span>
            <div
              className="flex flex-wrap items-center gap-1.5"
              role="group"
              aria-label={language === 'bm' ? 'Pilih rakaat simulasi' : 'Jump to simulation rakaah'}
            >
              {timelineByRakaat.map(([rakaat, items]) => {
                const firstCue = items[0];
                if (!firstCue) return null;
                const isActiveRakaat = rakaat === currentCue.rakaatIndex;
                return (
                  <button
                    key={rakaat}
                    type="button"
                    onClick={() => handleSelectCue(firstCue.index)}
                    aria-pressed={isActiveRakaat}
                    className={`min-h-[32px] rounded-lg px-2.5 py-1 text-xs font-bold transition active:scale-[0.97] ${
                      isActiveRakaat
                        ? 'bg-teal-700 text-white shadow-sm'
                        : 'border border-teal-200 bg-teal-50/50 text-teal-900 hover:bg-teal-100'
                    }`}
                  >
                    {language === 'bm' ? `Rakaat ${rakaat}` : `Rakaah ${rakaat}`}
                  </button>
                );
              })}
            </div>
          </div>

          <div className="flex items-center gap-1.5">
            <button
              type="button"
              disabled={clampedIndex === 0}
              onClick={() => handleSelectCue(clampedIndex - 1)}
              aria-label={language === 'bm' ? 'Undur satu bacaan' : 'Go back one cue'}
              className="inline-flex min-h-[38px] min-w-[38px] shrink-0 items-center justify-center rounded-xl border border-teal-200 bg-white text-teal-900 transition hover:bg-teal-50 disabled:cursor-not-allowed disabled:opacity-40"
            >
              <ChevronLeft className="h-4 w-4" aria-hidden="true" />
            </button>
            <select
              aria-label={language === 'bm' ? 'Lompat ke bacaan' : 'Skip to recitation cue'}
              value={clampedIndex}
              onChange={(e) => {
                const parsed = Number(e.target.value);
                if (Number.isInteger(parsed) && parsed >= 0 && parsed < cues.length) {
                  handleSelectCue(parsed);
                }
              }}
              className="min-h-[38px] min-w-0 flex-1 rounded-xl border-2 border-teal-300 bg-white px-2.5 py-1 text-xs font-bold text-slate-900 focus:border-teal-600 focus:outline-none sm:text-sm"
            >
              {timelineByRakaat.map(([rakaat, items]) => (
                <optgroup
                  key={rakaat}
                  label={language === 'bm' ? `Rakaat ${rakaat}` : `Rakaah ${rakaat}`}
                >
                  {items.map((item) => (
                    <option key={item.index} value={item.index}>
                      {item.index + 1}.{' '}
                      {language === 'bm'
                        ? item.isTakbirTransition
                          ? `Takbir Intiqal → ${item.stepNameBM}`
                          : item.recitation.titleBM
                        : item.isTakbirTransition
                          ? `Transition Takbir → ${item.stepNameEN}`
                          : item.recitation.titleEN}
                    </option>
                  ))}
                </optgroup>
              ))}
            </select>
            <button
              type="button"
              disabled={isLastCue}
              onClick={() => handleSelectCue(clampedIndex + 1)}
              aria-label={language === 'bm' ? 'Maju satu bacaan' : 'Advance one cue'}
              className="inline-flex min-h-[38px] min-w-[38px] shrink-0 items-center justify-center rounded-xl bg-teal-700 text-white transition hover:bg-teal-800 disabled:cursor-not-allowed disabled:opacity-40"
            >
              <ChevronRight className="h-4 w-4" aria-hidden="true" />
            </button>
          </div>
        </div>
      </div>

      {/* Active Cue Stage: Compact Posture on top on Phone followed by Sentences; Side-by-Side on Desktop */}
      <div
        ref={cueTopRef}
        className="scroll-mt-24 grid gap-3.5 sm:gap-4 lg:grid-cols-12 lg:items-start"
      >
        <section
          data-testid="simulator-sentences-section"
          className={`order-2 rounded-2xl border p-4 shadow-sm sm:p-5 lg:order-1 lg:col-span-7 ${
            currentCue.isTakbirTransition
              ? 'border-amber-300 bg-amber-50/40'
              : 'border-slate-200 bg-white'
          }`}
        >
          {/* Badges Row */}
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex flex-wrap items-center gap-1.5">
              {currentCue.isTakbirTransition && (
                <span className="inline-flex items-center gap-1 rounded-full bg-amber-100 px-2.5 py-1 text-[0.6875rem] font-bold text-amber-900 ring-1 ring-amber-300">
                  <ArrowDownUp className="h-3 w-3" />
                  {language === 'bm' ? 'Takbir Peralihan' : 'Transition Takbir'}
                </span>
              )}
              <span
                className={`inline-flex items-center gap-1 rounded-full px-2.5 py-1 text-[0.6875rem] font-semibold ring-1 ${voiceMeta.className}`}
              >
                <VoiceIcon className="h-3 w-3" />
                {voiceMeta.label}
              </span>
              {currentCue.repeatCount > 1 && (
                <span className="inline-flex items-center gap-1 rounded-full bg-emerald-50 px-2.5 py-1 text-[0.6875rem] font-bold text-emerald-800 ring-1 ring-emerald-200">
                  <Repeat className="h-3 w-3" />
                  {language === 'bm'
                    ? `Sunat baca ${currentCue.repeatCount}×`
                    : `Recite ${currentCue.repeatCount}×`}
                </span>
              )}
            </div>

            <FiqhBadge
              rule={currentCue.effectiveRule}
              scope="recitation"
              language={language}
              onInspect={onInspectRule}
            />
          </div>

          {/* Step Name + Plain-Language Beginner Action Cue */}
          <div className="mt-3">
            <p className="text-xs font-bold uppercase tracking-wide text-teal-700">
              {language === 'bm' ? currentCue.stepNameBM : currentCue.stepNameEN}
            </p>
            <h3 className="mt-0.5 text-base font-bold text-slate-900 sm:text-lg">
              {language === 'bm'
                ? currentCue.recitation.titleBM
                : currentCue.recitation.titleEN}
            </h3>
            <p className="mt-2 rounded-xl border border-teal-200/80 bg-teal-50/70 px-3 py-2 text-xs font-medium leading-relaxed text-teal-950 sm:text-sm">
              {language === 'bm' ? currentCue.actionCueBM : currentCue.actionCueEN}
            </p>
          </div>

          {/* Optional Variant Selector (e.g. choose short Surah or Doa Iftitah right inside simulator) */}
          {currentCue.variantGroup && currentCue.availableVariants.length > 1 && (
            <div className="mt-3 flex flex-wrap gap-1.5" role="tablist">
              {currentCue.availableVariants.map((variant) => {
                const active = variant.id === currentCue.recitation.id;
                return (
                  <button
                    key={variant.id}
                    type="button"
                    role="tab"
                    aria-selected={active}
                    onClick={() => {
                      setVariantOverrides((prev) => ({
                        ...prev,
                        [currentCue.variantGroup!]: variant.id,
                      }));
                      setInspectedTokenPos(null);
                    }}
                    className={`min-h-[34px] rounded-lg px-2.5 py-1 text-xs font-medium transition ${
                      active
                        ? 'bg-teal-700 text-white'
                        : 'bg-slate-100 text-slate-700 hover:bg-slate-200'
                    }`}
                  >
                    {getVariantTabLabel(variant, language)}
                  </button>
                );
              })}
            </div>
          )}

          {/* Large Arabic Recitation Box */}
          <div className="mt-3.5 rounded-2xl border border-slate-200 bg-slate-50/90 p-4">
            <p
              dir="rtl"
              lang="ar"
              className="break-words text-right font-arabic text-2xl leading-[2.4] text-slate-900 sm:text-3xl sm:leading-[2.35]"
            >
              {currentCue.recitation.fullArabic}
            </p>

            {showTransliteration && currentCue.recitation.transliteration && (
              <div className="mt-3 space-y-1.5 border-t border-slate-200 pt-2.5">
                <p className="text-sm italic text-slate-700">
                  {currentCue.recitation.transliteration}
                </p>
                <p className="flex items-start gap-1.5 text-[0.6875rem] text-amber-800">
                  <AlertTriangle className="mt-0.5 h-3.5 w-3.5 shrink-0" />
                  <span>
                    {language === 'bm'
                      ? 'Rumi sekadar bantuan awal; utamakan sebutan Arab dan audio bacaan manusia.'
                      : 'Latin transliteration is a starter aid only; prioritize Arabic script and human audio.'}
                  </span>
                </p>
              </div>
            )}

            <p className="mt-3 border-t border-slate-200 pt-2.5 text-sm leading-relaxed text-slate-700">
              {language === 'bm'
                ? currentCue.recitation.fullTranslationBM
                : currentCue.recitation.fullTranslationEN}
            </p>
          </div>

          {/* Verified Human Audio (when available; strictly zero AI TTS) */}
          {currentCue.recitation.audioUrl && (
            <div className="mt-3 flex items-center gap-2 rounded-xl border border-slate-200 bg-white px-3 py-2">
              <Volume2 className="h-4 w-4 shrink-0 text-teal-700" />
              <audio
                key={currentCue.recitation.audioUrl}
                controls
                preload="none"
                src={currentCue.recitation.audioUrl}
                className="h-9 w-full min-w-0"
                aria-label={
                  language === 'bm'
                    ? 'Audio bacaan manusia disahkan'
                    : 'Verified human recitation audio'
                }
              />
            </div>
          )}

          {/* Quick Word-Tap Strip for Instant Meaning */}
          <div className="mt-3.5">
            <p className="mb-1.5 text-[0.6875rem] font-semibold uppercase tracking-wide text-slate-500">
              {language === 'bm'
                ? 'Ketik mana-mana kalimah untuk semak maksud:'
                : 'Tap any word to check its meaning:'}
            </p>
            <div dir="rtl" className="flex flex-wrap gap-1.5">
              {currentCue.recitation.tokens.map((token) => {
                const selected = token.position === inspectedTokenPos;
                return (
                  <button
                    key={token.position}
                    type="button"
                    onClick={() =>
                      setInspectedTokenPos(selected ? null : token.position)
                    }
                    className={`rounded-lg border px-2.5 py-1 text-right transition ${
                      selected
                        ? 'border-teal-600 bg-teal-50 text-teal-950'
                        : 'border-slate-200 bg-white text-slate-900 hover:border-teal-300'
                    }`}
                  >
                    <span dir="rtl" lang="ar" className="font-arabic text-lg leading-[2.0]">
                      {token.arabic}
                    </span>
                  </button>
                );
              })}
            </div>

            {inspectedToken && (
              <div className="mt-2 rounded-xl border border-teal-200 bg-teal-50/50 p-3 text-xs text-slate-800">
                <div className="flex flex-wrap items-baseline justify-between gap-2">
                  <span dir="rtl" lang="ar" className="font-arabic text-xl text-teal-950">
                    {inspectedToken.arabic}
                  </span>
                  <span className="font-bold text-teal-900">
                    {language === 'bm' ? inspectedToken.literalBM : inspectedToken.literalEN}
                  </span>
                </div>
                <p className="mt-1 text-slate-700">
                  {language === 'bm'
                    ? inspectedToken.contextualBM
                    : inspectedToken.contextualEN}
                </p>
              </div>
            )}
          </div>

          {/* Primary Textual Source Citation */}
          <div className="mt-3.5 flex items-start gap-2 rounded-xl border border-slate-100 bg-slate-50 px-3 py-2 text-[0.6875rem] text-slate-600">
            <BookOpen className="mt-0.5 h-3.5 w-3.5 shrink-0 text-teal-700" aria-hidden="true" />
            <p className="min-w-0 flex-1">{currentCue.recitation.sourceCitation}</p>
          </div>

          {/* Completion Banner on Last Cue */}
          {isLastCue && (
            <div className="mt-3.5 flex flex-wrap items-center justify-between gap-2 rounded-xl border border-emerald-200 bg-emerald-50 p-3 text-xs text-emerald-950">
              <div className="flex items-center gap-2 font-semibold">
                <CheckCircle2 className="h-4 w-4 shrink-0 text-emerald-700" />
                <span>
                  {language === 'bm'
                    ? 'Alhamdulillah! Anda telah menamatkan keseluruhan simulasi bacaan solat ini.'
                    : 'Alhamdulillah! You have completed the full recitation simulation for this prayer.'}
                </span>
              </div>
              <button
                type="button"
                onClick={handleRestart}
                className="rounded-lg bg-emerald-700 px-3 py-1.5 text-xs font-bold text-white hover:bg-emerald-800"
              >
                {language === 'bm' ? 'Ulang Simulasi' : 'Practice Again'}
              </button>
            </div>
          )}
        </section>

        {/* Companion Posture Visual (Top & Compact on Phone, Sticky Right on Desktop) */}
        <div
          data-testid="simulator-posture-section"
          className="order-1 lg:sticky lg:top-24 lg:order-2 lg:col-span-5"
        >
          <PostureDiagram2D
            diagramRef={currentCue.postureDiagram2D}
            language={language}
            handPosture={handPosture}
          />
        </div>
      </div>

      {/* Sticky Prev / Next Simulation Step Dock */}
      <div className="sticky bottom-[calc(4.5rem+env(safe-area-inset-bottom))] z-20 rounded-2xl border border-slate-200/90 bg-white/95 p-2.5 shadow-lg backdrop-blur-md md:static md:z-auto md:p-3.5 md:shadow-sm">
        <div className="flex items-center justify-between gap-2.5">
          <button
            type="button"
            disabled={clampedIndex === 0}
            onClick={() => handleSelectCue(clampedIndex - 1)}
            className="inline-flex min-h-[44px] flex-1 items-center justify-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3.5 py-2 text-sm font-semibold text-slate-700 transition active:scale-[0.98] hover:bg-slate-50 disabled:cursor-not-allowed disabled:opacity-40 sm:flex-none sm:px-4"
          >
            <ChevronLeft className="h-4 w-4 shrink-0" />
            <span>{language === 'bm' ? 'Bacaan Sebelum' : 'Prev Cue'}</span>
          </button>

          <span className="hidden text-xs font-bold text-slate-500 sm:inline">
            {clampedIndex + 1} / {cues.length}
          </span>

          <button
            type="button"
            disabled={isLastCue}
            onClick={() => handleSelectCue(clampedIndex + 1)}
            className="inline-flex min-h-[44px] flex-1 items-center justify-center gap-1.5 rounded-xl bg-teal-700 px-3.5 py-2 text-sm font-semibold text-white transition active:scale-[0.98] hover:bg-teal-800 disabled:cursor-not-allowed disabled:opacity-40 sm:flex-none sm:px-4"
          >
            <span>{language === 'bm' ? 'Bacaan Seterusnya' : 'Next Cue'}</span>
            <ChevronRight className="h-4 w-4 shrink-0" />
          </button>
        </div>
      </div>

      {/* Complete Spoken Prayer Script Timeline (Jump to Any Phrase or Takbir) */}
      <section className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm sm:p-5">
        <h3 className="text-sm font-bold text-slate-900">
          {language === 'bm'
            ? `Skrip Penuh Bacaan — ${prayer.nameBM}`
            : `Complete Spoken Script — ${prayer.nameEN}`}
        </h3>
        <p className="mt-0.5 text-xs text-slate-500">
          {language === 'bm'
            ? 'Ketik mana-mana ayat atau Takbir Intiqal di bawah untuk melompat terus ke bahagian tersebut.'
            : 'Tap any sentence or Transition Takbir below to jump directly to that cue.'}
        </p>

        <div className="mt-4 space-y-4">
          {timelineByRakaat.map(([rakaat, items]) => (
            <div key={rakaat}>
              <p className="mb-2 text-xs font-bold uppercase tracking-wide text-teal-800">
                {language === 'bm' ? `Rakaat ${rakaat}` : `Rak'ah ${rakaat}`}
              </p>
              <div className="space-y-1.5">
                {items.map((item) => {
                  const active = item.index === clampedIndex;
                  return (
                    <button
                      key={item.index}
                      type="button"
                      onClick={() => handleSelectCue(item.index)}
                      className={`flex min-h-[44px] w-full items-center justify-between gap-3 rounded-xl border px-3 py-2 text-left transition active:scale-[0.99] ${
                        active
                          ? 'border-teal-600 bg-teal-700 text-white shadow-sm'
                          : item.isTakbirTransition
                            ? 'border-amber-200 bg-amber-50/70 text-amber-950 hover:bg-amber-100/70'
                            : 'border-slate-100 bg-slate-50/80 text-slate-800 hover:border-teal-200 hover:bg-teal-50/40'
                      }`}
                    >
                      <div className="min-w-0 flex-1">
                        <div className="flex flex-wrap items-center gap-1.5">
                          <span className="text-xs font-bold opacity-80">
                            {item.index + 1}.
                          </span>
                          <span className="text-xs font-semibold">
                            {language === 'bm'
                              ? item.isTakbirTransition
                                ? `Takbir Intiqal → ${item.stepNameBM}`
                                : item.recitation.titleBM
                              : item.isTakbirTransition
                                ? `Transition Takbir → ${item.stepNameEN}`
                                : item.recitation.titleEN}
                          </span>
                          {item.repeatCount > 1 && (
                            <span
                              className={`rounded-full px-1.5 py-0.5 text-[0.625rem] font-bold ${
                                active
                                  ? 'bg-white/20 text-white'
                                  : 'bg-emerald-100 text-emerald-800'
                              }`}
                            >
                              {item.repeatCount}×
                            </span>
                          )}
                        </div>
                      </div>
                      <span
                        dir="rtl"
                        lang="ar"
                        className="max-w-[45%] shrink-0 truncate font-arabic text-base leading-[2.0]"
                      >
                        {item.recitation.fullArabic}
                      </span>
                    </button>
                  );
                })}
              </div>
            </div>
          ))}
        </div>
      </section>
    </div>
  );
}
