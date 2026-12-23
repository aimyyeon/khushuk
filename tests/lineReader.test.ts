import { describe, expect, it } from 'vitest';
import { buildReadingLines } from '../src/engine/lineReader.js';
import type { Recitation, WordToken } from '../src/types/domain.js';

function makeToken(
  position: number,
  arabic: string,
  literalBM: string,
  literalEN: string,
  transliteration?: string
): WordToken {
  return {
    position,
    arabic,
    literalBM,
    literalEN,
    contextualBM: literalBM,
    contextualEN: literalEN,
    ...(transliteration ? { transliteration } : {}),
  };
}

function makeRecitation(overrides: Partial<Recitation>): Recitation {
  return {
    id: 'test_rec',
    isDefaultVariant: true,
    titleBM: 'Tajuk Ujian',
    titleEN: 'Test Title',
    fullArabic: 'كَلِمَةٌ أُولَى',
    fullTranslationBM: 'Terjemahan BM penuh.',
    fullTranslationEN: 'Full EN translation.',
    sourceCitation: 'Synthetic Test Citation p. 1',
    verificationStatus: 'draft',
    rulesByMazhab: {
      syafii: {
        mazhabId: 'syafii',
        classification: 'sunat_haiat',
        requiresTumaninah: false,
        summaryBM: 'Ringkasan',
        summaryEN: 'Summary',
        sourceCitation: 'Synthetic Fiqh Ref',
        verificationStatus: 'draft',
      },
    },
    tokens: [
      makeToken(1, 'كَلِمَةٌ', 'perkataan', 'word', 'kalimah'),
      makeToken(2, 'أُولَى', 'pertama', 'first', 'ula'),
    ],
    ...overrides,
  };
}

