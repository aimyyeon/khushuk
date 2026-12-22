import { describe, expect, it } from 'vitest';
import {
  createStructuralPreviewDataset,
  groupRecitationsByVariant,
  parseAndValidateDatasetBundle,
  resolvePrayerSequence,
} from '../src/engine/datasetLoader.js';
import { createSyntheticDataset } from './fixtures/syntheticDataset.js';

describe('Dataset Loader & Sequence Resolver', () => {
  it('validates the structural preview dataset cleanly', () => {
    const preview = createStructuralPreviewDataset();
    const bundle = parseAndValidateDatasetBundle(preview, true);

    expect(bundle.validation.valid).toBe(true);
    expect(bundle.isEmpty).toBe(false);
    expect(bundle.isPreviewMode).toBe(true);
    expect(bundle.dataset.steps.length).toBeGreaterThanOrEqual(4);
  });

  it('returns empty safe dataset when raw input fails Zod validation', () => {
    const bad = parseAndValidateDatasetBundle({
      steps: [{ invalid: true }],
      recitations: [],
      prayers: [],
    });

    expect(bad.validation.valid).toBe(false);
    expect(bad.isEmpty).toBe(true);
    expect(bad.dataset.steps).toEqual([]);
  });

  it('resolves PrayerTemplate sequences with overrides and skips dangling references safely', () => {
    const dataset = createSyntheticDataset();
    const prayer = dataset.prayers[0]!;

    // Add a dangling step & a step without syafii rule to verify defensive guards
    const brokenStep = structuredClone(dataset.steps[0]!);
    brokenStep.id = 'no_syafii_step';
    brokenStep.rulesByMazhab = {};
    dataset.steps.push(brokenStep);

    prayer.stepSequence.push(
      { stepId: 'missing_step', rakaatIndex: 1 },
      { stepId: 'no_syafii_step', rakaatIndex: 2 }
    );

    const resolved = resolvePrayerSequence(dataset, prayer);
    expect(resolved).toHaveLength(2);
    expect(resolved[0]!.step.id).toBe('sample_step_one');
    expect(resolved[1]!.effectiveSyafiiRule.classification).toBe('sunat_abad');
    expect(resolved[1]!.conditionalInclusions).toEqual(['sample_optional_segment']);
  });

  it('groups recitations by variantGroup or standalone id', () => {
    const preview = createStructuralPreviewDataset();
    const grouped = groupRecitationsByVariant(preview.recitations);
    const openingGroup = grouped.find((g) => g.groupKey === 'preview_opening_group');
    expect(openingGroup?.variants).toHaveLength(2);
    expect(grouped.some((g) => g.groupKey === 'preview_rec_ruku')).toBe(true);
  });
});
