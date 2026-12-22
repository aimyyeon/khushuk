import { describe, expect, it } from 'vitest';
import {
  FiqhRuleSchema,
  PartialFiqhRuleSchema,
  PrayerStepSchema,
  PrayerTemplateSchema,
  RecitationSchema,
  RulesByMazhabSchema,
  VerificationMetaSchema,
  WordTokenSchema,
  isValidIsoDate,
} from '../src/schemas/index.js';
import { createSyntheticDataset } from './fixtures/syntheticDataset.js';

describe('Zod Domain Schemas', () => {
  it('validates real ISO calendar dates and rejects invalid ones', () => {
    expect(isValidIsoDate('2026-12-22')).toBe(true);
    expect(isValidIsoDate('2024-02-29')).toBe(true); // leap year
    expect(isValidIsoDate('2026-02-29')).toBe(false); // non-leap year
    expect(isValidIsoDate('2026-04-31')).toBe(false);
    expect(isValidIsoDate('22-12-2026')).toBe(false);
    expect(isValidIsoDate('not-a-date')).toBe(false);
  });

  it('enforces verifiedBy and verifiedDate when status is verified_by_asatizah', () => {
    const missingMeta = VerificationMetaSchema.safeParse({
      sourceCitation: 'Synthetic Source p. 1',
      verificationStatus: 'verified_by_asatizah',
    });
    expect(missingMeta.success).toBe(false);
    if (!missingMeta.success) {
      const paths = missingMeta.error.issues.map((i) => i.path.join('.'));
      expect(paths).toContain('verifiedBy');
      expect(paths).toContain('verifiedDate');
    }

    const validDraft = VerificationMetaSchema.safeParse({
      sourceCitation: 'Synthetic Source p. 1',
      verificationStatus: 'draft',
    });
    expect(validDraft.success).toBe(true);

    const validVerified = VerificationMetaSchema.safeParse({
      sourceCitation: 'Synthetic Source p. 1',
      verificationStatus: 'verified_by_asatizah',
      verifiedBy: 'Scholar X',
      verifiedDate: '2026-12-22',
    });
    expect(validVerified.success).toBe(true);
  });

  it('rejects empty sourceCitation and extra unknown fields', () => {
    const emptyCitation = VerificationMetaSchema.safeParse({
      sourceCitation: '   ',
      verificationStatus: 'draft',
    });
    expect(emptyCitation.success).toBe(false);

    const unknownField = VerificationMetaSchema.safeParse({
      sourceCitation: 'Valid Source',
      verificationStatus: 'draft',
      unexpectedKey: true,
    });
    expect(unknownField.success).toBe(false);
  });

  it('validates WordToken audio offset pairing and ordering', () => {
    const baseToken = {
      position: 1,
      arabic: '[TOK]',
      literalBM: 'BM',
      literalEN: 'EN',
      contextualBM: 'Ctx BM',
      contextualEN: 'Ctx EN',
    };

    expect(WordTokenSchema.safeParse(baseToken).success).toBe(true);
    expect(WordTokenSchema.safeParse({ ...baseToken, audioStartMs: 100, audioEndMs: 500 }).success).toBe(
      true
    );

    const onlyStart = WordTokenSchema.safeParse({ ...baseToken, audioStartMs: 100 });
    expect(onlyStart.success).toBe(false);

    const onlyEnd = WordTokenSchema.safeParse({ ...baseToken, audioEndMs: 500 });
    expect(onlyEnd.success).toBe(false);

    const inverted = WordTokenSchema.safeParse({ ...baseToken, audioStartMs: 500, audioEndMs: 500 });
    expect(inverted.success).toBe(false);
  });

  it('requires syafii in RulesByMazhab and rejects mismatched mazhabId keys', () => {
    const dataset = createSyntheticDataset();
    const validSyafii = dataset.steps[0]!.rulesByMazhab.syafii!;

    expect(RulesByMazhabSchema.safeParse({ syafii: validSyafii }).success).toBe(true);
    expect(RulesByMazhabSchema.safeParse({}).success).toBe(false);

    const mismatched = RulesByMazhabSchema.safeParse({
      syafii: validSyafii,
      hanafi: { ...validSyafii, mazhabId: 'maliki' },
    });
    expect(mismatched.success).toBe(false);
  });

  it('validates PartialFiqhRuleSchema verified metadata rule', () => {
    expect(PartialFiqhRuleSchema.safeParse({ requiresTumaninah: true }).success).toBe(true);
    expect(
      PartialFiqhRuleSchema.safeParse({
        verificationStatus: 'verified_by_asatizah',
      }).success
    ).toBe(false);
    expect(
      PartialFiqhRuleSchema.safeParse({
        verificationStatus: 'verified_by_asatizah',
        verifiedBy: 'Scholar Y',
        verifiedDate: '2026-12-22',
      }).success
    ).toBe(true);
  });

  it('validates full synthetic Recitation, PrayerStep, and PrayerTemplate fixtures', () => {
    const dataset = createSyntheticDataset();
    for (const rec of dataset.recitations) {
      expect(RecitationSchema.safeParse(rec).success).toBe(true);
    }
    for (const step of dataset.steps) {
      expect(PrayerStepSchema.safeParse(step).success).toBe(true);
    }
    for (const prayer of dataset.prayers) {
      expect(PrayerTemplateSchema.safeParse(prayer).success).toBe(true);
    }
    expect(FiqhRuleSchema.safeParse(dataset.steps[0]!.rulesByMazhab.syafii).success).toBe(true);
  });

  it('rejects non-sequential WordToken positions in RecitationSchema', () => {
    const dataset = createSyntheticDataset();
    const badRec = structuredClone(dataset.recitations[0]!);
    badRec.tokens[1]!.position = 5;

    const result = RecitationSchema.safeParse(badRec);
    expect(result.success).toBe(false);
  });

  it('rejects PrayerTemplate when rakaatIndex exceeds rakaatCount', () => {
    const dataset = createSyntheticDataset();
    const badPrayer = structuredClone(dataset.prayers[0]!);
    badPrayer.stepSequence[1]!.rakaatIndex = 3;

    const result = PrayerTemplateSchema.safeParse(badPrayer);
    expect(result.success).toBe(false);
  });
});
