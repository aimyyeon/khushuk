import { z } from 'zod';

export const MAZHAB_IDS = ['syafii', 'hanafi', 'maliki', 'hanbali'] as const;
export const FIQH_CLASSIFICATIONS = [
  'rukun_qalbi',
  'rukun_qauli',
  'rukun_fili',
  'sunat_abad',
  'sunat_haiat',
  'wajib',
  'syarat',
  'tidak_disunatkan',
] as const;
export const VERIFICATION_STATUSES = [
  'draft',
  'peer_reviewed',
  'verified_by_asatizah',
] as const;

const SLUG_ID_REGEX = /^[a-z0-9]+(?:_[a-z0-9]+)*$/;
const ISO_DATE_REGEX = /^\d{4}-\d{2}-\d{2}$/;

const nonEmptyTrimmedString = (fieldName: string) =>
  z.string().trim().min(1, `${fieldName} must be a non-empty string`);

export function isValidIsoDate(value: string): boolean {
  if (!ISO_DATE_REGEX.test(value)) {
    return false;
  }
  const [yearStr, monthStr, dayStr] = value.split('-');
  const year = Number(yearStr);
  const month = Number(monthStr);
  const day = Number(dayStr);
  const date = new Date(Date.UTC(year, month - 1, day));
  return (
    date.getUTCFullYear() === year &&
    date.getUTCMonth() === month - 1 &&
    date.getUTCDate() === day
  );
}

export const IsoDateSchema = z
  .string()
  .refine(isValidIsoDate, { message: 'Date must be a valid ISO YYYY-MM-DD calendar date' });

export const MazhabIdSchema = z.enum(MAZHAB_IDS);
export const FiqhClassificationSchema = z.enum(FIQH_CLASSIFICATIONS);
export const VerificationStatusSchema = z.enum(VERIFICATION_STATUSES);

const VerificationMetaShape = {
  sourceCitation: nonEmptyTrimmedString('sourceCitation'),
  verificationStatus: VerificationStatusSchema,
  verifiedBy: nonEmptyTrimmedString('verifiedBy').optional(),
  verifiedDate: IsoDateSchema.optional(),
};

function enforceVerifiedMetadata(
  data: {
    verificationStatus: (typeof VERIFICATION_STATUSES)[number];
    verifiedBy?: string;
    verifiedDate?: string;
  },
  ctx: z.RefinementCtx
): void {
  if (data.verificationStatus === 'verified_by_asatizah') {
    if (!data.verifiedBy) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ['verifiedBy'],
        message: 'verifiedBy is required when verificationStatus is verified_by_asatizah',
      });
    }
    if (!data.verifiedDate) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ['verifiedDate'],
        message: 'verifiedDate is required when verificationStatus is verified_by_asatizah',
      });
    }
  }
}

export const VerificationMetaSchema = z
  .object(VerificationMetaShape)
  .strict()
  .superRefine(enforceVerifiedMetadata);

export const WordTokenSchema = z
  .object({
    position: z.number().int().min(1, 'position must be an integer >= 1'),
    arabic: nonEmptyTrimmedString('arabic'),
    transliteration: nonEmptyTrimmedString('transliteration').optional(),
    rootArabic: nonEmptyTrimmedString('rootArabic').optional(),
    literalBM: nonEmptyTrimmedString('literalBM'),
    literalEN: nonEmptyTrimmedString('literalEN'),
    contextualBM: nonEmptyTrimmedString('contextualBM'),
    contextualEN: nonEmptyTrimmedString('contextualEN'),
    audioStartMs: z.number().int().nonnegative().optional(),
    audioEndMs: z.number().int().nonnegative().optional(),
  })
  .strict()
  .superRefine((token, ctx) => {
    const hasStart = token.audioStartMs !== undefined;
    const hasEnd = token.audioEndMs !== undefined;
    if (hasStart !== hasEnd) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: hasStart ? ['audioEndMs'] : ['audioStartMs'],
        message: 'audioStartMs and audioEndMs must both be provided together',
      });
      return;
    }
    if (hasStart && hasEnd && token.audioEndMs! <= token.audioStartMs!) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ['audioEndMs'],
        message: 'audioEndMs must be strictly greater than audioStartMs',
      });
    }
  });

export const GenderNotesSchema = z
  .object({
    maleBM: nonEmptyTrimmedString('maleBM'),
    maleEN: nonEmptyTrimmedString('maleEN'),
    femaleBM: nonEmptyTrimmedString('femaleBM'),
    femaleEN: nonEmptyTrimmedString('femaleEN'),
  })
  .strict();

const FiqhRuleBaseObject = z
  .object({
    ...VerificationMetaShape,
    mazhabId: MazhabIdSchema,
    classification: FiqhClassificationSchema,
    requiresTumaninah: z.boolean(),
    genderNotes: GenderNotesSchema.optional(),
    summaryBM: nonEmptyTrimmedString('summaryBM'),
    summaryEN: nonEmptyTrimmedString('summaryEN'),
  })
  .strict();

export const FiqhRuleSchema = FiqhRuleBaseObject.superRefine(enforceVerifiedMetadata);

