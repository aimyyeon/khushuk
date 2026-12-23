import Dexie, { type Table } from 'dexie';
import type { MazhabId } from '../types/domain.js';

export type AppLanguage = 'bm' | 'en';
export type QuizModuleType = 'word_meaning' | 'fill_blank' | 'fiqh_sort' | 'mixed';

export const MIN_TEXT_SIZE_PERCENT = 70;
export const MAX_TEXT_SIZE_PERCENT = 150;
export const DEFAULT_TEXT_SIZE_PERCENT = 100;
export const TEXT_SIZE_STEP_PERCENT = 10;

const LEGACY_TEXT_SIZE_MAP: Record<string, number> = {
  sm: 90,
  md: 100,
  lg: 115,
  xl: 130,
};

export function normalizeTextSizePercent(raw: string | number | null | undefined): number {
  if (typeof raw === 'number') {
    if (!Number.isFinite(raw)) return DEFAULT_TEXT_SIZE_PERCENT;
    return Math.min(MAX_TEXT_SIZE_PERCENT, Math.max(MIN_TEXT_SIZE_PERCENT, Math.round(raw)));
  }
  if (typeof raw !== 'string') {
    return DEFAULT_TEXT_SIZE_PERCENT;
  }
  const trimmed = raw.trim().toLowerCase();
  if (!trimmed) {
    return DEFAULT_TEXT_SIZE_PERCENT;
  }
  if (trimmed in LEGACY_TEXT_SIZE_MAP) {
    return LEGACY_TEXT_SIZE_MAP[trimmed]!;
  }
  const parsed = Number(trimmed.replace(/%$/, ''));
  if (!Number.isFinite(parsed)) {
    return DEFAULT_TEXT_SIZE_PERCENT;
  }
  return Math.min(MAX_TEXT_SIZE_PERCENT, Math.max(MIN_TEXT_SIZE_PERCENT, Math.round(parsed)));
}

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
  textSize: number; // Percentage (e.g. 70..150, default 100)
  activePrayerId: string | null;
  activeStepIndex: number;
}

export const DEFAULT_USER_SETTINGS: UserSettings = {
  language: 'bm',
  activeMazhab: 'syafii',
  showTransliteration: false,
  textSize: DEFAULT_TEXT_SIZE_PERCENT,
  activePrayerId: null,
  activeStepIndex: 0,
};

export class KhusyukDatabase extends Dexie {
  preferences!: Table<UserPreferenceRecord, string>;
  bookmarks!: Table<BookmarkRecord, string>;
  retentionItems!: Table<RetentionItemRecord, string>;
  quizSessions!: Table<QuizSessionRecord, number>;

  constructor(name = 'khusyuk_mvp_db') {
    super(name);
    this.version(1).stores({
      preferences: 'key',
      bookmarks: 'id, kind, targetId, createdAt',
      retentionItems: 'itemId, module, nextReviewAt',
      quizSessions: '++id, completedAt, module',
    });
  }
}

export function createKhusyukDb(name = 'khusyuk_mvp_db'): KhusyukDatabase {
  return new KhusyukDatabase(name);
}

export const khusyukDb = createKhusyukDb();

export async function loadUserSettings(db: KhusyukDatabase = khusyukDb): Promise<UserSettings> {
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
  const textSize = normalizeTextSizePercent(map.get('textSize'));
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
  db: KhusyukDatabase = khusyukDb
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
    entries.push({ key: 'textSize', value: String(normalizeTextSizePercent(patch.textSize)) });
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
  db: KhusyukDatabase = khusyukDb,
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

export async function listBookmarks(db: KhusyukDatabase = khusyukDb): Promise<BookmarkRecord[]> {
  return db.bookmarks.orderBy('createdAt').reverse().toArray();
}

export async function saveQuizSession(
  session: Omit<QuizSessionRecord, 'id'>,
  db: KhusyukDatabase = khusyukDb
): Promise<number> {
  return db.quizSessions.add(session);
}

export async function listRecentQuizSessions(
  limit = 10,
  db: KhusyukDatabase = khusyukDb
): Promise<QuizSessionRecord[]> {
  return db.quizSessions.orderBy('completedAt').reverse().limit(limit).toArray();
}

export async function upsertRetentionItem(
  record: RetentionItemRecord,
  db: KhusyukDatabase = khusyukDb
): Promise<void> {
  await db.retentionItems.put(record);
}

export async function listRetentionItems(
  db: KhusyukDatabase = khusyukDb
): Promise<RetentionItemRecord[]> {
  return db.retentionItems.toArray();
}
