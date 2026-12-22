import { useCallback, useEffect, useMemo, useState } from 'react';
import {
  BookOpenCheck,
  Bookmark,
  Brain,
  Compass,
  Eye,
  Languages,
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
  type UserSettings,
} from './db/khushukDb.js';
import {
  createStructuralPreviewDataset,
  parseAndValidateDatasetBundle,
  type DatasetLoadBundle,
} from './engine/datasetLoader.js';
import { MAZHAB_LIST, MAZHAB_PROFILES } from './engine/mazhabResolver.js';
import type { FiqhRule, MazhabId } from './types/domain.js';
import { ActiveRecallQuiz } from './components/ActiveRecallQuiz.js';
import { CitationDrawer } from './components/CitationDrawer.js';
import { MazhabMatrix } from './components/MazhabMatrix.js';
import { SolatFlow } from './components/SolatFlow.js';

type ActiveTab = 'recall' | 'flow' | 'matrix' | 'bookmarks';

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
  const [activeTab, setActiveTab] = useState<ActiveTab>('recall');
  const [settings, setSettings] = useState<UserSettings>(DEFAULT_USER_SETTINGS);
  const [bookmarks, setBookmarks] = useState<BookmarkRecord[]>([]);
  const [retentionItems, setRetentionItems] = useState<RetentionItemRecord[]>([]);
  const [recentSessions, setRecentSessions] = useState<QuizSessionRecord[]>([]);
  const [drawerState, setDrawerState] = useState<{
    rule: FiqhRule | null;
    scope: 'posture' | 'recitation';
  }>({ rule: null, scope: 'posture' });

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
        setSettings(loadedSettings);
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
    <div className="min-h-screen bg-khushuk-surface text-slate-900">
      {/* Sticky Header */}
      <header className="sticky top-0 z-30 border-b border-slate-200 bg-white/95 backdrop-blur">
        <div className="mx-auto flex max-w-5xl flex-wrap items-center justify-between gap-3 px-4 py-3">
          <div className="flex items-center gap-2.5">
            <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-teal-700 text-white shadow-sm">
              <BookOpenCheck className="h-5 w-5" />
            </div>
            <div>
              <div className="flex items-center gap-2">
                <h1 className="text-base font-extrabold tracking-tight text-slate-900">
                  Khushuk
                </h1>
                <span className="rounded-full bg-teal-50 px-2 py-0.5 text-[11px] font-semibold text-teal-800 ring-1 ring-teal-200">
                  {MAZHAB_PROFILES[settings.activeMazhab].shortLabel}
                </span>
              </div>
              <p className="text-[11px] text-slate-500">
                {lang === 'bm'
                  ? 'Latihan Pra-Solat Luar Talian • Bukan untuk dilihat semasa solat'
                  : 'Offline Pre-Prayer Trainer • Never for live in-prayer viewing'}
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            {/* Global Mazhab Switcher (Phase 4) */}
            <label className="inline-flex items-center gap-1.5 rounded-xl border border-teal-200 bg-teal-50/70 px-2.5 py-1 text-xs font-bold text-teal-900">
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
            {/* Persistent BM / EN Language Toggle */}
            <button
              type="button"
              onClick={handleToggleLanguage}
              className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-slate-50 px-3 py-1.5 text-xs font-bold text-slate-700 hover:bg-slate-100"
              aria-label="Toggle language BM or EN"
            >
              <Languages className="h-3.5 w-3.5 text-teal-700" />
              <span>{lang === 'bm' ? 'BM' : 'EN'}</span>
            </button>

            {/* Opt-In Rumi Transliteration Toggle (OFF by default per PRD FR-3) */}
            <button
              type="button"
              onClick={handleToggleTransliteration}
              aria-pressed={settings.showTransliteration}
              className={`inline-flex items-center gap-1.5 rounded-xl border px-3 py-1.5 text-xs font-semibold transition ${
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
          </div>
        </div>

        {/* Navigation Tabs */}
        <nav className="mx-auto flex max-w-5xl gap-1 px-4 pb-2" aria-label="Main navigation">
          <button
            type="button"
            onClick={() => setActiveTab('recall')}
            className={`inline-flex items-center gap-1.5 rounded-xl px-3.5 py-2 text-xs font-bold transition ${
              activeTab === 'recall'
                ? 'bg-teal-700 text-white'
                : 'text-slate-600 hover:bg-slate-100 hover:text-slate-900'
            }`}
          >
            <Brain className="h-4 w-4" />
            <span>{lang === 'bm' ? 'Kuiz 2 Minit' : '2-Min Active Recall'}</span>
          </button>
          <button
            type="button"
            onClick={() => setActiveTab('flow')}
            className={`inline-flex items-center gap-1.5 rounded-xl px-3.5 py-2 text-xs font-bold transition ${
              activeTab === 'flow'
                ? 'bg-teal-700 text-white'
                : 'text-slate-600 hover:bg-slate-100 hover:text-slate-900'
            }`}
          >
            <Compass className="h-4 w-4" />
            <span>{lang === 'bm' ? 'Aliran Solat' : 'Solat Walkthrough'}</span>
          </button>
          <button
            type="button"
            onClick={() => setActiveTab('matrix')}
            className={`inline-flex items-center gap-1.5 rounded-xl px-3.5 py-2 text-xs font-bold transition ${
              activeTab === 'matrix'
                ? 'bg-teal-700 text-white'
                : 'text-slate-600 hover:bg-slate-100 hover:text-slate-900'
            }`}
          >
            <Scale className="h-4 w-4" />
            <span>{lang === 'bm' ? 'Matriks Mazhab' : 'Mazhab Matrix'}</span>
          </button>
          <button
            type="button"
            onClick={() => setActiveTab('bookmarks')}
            className={`inline-flex items-center gap-1.5 rounded-xl px-3.5 py-2 text-xs font-bold transition ${
              activeTab === 'bookmarks'
                ? 'bg-teal-700 text-white'
                : 'text-slate-600 hover:bg-slate-100 hover:text-slate-900'
            }`}
          >
            <Bookmark className="h-4 w-4" />
            <span>
              {lang === 'bm' ? 'Tanda Buku' : 'Bookmarks'} ({bookmarks.length})
            </span>
          </button>
        </nav>
      </header>

      <main className="mx-auto max-w-5xl space-y-5 px-4 py-6">
        {/* Governance & Curated Dataset Banner */}
        {(bundle.isEmpty || bundle.isPreviewMode) && (
          <section className="rounded-2xl border border-amber-200 bg-amber-50/80 p-4">
            <div className="flex flex-wrap items-start justify-between gap-3">
              <div className="flex items-start gap-2.5">
                <ShieldCheck className="mt-0.5 h-5 w-5 shrink-0 text-amber-700" />
                <div className="text-xs leading-relaxed text-amber-950">
                  <p className="font-bold">
                    {bundle.isPreviewMode
                      ? lang === 'bm'
                        ? 'Mod Pratonton Struktur Aktif (Tiada Kandungan Agama Dijana AI)'
                        : 'Structural Preview Mode Active (Zero AI-Generated Religious Content)'
                      : lang === 'bm'
                        ? 'Menunggu Set Data Terkawal dalam src/data/'
                        : 'Awaiting Manually Curated Datasets in src/data/'}
                  </p>
                  <p className="mt-0.5 text-amber-900">
                    {lang === 'bm'
                      ? 'Selaras dengan Dasar Integriti Teologi Khushuk, fail JSON dalam src/data/ mesti dikurasi secara manual dan disahkan asatizah. Anda boleh memuatkan pratonton struktur bukan-agama atau mengimport fail JSON tempatan untuk semakan.'
                      : 'Per the Khushuk Zero AI-Generated Religious Content Policy, src/data/*.json must be manually curated and scholar-verified. You may load the non-religious structural preview or import a local JSON bundle for inspection.'}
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
                    className="inline-flex items-center gap-1.5 rounded-xl bg-teal-700 px-3.5 py-2 text-xs font-bold text-white hover:bg-teal-800"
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
                    className="rounded-xl border border-amber-300 bg-white px-3 py-2 text-xs font-semibold text-amber-900 hover:bg-amber-100"
                  >
                    {lang === 'bm' ? 'Keluar Pratonton' : 'Exit Preview'}
                  </button>
                )}

                <label className="inline-flex cursor-pointer items-center gap-1.5 rounded-xl border border-slate-300 bg-white px-3 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50">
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

        {/* Tab 1: Primary Landing Viewport — Elevated 2-Min Active Recall */}
        {activeTab === 'recall' && (
          <div className="space-y-5">
            <ActiveRecallQuiz
              dataset={bundle.dataset}
              language={lang}
              activeMazhab={settings.activeMazhab}
              retentionItems={retentionItems}
              recentSessions={recentSessions}
              onRecordRetention={handleRecordRetention}
              onCompleteSession={handleCompleteSession}
            />

            {!bundle.isEmpty && (
              <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-slate-200 bg-white p-4 shadow-sm">
                <div>
                  <p className="text-sm font-bold text-slate-900">
                    {lang === 'bm'
                      ? 'Ingin semak langkah solat, diagram 2D & pecah kata?'
                      : 'Ready to inspect posture diagrams & word-by-word meanings?'}
                  </p>
                  <p className="text-xs text-slate-600">
                    {lang === 'bm'
                      ? 'Terokai panduan langkah demi langkah lengkap dengan lencana fiqh dan rujukan kitab.'
                      : 'Open the step-by-step walkthrough with dual-scope fiqh badges and citations.'}
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => setActiveTab('flow')}
                  className="inline-flex items-center gap-1.5 rounded-xl bg-teal-700 px-4 py-2 text-xs font-bold text-white hover:bg-teal-800"
                >
                  <Compass className="h-4 w-4" />
                  <span>{lang === 'bm' ? 'Buka Aliran Solat' : 'Open Solat Flow'}</span>
                </button>
              </div>
            )}
          </div>
        )}

        {/* Tab 2: Step-by-Step Solat Flow (Fardhu & Sunnah + Dynamic Mazhab Rewrites) */}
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

        {/* Tab 3: Multi-Mazhab Jurisprudential Matrix (Phase 4) */}
        {activeTab === 'matrix' && (
          <MazhabMatrix
            dataset={bundle.dataset}
            activeMazhab={settings.activeMazhab}
            language={lang}
            onSelectMazhab={(m) => void updateSettings({ activeMazhab: m, activeStepIndex: 0 })}
            onInspectRule={(rule, scope) => setDrawerState({ rule, scope })}
          />
        )}

        {/* Tab 3: Bookmarks */}
        {activeTab === 'bookmarks' && (
          <section className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm">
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
                      className="flex items-center justify-between gap-3 py-3 text-sm"
                    >
                      <div>
                        <span className="me-2 rounded bg-slate-100 px-2 py-0.5 text-[11px] font-semibold uppercase text-slate-600">
                          {bm.kind}
                        </span>
                        <span className="font-semibold text-slate-900">{title}</span>
                      </div>
                      <button
                        type="button"
                        onClick={() => void handleToggleBookmark(bm.kind, bm.targetId)}
                        className="text-xs font-semibold text-red-600 hover:underline"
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