export const PartialFiqhRuleSchema = FiqhRuleBaseObject.partial().strict().superRefine((data, ctx) => {
  if (data.verificationStatus === 'verified_by_asatizah') {
    enforceVerifiedMetadata(
      {
        verificationStatus: data.verificationStatus,
        verifiedBy: data.verifiedBy,
        verifiedDate: data.verifiedDate,
      },
      ctx
    );
  }
});

export const RulesByMazhabSchema = z
  .object({
    syafii: FiqhRuleSchema,
    hanafi: FiqhRuleSchema.optional(),
    maliki: FiqhRuleSchema.optional(),
    hanbali: FiqhRuleSchema.optional(),
  })
  .strict()
  .superRefine((rules, ctx) => {
    for (const mazhab of MAZHAB_IDS) {
      const rule = rules[mazhab];
      if (rule && rule.mazhabId !== mazhab) {
        ctx.addIssue({
          code: z.ZodIssueCode.custom,
          path: [mazhab, 'mazhabId'],
          message: `Rule under rulesByMazhab.${mazhab} must have mazhabId "${mazhab}"`,
        });
      }
    }
  });

export const SlugIdSchema = z
  .string()
  .regex(SLUG_ID_REGEX, 'ID must be lowercase snake_case (a-z, 0-9, underscores)');

export const RecitationSchema = z
  .object({
    ...VerificationMetaShape,
    id: SlugIdSchema,
    variantGroup: SlugIdSchema.optional(),
    isDefaultVariant: z.boolean(),
    titleBM: nonEmptyTrimmedString('titleBM'),
    titleEN: nonEmptyTrimmedString('titleEN'),
    khusyukNoteBM: nonEmptyTrimmedString('khusyukNoteBM').optional(),
    khusyukNoteEN: nonEmptyTrimmedString('khusyukNoteEN').optional(),
    fullArabic: nonEmptyTrimmedString('fullArabic'),
    transliteration: nonEmptyTrimmedString('transliteration').optional(),
    fullTranslationBM: nonEmptyTrimmedString('fullTranslationBM'),
    fullTranslationEN: nonEmptyTrimmedString('fullTranslationEN'),
    audioUrl: nonEmptyTrimmedString('audioUrl').optional(),
    rulesByMazhab: RulesByMazhabSchema,
    tokens: z.array(WordTokenSchema).min(1, 'Recitation must include at least one WordToken'),
  })
  .strict()
  .superRefine((recitation, ctx) => {
    enforceVerifiedMetadata(recitation, ctx);

    recitation.tokens.forEach((token, idx) => {
      const expectedPos = idx + 1;
      if (token.position !== expectedPos) {
        ctx.addIssue({
          code: z.ZodIssueCode.custom,
          path: ['tokens', idx, 'position'],
          message: `WordToken positions must be strictly sequential starting at 1 (expected ${expectedPos}, got ${token.position})`,
        });
      }
    });
  });

export const PrayerStepSchema = z
  .object({
    id: SlugIdSchema,
    order: z.number().int().min(1, 'order must be an integer >= 1'),
    nameBM: nonEmptyTrimmedString('nameBM'),
    nameEN: nonEmptyTrimmedString('nameEN'),
    arabicName: nonEmptyTrimmedString('arabicName'),
    postureDiagram2D: nonEmptyTrimmedString('postureDiagram2D'),
    model3DAnimationKey: nonEmptyTrimmedString('model3DAnimationKey').nullable(),
    rulesByMazhab: RulesByMazhabSchema,
    recitationIds: z.array(SlugIdSchema),
  })
  .strict();

export const PrayerStepSequenceItemSchema = z
  .object({
    stepId: SlugIdSchema,
    rakaatIndex: z.number().int().min(1, 'rakaatIndex must be an integer >= 1'),
    overrides: PartialFiqhRuleSchema.optional(),
    conditionalInclusions: z.array(SlugIdSchema).optional(),
  })
  .strict();

export const PrayerTemplateSchema = z
  .object({
    id: SlugIdSchema,
    type: z.enum(['fardhu', 'sunnah']),
    nameBM: nonEmptyTrimmedString('nameBM'),
    nameEN: nonEmptyTrimmedString('nameEN'),
    rakaatCount: z.number().int().min(1, 'rakaatCount must be an integer >= 1'),
    stepSequence: z
      .array(PrayerStepSequenceItemSchema)
      .min(1, 'PrayerTemplate must have at least one step in stepSequence'),
  })
  .strict()
  .superRefine((prayer, ctx) => {
    prayer.stepSequence.forEach((item, idx) => {
      if (item.rakaatIndex > prayer.rakaatCount) {
        ctx.addIssue({
          code: z.ZodIssueCode.custom,
          path: ['stepSequence', idx, 'rakaatIndex'],
          message: `rakaatIndex (${item.rakaatIndex}) cannot exceed rakaatCount (${prayer.rakaatCount})`,
        });
      }
    });
  });

export const PrayerStepsFileSchema = z.array(PrayerStepSchema);
export const RecitationsFileSchema = z.array(RecitationSchema);
export const PrayerTemplatesFileSchema = z.array(PrayerTemplateSchema);
