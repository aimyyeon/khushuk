import { mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { afterEach, describe, expect, it } from 'vitest';
import { loadValidatedDatasetFromDir } from '../src/validators/datasetFsLoader.js';
import { validateRawDataset } from '../src/validators/datasetValidator.js';
import { createSyntheticDataset } from './fixtures/syntheticDataset.js';

const tempDirs: string[] = [];

afterEach(() => {
  while (tempDirs.length > 0) {
    const dir = tempDirs.pop()!;
    rmSync(dir, { recursive: true, force: true });
  }
});

function writeTempDataset(raw: { steps: unknown; recitations: unknown; prayers: unknown }): string {
  const dir = mkdtempSync(join(tmpdir(), 'khusyuk-test-'));
  tempDirs.push(dir);
  writeFileSync(join(dir, 'steps.json'), JSON.stringify(raw.steps), 'utf-8');
  writeFileSync(join(dir, 'recitations.json'), JSON.stringify(raw.recitations), 'utf-8');
  writeFileSync(join(dir, 'prayers.json'), JSON.stringify(raw.prayers), 'utf-8');
  return dir;
}

describe('Dataset Validator', () => {
  it('passes valid synthetic dataset in development mode and tracks stats', () => {
    const dataset = createSyntheticDataset();
    const result = validateRawDataset(dataset, { strictVerified: false });

    expect(result.valid).toBe(true);
    expect(result.errors).toHaveLength(0);
    expect(result.warnings).toHaveLength(0);
    expect(result.stats.stepCount).toBe(2);
    expect(result.stats.recitationCount).toBe(2);
    expect(result.stats.prayerCount).toBe(1);
    expect(result.stats.tokenCount).toBe(3);
    expect(result.stats.verificationBreakdown.peer_reviewed).toBe(2);
    expect(result.stats.verificationBreakdown.verified_by_asatizah).toBe(6);
  });

  it('blocks peer_reviewed/draft records in strict production verification mode', () => {
    const dataset = createSyntheticDataset();
    const result = validateRawDataset(dataset, { strictVerified: true });

    expect(result.valid).toBe(false);
    expect(result.errors.some((e) => e.scope === 'verification_gate')).toBe(true);

    // Promote remaining peer_reviewed entries to verified_by_asatizah
    const altRec = dataset.recitations[1]!;
    altRec.verificationStatus = 'verified_by_asatizah';
    altRec.verifiedBy = 'Test Scholar C';
    altRec.verifiedDate = '2026-12-22';
    altRec.rulesByMazhab.syafii!.verificationStatus = 'verified_by_asatizah';
    altRec.rulesByMazhab.syafii!.verifiedBy = 'Test Scholar C';
    altRec.rulesByMazhab.syafii!.verifiedDate = '2026-12-22';

    const strictPass = validateRawDataset(dataset, { strictVerified: true });
    expect(strictPass.valid).toBe(true);
    expect(strictPass.errors).toHaveLength(0);
  });

  it('catches duplicate IDs, duplicate step orders, and broken cross-references', () => {
    const dataset = createSyntheticDataset();
    // Duplicate step ID & order
    dataset.steps.push(structuredClone(dataset.steps[0]!));
    // Broken recitation reference on step
    dataset.steps[0]!.recitationIds.push('nonexistent_recitation');
    // Broken step reference on prayer
    dataset.prayers[0]!.stepSequence[0]!.stepId = 'nonexistent_step';

    const result = validateRawDataset(dataset);
    expect(result.valid).toBe(false);
    expect(result.errors.some((e) => e.message.includes('Duplicate id'))).toBe(true);
    expect(result.errors.some((e) => e.message.includes('Duplicate step order'))).toBe(true);
    expect(result.errors.some((e) => e.message.includes('nonexistent_recitation'))).toBe(true);
    expect(result.errors.some((e) => e.message.includes('nonexistent_step'))).toBe(true);
  });

  it('enforces exactly one default variant per variantGroup', () => {
    const dataset = createSyntheticDataset();
    dataset.recitations[1]!.isDefaultVariant = true; // now 2 defaults in sample_group

    const result = validateRawDataset(dataset);
    expect(result.valid).toBe(false);
    expect(result.errors.some((e) => e.path.includes('variantGroup.sample_group'))).toBe(true);
  });

  it('reports Zod errors cleanly for malformed top-level payloads', () => {
    const result = validateRawDataset({
      steps: 'not-an-array',
      recitations: [{}],
      prayers: null,
    });
    expect(result.valid).toBe(false);
    expect(result.errors.some((e) => e.scope === 'steps' && e.path === '(root)')).toBe(true);
    expect(result.errors.some((e) => e.scope === 'recitations')).toBe(true);
    expect(result.errors.some((e) => e.scope === 'prayers' && e.path === '(root)')).toBe(true);
  });

  it('emits an informational warning when all dataset stores are empty', () => {
    const result = validateRawDataset({ steps: [], recitations: [], prayers: [] });
    expect(result.valid).toBe(true);
    expect(result.warnings).toHaveLength(1);
    expect(result.warnings[0]!.message).toContain('empty');
  });

  it('loads and validates JSON files from disk via loadValidatedDatasetFromDir', () => {
    const dataset = createSyntheticDataset();
    const dir = writeTempDataset(dataset);

    const loaded = loadValidatedDatasetFromDir(dir);
    expect(loaded.result.valid).toBe(true);
    expect(loaded.dataset.steps).toHaveLength(2);

    const badDir = writeTempDataset({ steps: [{ invalid: true }], recitations: [], prayers: [] });
    expect(() => loadValidatedDatasetFromDir(badDir)).toThrowError(/Dataset validation failed/);
  });
});
