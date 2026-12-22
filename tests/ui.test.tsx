import { afterEach, describe, expect, it } from 'vitest';
import { cleanup, render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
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

    // Switch to English & open Solat Walkthrough
    await user.click(screen.getByRole('button', { name: /Toggle language/i }));
    await user.click(await screen.findByRole('button', { name: /Solat Walkthrough/i }));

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

    // Launch Module C (Fiqh Sorting) from the primary landing viewport
    await user.click(screen.getByRole('button', { name: /Modul C: Pengelasan Fiqh/i }));
    expect(screen.getByText(/Soalan 1 \//i)).toBeInTheDocument();

    // Answer the first question and wait for retention update to persist
    await user.click(screen.getByRole('button', { name: /Rukun \(Wajib/i }));
    expect(await screen.findByRole('button', { name: /Soalan Seterusnya/i })).toBeInTheDocument();
  });
});
