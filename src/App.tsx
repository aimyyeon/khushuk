import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  ArrowRight,
  BookOpenCheck,
  Bookmark,
  Brain,
  Compass,
  Eye,
  Languages,
  LayoutGrid,
  Scale,
  ShieldCheck,
  Upload,
} from 'lucide-react';
import rawPrayers from './data/prayers.json';
import rawRecitations from './data/recitations.json';
import rawSteps from './data/steps.json';
import {
  DEFAULT_USER_SETTINGS,
  khushukDb,
  listBookmarks,
  listRecentQuizSessions,
  listRetentionItems,
  loadUserSettings,
  saveQuizSession,
  saveUserSettings,
  toggleBookmark,
  upsertRetentionItem,
  type AppLanguage,
  type BookmarkRecord,
  type KhushukDatabase,
  type QuizSessionRecord,
  type RetentionItemRecord,
  type TextSizePreset,
  type UserSettings,
} from './db/khushukDb.js';
import {
  createStructuralPreviewDataset,
  parseAndValidateDatasetBundle,
  resolvePrayerSequence,
  type DatasetLoadBundle,
} from './engine/datasetLoader.js';
import { MAZHAB_LIST, MAZHAB_PROFILES } from './engine/mazhabResolver.js';
import type { FiqhRule, MazhabId } from './types/domain.js';
import { ActiveRecallQuiz } from './components/ActiveRecallQuiz.js';
import { CitationDrawer } from './components/CitationDrawer.js';
import { MazhabMatrix } from './components/MazhabMatrix.js';
import { SolatFlow } from './components/SolatFlow.js';
import { TextSizeButton, TextSizePanel } from './components/TextSizeControl.js';

type ActiveTab = 'flow' | 'bookmarks' | 'more';
type MoreToolTab = 'recall' | 'matrix';

export interface AppProps {
  db?: KhushukDatabase;
  initialBundle?: DatasetLoadBundle;
}