describe('Line-by-Line Reading Segmenter (lineReader)', () => {
  it('renders short recitations as a single line using the exact cited full translation', () => {
    const rec = makeRecitation({ transliteration: undefined });
    const lines = buildReadingLines(rec);

    expect(lines).toHaveLength(1);
    expect(lines[0]!.lineNumber).toBe(1);
    expect(lines[0]!.usesFullTranslation).toBe(true);
    expect(lines[0]!.meaningBM).toBe('Terjemahan BM penuh.');
    expect(lines[0]!.meaningEN).toBe('Full EN translation.');
    expect(lines[0]!.transliteration).toBe('kalimah ula');
  });

  it('splits recitations with Quranic verse separators (۝) into one line per verse', () => {
    const tokens = [
      makeToken(1, 'كَلِمَة١', 'maksud1', 'meaning1', 'k1'),
      makeToken(2, 'كَلِمَة٢', 'maksud2', 'meaning2', 'k2'),
      makeToken(3, 'كَلِمَة٣', 'maksud3', 'meaning3', 'k3'),
      makeToken(4, 'كَلِمَة٤', 'maksud4', 'meaning4', 'k4'),
    ];
    const rec = makeRecitation({
      fullArabic: 'كَلِمَة١ كَلِمَة٢ ۝ كَلِمَة٣ كَلِمَة٤',
      tokens,
    });

    const lines = buildReadingLines(rec);
    expect(lines).toHaveLength(2);
    expect(lines[0]!.arabic).toBe('كَلِمَة١ كَلِمَة٢');
    expect(lines[0]!.tokens.map((t) => t.position)).toEqual([1, 2]);
    expect(lines[0]!.meaningEN).toBe('Meaning1 meaning2');
    expect(lines[1]!.arabic).toBe('كَلِمَة٣ كَلِمَة٤');
    expect(lines[1]!.tokens.map((t) => t.position)).toEqual([3, 4]);
    expect(lines[1]!.usesFullTranslation).toBe(false);
  });

  it('handles trailing/single verse separator gracefully and falls back when tokens are absent', () => {
    const recSingleSep = makeRecitation({
      fullArabic: 'كَلِمَة١ كَلِمَة٢ ۝',
      tokens: Array.from({ length: 8 }, (_, idx) =>
        makeToken(idx + 1, `ك${idx + 1}`, `m${idx + 1}`, `e${idx + 1}`)
      ),
    });
    const lines = buildReadingLines(recSingleSep);
    expect(lines.length).toBeGreaterThan(1);
    expect(lines[0]!.transliteration).toBeUndefined();

    // Verse separator with fewer tokens than verses falls back to full translation on empty slice
    const recSparse = makeRecitation({
      fullArabic: 'ك١ ۝ ك٢',
      tokens: [makeToken(1, 'ك١', 'bm1', 'en1')],
    });
    const sparseLines = buildReadingLines(recSparse);
    expect(sparseLines).toHaveLength(2);
    expect(sparseLines[1]!.meaningBM).toBe('Terjemahan BM penuh.');
    expect(sparseLines[1]!.meaningEN).toBe('Full EN translation.');
  });

  it('segments long recitations at strong Arabic clause starters and uses 7-word lookahead', () => {
    // 6 words + 1 finishing word right before a strong starter (كَمَا), then 4 more words
    const tokens = [
      makeToken(1, 'اللَّهُمَّ', 'ya Allah', 'O Allah'),
      makeToken(2, 'ك٢', 'b2', 'e2'),
      makeToken(3, 'ك٣', 'b3', 'e3'),
      makeToken(4, 'ك٤', 'b4', 'e4'),
      makeToken(5, 'ك٥', 'b5', 'e5'),
      makeToken(6, 'ك٦', 'b6', 'e6'),
      makeToken(7, 'ك٧', 'b7', 'e7'),
      makeToken(8, 'كَمَا', 'seperti', 'as'),
      makeToken(9, 'ك٩', 'b9', 'e9'),
      makeToken(10, 'ك١٠', 'b10', 'e10'),
      makeToken(11, 'إِنَّكَ', 'sesungguhnya Engkau', 'indeed You'),
      makeToken(12, 'ك١٢', 'b12', 'e12'),
    ];
    const rec = makeRecitation({
      fullArabic: tokens.map((t) => t.arabic).join(' '),
      tokens,
    });

    const lines = buildReadingLines(rec);
    expect(lines).toHaveLength(3);
    expect(lines[0]!.tokens).toHaveLength(7);
    expect(lines[1]!.tokens.map((t) => t.position)).toEqual([8, 9, 10]);
    expect(lines[2]!.tokens.map((t) => t.position)).toEqual([11, 12]);
  });

  it('merges a trailing single orphan word into the previous line when <= 6 words', () => {
    // 13 plain tokens -> 6 + 6 + 1 orphan -> merged into 6 + 7 (2 lines)
    const tokens = Array.from({ length: 13 }, (_, idx) =>
      makeToken(idx + 1, `ك${idx + 1}`, `bm${idx + 1}`, `en${idx + 1}`)
    );
    const rec = makeRecitation({
      fullArabic: tokens.map((t) => t.arabic).join(' '),
      tokens,
    });

    const lines = buildReadingLines(rec);
    expect(lines).toHaveLength(2);
    expect(lines[0]!.tokens).toHaveLength(6);
    expect(lines[1]!.tokens).toHaveLength(7);
  });

  it('breaks at secondary clause starters after 3+ words', () => {
    const tokens = [
      makeToken(1, 'ك١', 'bm1', 'en1'),
      makeToken(2, 'ك٢', 'bm2', 'en2'),
      makeToken(3, 'ك٣', 'bm3', 'en3'),
      makeToken(4, 'وَلَا', 'dan tidak', 'and not'),
      makeToken(5, 'ك٥', 'bm5', 'en5'),
      makeToken(6, 'ك٦', 'bm6', 'en6'),
      makeToken(7, 'ك٧', 'bm7', 'en7'),
      makeToken(8, 'ك٨', 'bm8', 'en8'),
    ];
    const rec = makeRecitation({
      fullArabic: tokens.map((t) => t.arabic).join(' '),
      tokens,
    });

    const lines = buildReadingLines(rec);
    expect(lines).toHaveLength(2);
    expect(lines[0]!.tokens.map((t) => t.position)).toEqual([1, 2, 3]);
    expect(lines[1]!.tokens.map((t) => t.position)).toEqual([4, 5, 6, 7, 8]);
  });
});
