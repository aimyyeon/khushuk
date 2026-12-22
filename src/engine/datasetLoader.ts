import type {
  FiqhRule,
  KhushukDataset,
  PrayerStep,
  PrayerTemplate,
  Recitation,
} from '../types/domain.js';
import { validateRawDataset, type ValidationResult } from '../validators/datasetValidator.js';

export interface ResolvedStepEntry {
  sequenceIndex: number;
  rakaatIndex: number;
  step: PrayerStep;
  effectiveSyafiiRule: FiqhRule;
  recitations: Recitation[];
  conditionalInclusions: string[];
}

export interface DatasetLoadBundle {
  dataset: KhushukDataset;
  validation: ValidationResult;
  isEmpty: boolean;
  isPreviewMode: boolean;
}

export function resolvePrayerSequence(
  dataset: KhushukDataset,
  prayer: PrayerTemplate
): ResolvedStepEntry[] {
  const stepById = new Map(dataset.steps.map((s) => [s.id, s]));
  const recitationById = new Map(dataset.recitations.map((r) => [r.id, r]));

  const entries: ResolvedStepEntry[] = [];

  prayer.stepSequence.forEach((seqItem, idx) => {
    const step = stepById.get(seqItem.stepId);
    if (!step) {
      return;
    }
    const baseRule = step.rulesByMazhab.syafii;
    if (!baseRule) {
      return;
    }
    const effectiveSyafiiRule: FiqhRule = seqItem.overrides
      ? { ...baseRule, ...seqItem.overrides }
      : baseRule;

    const recitations = step.recitationIds
      .map((id) => recitationById.get(id))
      .filter((r): r is Recitation => r !== undefined);

    entries.push({
      sequenceIndex: idx,
      rakaatIndex: seqItem.rakaatIndex,
      step,
      effectiveSyafiiRule,
      recitations,
      conditionalInclusions: seqItem.conditionalInclusions ?? [],
    });
  });

  return entries;
}

export function groupRecitationsByVariant(
  recitations: ReadonlyArray<Recitation>
): Array<{ groupKey: string; variants: Recitation[] }> {
  const groups = new Map<string, Recitation[]>();
  for (const rec of recitations) {
    const key = rec.variantGroup ?? rec.id;
    const list = groups.get(key) ?? [];
    list.push(rec);
    groups.set(key, list);
  }
  return Array.from(groups.entries()).map(([groupKey, variants]) => ({
    groupKey,
    variants,
  }));
}

export function parseAndValidateDatasetBundle(
  raw: { steps: unknown; recitations: unknown; prayers: unknown },
  isPreviewMode = false
): DatasetLoadBundle {
  const validation = validateRawDataset(raw, { strictVerified: false });
  const dataset: KhushukDataset = validation.valid
    ? {
        steps: raw.steps as PrayerStep[],
        recitations: raw.recitations as Recitation[],
        prayers: raw.prayers as PrayerTemplate[],
      }
    : { steps: [], recitations: [], prayers: [] };

  const isEmpty =
    dataset.steps.length === 0 &&
    dataset.recitations.length === 0 &&
    dataset.prayers.length === 0;

  return {
    dataset,
    validation,
    isEmpty,
    isPreviewMode,
  };
}

/**
 * Strictly non-religious structural preview dataset so reviewers can test
 * every Phase 2 MVP UI mechanic (Flow, Badges, Citation Drawer, Word Inspector,
 * 2D SVG Posture Hotspots, Active Recall Quiz) without violating the PRD's
 * Zero AI-Generated Religious Content Policy.
 */
