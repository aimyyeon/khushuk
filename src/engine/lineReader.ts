import type { Recitation, WordToken } from '../types/domain.js';

export interface ReadingLine {
  lineNumber: number;
  arabic: string;
  transliteration?: string;
  meaningBM: string;
  meaningEN: string;
  tokens: WordToken[];
  usesFullTranslation: boolean;
}

const ARABIC_VERSE_SEPARATOR = '۝';

const STRONG_CLAUSE_STARTERS = [
  'اللَّهُمَّ',
  'وَجَّهْتُ',
  'إِنَّ',
  'إِنَّكَ',
  'وَإِنَّهُ',
  'كَمَا',
  'السَّلَامُ',
  'أَشْهَدُ',
  'وَأَشْهَدُ',
  'تَبَارَكْتَ',
  'قُلْ',
];

const CLAUSE_STARTER_PREFIXES = [
  ...STRONG_CLAUSE_STARTERS,
  'لَا',
  'وَلَا',
  'وَمَا',
  'وَبِذَلِكَ',
  'وَسُبْحَانَ',
  'وَالْحَمْدُ',
  'وَعَافِنِي',
  'وَتَوَلَّنِي',
  'وَبَارِكْ',
  'وَقِنِي',
  'وَمِنْ',
  'وَمِن',
  'مِنْ',
  'مِن',
  'لَمْ',
  'وَلَمْ',
  'رَبَّنَا',
  'بَارِكْ',
];

function stripSimplePunctuation(value: string): string {
  return value.replace(/[۝.,;:!?،؛]/g, '').trim();
}

function isStrongClauseStarter(arabicWord: string): boolean {
  return STRONG_CLAUSE_STARTERS.includes(stripSimplePunctuation(arabicWord));
}

function isClauseStarter(arabicWord: string): boolean {
  const clean = stripSimplePunctuation(arabicWord);
  return CLAUSE_STARTER_PREFIXES.includes(clean);
}

function joinTokenTransliteration(tokens: WordToken[]): string | undefined {
  const parts = tokens
    .map((t) => t.transliteration?.trim())
    .filter((v): v is string => Boolean(v));
  return parts.length > 0 ? parts.join(' ') : undefined;
}

function buildMeaningFromTokens(tokens: WordToken[], lang: 'bm' | 'en'): string {
  const parts = tokens
    .map((t) => (lang === 'bm' ? t.literalBM : t.literalEN).trim())
    .filter((v) => v.length > 0);
  if (parts.length === 0) return '';
  const joined = parts.join(' ');
  return joined.charAt(0).toUpperCase() + joined.slice(1);
}

function splitByVerseSeparator(recitation: Recitation): ReadingLine[] | null {
  if (!recitation.fullArabic.includes(ARABIC_VERSE_SEPARATOR)) {
    return null;
  }

  const verseSegments = recitation.fullArabic
    .split(ARABIC_VERSE_SEPARATOR)
    .map((seg) => seg.trim())
    .filter((seg) => seg.length > 0);

  if (verseSegments.length <= 1) {
    return null;
  }

  const lines: ReadingLine[] = [];
  let tokenCursor = 0;

  for (let i = 0; i < verseSegments.length; i++) {
    const verseArabic = verseSegments[i]!;
    const expectedWords = verseArabic.split(/\s+/).filter(Boolean).length;
    const isLast = i === verseSegments.length - 1;
    const sliceEnd = isLast
      ? recitation.tokens.length
      : Math.min(recitation.tokens.length, tokenCursor + expectedWords);
    const lineTokens = recitation.tokens.slice(tokenCursor, sliceEnd);
    tokenCursor = sliceEnd;

    lines.push({
      lineNumber: i + 1,
      arabic: verseArabic,
      transliteration: joinTokenTransliteration(lineTokens),
      meaningBM: buildMeaningFromTokens(lineTokens, 'bm') || recitation.fullTranslationBM,
      meaningEN: buildMeaningFromTokens(lineTokens, 'en') || recitation.fullTranslationEN,
      tokens: lineTokens,
      usesFullTranslation: false,
    });
  }

  return lines;
}

/**
 * Splits a recitation into calm, bite-sized reading lines using only the cited
 * Arabic text, translations, and WordToken entries already present in the dataset.
 */
export function buildReadingLines(recitation: Recitation): ReadingLine[] {
  const tokens = recitation.tokens;

  // Short recitations or single Quranic ayahs (e.g., Al-Fatihah 1..7, Takbir, Ruku', Sujud, Salam)
  // render as a single clean line paired directly with the exact cited full translation.
  if (tokens.length <= 7 && !recitation.fullArabic.includes(ARABIC_VERSE_SEPARATOR)) {
    return [
      {
        lineNumber: 1,
        arabic: recitation.fullArabic,
        transliteration: recitation.transliteration ?? joinTokenTransliteration(tokens),
        meaningBM: recitation.fullTranslationBM,
        meaningEN: recitation.fullTranslationEN,
        tokens,
        usesFullTranslation: true,
      },
    ];
  }

  // Quranic surahs that carry explicit ayah markers (۝) split cleanly along verse boundaries.
  const verseLines = splitByVerseSeparator(recitation);
  if (verseLines) {
    return verseLines;
  }

  // Longer dhikr/dua recitations (e.g., Doa Iftitah, Tasyahhud, Selawat, Qunut) break into
  // natural 3-6 word phrase lines at Arabic clause boundaries.
  const groups: WordToken[][] = [];
  let current: WordToken[] = [];

  for (let i = 0; i < tokens.length; i++) {
    const token = tokens[i]!;
    const nextToken = tokens[i + 1];
    const remaining = tokens.length - i;

    // Look ahead: if adding this 7th word finishes a phrase right before a strong clause starter,
    // keep it on the current line instead of stranding it at the start of the next line.
    const finishesBeforeStrongStarter =
      current.length === 6 && nextToken !== undefined && isStrongClauseStarter(nextToken.arabic);

    const shouldBreakBefore =
      (current.length >= 2 && isStrongClauseStarter(token.arabic)) ||
      (current.length >= 3 && remaining >= 2 && isClauseStarter(token.arabic)) ||
      (current.length >= 6 && !finishesBeforeStrongStarter) ||
      current.length >= 7;

    if (shouldBreakBefore) {
      groups.push(current);
      current = [token];
    } else {
      current.push(token);
    }
  }

  if (current.length > 0) {
    // Avoid an orphan 1-word final line by merging with the previous line when reasonable
    if (current.length === 1 && groups.length > 0 && groups[groups.length - 1]!.length <= 6) {
      groups[groups.length - 1]!.push(current[0]!);
    } else {
      groups.push(current);
    }
  }

  if (groups.length <= 1) {
    return [
      {
        lineNumber: 1,
        arabic: recitation.fullArabic,
        transliteration: recitation.transliteration ?? joinTokenTransliteration(tokens),
        meaningBM: recitation.fullTranslationBM,
        meaningEN: recitation.fullTranslationEN,
        tokens,
        usesFullTranslation: true,
      },
    ];
  }

  return groups.map((lineTokens, idx) => ({
    lineNumber: idx + 1,
    arabic: lineTokens.map((t) => t.arabic).join(' '),
    transliteration: joinTokenTransliteration(lineTokens),
    meaningBM: buildMeaningFromTokens(lineTokens, 'bm'),
    meaningEN: buildMeaningFromTokens(lineTokens, 'en'),
    tokens: lineTokens,
    usesFullTranslation: false,
  }));
}