export function App({ db = khushukDb, initialBundle }: AppProps) {
  const staticBundle = useMemo(
    () =>
      initialBundle ??
      parseAndValidateDatasetBundle({
        steps: rawSteps,
        recitations: rawRecitations,
        prayers: rawPrayers,
      }),
    [initialBundle]
  );

  const [bundle, setBundle] = useState<DatasetLoadBundle>(staticBundle);
  const [importError, setImportError] = useState<string | null>(null);
  const [activeTab, setActiveTab] = useState<ActiveTab>('flow');
  const [moreTool, setMoreTool] = useState<MoreToolTab>('recall');
  const [settings, setSettings] = useState<UserSettings>(DEFAULT_USER_SETTINGS);
  const [bookmarks, setBookmarks] = useState<BookmarkRecord[]>([]);
  const [retentionItems, setRetentionItems] = useState<RetentionItemRecord[]>([]);
  const [recentSessions, setRecentSessions] = useState<QuizSessionRecord[]>([]);
  const [drawerState, setDrawerState] = useState<{
    rule: FiqhRule | null;
    scope: 'posture' | 'recitation';
  }>({ rule: null, scope: 'posture' });
  const [textSizeOpen, setTextSizeOpen] = useState(false);
  const headerRef = useRef<HTMLElement | null>(null);
  const settingsTouchedRef = useRef(false);

  useEffect(() => {
    document.documentElement.dataset.textSize = settings.textSize;
    try {
      window.localStorage.setItem('khushuk_text_size', settings.textSize);
    } catch {
      // Ignore storage restrictions in private browsing or test sandboxes
    }
  }, [settings.textSize]);

  useEffect(() => {
    if (!textSizeOpen) return;

    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        setTextSizeOpen(false);
      }
    };
    const handlePointerDown = (event: MouseEvent | TouchEvent) => {
      if (
        headerRef.current &&
        event.target instanceof Node &&
        !headerRef.current.contains(event.target)
      ) {
        setTextSizeOpen(false);
      }
    };

    document.addEventListener('keydown', handleKeyDown);
    document.addEventListener('mousedown', handlePointerDown);
    document.addEventListener('touchstart', handlePointerDown);
    return () => {
      document.removeEventListener('keydown', handleKeyDown);
      document.removeEventListener('mousedown', handlePointerDown);
      document.removeEventListener('touchstart', handlePointerDown);
    };
  }, [textSizeOpen]);

  useEffect(() => {
    let mounted = true;
    async function hydrate() {
      try {
        const [loadedSettings, loadedBookmarks, loadedRetention, loadedSessions] =
          await Promise.all([
            loadUserSettings(db),
            listBookmarks(db),
            listRetentionItems(db),
            listRecentQuizSessions(10, db),
          ]);
        if (!mounted) return;
        if (!settingsTouchedRef.current) {
          setSettings(loadedSettings);
        }
        setBookmarks(loadedBookmarks);
        setRetentionItems(loadedRetention);
        setRecentSessions(loadedSessions);
      } catch {
        // Ignore database teardown errors when unmounted during async hydration
      }
    }
    void hydrate();
    return () => {
      mounted = false;
    };
  }, [db]);

  const updateSettings = useCallback(
    async (patch: Partial<UserSettings>) => {
      settingsTouchedRef.current = true;
      setSettings((prev) => ({ ...prev, ...patch }));
      try {
        const next = await saveUserSettings(patch, db);
        setSettings(next);
      } catch {
        // Keep optimistic UI state if persistence is interrupted during unmount
      }
    },
    [db]
  );

  const handleToggleLanguage = () => {
    const nextLang: AppLanguage = settings.language === 'bm' ? 'en' : 'bm';
    void updateSettings({ language: nextLang });
  };

  const handleToggleTransliteration = () => {
    void updateSettings({ showTransliteration: !settings.showTransliteration });
  };

  const handleChangeTextSize = (nextSize: TextSizePreset) => {
    void updateSettings({ textSize: nextSize });
  };

  const handleToggleBookmark = async (kind: 'step' | 'recitation', targetId: string) => {
    try {
      await toggleBookmark(kind, targetId, db);
      const updated = await listBookmarks(db);
      setBookmarks(updated);
    } catch {
      // Ignore interrupted writes on unmount
    }
  };

  const isBookmarked = useCallback(
    (kind: 'step' | 'recitation', targetId: string) =>
      bookmarks.some((b) => b.id === `${kind}:${targetId}`),
    [bookmarks]
  );

  const handleRecordRetention = async (record: RetentionItemRecord) => {
    try {
      await upsertRetentionItem(record, db);
      const updated = await listRetentionItems(db);
      setRetentionItems(updated);
    } catch {
      // Ignore interrupted writes on unmount
    }
  };

  const handleCompleteSession = async (session: Omit<QuizSessionRecord, 'id'>) => {
    try {
      await saveQuizSession(session, db);
      const updated = await listRecentQuizSessions(10, db);
      setRecentSessions(updated);
    } catch {
      // Ignore interrupted writes on unmount
    }
  };

  const handleLoadPreview = () => {
    setImportError(null);
    const preview = createStructuralPreviewDataset();
    setBundle(parseAndValidateDatasetBundle(preview, true));
  };

  const handleResetToStatic = () => {
    setImportError(null);
    setBundle(staticBundle);
  };

  const handleOpenBookmark = (kind: 'step' | 'recitation', targetId: string) => {
    const targetStepId =
      kind === 'step'
        ? targetId
        : bundle.dataset.steps.find((s) => s.recitationIds.includes(targetId))?.id;

    if (targetStepId) {
      for (const prayer of bundle.dataset.prayers) {
        const sequence = resolvePrayerSequence(bundle.dataset, prayer, settings.activeMazhab);
        const matchIdx = sequence.findIndex((entry) => entry.step.id === targetStepId);
        if (matchIdx !== -1) {
          void updateSettings({
            activePrayerId: prayer.id,
            activeStepIndex: matchIdx,
          });
          setActiveTab('flow');
          return;
        }
      }
    }
    setActiveTab('flow');
  };

  const handleImportJsonBundle = async (event: React.ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    if (!file) return;
    try {
      const text = await file.text();
      const parsed = JSON.parse(text) as {
        steps?: unknown;
        recitations?: unknown;
        prayers?: unknown;
      };
      const validated = parseAndValidateDatasetBundle(
        {
          steps: parsed.steps ?? [],
          recitations: parsed.recitations ?? [],
          prayers: parsed.prayers ?? [],
        },
        false
      );
      if (!validated.validation.valid) {
        setImportError(
          validated.validation.errors
            .slice(0, 3)
            .map((e) => `${e.path}: ${e.message}`)
            .join(' | ')
        );
        return;
      }
      setImportError(null);
      setBundle(validated);
    } catch (err) {
      setImportError(err instanceof Error ? err.message : 'Invalid JSON file');
    }
  };

  const lang = settings.language;

  return (
    <div className="min-h-[100dvh] bg-khushuk-surface text-slate-900">
      {/* Sticky Top App Bar (Compact on Phone, Full on Desktop) */}
      <header
        ref={headerRef}
        className="sticky top-0 z-30 border-b border-slate-200 bg-white/95 pt-safe backdrop-blur-md"
      >
        <div className="relative mx-auto flex max-w-5xl flex-col gap-2 px-3 py-2.5 sm:flex-row sm:flex-wrap sm:items-center sm:justify-between sm:gap-3 sm:px-4 sm:py-3">
          <div className="flex items-center justify-between gap-2">
            <div className="flex min-w-0 items-center gap-2.5">
              <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-xl bg-teal-700 text-white shadow-sm sm:h-9 sm:w-9">
                <BookOpenCheck className="h-4 w-4 sm:h-5 sm:w-5" />
              </div>
              <div className="min-w-0">
                <div className="flex items-center gap-1.5 sm:gap-2">
                  <h1 className="text-base font-extrabold tracking-tight text-slate-900">
                    Khushuk
                  </h1>
                  <span className="rounded-full bg-teal-50 px-2 py-0.5 text-[0.6875rem] font-semibold text-teal-800 ring-1 ring-teal-200">
                    {MAZHAB_PROFILES[settings.activeMazhab].shortLabel}
                  </span>
                </div>
                <p className="truncate text-[0.6875rem] text-slate-500">
                  {lang === 'bm'
                    ? 'Panduan Solat & Maksud Baris demi Baris • Latihan Pra-Solat'
                    : 'Solat Walkthrough & Line-by-Line Meaning • Pre-Prayer Guide'}
                </p>
              </div>
            </div>
          </div>

          <div className="flex items-center gap-1.5 overflow-x-auto no-scrollbar sm:flex-wrap sm:gap-2">
            {/* Global Mazhab Switcher (Phase 4) */}
            <label className="inline-flex min-h-[36px] shrink-0 items-center gap-1.5 rounded-xl border border-teal-200 bg-teal-50/70 px-2.5 py-1 text-xs font-bold text-teal-900">
              <Scale className="h-3.5 w-3.5 text-teal-700" aria-hidden="true" />
              <select
                aria-label={lang === 'bm' ? 'Pilih Mazhab' : 'Select Mazhab'}
                value={settings.activeMazhab}
                onChange={(e) =>
                  void updateSettings({
                    activeMazhab: e.target.value as MazhabId,
                    activeStepIndex: 0,
                  })
                }
                className="bg-transparent text-xs font-bold text-teal-900 focus:outline-none"
              >
                {MAZHAB_LIST.map((m) => (
                  <option key={m} value={m}>
                    {MAZHAB_PROFILES[m].shortLabel}
                  </option>
                ))}
              </select>
            </label>
            {/* Persistent BM / EN Language Toggle (shows target language to switch to) */}
            <button
              type="button"
              onClick={handleToggleLanguage}
              className="inline-flex min-h-[36px] shrink-0 items-center gap-1.5 rounded-xl border border-slate-200 bg-slate-50 px-3 py-1.5 text-xs font-bold text-slate-700 active:scale-[0.98] hover:bg-slate-100"
              aria-label="Toggle language BM or EN"
              title={
                lang === 'bm'
                  ? 'Tukar ke Bahasa Inggeris (EN)'
                  : 'Switch to Bahasa Melayu (BM)'
              }
            >
              <Languages className="h-3.5 w-3.5 text-teal-700" />
              <span>{lang === 'en' ? 'BM' : 'EN'}</span>
            </button>

            {/* Opt-In Rumi Transliteration Toggle (OFF by default per PRD FR-3) */}
            <button
              type="button"
              onClick={handleToggleTransliteration}
              aria-pressed={settings.showTransliteration}
              className={`inline-flex min-h-[36px] shrink-0 items-center gap-1.5 rounded-xl border px-3 py-1.5 text-xs font-semibold transition active:scale-[0.98] ${
                settings.showTransliteration
                  ? 'border-amber-300 bg-amber-50 text-amber-900'
                  : 'border-slate-200 bg-white text-slate-600 hover:bg-slate-50'
              }`}
            >
              <span>
                {lang === 'bm' ? 'Rumi:' : 'Rumi:'}{' '}
                {settings.showTransliteration ? 'ON' : 'OFF'}
              </span>
            </button>

            {/* Persistent Text Size Adjustment Control (visible on every page) */}
            <TextSizeButton
              value={settings.textSize}
              language={lang}
              isOpen={textSizeOpen}
              onToggleOpen={() => setTextSizeOpen((prev) => !prev)}
            />
          </div>

          {textSizeOpen && (
            <TextSizePanel
              value={settings.textSize}
              language={lang}
              onChange={handleChangeTextSize}
              onClose={() => setTextSizeOpen(false)}
            />
          )}
        </div>
      </header>

      {/* Responsive Navigation: Focused 3-Tab Bar (Solat Walkthrough First, Secondary Tools in More) */}
      <nav
        className="fixed inset-x-0 bottom-0 z-40 border-t border-slate-200/90 bg-white/95 px-2 pt-1.5 pb-[calc(0.45rem+env(safe-area-inset-bottom))] shadow-[0_-4px_20px_-6px_rgba(15,23,42,0.12)] backdrop-blur-md md:static md:inset-auto md:z-auto md:border-b md:border-t-0 md:bg-white md:px-0 md:py-2 md:shadow-none"
        aria-label="Main navigation"
      >
        <div className="mx-auto grid max-w-5xl grid-cols-3 gap-1 md:flex md:items-center md:gap-1.5 md:px-4">
          <button
            type="button"
            onClick={() => setActiveTab('flow')}
            aria-current={activeTab === 'flow' ? 'page' : undefined}
            className={`flex min-h-[50px] flex-col items-center justify-center gap-0.5 rounded-xl px-1 py-1.5 text-[0.625rem] font-bold leading-tight transition active:scale-[0.97] md:min-h-0 md:flex-row md:gap-1.5 md:px-3.5 md:py-2 md:text-xs ${
              activeTab === 'flow'
                ? 'bg-teal-700 text-white shadow-sm'
                : 'text-slate-600 hover:bg-slate-100 hover:text-slate-900'
            }`}
          >
            <Compass className="h-4 w-4 shrink-0" />
            <span className="max-w-full truncate">
              {lang === 'bm' ? 'Aliran Solat' : 'Solat Walkthrough'}
            </span>
          </button>
          <button
            type="button"
            onClick={() => setActiveTab('bookmarks')}
            aria-current={activeTab === 'bookmarks' ? 'page' : undefined}
            className={`flex min-h-[50px] flex-col items-center justify-center gap-0.5 rounded-xl px-1 py-1.5 text-[0.625rem] font-bold leading-tight transition active:scale-[0.97] md:min-h-0 md:flex-row md:gap-1.5 md:px-3.5 md:py-2 md:text-xs ${
              activeTab === 'bookmarks'
                ? 'bg-teal-700 text-white shadow-sm'
                : 'text-slate-600 hover:bg-slate-100 hover:text-slate-900'
            }`}
          >
            <Bookmark className="h-4 w-4 shrink-0" />
            <span className="max-w-full truncate">
              {lang === 'bm' ? 'Tanda Buku' : 'Bookmarks'} ({bookmarks.length})
            </span>
          </button>
          <button
            type="button"
            onClick={() => setActiveTab('more')}
            aria-current={activeTab === 'more' ? 'page' : undefined}
            className={`flex min-h-[50px] flex-col items-center justify-center gap-0.5 rounded-xl px-1 py-1.5 text-[0.625rem] font-bold leading-tight transition active:scale-[0.97] md:min-h-0 md:flex-row md:gap-1.5 md:px-3.5 md:py-2 md:text-xs ${
              activeTab === 'more'
                ? 'bg-teal-700 text-white shadow-sm'
                : 'text-slate-600 hover:bg-slate-100 hover:text-slate-900'
            }`}
          >
            <LayoutGrid className="h-4 w-4 shrink-0" />
            <span className="max-w-full truncate">
              {lang === 'bm' ? 'Lagi' : 'More'}
            </span>
          </button>
        </div>
      </nav>

      <main className="mx-auto max-w-5xl space-y-4 px-3 py-4 pb-nav-safe sm:space-y-5 sm:px-4 sm:py-6 md:pb-8">
        {/* Governance & Curated Dataset Banner */}
        {(bundle.isEmpty || bundle.isPreviewMode) && (
          <section className="rounded-2xl border border-amber-200 bg-amber-50/80 p-3.5 sm:p-4">
            <div className="flex flex-col gap-3 sm:flex-row sm:flex-wrap sm:items-start sm:justify-between">
              <div className="flex items-start gap-2.5">
                <ShieldCheck className="mt-0.5 h-5 w-5 shrink-0 text-amber-700" />
                <div className="text-xs leading-relaxed text-amber-950">
                  <p className="font-bold">
                    {bundle.isPreviewMode
                      ? lang === 'bm'
                        ? 'Mod Pratonton Struktur Aktif (Set Data Draf Bercitasi)'
                        : 'Structural Preview Mode Active (Cited Draft Dataset)'
                      : lang === 'bm'
                        ? 'Menunggu Set Data Terkawal dalam src/data/'
                        : 'Awaiting Cited Datasets in src/data/'}
                  </p>
                  <p className="mt-0.5 text-amber-900">
                    {lang === 'bm'
                      ? 'Setiap kandungan agama dalam src/data/ mesti diambil daripada sumber yang dirujuk, direkodkan dalam sourceCitation, dan disemak oleh asatizah sebelum berstatus disahkan. Anda boleh memuatkan pratonton struktur bukan-agama atau mengimport fail JSON tempatan untuk semakan.'
                      : 'Every religious record in src/data/ must come from a cited source, carry a non-empty sourceCitation, and remain a draft until asatizah sign-off. You may load the non-religious structural preview or import a local JSON bundle for inspection.'}
                  </p>
                  {importError && (
                    <p className="mt-1 font-semibold text-red-700">
                      {lang === 'bm' ? 'Ralat import:' : 'Import error:'} {importError}
                    </p>
                  )}
                </div>
              </div>

              <div className="flex flex-wrap items-center gap-2">
                {!bundle.isPreviewMode ? (
                  <button
                    type="button"
                    onClick={handleLoadPreview}
                    className="inline-flex min-h-[42px] flex-1 items-center justify-center gap-1.5 rounded-xl bg-teal-700 px-3.5 py-2 text-xs font-bold text-white active:scale-[0.98] hover:bg-teal-800 sm:flex-none"
                  >
                    <Eye className="h-3.5 w-3.5" />
                    <span>
                      {lang === 'bm' ? 'Muat Pratonton Struktur' : 'Load Structural Preview'}
                    </span>
                  </button>
                ) : (
                  <button
                    type="button"
                    onClick={handleResetToStatic}
                    className="min-h-[42px] flex-1 rounded-xl border border-amber-300 bg-white px-3 py-2 text-xs font-semibold text-amber-900 active:scale-[0.98] hover:bg-amber-100 sm:flex-none"
                  >
                    {lang === 'bm' ? 'Keluar Pratonton' : 'Exit Preview'}
                  </button>
                )}

                <label className="inline-flex min-h-[42px] flex-1 cursor-pointer items-center justify-center gap-1.5 rounded-xl border border-slate-300 bg-white px-3 py-2 text-xs font-semibold text-slate-700 active:scale-[0.98] hover:bg-slate-50 sm:flex-none">
                  <Upload className="h-3.5 w-3.5" />
                  <span>{lang === 'bm' ? 'Import JSON' : 'Import JSON'}</span>
                  <input
                    type="file"
                    accept="application/json"
                    onChange={(e) => void handleImportJsonBundle(e)}
                    className="sr-only"
                  />
                </label>
              </div>
            </div>
          </section>
        )}

        {/* Tab 1 (Primary Home): Step-by-Step Solat Walkthrough & Line-by-Line Meaning */}
        {activeTab === 'flow' && (
          <SolatFlow
            dataset={bundle.dataset}
            language={lang}
            activeMazhab={settings.activeMazhab}
            showTransliteration={settings.showTransliteration}
            activePrayerId={settings.activePrayerId}
            activeStepIndex={settings.activeStepIndex}
            onSelectPrayer={(prayerId) => void updateSettings({ activePrayerId: prayerId })}
            onSelectStepIndex={(idx) => void updateSettings({ activeStepIndex: idx })}
            isBookmarked={isBookmarked}
            onToggleBookmark={(kind, id) => void handleToggleBookmark(kind, id)}
            onInspectRule={(rule, scope) => setDrawerState({ rule, scope })}
          />
        )}

        {/* Tab 2: Bookmarks */}
        {activeTab === 'bookmarks' && (
          <section className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm sm:p-6">
            <h2 className="text-lg font-bold text-slate-900">
              {lang === 'bm' ? 'Tanda Buku Disimpan' : 'Saved Bookmarks'}
            </h2>
            {bookmarks.length === 0 ? (
              <p className="mt-2 text-sm text-slate-600">
                {lang === 'bm'
                  ? 'Tiada tanda buku lagi. Tekan ikon tanda buku pada mana-mana langkah atau bacaan.'
                  : 'No bookmarks yet. Tap the bookmark icon on any step or recitation.'}
              </p>
            ) : (
              <ul className="mt-4 divide-y divide-slate-100">
                {bookmarks.map((bm) => {
                  const matchedStep =
                    bm.kind === 'step'
                      ? bundle.dataset.steps.find((s) => s.id === bm.targetId)
                      : undefined;
                  const matchedRec =
                    bm.kind === 'recitation'
                      ? bundle.dataset.recitations.find((r) => r.id === bm.targetId)
                      : undefined;
                  const title = matchedStep
                    ? lang === 'bm'
                      ? matchedStep.nameBM
                      : matchedStep.nameEN
                    : matchedRec
                      ? lang === 'bm'
                        ? matchedRec.titleBM
                        : matchedRec.titleEN
                      : bm.targetId;

                  return (
                    <li
                      key={bm.id}
                      className="flex items-center justify-between gap-2 py-3 text-sm"
                    >
                      <button
                        type="button"
                        onClick={() => handleOpenBookmark(bm.kind, bm.targetId)}
                        className="flex min-h-[44px] min-w-0 flex-1 items-center gap-2 rounded-xl px-2 py-1 text-left transition hover:bg-slate-50"
                      >
                        <span className="shrink-0 rounded bg-slate-100 px-2 py-0.5 text-[0.6875rem] font-semibold uppercase text-slate-600">
                          {bm.kind}
                        </span>
                        <span className="truncate font-semibold text-slate-900">{title}</span>
                        <ArrowRight className="ms-auto h-4 w-4 shrink-0 text-teal-700" aria-hidden="true" />
                      </button>
                      <button
                        type="button"
                        onClick={() => void handleToggleBookmark(bm.kind, bm.targetId)}
                        className="min-h-[40px] shrink-0 rounded-lg px-2.5 text-xs font-semibold text-red-600 hover:bg-red-50"
                      >
                        {lang === 'bm' ? 'Buang' : 'Remove'}
                      </button>
                    </li>
                  );
                })}
              </ul>
            )}
          </section>
        )}

        {/* Tab 3 (Secondary Tools in the Back): Active Recall & Mazhab Matrix */}
        {activeTab === 'more' && (
          <div className="space-y-4 sm:space-y-5" data-testid="more-tools-panel">
            <section className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-slate-200 bg-white p-3.5 shadow-sm sm:p-4">
              <div>
                <h2 className="text-sm font-bold text-slate-900">
                  {lang === 'bm' ? 'Alat Tambahan' : 'Additional Study Tools'}
                </h2>
                <p className="text-xs text-slate-500">
                  {lang === 'bm'
                    ? 'Latihan ingatan & perbandingan mazhab sebagai sokongan kepada Aliran Solat.'
                    : 'Optional active recall & mazhab comparison supporting the Solat Walkthrough.'}
                </p>
              </div>
              <div
                className="inline-flex rounded-xl bg-slate-100 p-1 text-xs font-bold"
                role="tablist"
                aria-label={lang === 'bm' ? 'Pilih alat tambahan' : 'Choose additional tool'}
              >
                <button
                  type="button"
                  role="tab"
                  aria-selected={moreTool === 'recall'}
                  onClick={() => setMoreTool('recall')}
                  className={`inline-flex min-h-[36px] items-center gap-1.5 rounded-lg px-3 py-1.5 transition ${
                    moreTool === 'recall'
                      ? 'bg-white text-teal-800 shadow-sm'
                      : 'text-slate-600 hover:text-slate-900'
                  }`}
                >
                  <Brain className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>{lang === 'bm' ? 'Kuiz 2 Minit' : '2-Min Active Recall'}</span>
                </button>
                <button
                  type="button"
                  role="tab"
                  aria-selected={moreTool === 'matrix'}
                  onClick={() => setMoreTool('matrix')}
                  className={`inline-flex min-h-[36px] items-center gap-1.5 rounded-lg px-3 py-1.5 transition ${
                    moreTool === 'matrix'
                      ? 'bg-white text-teal-800 shadow-sm'
                      : 'text-slate-600 hover:text-slate-900'
                  }`}
                >
                  <Scale className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>{lang === 'bm' ? 'Matriks Mazhab' : 'Mazhab Matrix'}</span>
                </button>
              </div>
            </section>

            {moreTool === 'recall' ? (
              <ActiveRecallQuiz
                dataset={bundle.dataset}
                language={lang}
                activeMazhab={settings.activeMazhab}
                retentionItems={retentionItems}
                recentSessions={recentSessions}
                onRecordRetention={handleRecordRetention}
                onCompleteSession={handleCompleteSession}
              />
            ) : (
              <MazhabMatrix
                dataset={bundle.dataset}
                activeMazhab={settings.activeMazhab}
                language={lang}
                onSelectMazhab={(m) =>
                  void updateSettings({ activeMazhab: m, activeStepIndex: 0 })
                }
                onInspectRule={(rule, scope) => setDrawerState({ rule, scope })}
              />
            )}
          </div>
        )}
      </main>

      {/* Bottom-Sheet Citation Drawer (PRD FR-2) */}
      <CitationDrawer
        rule={drawerState.rule}
        scope={drawerState.scope}
        language={lang}
        onClose={() => setDrawerState((prev) => ({ ...prev, rule: null }))}
      />
    </div>
  );
}
