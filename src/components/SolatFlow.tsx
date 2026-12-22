import { Suspense, lazy, useEffect, useMemo, useRef, useState } from 'react';
import {
  Bookmark,
  Box,
  ChevronLeft,
  ChevronRight,
  Clock,
  Layers,
  ListOrdered,
  PlayCircle,
  X,
} from 'lucide-react';
import type { AppLanguage } from '../db/khushukDb.js';
import {
  groupRecitationsByVariant,
  resolvePrayerSequence,
} from '../engine/datasetLoader.js';
import {
  MAZHAB_PROFILES,
  getStandingHandPosture,
} from '../engine/mazhabResolver.js';
import type { FiqhRule, KhushukDataset, MazhabId } from '../types/domain.js';
import { FiqhBadge } from './FiqhBadge.js';
import { PostureDiagram2D } from './PostureDiagram2D.js';
import { PrayerSimulator } from './PrayerSimulator.js';
import { WordExplorer } from './WordExplorer.js';

const LazyPostureViewport3D = lazy(() => import('./PostureViewport3D.js'));

export interface SolatFlowProps {
  dataset: KhushukDataset;
  language: AppLanguage;
  activeMazhab: MazhabId;
  showTransliteration: boolean;
  activePrayerId: string | null;
  activeStepIndex: number;
  onSelectPrayer: (prayerId: string) => void;
  onSelectStepIndex: (index: number) => void;
  isBookmarked: (kind: 'step' | 'recitation', targetId: string) => boolean;
  onToggleBookmark: (kind: 'step' | 'recitation', targetId: string) => void;
  onInspectRule: (rule: FiqhRule, scope: 'posture' | 'recitation') => void;
}

