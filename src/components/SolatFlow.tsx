import { Suspense, lazy, useMemo, useState } from 'react';
import {
  Bookmark,
  Box,
  ChevronLeft,
  ChevronRight,
  Clock,
  Layers,
  ListOrdered,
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
  const [postureMode, setPostureMode] = useState<'2d' | '3d'>('2d');
  const [prayerCategory, setPrayerCategory] = useState<'fardhu' | 'sunnah'>('fardhu');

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

  if (dataset.prayers.length === 0) {
    return (
      <div className="rounded-2xl border border-slate-200 bg-white p-8 text-center text-sm text-slate-600">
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

  // Group TOC items by Rakaat
  const tocByRakaat = new Map<number, typeof sequence>();
  for (const item of sequence) {
    const list = tocByRakaat.get(item.rakaatIndex) ?? [];
    list.push(item);
    tocByRakaat.set(item.rakaatIndex, list);
  }

  return (
    <div className="space-y-5">
      {/* Category Toggle (Fardhu vs Sunnah — Phase 4) + Prayer Selector Bar */}
      <div className="space-y-3 rounded-2xl border border-slate-200 bg-white p-4 shadow-sm">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div
            className="inline-flex rounded-xl bg-slate-100 p-1 text-xs font-bold"
            role="group"
            aria-label={language === 'bm' ? 'Kategori solat' : 'Prayer category'}
          >
            <button
              type="button"
              onClick={() => {
                setPrayerCategory('fardhu');
                onSelectStepIndex(0);
              }}
              className={`rounded-lg px-3 py-1.5 transition ${
                prayerCategory === 'fardhu'
                  ? 'bg-white text-teal-800 shadow-sm'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              {language === 'bm' ? 'Solat Fardhu' : 'Fardhu Prayers'}
            </button>
            <button
              type="button"
              onClick={() => {
                setPrayerCategory('sunnah');
                onSelectStepIndex(0);
              }}
              className={`rounded-lg px-3 py-1.5 transition ${
                prayerCategory === 'sunnah'
                  ? 'bg-white text-teal-800 shadow-sm'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              {language === 'bm' ? 'Solat Sunat' : 'Sunnah Prayers'}
            </button>
          </div>

          <button
            type="button"
            onClick={() => setTocOpen((v) => !v)}
            className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-100"
          >
            <ListOrdered className="h-4 w-4 text-teal-700" />
            <span>{language === 'bm' ? 'Isi Kandungan (Tertib)' : 'Jumpable TOC (Tertib)'}</span>
          </button>
        </div>

        <div className="flex flex-wrap items-center gap-2">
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
                  className={`rounded-xl px-3.5 py-2 text-sm font-semibold transition ${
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

      {!selectedPrayer || !currentEntry ? null : (
        <>

      {/* Jumpable Visual Table of Contents */}
      {tocOpen && (
        <nav
          aria-label={language === 'bm' ? 'Senarai langkah solat' : 'Solat step table of contents'}
          className="rounded-2xl border border-teal-200 bg-white p-4 shadow-sm"
        >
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
                        className={`flex w-full items-center justify-between rounded-lg px-3 py-2 text-left text-xs font-medium transition ${
                          isCurrent
                            ? 'bg-teal-700 text-white'
                            : 'bg-slate-50 text-slate-700 hover:bg-teal-50 hover:text-teal-900'
                        }`}
                      >
                        <span>
                          {item.sequenceIndex + 1}.{' '}
                          {language === 'bm' ? item.step.nameBM : item.step.nameEN}
                        </span>
                        <span dir="rtl" lang="ar" className="font-arabic text-sm opacity-90">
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
      )}

      {/* Tertib Sequence Progress Bar */}
      <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm">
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

      {/* Active Step Header Card */}
      <section className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div>
            <p className="text-xs font-semibold uppercase tracking-wide text-teal-700">
              {language === 'bm'
                ? `Tertib #${clampedIndex + 1} • Rakaat ${currentEntry.rakaatIndex}`
                : `Sequence #${clampedIndex + 1} • Rakaat ${currentEntry.rakaatIndex}`}
            </p>
            <div className="mt-1 flex flex-wrap items-baseline gap-3">
              <h2 className="text-xl font-bold text-slate-900 sm:text-2xl">
                {language === 'bm' ? currentEntry.step.nameBM : currentEntry.step.nameEN}
              </h2>
              <span
                dir="rtl"
                lang="ar"
                className="font-arabic text-2xl leading-[1.8] text-teal-900"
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
              className={`rounded-lg border p-1.5 transition ${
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
          <div className="mt-4 flex items-center gap-2.5 rounded-xl border border-amber-200 bg-amber-50 px-3.5 py-2.5 text-sm text-amber-900">
            <Clock className="h-4 w-4 shrink-0 text-amber-700" />
            <p>
              <strong>
                {language === 'bm' ? 'Kriteria Wajib — Tuma\'ninah:' : 'Mandatory Criteria — Tuma\'ninah:'}
              </strong>{' '}
              {language === 'bm'
                ? 'Berhenti seketika dalam keadaan tenang sebelum beralih ke rukun seterusnya.'
                : 'Pause briefly in complete physical stillness before moving to the next pillar.'}
            </p>
          </div>
        )}

        {/* Step Navigation Controls */}
        <div className="mt-5 flex items-center justify-between gap-3 border-t border-slate-100 pt-4">
          <button
            type="button"
            disabled={clampedIndex === 0}
            onClick={() => onSelectStepIndex(clampedIndex - 1)}
            className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-4 py-2 text-sm font-semibold text-slate-700 transition hover:bg-slate-50 disabled:cursor-not-allowed disabled:opacity-40"
          >
            <ChevronLeft className="h-4 w-4" />
            <span>{language === 'bm' ? 'Sebelum' : 'Previous'}</span>
          </button>

          <button
            type="button"
            disabled={clampedIndex >= sequence.length - 1}
            onClick={() => onSelectStepIndex(clampedIndex + 1)}
            className="inline-flex items-center gap-1.5 rounded-xl bg-teal-700 px-4 py-2 text-sm font-semibold text-white transition hover:bg-teal-800 disabled:cursor-not-allowed disabled:opacity-40"
          >
            <span>{language === 'bm' ? 'Seterusnya' : 'Next Step'}</span>
            <ChevronRight className="h-4 w-4" />
          </button>
        </div>
      </section>

      {/* Main Content Grid: 2D/3D Posture Engine + Word-by-Word Recitation Explorer */}
      <div className="grid gap-5 lg:grid-cols-12">
        <div className="space-y-3 lg:col-span-5">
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
                className={`inline-flex items-center gap-1 rounded-md px-2.5 py-1 transition ${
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
                className={`inline-flex items-center gap-1 rounded-md px-2.5 py-1 transition ${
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
        </div>

        <div className="space-y-4 lg:col-span-7">
          {groupedRecitations.length === 0 ? (
            <div className="rounded-2xl border border-slate-200 bg-white p-6 text-sm text-slate-600">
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
                showTransliteration={showTransliteration}
                isBookmarked={(recId) => isBookmarked('recitation', recId)}
                onToggleBookmark={(recId) => onToggleBookmark('recitation', recId)}
                onInspectRule={onInspectRule}
              />
            ))
          )}
        </div>
      </div>
        </>
      )}
    </div>
  );
}
