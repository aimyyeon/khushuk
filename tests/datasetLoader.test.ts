import { describe, expect, it } from 'vitest';
import {
  createStructuralPreviewDataset,
  getVariantTabLabel,
  groupRecitationsByVariant,
  parseAndValidateDatasetBundle,
  resolvePrayerSequence,
  resolvePreferredVariantId,
} from '../src/engine/datasetLoader.js';
import type { Recitation } from '../src/types/domain.js';
import { createSyntheticDataset } from './fixtures/syntheticDataset.js';

function makeStubRecitation(
  id: string,
  variantGroup: string | undefined,
  isDefaultVariant: boolean,
  titleBM: string,
  titleEN: string
): Recitation {
  const base = createSyntheticDataset().recitations[0]!;
  return {
    ...base,
    id,
    variantGroup,
    isDefaultVariant,
    titleBM,
    titleEN,
  };
}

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

  it('resolves preferred variant IDs by active prayer and mazhab with safe fallbacks', () => {
    expect(resolvePreferredVariantId([], 'syafii')).toBe('');

    const single = [makeStubRecitation('only_one', undefined, false, 'Single BM', 'Single EN')];
    expect(resolvePreferredVariantId(single, 'syafii')).toBe('only_one');

    const niatVariants = [
      makeStubRecitation('rec_niat', 'lafaz_niat', true, 'Lafaz Niat Solat Subuh — Contoh JAKIM', 'Niyyah Formula for Subuh — JAKIM Example'),
      makeStubRecitation('rec_niat_zohor', 'lafaz_niat', false, 'Lafaz Niat Solat Zohor — Contoh JAKIM', 'Niyyah Formula for Zohor (Dhuhr) — JAKIM Example'),
      makeStubRecitation('rec_niat_dhuha', 'lafaz_niat', false, 'Lafaz Niat Solat Sunat Dhuha — Contoh JAKIM', 'Niyyah Formula for Dhuha — JAKIM Example'),
    ];
    expect(resolvePreferredVariantId(niatVariants, 'syafii', 'fardhu_zohor')).toBe('rec_niat_zohor');
    expect(resolvePreferredVariantId(niatVariants, 'syafii', 'sunnah_dhuha')).toBe('rec_niat_dhuha');
    expect(resolvePreferredVariantId(niatVariants, 'syafii', 'unknown_prayer')).toBe('rec_niat');

    const iftitahVariants = [
      makeStubRecitation('rec_iftitah_wajjahtu', 'doa_iftitah', true, 'Doa Iftitah — Wajjahtu', 'Doa Iftitah — Wajjahtu'),
      makeStubRecitation('rec_iftitah', 'doa_iftitah', false, 'Doa Iftitah — Subhanakallahumma', 'Doa Iftitah — Subhanakallahumma'),
    ];
    expect(resolvePreferredVariantId(iftitahVariants, 'syafii')).toBe('rec_iftitah_wajjahtu');
    expect(resolvePreferredVariantId(iftitahVariants, 'hanafi')).toBe('rec_iftitah');
    expect(resolvePreferredVariantId(iftitahVariants, 'hanbali')).toBe('rec_iftitah');

    const tashAwalVariants = [
      makeStubRecitation('rec_tasyahhud_awal', 'tasyahhud_awal', true, 'Tasyahhud Awal — Ibnu Abbas', 'First Tasyahhud — Ibn Abbas'),
      makeStubRecitation('rec_tasyahhud_awal_ibn_masud', 'tasyahhud_awal', false, "Tasyahhud Awal — Ibnu Mas'ud", "First Tasyahhud — Ibn Mas'ud"),
    ];
    expect(resolvePreferredVariantId(tashAwalVariants, 'syafii')).toBe('rec_tasyahhud_awal');
    expect(resolvePreferredVariantId(tashAwalVariants, 'hanafi')).toBe('rec_tasyahhud_awal_ibn_masud');

    const tashAkhirVariants = [
      makeStubRecitation('rec_tasyahhud_akhir', 'tasyahhud_akhir', true, 'Tasyahhud Akhir — Ibnu Abbas', 'Final Tasyahhud — Ibn Abbas'),
      makeStubRecitation('rec_tasyahhud_akhir_ibn_masud', 'tasyahhud_akhir', false, "Tasyahhud Akhir — Ibnu Mas'ud", "Final Tasyahhud — Ibn Mas'ud"),
    ];
    expect(resolvePreferredVariantId(tashAkhirVariants, 'syafii')).toBe('rec_tasyahhud_akhir');
    expect(resolvePreferredVariantId(tashAkhirVariants, 'maliki')).toBe('rec_tasyahhud_akhir_ibn_masud');
  });

  it('derives concise variant tab labels across BM and EN titles', () => {
    expect(
      getVariantTabLabel(
        { variantGroup: 'lafaz_niat', titleBM: 'Lafaz Niat Solat Zohor — Contoh JAKIM', titleEN: 'Niyyah Formula for Zohor (Dhuhr) — JAKIM Example' },
        'bm'
      )
    ).toBe('Zohor');
    expect(
      getVariantTabLabel(
        { variantGroup: 'lafaz_niat', titleBM: 'Lafaz Niat Solat Sunat Dhuha — Contoh JAKIM', titleEN: 'Niyyah Formula for Dhuha — JAKIM Example' },
        'en'
      )
    ).toBe('Dhuha');
    expect(
      getVariantTabLabel(
        { variantGroup: 'surah_pilihan', titleBM: 'Surah Al-Ikhlas — 4 Ayat', titleEN: 'Surah Al-Ikhlas — 4 Verses' },
        'bm'
      )
    ).toBe('Surah Al-Ikhlas');
    expect(
      getVariantTabLabel(
        { variantGroup: 'doa_iftitah', titleBM: 'Doa Iftitah — Subhanakallahumma', titleEN: 'Doa Iftitah — Subhanakallahumma' },
        'en'
      )
    ).toBe('Subhanakallahumma');
    expect(
      getVariantTabLabel(
        { variantGroup: 'preview_opening_group', titleBM: '[Pratonton] Bacaan A', titleEN: '[Preview] Recitation A' },
        'en'
      )
    ).toBe('[Preview] Recitation A');
  });
});