export function createStructuralPreviewDataset(): KhushukDataset {
  const recitations: Recitation[] = [
    {
      id: 'preview_rec_opening',
      variantGroup: 'preview_opening_group',
      isDefaultVariant: true,
      titleBM: '[Pratonton] Bacaan Pembukaan A',
      titleEN: '[Preview] Opening Recitation A',
      khushukNoteBM:
        'Kad Refleksi Khushuk (Pratonton Struktur): Di sinilah penghayatan rohani dipaparkan sebelum pecah kata.',
      khushukNoteEN:
        'Khushuk Reflection Card (Structural Preview): Spiritual context appears here above the lexical breakdown.',
      fullArabic: '[نص عربي تجريبي ١] [نص عربي تجريبي ٢] [نص عربي تجريبي ٣]',
      transliteration: '[preview-rumi-1] [preview-rumi-2] [preview-rumi-3]',
      fullTranslationBM: '[Pratonton] Terjemahan penuh bacaan pembukaan untuk semakan antaramuka.',
      fullTranslationEN: '[Preview] Full opening recitation translation for UI verification.',
      sourceCitation: '[Preview Fixture] Replace via curated src/data/recitations.json',
      verificationStatus: 'draft',
      rulesByMazhab: {
        syafii: {
          mazhabId: 'syafii',
          classification: 'rukun_qauli',
          requiresTumaninah: false,
          summaryBM:
            '[Pratonton] Contoh lencana Rukun Qauli (merah). Klik mana-mana lencana fiqh untuk membuka Citation Drawer.',
          summaryEN:
            '[Preview] Sample Rukun Qauli badge (red). Click any fiqh badge to open the Citation Drawer.',
          sourceCitation: '[Preview Fixture] Replace via curated src/data/recitations.json',
          verificationStatus: 'draft',
        },
      },
      tokens: [
        {
          position: 1,
          arabic: '[كلمة ١]',
          transliteration: 'kalimah-1',
          rootArabic: '[جذر ١]',
          literalBM: '[Harfiah 1]',
          literalEN: '[Literal 1]',
          contextualBM: '[Maksud konteks perkataan pertama dalam pratonton]',
          contextualEN: '[Contextual meaning of the first preview token]',
        },
        {
          position: 2,
          arabic: '[كلمة ٢]',
          transliteration: 'kalimah-2',
          rootArabic: '[جذر ٢]',
          literalBM: '[Harfiah 2]',
          literalEN: '[Literal 2]',
          contextualBM: '[Maksud konteks perkataan kedua dalam pratonton]',
          contextualEN: '[Contextual meaning of the second preview token]',
        },
        {
          position: 3,
          arabic: '[كلمة ٣]',
          transliteration: 'kalimah-3',
          rootArabic: '[جذر ٣]',
          literalBM: '[Harfiah 3]',
          literalEN: '[Literal 3]',
          contextualBM: '[Maksud konteks perkataan ketiga dalam pratonton]',
          contextualEN: '[Contextual meaning of the third preview token]',
        },
      ],
    },
    {
      id: 'preview_rec_opening_alt',
      variantGroup: 'preview_opening_group',
      isDefaultVariant: false,
      titleBM: '[Pratonton] Bacaan Pembukaan B (Varian)',
      titleEN: '[Preview] Opening Recitation B (Variant)',
      fullArabic: '[نص بديل ١] [نص بديل ٢]',
      fullTranslationBM: '[Pratonton] Contoh varian alternatif dalam variantGroup yang sama.',
      fullTranslationEN: '[Preview] Sample alternative variant inside the same variantGroup.',
      sourceCitation: '[Preview Fixture] Replace via curated src/data/recitations.json',
      verificationStatus: 'draft',
      rulesByMazhab: {
        syafii: {
          mazhabId: 'syafii',
          classification: 'sunat_haiat',
          requiresTumaninah: false,
          summaryBM: '[Pratonton] Contoh lencana Sunat Hai\'at (hijau).',
          summaryEN: '[Preview] Sample Sunat Hai\'at badge (green).',
          sourceCitation: '[Preview Fixture] Replace via curated src/data/recitations.json',
          verificationStatus: 'draft',
        },
      },
      tokens: [
        {
          position: 1,
          arabic: '[بديل ١]',
          literalBM: '[Harfiah Alternatif 1]',
          literalEN: '[Alt Literal 1]',
          contextualBM: '[Konteks alternatif pertama]',
          contextualEN: '[First alternative context]',
        },
        {
          position: 2,
          arabic: '[بديل ٢]',
          literalBM: '[Harfiah Alternatif 2]',
          literalEN: '[Alt Literal 2]',
          contextualBM: '[Konteks alternatif kedua]',
          contextualEN: '[Second alternative context]',
        },
      ],
    },
    {
      id: 'preview_rec_ruku',
      isDefaultVariant: true,
      titleBM: '[Pratonton] Bacaan Postur Tunduk',
      titleEN: '[Preview] Bowing Posture Recitation',
      khushukNoteBM: 'Pratonton kad refleksi bagi postur tunduk dengan keperluan tuma\'ninah.',
      khushukNoteEN: 'Preview reflection card for bowing posture paired with tumaninah.',
      fullArabic: '[تسبيح تجريبي ١] [تسبيح تجريبي ٢]',
      fullTranslationBM: '[Pratonton] Terjemahan bacaan postur tunduk.',
      fullTranslationEN: '[Preview] Bowing posture recitation translation.',
      sourceCitation: '[Preview Fixture] Replace via curated src/data/recitations.json',
      verificationStatus: 'draft',
      rulesByMazhab: {
        syafii: {
          mazhabId: 'syafii',
          classification: 'sunat_haiat',
          requiresTumaninah: false,
          summaryBM: '[Pratonton] Bacaan segmen bertaraf Sunat Hai\'at walaupun postur bertaraf Rukun Fi\'li.',
          summaryEN: '[Preview] Segment-level Sunat Hai\'at badge alongside step-level Rukun Fi\'li.',
          sourceCitation: '[Preview Fixture] Replace via curated src/data/recitations.json',
          verificationStatus: 'draft',
        },
      },
      tokens: [
        {
          position: 1,
          arabic: '[ركوع ١]',
          literalBM: '[Harfiah Tunduk 1]',
          literalEN: '[Bowing Literal 1]',
          contextualBM: '[Konteks tunduk 1]',
          contextualEN: '[Bowing context 1]',
        },
        {
          position: 2,
          arabic: '[ركوع ٢]',
          literalBM: '[Harfiah Tunduk 2]',
          literalEN: '[Bowing Literal 2]',
          contextualBM: '[Konteks tunduk 2]',
          contextualEN: '[Bowing context 2]',
        },
      ],
    },
    {
      id: 'preview_rec_sujud',
      isDefaultVariant: true,
      titleBM: '[Pratonton] Bacaan Postur 7 Anggota',
      titleEN: '[Preview] 7-Point Grounding Recitation',
      fullArabic: '[سجود تجريبي ١] [سجود تجريبي ٢]',
      fullTranslationBM: '[Pratonton] Terjemahan bacaan postur 7 titik anggota.',
      fullTranslationEN: '[Preview] 7-point posture recitation translation.',
      sourceCitation: '[Preview Fixture] Replace via curated src/data/recitations.json',
      verificationStatus: 'draft',
      rulesByMazhab: {
        syafii: {
          mazhabId: 'syafii',
          classification: 'sunat_abad',
          requiresTumaninah: false,
          summaryBM: '[Pratonton] Contoh lencana Sunat Ab\'ad (biru) bagi ujian modul kuiz.',
          summaryEN: '[Preview] Sample Sunat Ab\'ad badge (blue) for quiz & drawer testing.',
          sourceCitation: '[Preview Fixture] Replace via curated src/data/recitations.json',
          verificationStatus: 'draft',
        },
      },
      tokens: [
        {
          position: 1,
          arabic: '[سجود ١]',
          literalBM: '[Harfiah Sujud 1]',
          literalEN: '[Prostration Literal 1]',
          contextualBM: '[Konteks sujud 1]',
          contextualEN: '[Prostration context 1]',
        },
        {
          position: 2,
          arabic: '[سجود ٢]',
          literalBM: '[Harfiah Sujud 2]',
          literalEN: '[Prostration Literal 2]',
          contextualBM: '[Konteks sujud 2]',
          contextualEN: '[Prostration context 2]',
        },
      ],
    },
  ];

  const steps: PrayerStep[] = [
    {
      id: 'preview_step_qiyam',
      order: 1,
      nameBM: '[Pratonton] Berdiri Tegak (Qiyam)',
      nameEN: '[Preview] Standing Upright (Qiyam)',
      arabicName: '[قيام]',
      postureDiagram2D: 'qiyam',
      model3DAnimationKey: null,
      rulesByMazhab: {
        syafii: {
          mazhabId: 'syafii',
          classification: 'rukun_fili',
          requiresTumaninah: false,
          summaryBM: '[Pratonton] Contoh langkah pertama dengan diagram 2D Qiyam.',
          summaryEN: '[Preview] Sample first step demonstrating the 2D Qiyam SVG diagram.',
          sourceCitation: '[Preview Fixture] Replace via curated src/data/steps.json',
          verificationStatus: 'draft',
        },
      },
      recitationIds: ['preview_rec_opening', 'preview_rec_opening_alt'],
    },
    {
      id: 'preview_step_ruku',
      order: 2,
      nameBM: '[Pratonton] Postur Tunduk (Ruku\')',
      nameEN: '[Preview] Bowing Posture (Ruku\')',
      arabicName: '[ركوع]',
      postureDiagram2D: 'ruku',
      model3DAnimationKey: null,
      rulesByMazhab: {
        syafii: {
          mazhabId: 'syafii',
          classification: 'rukun_fili',
          requiresTumaninah: true,
          summaryBM: '[Pratonton] Contoh postur yang memerlukan Tuma\'ninah dan penjajaran tulang belakang.',
          summaryEN: '[Preview] Sample posture requiring Tuma\'ninah and horizontal spinal alignment.',
          sourceCitation: '[Preview Fixture] Replace via curated src/data/steps.json',
          verificationStatus: 'draft',
        },
      },
      recitationIds: ['preview_rec_ruku'],
    },
    {
      id: 'preview_step_sujud',
      order: 3,
      nameBM: '[Pratonton] Postur Sujud (7 Titik)',
      nameEN: '[Preview] Prostration Posture (7 Points)',
      arabicName: '[سجود]',
      postureDiagram2D: 'sujud',
      model3DAnimationKey: null,
      rulesByMazhab: {
        syafii: {
          mazhabId: 'syafii',
          classification: 'rukun_fili',
          requiresTumaninah: true,
          genderNotes: {
            maleBM: '[Pratonton] Ruang catatan postur lelaki apabila data rasmi dimasukkan.',
            maleEN: '[Preview] Placeholder for curated male posture notes.',
            femaleBM: '[Pratonton] Ruang catatan postur wanita apabila data rasmi dimasukkan.',
            femaleEN: '[Preview] Placeholder for curated female posture notes.',
          },
          summaryBM: '[Pratonton] Menunjukkan 7 titik sentuhan anggota dalam diagram 2D Sujud.',
          summaryEN: '[Preview] Highlights the 7 anatomical grounding points in the 2D Sujud diagram.',
          sourceCitation: '[Preview Fixture] Replace via curated src/data/steps.json',
          verificationStatus: 'draft',
        },
      },
      recitationIds: ['preview_rec_sujud'],
    },
    {
      id: 'preview_step_tasyahhud',
      order: 4,
      nameBM: '[Pratonton] Duduk Tasyahhud',
      nameEN: '[Preview] Sitting Tasyahhud',
      arabicName: '[تشهد]',
      postureDiagram2D: 'tasyahhud',
      model3DAnimationKey: null,
      rulesByMazhab: {
        syafii: {
          mazhabId: 'syafii',
          classification: 'sunat_abad',
          requiresTumaninah: true,
          summaryBM: '[Pratonton] Menunjukkan susunan jari Tasyahhud dan lencana Sunat Ab\'ad.',
          summaryEN: '[Preview] Demonstrates Tasyahhud finger arrangement and Sunat Ab\'ad badge.',
          sourceCitation: '[Preview Fixture] Replace via curated src/data/steps.json',
          verificationStatus: 'draft',
        },
      },
      recitationIds: ['preview_rec_sujud'],
    },
  ];

  const prayers: PrayerTemplate[] = [
    {
      id: 'preview_two_rakaat',
      type: 'fardhu',
      nameBM: '[Pratonton] Aliran Solat 2 Rakaat',
      nameEN: '[Preview] 2-Rakaat Solat Walkthrough',
      rakaatCount: 2,
      stepSequence: [
        { stepId: 'preview_step_qiyam', rakaatIndex: 1 },
        { stepId: 'preview_step_ruku', rakaatIndex: 1 },
        { stepId: 'preview_step_sujud', rakaatIndex: 1 },
        { stepId: 'preview_step_qiyam', rakaatIndex: 2 },
        { stepId: 'preview_step_ruku', rakaatIndex: 2 },
        { stepId: 'preview_step_sujud', rakaatIndex: 2 },
        { stepId: 'preview_step_tasyahhud', rakaatIndex: 2 },
      ],
    },
  ];

  return { steps, recitations, prayers };
}
