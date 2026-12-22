import { describe, expect, it } from 'vitest';
import {
  MAZHAB_LIST,
  buildJurisprudentialMatrix,
  getStandingHandPosture,
  isConditionalInclusionActive,
  resolveRuleForMazhab,
  shouldIncludeForMazhab,
} from '../src/engine/mazhabResolver.js';
import { createStructuralPreviewDataset, resolvePrayerSequence } from '../src/engine/datasetLoader.js';
import { createSyntheticDataset } from './fixtures/syntheticDataset.js';

describe('Phase 4 Multi-Mazhab Resolver & Matrix', () => {
  it('resolves exact mazhab rules, falls back to syafii when missing, and handles empty rule maps', () => {
    const dataset = createSyntheticDataset();
    const recRules = dataset.recitations[0]!.rulesByMazhab;

    const exactHanafi = resolveRuleForMazhab(recRules, 'hanafi');
    expect(exactHanafi?.resolvedMazhab).toBe('hanafi');
    expect(exactHanafi?.isFallbackToSyafii).toBe(false);

    const fallbackMaliki = resolveRuleForMazhab(recRules, 'maliki');
    expect(fallbackMaliki?.resolvedMazhab).toBe('syafii');
    expect(fallbackMaliki?.isFallbackToSyafii).toBe(true);

    expect(resolveRuleForMazhab({}, 'hanbali')).toBeNull();
  });

  it('evaluates standing hand posture (Sadl vs Qabd) and conditional inclusions dynamically', () => {
    expect(MAZHAB_LIST).toEqual(['syafii', 'hanafi', 'maliki', 'hanbali']);
    expect(getStandingHandPosture('maliki')).toBe('sadl');
    expect(getStandingHandPosture('syafii')).toBe('qabd');
    expect(getStandingHandPosture('hanafi')).toBe('qabd');
    expect(getStandingHandPosture('hanbali')).toBe('qabd');

    expect(isConditionalInclusionActive('qunut_subuh', 'syafii')).toBe(true);
    expect(isConditionalInclusionActive('qunut_subuh', 'maliki')).toBe(false);
    expect(isConditionalInclusionActive('qunut_subuh', 'hanafi')).toBe(false);
    expect(isConditionalInclusionActive('qunut_subuh', 'hanbali')).toBe(false);

    expect(isConditionalInclusionActive('qunut_subuh_maliki', 'maliki')).toBe(true);
    expect(isConditionalInclusionActive('qunut_subuh_maliki', 'syafii')).toBe(false);
    expect(isConditionalInclusionActive('qunut_subuh_maliki', 'hanafi')).toBe(false);
    expect(isConditionalInclusionActive('qunut_subuh_maliki', 'hanbali')).toBe(false);

    expect(isConditionalInclusionActive('sadl_posture', 'maliki')).toBe(true);
    expect(isConditionalInclusionActive('sadl_posture', 'syafii')).toBe(false);
    expect(isConditionalInclusionActive('qabd_posture', 'hanafi')).toBe(true);
    expect(isConditionalInclusionActive('qabd_posture', 'maliki')).toBe(false);
    expect(isConditionalInclusionActive('custom_inclusion', 'hanbali')).toBe(true);

    expect(shouldIncludeForMazhab(undefined, 'hanafi')).toBe(true);
    expect(shouldIncludeForMazhab([], 'hanafi')).toBe(true);
    expect(shouldIncludeForMazhab(['qunut_subuh'], 'hanafi')).toBe(false);
    expect(shouldIncludeForMazhab(['qunut_subuh'], 'syafii')).toBe(true);
    expect(shouldIncludeForMazhab(['qunut_subuh'], 'maliki')).toBe(false);
    expect(shouldIncludeForMazhab(['qunut_subuh_maliki'], 'maliki')).toBe(true);
    expect(shouldIncludeForMazhab(['qunut_subuh_maliki'], 'syafii')).toBe(false);
  });

  it('dynamically rewrites prayer step sequence for Qunut across mazhabs and builds matrix rows', () => {
    const preview = createStructuralPreviewDataset();
    const fardhuPrayer = preview.prayers.find((p) => p.type === 'fardhu')!;

    const syafiiSeq = resolvePrayerSequence(preview, fardhuPrayer, 'syafii');
    const hanafiSeq = resolvePrayerSequence(preview, fardhuPrayer, 'hanafi');
    expect(syafiiSeq.some((e) => e.step.id === 'preview_step_qunut')).toBe(true);
    expect(hanafiSeq.some((e) => e.step.id === 'preview_step_qunut')).toBe(false);
    expect(syafiiSeq.length).toBe(hanafiSeq.length + 1);

    const matrix = buildJurisprudentialMatrix(preview);
    expect(matrix.length).toBe(preview.steps.length + preview.recitations.length);
    expect(matrix[0]!.scope).toBe('posture');
    expect(matrix[matrix.length - 1]!.scope).toBe('recitation');
  });
});