export function SolatFlow({
  dataset,
  language,
  activeMazhab,
  showTransliteration,
  activePrayerId,
  activeStepIndex,
  onSelectPrayer,
  onSelectStepIndex,
  isBookmarked,
  onToggleBookmark,
  onInspectRule,
}: SolatFlowProps) {
  const [tocOpen, setTocOpen] = useState(false);
  const [flowMode, setFlowMode] = useState<'guide' | 'simulate'>('guide');
  const [postureMode, setPostureMode] = useState<'2d' | '3d'>('2d');
  const [prayerCategory, setPrayerCategory] = useState<'fardhu' | 'sunnah'>(() => {
    const matched = dataset.prayers.find((p) => p.id === activePrayerId);
    return matched?.type ?? 'fardhu';
  });
  const touchStartRef = useRef<{ x: number; y: number } | null>(null);

  useEffect(() => {
    if (!activePrayerId) return;
    const matched = dataset.prayers.find((p) => p.id === activePrayerId);
    if (matched && matched.type !== prayerCategory) {
      setPrayerCategory(matched.type);
    }
    // Sync category when activePrayerId changes externally (e.g. bookmark jump)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [activePrayerId, dataset.prayers]);

  const filteredPrayers = useMemo(
    () => dataset.prayers.filter((p) => p.type === prayerCategory),
    [dataset.prayers, prayerCategory]
  );

  const selectedPrayer =
    filteredPrayers.find((p) => p.id === activePrayerId) ?? filteredPrayers[0] ?? null;

  const sequence = useMemo(
    () => (selectedPrayer ? resolvePrayerSequence(dataset, selectedPrayer, activeMazhab) : []),
    [dataset, selectedPrayer, activeMazhab]
  );

  const handPosture = getStandingHandPosture(activeMazhab);

  const handleCategoryChange = (nextCategory: 'fardhu' | 'sunnah') => {
    setPrayerCategory(nextCategory);
    const firstInCategory = dataset.prayers.find((p) => p.type === nextCategory);
    if (firstInCategory) {
      onSelectPrayer(firstInCategory.id);
    }
    onSelectStepIndex(0);
  };

  if (dataset.prayers.length === 0) {
    return (
      <div className="rounded-2xl border border-slate-200 bg-white p-6 text-center text-sm text-slate-600 sm:p-8">
        {language === 'bm'
          ? 'Tiada aliran solat dimuatkan.'
          : 'No prayer sequence loaded.'}
      </div>
    );
  }

  const clampedIndex = sequence.length > 0 ? Math.min(Math.max(0, activeStepIndex), sequence.length - 1) : 0;
  const currentEntry = sequence[clampedIndex];
  const groupedRecitations = currentEntry ? groupRecitationsByVariant(currentEntry.recitations) : [];
  const progressPercent = sequence.length > 0 ? Math.round(((clampedIndex + 1) / sequence.length) * 100) : 0;
  const stepBookmarked = currentEntry ? isBookmarked('step', currentEntry.step.id) : false;

  const handleTouchStart = (event: React.TouchEvent<HTMLElement>) => {
    const touch = event.touches[0];
    if (!touch) return;
    touchStartRef.current = { x: touch.clientX, y: touch.clientY };
  };

  const handleTouchEnd = (event: React.TouchEvent<HTMLElement>) => {
    const start = touchStartRef.current;
    touchStartRef.current = null;
    const touch = event.changedTouches[0];
    if (!start || !touch) return;

    const dx = touch.clientX - start.x;
    const dy = touch.clientY - start.y;
    if (Math.abs(dx) < 56 || Math.abs(dx) < Math.abs(dy) * 1.5) return;

    if (dx < 0 && clampedIndex < sequence.length - 1) {
      onSelectStepIndex(clampedIndex + 1);
    } else if (dx > 0 && clampedIndex > 0) {
      onSelectStepIndex(clampedIndex - 1);
    }
  };

  // Group TOC items by Rakaat
  const tocByRakaat = new Map<number, typeof sequence>();
  for (const item of sequence) {
    const list = tocByRakaat.get(item.rakaatIndex) ?? [];
    list.push(item);
    tocByRakaat.set(item.rakaatIndex, list);
  }

  return (
    <div className="space-y-4 sm:space-y-5">
      {/* Category Toggle (Fardhu vs Sunnah — Phase 4) + Prayer Selector Bar */}
      <div className="space-y-3 rounded-2xl border border-slate-200 bg-white p-3.5 shadow-sm sm:p-4">
        <div className="flex flex-wrap items-center justify-between gap-2.5">
          <div
            className="inline-flex rounded-xl bg-slate-100 p-1 text-xs font-bold"
            role="group"
            aria-label={language === 'bm' ? 'Kategori solat' : 'Prayer category'}
          >
            <button
              type="button"
              onClick={() => handleCategoryChange('fardhu')}
              className={`min-h-[36px] rounded-lg px-3 py-1.5 transition ${
                prayerCategory === 'fardhu'
                  ? 'bg-white text-teal-800 shadow-sm'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              {language === 'bm' ? 'Solat Fardhu' : 'Fardhu Prayers'}
            </button>
            <button
              type="button"
              onClick={() => handleCategoryChange('sunnah')}
              className={`min-h-[36px] rounded-lg px-3 py-1.5 transition ${
                prayerCategory === 'sunnah'
                  ? 'bg-white text-teal-800 shadow-sm'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              {language === 'bm' ? 'Solat Sunat' : 'Sunnah Prayers'}
            </button>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <div
              className="inline-flex rounded-xl bg-teal-50/90 p-1 text-xs font-bold ring-1 ring-teal-200"
              role="group"
              aria-label={language === 'bm' ? 'Mod aliran solat' : 'Solat flow mode'}
            >
              <button
                type="button"
                onClick={() => setFlowMode('guide')}
                className={`min-h-[36px] rounded-lg px-3 py-1.5 transition ${
                  flowMode === 'guide'
                    ? 'bg-teal-700 text-white shadow-sm'
                    : 'text-teal-900 hover:bg-teal-100/70'
                }`}
              >
                {language === 'bm' ? 'Panduan Langkah' : 'Step Guide'}
              </button>
              <button
                type="button"
                onClick={() => {
                  setFlowMode('simulate');
                  setTocOpen(false);
                }}
                className={`inline-flex min-h-[36px] items-center gap-1.5 rounded-lg px-3 py-1.5 transition ${
                  flowMode === 'simulate'
                    ? 'bg-teal-700 text-white shadow-sm'
                    : 'text-teal-900 hover:bg-teal-100/70'
                }`}
              >
                <PlayCircle className="h-3.5 w-3.5" />
                <span>{language === 'bm' ? 'Simulasi Bacaan' : 'Recitation Simulator'}</span>
              </button>
            </div>

            {flowMode === 'guide' && (
              <button
                type="button"
                onClick={() => setTocOpen((v) => !v)}
                aria-expanded={tocOpen}
                className="inline-flex min-h-[40px] items-center gap-1.5 rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-xs font-semibold text-slate-700 active:scale-[0.98] hover:bg-slate-100"
              >
                <ListOrdered className="h-4 w-4 text-teal-700" />
                <span>{language === 'bm' ? 'Isi Kandungan (Tertib)' : 'Jumpable TOC (Tertib)'}</span>
              </button>
            )}
          </div>
        </div>

        <div className="flex snap-x gap-2 overflow-x-auto pb-0.5 no-scrollbar sm:flex-wrap sm:overflow-visible sm:pb-0">
          {filteredPrayers.length === 0 ? (
            <p className="text-xs text-slate-500">
              {language === 'bm'
                ? 'Tiada modul solat dalam kategori ini lagi.'
                : 'No prayer modules curated in this category yet.'}
            </p>
          ) : (
            filteredPrayers.map((prayer) => {
              const isActive = prayer.id === selectedPrayer?.id;
              return (
                <button
                  key={prayer.id}
                  type="button"
                  onClick={() => {
                    onSelectPrayer(prayer.id);
                    onSelectStepIndex(0);
                  }}
                  className={`min-h-[42px] shrink-0 snap-start rounded-xl px-3.5 py-2 text-sm font-semibold transition active:scale-[0.98] ${
                    isActive
                      ? 'bg-teal-700 text-white shadow-sm'
                      : 'bg-slate-100 text-slate-700 hover:bg-slate-200'
                  }`}
                >
                  <span>{language === 'bm' ? prayer.nameBM : prayer.nameEN}</span>
                  <span className="ms-1.5 text-xs opacity-80">({prayer.rakaatCount}R)</span>
                </button>
              );
            })
          )}
        </div>
      </div>

      {!selectedPrayer || !currentEntry ? null : flowMode === 'simulate' ? (
        <PrayerSimulator
          dataset={dataset}
          prayer={selectedPrayer}
          language={language}
          activeMazhab={activeMazhab}
          showTransliteration={showTransliteration}
          onInspectRule={onInspectRule}
        />
      ) : (
        <>
          {/* Jumpable Visual Table of Contents (Bottom Sheet on Phone, Inline Card on Desktop) */}
          {tocOpen && (
            <div
              className="fixed inset-0 z-50 flex items-end bg-slate-900/50 backdrop-blur-[1px] md:static md:inset-auto md:z-auto md:block md:bg-transparent md:backdrop-blur-none"
              onClick={() => setTocOpen(false)}
            >
              <nav
                aria-label={
                  language === 'bm' ? 'Senarai langkah solat' : 'Solat step table of contents'
                }
                onClick={(e) => e.stopPropagation()}
                className="khushuk-drawer-enter max-h-[78dvh] w-full overflow-y-auto rounded-t-3xl border border-teal-200 bg-white p-4 pb-[calc(1.25rem+env(safe-area-inset-bottom))] shadow-2xl md:max-h-none md:rounded-2xl md:p-4 md:shadow-sm"
              >
                <div className="mx-auto mb-3 h-1.5 w-12 rounded-full bg-slate-200 md:hidden" />
                <div className="mb-3 flex items-center justify-between gap-2 md:hidden">
                  <p className="text-sm font-bold text-slate-900">
                    {language === 'bm' ? 'Isi Kandungan (Tertib)' : 'Jumpable TOC (Tertib)'}
                  </p>
                  <button
                    type="button"
                    onClick={() => setTocOpen(false)}
                    className="inline-flex h-10 w-10 items-center justify-center rounded-full text-slate-500 hover:bg-slate-100 hover:text-slate-900"
                    aria-label={language === 'bm' ? 'Tutup isi kandungan' : 'Close table of contents'}
                  >
                    <X className="h-5 w-5" />
                  </button>
                </div>
                <div className="grid gap-4 sm:grid-cols-2">
                  {Array.from(tocByRakaat.entries()).map(([rakaat, items]) => (
                    <div key={rakaat}>
                      <p className="mb-2 text-xs font-bold uppercase tracking-wide text-teal-800">
                        {language === 'bm' ? `Rakaat ${rakaat}` : `Rakaat ${rakaat}`}
                      </p>
                      <div className="space-y-1.5">
                        {items.map((item) => {
                          const isCurrent = item.sequenceIndex === clampedIndex;
                          return (
                            <button
                              key={`${rakaat}-${item.sequenceIndex}`}
                              type="button"
                              onClick={() => {
                                onSelectStepIndex(item.sequenceIndex);
                                setTocOpen(false);
                              }}
                              className={`flex min-h-[44px] w-full items-center justify-between gap-2 rounded-xl px-3 py-2 text-left text-xs font-medium transition active:scale-[0.99] ${
                                isCurrent
                                  ? 'bg-teal-700 text-white'
                                  : 'bg-slate-50 text-slate-700 hover:bg-teal-50 hover:text-teal-900'
                              }`}
                            >
                              <span className="min-w-0 flex-1">
                                {item.sequenceIndex + 1}.{' '}
                                {language === 'bm' ? item.step.nameBM : item.step.nameEN}
                              </span>
                              <span
                                dir="rtl"
                                lang="ar"
                                className="shrink-0 font-arabic text-base opacity-90"
                              >
                                {item.step.arabicName}
                              </span>
                            </button>
                          );
                        })}
                      </div>
                    </div>
                  ))}
                </div>
              </nav>
            </div>
          )}

          {/* Tertib Sequence Progress Bar */}
          <div className="rounded-2xl border border-slate-200 bg-white p-3.5 shadow-sm sm:p-4">
            <div className="flex items-center justify-between text-xs font-semibold text-slate-600">
              <span>
                {language === 'bm'
                  ? `Rakaat ${currentEntry.rakaatIndex} daripada ${selectedPrayer.rakaatCount} • Langkah ${clampedIndex + 1} / ${sequence.length}`
                  : `Rakaat ${currentEntry.rakaatIndex} of ${selectedPrayer.rakaatCount} • Step ${clampedIndex + 1} / ${sequence.length}`}
              </span>
              <span>{progressPercent}%</span>
            </div>
            <div className="mt-2 h-2 w-full overflow-hidden rounded-full bg-slate-100">
              <div
                className="h-full rounded-full bg-teal-600 transition-all duration-300"
                style={{ width: `${progressPercent}%` }}
              />
            </div>
          </div>

          {/* Active Step Header Card (Supports Left/Right Swipe on Phone) */}
          <section
            className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm sm:p-5"
            onTouchStart={handleTouchStart}
            onTouchEnd={handleTouchEnd}
          >
            <div className="flex flex-wrap items-start justify-between gap-3 sm:gap-4">
              <div className="min-w-0 flex-1">
                <p className="text-xs font-semibold uppercase tracking-wide text-teal-700">
                  {language === 'bm'
                    ? `Tertib #${clampedIndex + 1} • Rakaat ${currentEntry.rakaatIndex}`
                    : `Sequence #${clampedIndex + 1} • Rakaat ${currentEntry.rakaatIndex}`}
                </p>
                <div className="mt-1 flex flex-wrap items-baseline gap-x-3 gap-y-1">
                  <h2 className="text-lg font-bold text-slate-900 sm:text-2xl">
                    {language === 'bm' ? currentEntry.step.nameBM : currentEntry.step.nameEN}
                  </h2>
                  <span
                    dir="rtl"
                    lang="ar"
                    className="font-arabic text-2xl leading-[1.9] text-teal-900"
                  >
                    {currentEntry.step.arabicName}
                  </span>
                </div>
              </div>

              <div className="flex flex-wrap items-center gap-2">
                <FiqhBadge
                  rule={currentEntry.effectiveRule}
                  scope="posture"
                  language={language}
                  onInspect={onInspectRule}
                />
                {currentEntry.isFallbackToSyafii && (
                  <span className="rounded-full bg-slate-100 px-2.5 py-1 text-[11px] font-medium text-slate-600">
                    {language === 'bm'
                      ? `Rujukan ${MAZHAB_PROFILES[activeMazhab].shortLabel} belum dikurasi (papar Syafi'i)`
                      : `${MAZHAB_PROFILES[activeMazhab].shortLabel} ruling pending (showing Syafi'i)`}
                  </span>
                )}
                <button
                  type="button"
                  onClick={() => onToggleBookmark('step', currentEntry.step.id)}
                  className={`inline-flex min-h-[40px] min-w-[40px] items-center justify-center rounded-xl border p-2 transition active:scale-[0.96] sm:min-h-0 sm:min-w-0 sm:rounded-lg sm:p-1.5 ${
                    stepBookmarked
                      ? 'border-amber-300 bg-amber-50 text-amber-700'
                      : 'border-slate-200 text-slate-500 hover:bg-slate-50 hover:text-slate-800'
                  }`}
                  aria-label={
                    stepBookmarked
                      ? language === 'bm'
                        ? 'Buang tanda buku langkah'
                        : 'Remove step bookmark'
                      : language === 'bm'
                        ? 'Tanda buku langkah'
                        : 'Bookmark step'
                  }
                >
                  <Bookmark className="h-4 w-4" fill={stepBookmarked ? 'currentColor' : 'none'} />
                </button>
              </div>
            </div>

            {/* Mandatory Tuma'ninah Validation Callout (PRD FR-1) */}
            {currentEntry.effectiveRule.requiresTumaninah && (
              <div className="mt-3.5 flex items-start gap-2.5 rounded-xl border border-amber-200 bg-amber-50 px-3.5 py-2.5 text-xs leading-relaxed text-amber-900 sm:text-sm">
                <Clock className="mt-0.5 h-4 w-4 shrink-0 text-amber-700" />
                <p>
                  <strong>
                    {language === 'bm'
                      ? 'Kriteria Wajib — Tuma\'ninah:'
                      : 'Mandatory Criteria — Tuma\'ninah:'}
                  </strong>{' '}
                  {language === 'bm'
                    ? 'Berhenti seketika dalam keadaan tenang sebelum beralih ke rukun seterusnya.'
                    : 'Pause briefly in complete physical stillness before moving to the next pillar.'}
                </p>
              </div>
            )}

            <p className="mt-3 text-[11px] text-slate-400 md:hidden">
              {language === 'bm'
                ? 'Leret kiri/kanan pada kad ini atau guna butang bawah untuk tukar langkah.'
                : 'Swipe left/right on this card or use the bottom bar to move between steps.'}
            </p>
          </section>

          {/* Main Content Grid: 2D/3D Posture Engine + Word-by-Word Recitation Explorer */}
          <div className="grid gap-4 sm:gap-5 lg:grid-cols-12">
            <div className="space-y-3 lg:col-span-5">
              {currentEntry.step.postureDiagram2D === 'tertib' ? (
                <div
                  data-testid="tertib-info-card"
                  className="rounded-2xl border border-teal-200 bg-teal-50/70 p-4 shadow-sm sm:p-5"
                >
                  <div className="flex items-center gap-2 text-teal-800">
                    <ListOrdered className="h-4 w-4 shrink-0" />
                    <p className="text-xs font-semibold uppercase tracking-wide">
                      {language === 'bm' ? 'Kad Maklumat Tertib' : 'Tertib Info Card'}
                    </p>
                  </div>
                  <h3 className="mt-1.5 text-sm font-bold text-slate-900">
                    {language === 'bm'
                      ? 'Rukun Tertib — Urutan Rukun Solat'
                      : 'Tertib — Order of the Pillars'}
                  </h3>
                  <p className="mt-1.5 text-xs leading-relaxed text-slate-700">
                    {language === 'bm'
                      ? 'Tertib bermaksud setiap rukun solat dilakukan mengikut urutan yang telah ditetapkan, tanpa mendahulukan yang kemudian atau melewatkan yang awal. Tertib ialah rukun; rukun yang tertukar urutannya membatalkan solat.'
                      : 'Tertib means performing each pillar of the prayer in its prescribed order, without advancing a later pillar or delaying an earlier one. It is a pillar (rukun); performing the pillars out of order invalidates the prayer.'}
                  </p>
                  <p className="mt-2 text-xs leading-relaxed text-slate-600">
                    {language === 'bm'
                      ? 'Langkah ini tidak mempunyai postur fizikal tersendiri. Gunakan senarai Isi Kandungan (Tertib) atau butang Sebelum/Seterusnya untuk menelusuri keseluruhan urutan.'
                      : 'This step has no posture of its own. Use the Jumpable TOC (Tertib) or the Previous/Next buttons to walk through the complete sequence.'}
                  </p>
                </div>
              ) : (
                <>
                  <div
                    className="flex items-center justify-between rounded-xl border border-slate-200 bg-white px-3 py-2 shadow-sm"
                    role="group"
                    aria-label={language === 'bm' ? 'Mod paparan postur' : 'Posture renderer mode'}
                  >
                    <span className="text-xs font-semibold text-slate-600">
                      {language === 'bm' ? 'Mod Visual:' : 'Visual Mode:'}
                    </span>
                    <div className="inline-flex rounded-lg bg-slate-100 p-0.5 text-xs font-bold">
                      <button
                        type="button"
                        onClick={() => setPostureMode('2d')}
                        className={`inline-flex min-h-[34px] items-center gap-1 rounded-md px-3 py-1 transition ${
                          postureMode === '2d'
                            ? 'bg-white text-teal-800 shadow-sm'
                            : 'text-slate-600 hover:text-slate-900'
                        }`}
                      >
                        <Layers className="h-3.5 w-3.5" />
                        <span>2D SVG</span>
                      </button>
                      <button
                        type="button"
                        onClick={() => setPostureMode('3d')}
                        className={`inline-flex min-h-[34px] items-center gap-1 rounded-md px-3 py-1 transition ${
                          postureMode === '3d'
                            ? 'bg-white text-teal-800 shadow-sm'
                            : 'text-slate-600 hover:text-slate-900'
                        }`}
                      >
                        <Box className="h-3.5 w-3.5" />
                        <span>3D Engine</span>
                      </button>
                    </div>
                  </div>

                  {postureMode === '2d' ? (
                    <PostureDiagram2D
                      diagramRef={currentEntry.step.postureDiagram2D}
                      language={language}
                      handPosture={handPosture}
                    />
                  ) : (
                    <Suspense
                      fallback={
                        <div className="flex h-64 items-center justify-center rounded-2xl border border-slate-200 bg-white text-xs font-semibold text-slate-500">
                          {language === 'bm'
                            ? 'Memuatkan Enjin Postur 3D...'
                            : 'Loading 3D Posture Engine...'}
                        </div>
                      }
                    >
                      <LazyPostureViewport3D
                        animationKey={currentEntry.step.model3DAnimationKey}
                        diagramRef={currentEntry.step.postureDiagram2D}
                        language={language}
                        handPosture={handPosture}
                        genderNotes={currentEntry.effectiveRule.genderNotes}
                      />
                    </Suspense>
                  )}
                </>
              )}
            </div>

            <div className="space-y-4 lg:col-span-7">
              {groupedRecitations.length === 0 ? (
                <div className="rounded-2xl border border-slate-200 bg-white p-5 text-sm text-slate-600 sm:p-6">
                  {language === 'bm'
                    ? 'Langkah ini tidak mempunyai bacaan lisan khusus.'
                    : 'This step has no specific verbal recitation attached.'}
                </div>
              ) : (
                groupedRecitations.map(({ groupKey, variants }) => (
                  <WordExplorer
                    key={`${currentEntry.step.id}-${groupKey}`}
                    variants={variants}
                    language={language}
                    activeMazhab={activeMazhab}
                    activePrayerId={selectedPrayer.id}
                    showTransliteration={showTransliteration}
                    isBookmarked={(recId) => isBookmarked('recitation', recId)}
                    onToggleBookmark={(recId) => onToggleBookmark('recitation', recId)}
                    onInspectRule={onInspectRule}
                  />
                ))
              )}
            </div>
          </div>

          {/* Sticky Thumb-Zone Step Navigation Bar (Floats above Bottom Nav on Phone, Inline Card on Desktop) */}
          <div className="sticky bottom-[calc(4.5rem+env(safe-area-inset-bottom))] z-20 rounded-2xl border border-slate-200/90 bg-white/95 p-2.5 shadow-lg backdrop-blur-md md:static md:z-auto md:p-4 md:shadow-sm">
            <div className="flex items-center justify-between gap-2.5">
              <button
                type="button"
                disabled={clampedIndex === 0}
                onClick={() => onSelectStepIndex(clampedIndex - 1)}
                className="inline-flex min-h-[44px] flex-1 items-center justify-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3.5 py-2 text-sm font-semibold text-slate-700 transition active:scale-[0.98] hover:bg-slate-50 disabled:cursor-not-allowed disabled:opacity-40 sm:flex-none sm:px-4"
              >
                <ChevronLeft className="h-4 w-4 shrink-0" />
                <span>{language === 'bm' ? 'Sebelum' : 'Previous'}</span>
              </button>

              <span className="hidden text-xs font-bold text-slate-500 sm:inline">
                {clampedIndex + 1} / {sequence.length}
              </span>

              <button
                type="button"
                disabled={clampedIndex >= sequence.length - 1}
                onClick={() => onSelectStepIndex(clampedIndex + 1)}
                className="inline-flex min-h-[44px] flex-1 items-center justify-center gap-1.5 rounded-xl bg-teal-700 px-3.5 py-2 text-sm font-semibold text-white transition active:scale-[0.98] hover:bg-teal-800 disabled:cursor-not-allowed disabled:opacity-40 sm:flex-none sm:px-4"
              >
                <span>{language === 'bm' ? 'Seterusnya' : 'Next Step'}</span>
                <ChevronRight className="h-4 w-4 shrink-0" />
              </button>
            </div>
          </div>
        </>
      )}
    </div>
  );
}
