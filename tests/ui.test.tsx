import { afterEach, describe, expect, it, vi } from 'vitest';
import { cleanup, render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';

vi.mock('@react-three/fiber', () => ({
  Canvas: ({ children }: { children?: unknown }) => (
    <div data-testid="r3f-canvas">{children as never}</div>
  ),
  useFrame: () => {},
}));

vi.mock('@react-three/drei', () => ({
  ContactShadows: () => null,
  OrbitControls: () => null,
}));
import { App } from '../src/App.js';
import { createKhushukDb, type KhushukDatabase } from '../src/db/khushukDb.js';
import {
  createStructuralPreviewDataset,
  parseAndValidateDatasetBundle,
} from '../src/engine/datasetLoader.js';

const openDbs: KhushukDatabase[] = [];

function makeTestDb() {
  const db = createKhushukDb(`ui_test_${Date.now()}_${Math.random()}`);
  openDbs.push(db);
  return db;
}

afterEach(async () => {
  cleanup();
  while (openDbs.length > 0) {
    const db = openDbs.pop()!;
    await db.delete();
  }
});

describe('Phase 2 MVP Web App UI', () => {
  it('renders empty state governance notice and loads structural preview on click', async () => {
    const user = userEvent.setup();
    const db = makeTestDb();
    const emptyBundle = parseAndValidateDatasetBundle({
      steps: [],
      recitations: [],
      prayers: [],
    });

    render(<App db={db} initialBundle={emptyBundle} />);

    expect(screen.getByText(/Menunggu Set Data Terkawal/i)).toBeInTheDocument();
    expect(screen.getByText(/Rumi:\s*OFF/i)).toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: /Muat Pratonton Struktur/i }));
    expect(screen.getByText(/Mod Pratonton Struktur Aktif/i)).toBeInTheDocument();
  });

  it('navigates Solat Flow, opens Fiqh Citation Drawer, toggles Rumi disclaimer, inspects words, and switches 2D SVG views', async () => {
    const user = userEvent.setup();
    const db = makeTestDb();
    const previewBundle = parseAndValidateDatasetBundle(createStructuralPreviewDataset(), true);

    render(<App db={db} initialBundle={previewBundle} />);

    // App opens directly on Solat Walkthrough; switch to English
    await user.click(screen.getByRole('button', { name: /Toggle language/i }));
    const flowTab = await screen.findByRole('button', { name: /Solat Walkthrough/i });
    expect(flowTab).toHaveAttribute('aria-current', 'page');

    // Line-by-Line reading mode is active by default and can switch to Word-by-Word
    expect(screen.getByTestId('line-by-line-reader')).toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: /Word by Word/i }));
    expect(screen.getByTestId('word-by-word-grid')).toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: /Line by Line/i }));
    expect(screen.getByTestId('line-by-line-reader')).toBeInTheDocument();

    // Verify RTL Arabic container exists
    const arabicStep = screen.getByText('[قيام]');
    expect(arabicStep).toHaveAttribute('dir', 'rtl');
    expect(arabicStep).toHaveAttribute('lang', 'ar');

    // Click Posture Fiqh badge to open Citation Drawer
    const postureBadge = screen.getByRole('button', { name: /Step: Rukun Fi'li/i });
    await user.click(postureBadge);

    const dialog = screen.getByRole('dialog', { name: /Fiqh Citation Drawer/i });
    expect(within(dialog).getByText(/Primary Textual Citation/i)).toBeInTheDocument();

    // Close drawer
    await user.click(within(dialog).getByRole('button', { name: /Close citation drawer/i }));
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();

    // Opt-in Rumi transliteration displays explicit theological disclaimer
    expect(screen.queryByText(/makhraj/i)).not.toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: /Rumi: OFF/i }));
    expect(await screen.findByText(/cannot accurately represent Arabic makhraj/i)).toBeInTheDocument();

    // Tap a word chip to inspect contextual meaning
    await user.click(screen.getByRole('button', { name: /\[كلمة ٢\]/i }));
    expect(screen.getByText('[Contextual meaning of the second preview token]')).toBeInTheDocument();

    // Toggle 2D SVG Posture view between Side and Front
    await user.click(screen.getByRole('button', { name: /^Front$/i }));
    expect(screen.getByText(/Hand Placement \(Qabd\)/i)).toBeInTheDocument();

    // Advance to next step (Ruku') and verify mandatory Tuma'ninah callout
    await user.click(screen.getByRole('button', { name: /Next Step/i }));
    expect(await screen.findByText(/Mandatory Criteria — Tuma'ninah/i)).toBeInTheDocument();

    // Bookmark step and check Bookmarks tab
    await user.click(screen.getByRole('button', { name: /Bookmark step/i }));
    await user.click(await screen.findByRole('button', { name: /Bookmarks \(1\)/i }));
    expect(screen.getByText(/\[Preview\] Bowing Posture \(Ruku'\)/i)).toBeInTheDocument();
  });

  it('runs a 2-Minute Active Recall Quiz session and records local progress', async () => {
    const user = userEvent.setup();
    const db = makeTestDb();
    const previewBundle = parseAndValidateDatasetBundle(createStructuralPreviewDataset(), true);

    render(<App db={db} initialBundle={previewBundle} />);

    // Navigate to More -> Active Recall Quiz (moved to secondary tools)
    await user.click(screen.getByRole('button', { name: /^Lagi$/i }));
    expect(screen.getByTestId('more-tools-panel')).toBeInTheDocument();

    // Launch Module C (Fiqh Sorting)
    await user.click(screen.getByRole('button', { name: /Modul C: Pengelasan Fiqh/i }));
    expect(screen.getByText(/Soalan 1 \//i)).toBeInTheDocument();

    // Answer the first question and verify the fixed bottom Next Question dock appears
    await user.click(screen.getByRole('button', { name: /Rukun \/ Wajib/i }));
    const nextDock = await screen.findByTestId('quiz-next-dock');
    expect(nextDock).toHaveClass('fixed');
    const nextBtn = within(nextDock).getByRole('button', { name: /Soalan Seterusnya/i });
    await user.click(nextBtn);
    expect(await screen.findByText(/Soalan 2 \//i)).toBeInTheDocument();
  });

  it('lazy-loads the Phase 3 3D Posture Engine with gender toggles and 7 Sujud markers', async () => {
    const user = userEvent.setup();
    const db = makeTestDb();
    const previewBundle = parseAndValidateDatasetBundle(createStructuralPreviewDataset(), true);

    render(<App db={db} initialBundle={previewBundle} />);

    // App starts directly on Solat Walkthrough; advance to Sujud (step index 2)
    await user.click(screen.getByRole('button', { name: /Seterusnya/i }));
    await user.click(screen.getByRole('button', { name: /Seterusnya/i }));

    // Switch Visual Mode from 2D SVG to lazy-loaded 3D Engine
    await user.click(screen.getByRole('button', { name: /3D Engine/i }));

    expect(
      await screen.findByText(/Enjin Postur 3D \(Manekin Tanpa Wajah\)/i, {}, { timeout: 10000 })
    ).toBeInTheDocument();
    expect(screen.getByText(/7 Titik Sentuhan Sujud/i)).toBeInTheDocument();

    // Toggle gender posture to Female and verify Syafi'i kinematic note updates
    await user.click(screen.getByRole('button', { name: /^Wanita$/i }));
    expect(screen.getByText(/Wanita \(Mazhab Syafi'i\)/i)).toBeInTheDocument();

    // Select Sujud grounding point #7
    await user.click(screen.getByRole('button', { name: '#7' }));
    expect(screen.getByText(/Titik 7: Perut Jari Kaki Kiri/i)).toBeInTheDocument();
  });

  it('supports Phase 4 Global Mazhab Switcher, dynamic Qunut rewrite, Sunnah module, and Mazhab Matrix', async () => {
    const user = userEvent.setup();
    const db = makeTestDb();
    const previewBundle = parseAndValidateDatasetBundle(createStructuralPreviewDataset(), true);

    render(<App db={db} initialBundle={previewBundle} />);

    // App starts directly on Solat Flow: under Syafi'i, preview Fardhu has 8 steps (includes conditional Qunut)
    expect(screen.getByText(/Langkah 1 \/ 8/i)).toBeInTheDocument();

    // Switch Global Mazhab to Hanafi -> dynamic rewrite omits Qunut (now 7 steps)
    await user.selectOptions(screen.getByLabelText(/Pilih Mazhab/i), 'hanafi');
    expect(await screen.findByText(/Langkah 1 \/ 7/i)).toBeInTheDocument();

    // Switch to Sunnah prayers category
    await user.click(screen.getByRole('button', { name: /Solat Sunat/i }));
    expect(screen.getByText(/Modul Solat Sunat 2 Rakaat/i)).toBeInTheDocument();

    // Open More -> Mazhab Matrix tab and verify all 4 mazhab columns
    await user.click(screen.getByRole('button', { name: /^Lagi$/i }));
    await user.click(screen.getByRole('tab', { name: /Matriks Mazhab/i }));
    expect(screen.getByText(/Matriks Perbandingan Empat Mazhab/i)).toBeInTheDocument();
    expect(screen.getByRole('columnheader', { name: /Maliki/i })).toBeInTheDocument();
    expect(screen.getByRole('columnheader', { name: /Hanbali/i })).toBeInTheDocument();

    // Verify phone-friendly stacked Mazhab comparison cards also render and open citations
    const mobileCards = screen.getByTestId('mazhab-mobile-cards');
    const mobileBadges = within(mobileCards).getAllByRole('button', { name: /Lihat rujukan/i });
    expect(mobileBadges.length).toBeGreaterThan(0);
    await user.click(mobileBadges[0]!);
    expect(screen.getByRole('dialog', { name: /Rujukan Fiqh/i })).toBeInTheDocument();
  });

  it('supports phone GUI ergonomics: Word Explorer stepper, TOC bottom sheet, and tappable bookmarks', async () => {
    const user = userEvent.setup();
    const db = makeTestDb();
    const previewBundle = parseAndValidateDatasetBundle(createStructuralPreviewDataset(), true);

    render(<App db={db} initialBundle={previewBundle} />);

    // Open Solat Walkthrough via bottom/top navigation
    const flowTab = screen.getByRole('button', { name: /^Aliran Solat$/i });
    await user.click(flowTab);
    expect(flowTab).toHaveAttribute('aria-current', 'page');

    // Step through Arabic words using the mobile-friendly Word Explorer stepper
    await user.click(screen.getByRole('button', { name: /Kalimah berikutnya/i }));
    expect(
      screen.getByText('[Maksud konteks perkataan kedua dalam pratonton]')
    ).toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: /Kalimah terdahulu/i }));
    expect(
      screen.getByText('[Maksud konteks perkataan pertama dalam pratonton]')
    ).toBeInTheDocument();

    // Open Jumpable TOC bottom sheet and jump to step 2 (Ruku')
    await user.click(screen.getByRole('button', { name: /Isi Kandungan \(Tertib\)/i }));
    const tocNav = screen.getByRole('navigation', { name: /Senarai langkah solat/i });
    await user.click(within(tocNav).getByRole('button', { name: /2\./i }));
    expect(screen.getByText(/Langkah 2 \//i)).toBeInTheDocument();

    // Bookmark Ruku', return to step 1, then tap the bookmark to jump directly back to Ruku'
    await user.click(screen.getByRole('button', { name: /Tanda buku langkah/i }));
    await user.click(screen.getByRole('button', { name: /Sebelum/i }));
    expect(screen.getByText(/Langkah 1 \//i)).toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: /Tanda Buku \(1\)/i }));
    await user.click(screen.getByRole('button', { name: /\[Pratonton\] Postur Tunduk \(Ruku'\)/i }));
    expect(await screen.findByText(/Langkah 2 \//i)).toBeInTheDocument();

    // Switch to Recitation Simulator mode and step through spoken cues
    await user.click(screen.getByRole('button', { name: /Simulasi Bacaan/i }));
    expect(screen.getByTestId('prayer-simulator')).toBeInTheDocument();
    expect(screen.getByText(/Simulasi Bacaan Solat Penuh/i)).toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: /Bacaan Seterusnya/i }));
    expect(screen.getByText(/2 \/ 7/i)).toBeInTheDocument();
  });

  it('provides a persistent text size adjustment button on every page and persists selection', async () => {
    const user = userEvent.setup();
    const db = makeTestDb();
    const previewBundle = parseAndValidateDatasetBundle(createStructuralPreviewDataset(), true);

    render(<App db={db} initialBundle={previewBundle} />);

    // Default text size is md (100%)
    expect(document.documentElement).toHaveAttribute('data-text-size', 'md');

    const getSizeButton = () => screen.getByRole('button', { name: /Laraskan saiz teks/i });
    expect(getSizeButton()).toHaveTextContent('Aa');

    // Open text size panel on Active Recall landing page and increase to Large (115%)
    await user.click(getSizeButton());
    const panel = screen.getByRole('region', { name: /Kawalan saiz teks/i });
    await user.click(within(panel).getByRole('button', { name: /Besarkan saiz teks/i }));

    expect(document.documentElement).toHaveAttribute('data-text-size', 'lg');
    expect(getSizeButton()).toHaveTextContent('115%');

    // Close with Escape
    await user.keyboard('{Escape}');
    expect(screen.queryByRole('region', { name: /Kawalan saiz teks/i })).not.toBeInTheDocument();

    // Navigate across every other page (Bookmarks and More) and verify the button remains present & active
    await user.click(screen.getByRole('button', { name: /^Lagi$/i }));
    expect(getSizeButton()).toHaveTextContent('115%');

    await user.click(screen.getByRole('button', { name: /Tanda Buku/i }));
    expect(getSizeButton()).toHaveTextContent('115%');

    // Adjust via preset buttons (XL -> S -> Reset to 100%)
    await user.click(getSizeButton());
    const panelOnBookmarks = screen.getByRole('region', { name: /Kawalan saiz teks/i });
    await user.click(within(panelOnBookmarks).getByRole('button', { name: /Sangat Besar \(130%\)/i }));
    expect(document.documentElement).toHaveAttribute('data-text-size', 'xl');
    expect(getSizeButton()).toHaveTextContent('130%');
    expect(within(panelOnBookmarks).getByRole('button', { name: /Besarkan saiz teks/i })).toBeDisabled();

    await user.click(within(panelOnBookmarks).getByRole('button', { name: /Kecil \(90%\)/i }));
    expect(document.documentElement).toHaveAttribute('data-text-size', 'sm');
    expect(getSizeButton()).toHaveTextContent('90%');
    expect(within(panelOnBookmarks).getByRole('button', { name: /Kecilkan saiz teks/i })).toBeDisabled();

    await user.click(within(panelOnBookmarks).getByRole('button', { name: /Set Semula \(100%\)/i }));
    expect(document.documentElement).toHaveAttribute('data-text-size', 'md');
    expect(getSizeButton()).toHaveTextContent('Aa');
  });

  it('shows target language on language toggle, scrolls to top on Next, and lets user skip directly to any prayer part', async () => {
    const user = userEvent.setup();
    const db = makeTestDb();
    const previewBundle = parseAndValidateDatasetBundle(createStructuralPreviewDataset(), true);
    const scrollToSpy = vi.spyOn(window, 'scrollTo').mockImplementation(() => {});

    try {
      render(<App db={db} initialBundle={previewBundle} />);

      // App defaults to BM -> button shows EN; switching to EN -> button shows BM
      const langButton = screen.getByRole('button', { name: /Toggle language/i });
      expect(langButton).toHaveTextContent('EN');
      await user.click(langButton);
      expect(langButton).toHaveTextContent('BM');

      // Already on Solat Walkthrough as default home page
      await screen.findByRole('button', { name: /Solat Walkthrough/i });
      scrollToSpy.mockClear();

      // Press Next Step -> advances step and scrolls back to top
      await user.click(screen.getByRole('button', { name: /Next Step/i }));
      expect(await screen.findByText(/Step 2 \//i)).toBeInTheDocument();
      expect(scrollToSpy).toHaveBeenCalledWith({ top: 0, left: 0, behavior: 'instant' });

      // Skip directly to a chosen part of prayer via the Quick Jump dropdown
      scrollToSpy.mockClear();
      const quickJumpSelect = screen.getByLabelText(/Skip to part of prayer/i);
      await user.selectOptions(quickJumpSelect, '2');
      expect(await screen.findByText(/Step 3 \//i)).toBeInTheDocument();
      expect(scrollToSpy).toHaveBeenCalledWith({ top: 0, left: 0, behavior: 'instant' });

      // Skip directly to Rakaat 2 via R2 quick-jump pill
      scrollToSpy.mockClear();
      const quickJump = screen.getByTestId('solat-quick-jump');
      await user.click(within(quickJump).getByRole('button', { name: /^R2$/i }));
      expect(await screen.findByText(/Rakaat 2 of 2/i)).toBeInTheDocument();
      expect(scrollToSpy).toHaveBeenCalledWith({ top: 0, left: 0, behavior: 'instant' });

      // Also verify Recitation Simulator scrolls to top on Next Cue
      await user.click(screen.getByRole('button', { name: /Recitation Simulator/i }));
      scrollToSpy.mockClear();
      await user.click(screen.getByRole('button', { name: /Next Cue/i }));
      expect(scrollToSpy).toHaveBeenCalledWith({ top: 0, left: 0, behavior: 'instant' });
    } finally {
      scrollToSpy.mockRestore();
    }
  });
});
