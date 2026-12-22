import Dexie, { type Table } from 'dexie';
import type { MazhabId } from '../types/domain.js';

export type AppLanguage = 'bm' | 'en';
export type TextSizePreset = 'sm' | 'md' | 'lg' | 'xl';
export type QuizModuleType = 'word_meaning' | 'fill_blank' | 'fiqh_sort' | 'mixed';

export interface UserPreferenceRecord {
  key: string;
  value: string;
}

export interface BookmarkRecord {
  id: string; // `${kind}:${targetId}`
  kind: 'step' | 'recitation';
  targetId: string;
  createdAt: number;
}

export interface RetentionItemRecord {
  itemId: string;
  module: Exclude<QuizModuleType, 'mixed'>;
  easeFactor: number;
  intervalDays: number;
  repetitions: number;
  correctCount: number;
  incorrectCount: number;
  lastReviewedAt: number;
  nextReviewAt: number;
}

export interface QuizSessionRecord {
  id?: number;
  completedAt: number;
  module: QuizModuleType;
  totalQuestions: number;
  correctAnswers: number;
  durationSec: number;
  scorePercent: number;
}

export interface UserSettings {
  language: AppLanguage;
  activeMazhab: MazhabId;
  showTransliteration: boolean; // MUST default to false per PRD FR-3
  textSize: TextSizePreset;
  activePrayerId: string | null;
  activeStepIndex: number;
}

export const DEFAULT_USER_SETTINGS: UserSettings = {
  language: 'bm',
  activeMazhab: 'syafii',
  showTransliteration: false,
  textSize: 'md',
  activePrayerId: null,
  activeStepIndex: 0,
};

export class KhushukDatabase extends Dexie {
  preferences!: Table<UserPreferenceRecord, string>;
  bookmarks!: Table<BookmarkRecord, string>;
  retentionItems!: Table<RetentionItemRecord, string>;
  quizSessions!: Table<QuizSessionRecord, number>;

  constructor(name = 'khushuk_mvp_db') {
    super(name);
    this.version(1).stores({
      preferences: 'key',
      bookmarks: 'id, kind, targetId, createdAt',
      retentionItems: 'itemId, module, nextReviewAt',
      quizSessions: '++id, completedAt, module',
    });
  }
}

export function createKhushukDb(name = 'khushuk_mvp_db'): KhushukDatabase {
  return new KhushukDatabase(name);
}

export const khushukDb = createKhushukDb();

export async function loadUserSettings(db: KhushukDatabase = khushukDb): Promise<UserSettings> {
  const rows = await db.preferences.toArray();
  const map = new Map(rows.map((r) => [r.key, r.value]));

  const langRaw = map.get('language');
  const language: AppLanguage = langRaw === 'en' ? 'en' : 'bm';
  const mazhabRaw = map.get('activeMazhab');
  const activeMazhab: MazhabId =
    mazhabRaw === 'hanafi' || mazhabRaw === 'maliki' || mazhabRaw === 'hanbali'
      ? mazhabRaw
      : 'syafii';
  const showTransliteration = map.get('showTransliteration') === 'true';
  const textSizeRaw = map.get('textSize');
  const textSize: TextSizePreset =
    textSizeRaw === 'sm' || textSizeRaw === 'lg' || textSizeRaw === 'xl'
      ? textSizeRaw
      : 'md';
  const activePrayerId = map.get('activePrayerId') ?? null;
  const parsedIndex = Number(map.get('activeStepIndex') ?? '0');
  const activeStepIndex = Number.isInteger(parsedIndex) && parsedIndex >= 0 ? parsedIndex : 0;

  return {
    language,
    activeMazhab,
    showTransliteration,
    textSize,
    activePrayerId: activePrayerId === '' ? null : activePrayerId,
    activeStepIndex,
  };
}

export async function saveUserSettings(
  patch: Partial<UserSettings>,
  db: KhushukDatabase = khushukDb
): Promise<UserSettings> {
  const entries: UserPreferenceRecord[] = [];
  if (patch.language !== undefined) {
    entries.push({ key: 'language', value: patch.language });
  }
  if (patch.activeMazhab !== undefined) {
    entries.push({ key: 'activeMazhab', value: patch.activeMazhab });
  }
  if (patch.showTransliteration !== undefined) {
    entries.push({ key: 'showTransliteration', value: String(patch.showTransliteration) });
  }
  if (patch.textSize !== undefined) {
    entries.push({ key: 'textSize', value: patch.textSize });
  }
  if (patch.activePrayerId !== undefined) {
    entries.push({ key: 'activePrayerId', value: patch.activePrayerId ?? '' });
  }
  if (patch.activeStepIndex !== undefined) {
    entries.push({ key: 'activeStepIndex', value: String(Math.max(0, patch.activeStepIndex)) });
  }

  if (entries.length > 0) {
    await db.preferences.bulkPut(entries);
  }
  return loadUserSettings(db);
}

export async function toggleBookmark(
  kind: 'step' | 'recitation',
  targetId: string,
  db: KhushukDatabase = khushukDb,
  nowMs: number = Date.now()
): Promise<boolean> {
  const id = `${kind}:${targetId}`;
  const existing = await db.bookmarks.get(id);
  if (existing) {
    await db.bookmarks.delete(id);
    return false;
  }
  await db.bookmarks.put({ id, kind, targetId, createdAt: nowMs });
  return true;
}

export async function listBookmarks(db: KhushukDatabase = khushukDb): Promise<BookmarkRecord[]> {
  return db.bookmarks.orderBy('createdAt').reverse().toArray();
}

export async function saveQuizSession(
  session: Omit<QuizSessionRecord, 'id'>,
  db: KhushukDatabase = khushukDb
): Promise<number> {
  return db.quizSessions.add(session);
}

export async function listRecentQuizSessions(
  limit = 10,
  db: KhushukDatabase = khushukDb
): Promise<QuizSessionRecord[]> {
  return db.quizSessions.orderBy('completedAt').reverse().limit(limit).toArray();
}

export async function upsertRetentionItem(
  record: RetentionItemRecord,
  db: KhushukDatabase = khushukDb
): Promise<void> {
  await db.retentionItems.put(record);
}

export async function listRetentionItems(
  db: KhushukDatabase = khushukDb
): Promise<RetentionItemRecord[]> {
  return db.retentionItems.toArray();
}
