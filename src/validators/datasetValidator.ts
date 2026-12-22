import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import type { ZodError } from 'zod';
import {
  MAZHAB_IDS,
  PrayerStepsFileSchema,
  PrayerTemplatesFileSchema,
  RecitationsFileSchema,
} from '../schemas/index.js';
import type {
  FiqhRule,
  KhushukDataset,
  PrayerStep,
  PrayerTemplate,
  Recitation,
  VerificationStatus,
} from '../types/domain.js';

export interface ValidationIssue {
  scope: 'steps' | 'recitations' | 'prayers' | 'cross_reference' | 'verification_gate';
  path: string;
  message: string;
}

export interface VerificationCounts {
  draft: number;
  peer_reviewed: number;
  verified_by_asatizah: number;
}

export interface ValidationStats {
  stepCount: number;
  recitationCount: number;
  prayerCount: number;
  tokenCount: number;
  verificationBreakdown: VerificationCounts;
}

export interface ValidationResult {
  valid: boolean;
  errors: ValidationIssue[];
  warnings: ValidationIssue[];
  stats: ValidationStats;
}

export interface ValidateDatasetOptions {
  /**
   * When true (production builds), every record and fiqh rule must have
   * verificationStatus === 'verified_by_asatizah'.
   */
  strictVerified?: boolean;
}

function formatZodIssues(
  scope: 'steps' | 'recitations' | 'prayers',
  error: ZodError
): ValidationIssue[] {
  return error.issues.map((issue) => ({
    scope,
    path: issue.path.length > 0 ? issue.path.join('.') : '(root)',
    message: issue.message,
  }));
}

function checkUniqueIds(
  scope: 'steps' | 'recitations' | 'prayers',
  items: ReadonlyArray<{ id: string }>,
  errors: ValidationIssue[]
): Set<string> {
  const seen = new Set<string>();
  items.forEach((item, index) => {
    if (seen.has(item.id)) {
      errors.push({
        scope,
        path: `[${index}].id`,
        message: `Duplicate id "${item.id}" in ${scope}`,
      });
    } else {
      seen.add(item.id);
    }
  });
  return seen;
}

function tallyAndGateRule(
  rule: FiqhRule,
  path: string,
  strictVerified: boolean,
  breakdown: VerificationCounts,
  errors: ValidationIssue[]
): void {
  breakdown[rule.verificationStatus] += 1;
  if (strictVerified && rule.verificationStatus !== 'verified_by_asatizah') {
    errors.push({
      scope: 'verification_gate',
      path,
      message: `Production gate failed: status is "${rule.verificationStatus}" (must be "verified_by_asatizah")`,
    });
  }
}

function tallyStatus(
  status: VerificationStatus,
  path: string,
  strictVerified: boolean,
  breakdown: VerificationCounts,
  errors: ValidationIssue[]
): void {
  breakdown[status] += 1;
  if (strictVerified && status !== 'verified_by_asatizah') {
    errors.push({
      scope: 'verification_gate',
      path,
      message: `Production gate failed: status is "${status}" (must be "verified_by_asatizah")`,
    });
  }
}

