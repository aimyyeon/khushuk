import { afterEach, describe, expect, it } from 'vitest';
import {
  createKhushukDb,
  listBookmarks,
  listRecentQuizSessions,
  listRetentionItems,
  loadUserSettings,
  saveQuizSession,
  saveUserSettings,
  toggleBookmark,
  upsertRetentionItem,
  type KhushukDatabase,
} from '../src/db/khushukDb.js';

const openDbs: KhushukDatabase[] = [];

function createTestDb(suffix: string): KhushukDatabase {
  const db = createKhushukDb(`khushuk_test_${suffix}_${Date.now()}_${Math.random()}`);
  openDbs.push(db);
  return db;
}

afterEach(async () => {
  while (openDbs.length > 0) {
    const db = openDbs.pop()!;
    await db.delete();
  }
});

describe('Dexie IndexedDB Store (khushukDb)', () => {
  it('defaults to BM language with Rumi transliteration OFF and persists updates', async () => {
    const db = createTestDb('settings');

    const initial = await loadUserSettings(db);
    expect(initial).toEqual({
      language: 'bm',
      activeMazhab: 'syafii',
      showTransliteration: false,
      textSize: 100,
      activePrayerId: null,
      activeStepIndex: 0,
    });

    const updated = await saveUserSettings(
      {
        language: 'en',
        activeMazhab: 'maliki',
        showTransliteration: true,
        textSize: 120,
        activePrayerId: 'subuh',
        activeStepIndex: 3,
      },
      db
    );
    expect(updated).toEqual({
      language: 'en',
      activeMazhab: 'maliki',
      showTransliteration: true,
      textSize: 120,
      activePrayerId: 'subuh',
      activeStepIndex: 3,
    });

    await saveUserSettings({ textSize: 80 }, db);
    expect((await loadUserSettings(db)).textSize).toBe(80);
    await saveUserSettings({ textSize: 150 }, db);
    expect((await loadUserSettings(db)).textSize).toBe(150);

    // Clamps out-of-range percentages safely
    await saveUserSettings({ textSize: 20 }, db);
    expect((await loadUserSettings(db)).textSize).toBe(70);
    await saveUserSettings({ textSize: 250 }, db);
    expect((await loadUserSettings(db)).textSize).toBe(150);

    // Legacy preset values migrate cleanly to percentages
    await db.preferences.put({ key: 'textSize', value: 'sm' });
    expect((await loadUserSettings(db)).textSize).toBe(90);
    await db.preferences.put({ key: 'textSize', value: 'lg' });
    expect((await loadUserSettings(db)).textSize).toBe(115);
    await db.preferences.put({ key: 'textSize', value: 'xl' });
    expect((await loadUserSettings(db)).textSize).toBe(130);

    // Invalid textSize falls back safely to 100
    await db.preferences.put({ key: 'textSize', value: 'huge' });
    expect((await loadUserSettings(db)).textSize).toBe(100);

    await saveUserSettings({ activeMazhab: 'hanafi' }, db);
    expect((await loadUserSettings(db)).activeMazhab).toBe('hanafi');
    await saveUserSettings({ activeMazhab: 'hanbali' }, db);
    expect((await loadUserSettings(db)).activeMazhab).toBe('hanbali');

    // Clearing activePrayerId and empty patch no-op
    await saveUserSettings({ activePrayerId: null }, db);
    const cleared = await saveUserSettings({}, db);
    expect(cleared.activePrayerId).toBeNull();

    // Corrupt stepIndex falls back safely to 0
    await db.preferences.put({ key: 'activeStepIndex', value: '-5' });
    const recovered = await loadUserSettings(db);
    expect(recovered.activeStepIndex).toBe(0);
  });

  it('toggles and lists bookmarks in reverse chronological order', async () => {
    const db = createTestDb('bookmarks');

    expect(await toggleBookmark('step', 'step_1', db, 1000)).toBe(true);
    expect(await toggleBookmark('recitation', 'rec_1', db, 2000)).toBe(true);

    const list = await listBookmarks(db);
    expect(list.map((b) => b.id)).toEqual(['recitation:rec_1', 'step:step_1']);

    // Toggle off
    expect(await toggleBookmark('step', 'step_1', db, 3000)).toBe(false);
    const afterRemove = await listBookmarks(db);
    expect(afterRemove).toHaveLength(1);
  });

  it('persists retention schedules and quiz sessions', async () => {
    const db = createTestDb('quiz');

    await upsertRetentionItem(
      {
        itemId: 'word:1:1',
        module: 'word_meaning',
        easeFactor: 2.6,
        intervalDays: 1,
        repetitions: 1,
        correctCount: 1,
        incorrectCount: 0,
        lastReviewedAt: 1000,
        nextReviewAt: 2000,
      },
      db
    );

    const items = await listRetentionItems(db);
    expect(items).toHaveLength(1);
    expect(items[0]!.itemId).toBe('word:1:1');

    const id1 = await saveQuizSession(
      {
        completedAt: 1000,
        module: 'mixed',
        totalQuestions: 4,
        correctAnswers: 3,
        durationSec: 45,
        scorePercent: 75,
      },
      db
    );
    expect(id1).toBeGreaterThan(0);

    await saveQuizSession(
      {
        completedAt: 2000,
        module: 'fiqh_sort',
        totalQuestions: 5,
        correctAnswers: 5,
        durationSec: 30,
        scorePercent: 100,
      },
      db
    );

    const sessions = await listRecentQuizSessions(5, db);
    expect(sessions).toHaveLength(2);
    expect(sessions[0]!.module).toBe('fiqh_sort');
  });
});