export function validateRawDataset(
  raw: {
    steps: unknown;
    recitations: unknown;
    prayers: unknown;
  },
  options: ValidateDatasetOptions = {}
): ValidationResult {
  const strictVerified = options.strictVerified ?? false;
  const errors: ValidationIssue[] = [];
  const warnings: ValidationIssue[] = [];
  const verificationBreakdown: VerificationCounts = {
    draft: 0,
    peer_reviewed: 0,
    verified_by_asatizah: 0,
  };

  const stepsResult = PrayerStepsFileSchema.safeParse(raw.steps);
  const recitationsResult = RecitationsFileSchema.safeParse(raw.recitations);
  const prayersResult = PrayerTemplatesFileSchema.safeParse(raw.prayers);

  if (!stepsResult.success) {
    errors.push(...formatZodIssues('steps', stepsResult.error));
  }
  if (!recitationsResult.success) {
    errors.push(...formatZodIssues('recitations', recitationsResult.error));
  }
  if (!prayersResult.success) {
    errors.push(...formatZodIssues('prayers', prayersResult.error));
  }

  const steps: PrayerStep[] = stepsResult.success ? stepsResult.data : [];
  const recitations: Recitation[] = recitationsResult.success ? recitationsResult.data : [];
  const prayers: PrayerTemplate[] = prayersResult.success ? prayersResult.data : [];

  const stepIds = checkUniqueIds('steps', steps, errors);
  const recitationIds = checkUniqueIds('recitations', recitations, errors);
  checkUniqueIds('prayers', prayers, errors);

  // Unique step order numbers
  const seenOrders = new Set<number>();
  steps.forEach((step, idx) => {
    if (seenOrders.has(step.order)) {
      errors.push({
        scope: 'steps',
        path: `[${idx}].order`,
        message: `Duplicate step order ${step.order} on step "${step.id}"`,
      });
    } else {
      seenOrders.add(step.order);
    }

    for (const mazhab of MAZHAB_IDS) {
      const rule = step.rulesByMazhab[mazhab];
      if (rule) {
        tallyAndGateRule(
          rule,
          `steps.${step.id}.rulesByMazhab.${mazhab}`,
          strictVerified,
          verificationBreakdown,
          errors
        );
      }
    }

    // Cross-reference: step.recitationIds -> recitations
    step.recitationIds.forEach((recId, rIdx) => {
      if (!recitationIds.has(recId)) {
        errors.push({
          scope: 'cross_reference',
          path: `steps.${step.id}.recitationIds[${rIdx}]`,
          message: `Referenced recitation "${recId}" does not exist in recitations dataset`,
        });
      }
    });
  });

  // Recitations: variant group integrity + verification tally
  const variantGroups = new Map<string, { defaultCount: number; ids: string[] }>();
  let tokenCount = 0;

  recitations.forEach((rec) => {
    tokenCount += rec.tokens.length;

    tallyStatus(
      rec.verificationStatus,
      `recitations.${rec.id}`,
      strictVerified,
      verificationBreakdown,
      errors
    );

    for (const mazhab of MAZHAB_IDS) {
      const rule = rec.rulesByMazhab[mazhab];
      if (rule) {
        tallyAndGateRule(
          rule,
          `recitations.${rec.id}.rulesByMazhab.${mazhab}`,
          strictVerified,
          verificationBreakdown,
          errors
        );
      }
    }

    if (rec.variantGroup) {
      const entry = variantGroups.get(rec.variantGroup) ?? { defaultCount: 0, ids: [] };
      if (rec.isDefaultVariant) {
        entry.defaultCount += 1;
      }
      entry.ids.push(rec.id);
      variantGroups.set(rec.variantGroup, entry);
    }
  });

  for (const [groupName, info] of variantGroups.entries()) {
    if (info.defaultCount !== 1) {
      errors.push({
        scope: 'cross_reference',
        path: `recitations.variantGroup.${groupName}`,
        message: `Variant group "${groupName}" must have exactly 1 default variant (found ${info.defaultCount} across [${info.ids.join(', ')}])`,
      });
    }
  }

  // Prayers: cross-reference stepSequence.stepId -> steps
  prayers.forEach((prayer) => {
    prayer.stepSequence.forEach((seqItem, idx) => {
      if (!stepIds.has(seqItem.stepId)) {
        errors.push({
          scope: 'cross_reference',
          path: `prayers.${prayer.id}.stepSequence[${idx}].stepId`,
          message: `Referenced step "${seqItem.stepId}" does not exist in steps dataset`,
        });
      }

      if (seqItem.overrides?.verificationStatus) {
        tallyStatus(
          seqItem.overrides.verificationStatus,
          `prayers.${prayer.id}.stepSequence[${idx}].overrides`,
          strictVerified,
          verificationBreakdown,
          errors
        );
      }
    });
  });

  if (steps.length === 0 && recitations.length === 0 && prayers.length === 0) {
    warnings.push({
      scope: 'verification_gate',
      path: '(dataset)',
      message:
        'Dataset stores are currently empty. Populate manually curated, source-verified records in src/data/ per Zero AI-Generated Religious Content Policy.',
    });
  }

  return {
    valid: errors.length === 0,
    errors,
    warnings,
    stats: {
      stepCount: steps.length,
      recitationCount: recitations.length,
      prayerCount: prayers.length,
      tokenCount,
      verificationBreakdown,
    },
  };
}

function readJsonFile(filePath: string): unknown {
  const raw = readFileSync(filePath, 'utf-8');
  return JSON.parse(raw) as unknown;
}

export function loadRawDatasetFromDir(dataDir: string): {
  steps: unknown;
  recitations: unknown;
  prayers: unknown;
} {
  return {
    steps: readJsonFile(join(dataDir, 'steps.json')),
    recitations: readJsonFile(join(dataDir, 'recitations.json')),
    prayers: readJsonFile(join(dataDir, 'prayers.json')),
  };
}

export function loadValidatedDatasetFromDir(
  dataDir: string,
  options: ValidateDatasetOptions = {}
): { dataset: KhushukDataset; result: ValidationResult } {
  const raw = loadRawDatasetFromDir(dataDir);
  const result = validateRawDataset(raw, options);
  if (!result.valid) {
    const summary = result.errors.map((e) => `[${e.scope}] ${e.path}: ${e.message}`).join('\n');
    throw new Error(`Dataset validation failed with ${result.errors.length} error(s):\n${summary}`);
  }
  return {
    dataset: {
      steps: raw.steps as PrayerStep[],
      recitations: raw.recitations as Recitation[],
      prayers: raw.prayers as PrayerTemplate[],
    },
    result,
  };
}
