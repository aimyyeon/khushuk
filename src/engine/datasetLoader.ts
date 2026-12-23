import type {
  FiqhRule,
  KhusyukDataset,
  MazhabId,
  PrayerStep,
  PrayerTemplate,
  Recitation,
} from '../types/domain.js';
import { validateRawDataset, type ValidationResult } from '../validators/datasetValidator.js';
import { resolveRuleForMazhab, shouldIncludeForMazhab } from './mazhabResolver.js';

export interface ResolvedStepEntry {
  sequenceIndex: number;
  rakaatIndex: number;
  step: PrayerStep;
  effectiveRule: FiqhRule;
  /** @deprecated Alias kept for backward compatibility; equals effectiveRule */
  effectiveSyafiiRule: FiqhRule;
  resolvedMazhab: MazhabId;
  isFallbackToSyafii: boolean;
  recitations: Recitation[];
  conditionalInclusions: string[];
}

export interface DatasetLoadBundle {
  dataset: KhusyukDataset;
  validation: ValidationResult;
  isEmpty: boolean;
  isPreviewMode: boolean;
}

export function resolvePrayerSequence(
  dataset: KhusyukDataset,
  prayer: PrayerTemplate,
  activeMazhab: MazhabId = 'syafii'
): ResolvedStepEntry[] {
  const stepById = new Map(dataset.steps.map((s) => [s.id, s]));
  const recitationById = new Map(dataset.recitations.map((r) => [r.id, r]));

  const entries: ResolvedStepEntry[] = [];

  for (const seqItem of prayer.stepSequence) {
    if (!shouldIncludeForMazhab(seqItem.conditionalInclusions, activeMazhab)) {
      continue;
    }

    const step = stepById.get(seqItem.stepId);
    if (!step) {
      continue;
    }
    const resolved = resolveRuleForMazhab(step.rulesByMazhab, activeMazhab);
    if (!resolved) {
      continue;
    }

    const effectiveRule: FiqhRule = seqItem.overrides
      ? { ...resolved.rule, ...seqItem.overrides }
      : resolved.rule;

    const recitations = step.recitationIds
      .map((id) => recitationById.get(id))
      .filter((r): r is Recitation => r !== undefined);

    entries.push({
      sequenceIndex: entries.length,
      rakaatIndex: seqItem.rakaatIndex,
      step,
      effectiveRule,
      effectiveSyafiiRule: effectiveRule,
      resolvedMazhab: resolved.resolvedMazhab,
      isFallbackToSyafii: resolved.isFallbackToSyafii,
      recitations,
      conditionalInclusions: seqItem.conditionalInclusions ?? [],
    });
  }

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

const PRAYER_NIAT_VARIANT_MAP: Record<string, string> = {
  fardhu_subuh: 'rec_niat',
  fardhu_zohor: 'rec_niat_zohor',
  fardhu_asar: 'rec_niat_asar',
  fardhu_maghrib: 'rec_niat_maghrib',
  fardhu_isyak: 'rec_niat_isyak',
  sunnah_dhuha: 'rec_niat_dhuha',
  sunnah_tahajjud: 'rec_niat_tahajjud',
};

export function resolvePreferredVariantId(
  variants: ReadonlyArray<Recitation>,
  activeMazhab: MazhabId,
  activePrayerId?: string | null
): string {
  const fallback = variants.find((v) => v.isDefaultVariant)?.id ?? variants[0]?.id ?? '';
  if (variants.length <= 1) {
    return fallback;
  }

  const group = variants[0]?.variantGroup;
  const hasId = (id: string | undefined): id is string =>
    Boolean(id && variants.some((v) => v.id === id));

  if (group === 'lafaz_niat' && activePrayerId) {
    const mapped = PRAYER_NIAT_VARIANT_MAP[activePrayerId];
    if (hasId(mapped)) {
      return mapped;
    }
  }

  if (group === 'doa_iftitah' && (activeMazhab === 'hanafi' || activeMazhab === 'hanbali')) {
    if (hasId('rec_iftitah')) {
      return 'rec_iftitah';
    }
  }

  if (group === 'tasyahhud_awal' && activeMazhab !== 'syafii') {
    if (hasId('rec_tasyahhud_awal_ibn_masud')) {
      return 'rec_tasyahhud_awal_ibn_masud';
    }
  }

  if (group === 'tasyahhud_akhir' && activeMazhab !== 'syafii') {
    if (hasId('rec_tasyahhud_akhir_ibn_masud')) {
      return 'rec_tasyahhud_akhir_ibn_masud';
    }
  }

  return fallback;
}

export function getVariantTabLabel(
  recitation: Pick<Recitation, 'variantGroup' | 'titleBM' | 'titleEN'>,
  language: 'bm' | 'en'
): string {
  const title = language === 'bm' ? recitation.titleBM : recitation.titleEN;
  const parts = title.split(' — ');

  if (recitation.variantGroup === 'lafaz_niat') {
    const head = parts[0] ?? title;
    return head
      .replace(/^Lafaz Niat Solat Sunat\s+/i, '')
      .replace(/^Lafaz Niat Solat\s+/i, '')
      .replace(/^Niyyah Formula for\s+/i, '')
      .trim();
  }

  if (recitation.variantGroup === 'surah_pilihan') {
    return (parts[0] ?? title).trim();
  }

  if (parts.length > 1 && parts[1]) {
    return parts[1].trim();
  }

  return title;
}

export function parseAndValidateDatasetBundle(
  raw: { steps: unknown; recitations: unknown; prayers: unknown },
  isPreviewMode = false
): DatasetLoadBundle {
  const validation = validateRawDataset(raw, { strictVerified: false });
  const dataset: KhusyukDataset = validation.valid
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
 * Strictly non-religious structural preview dataset covering Phases 2-4
 * (Multi-Mazhab Switcher, Qunut dynamic step rewrites, Sadl vs. Qabd posture,
 * Sunnah prayer template, 3D kinematics, and Active Recall Quiz) without
 * generating any religious text.
 */
export function createStructuralPreviewDataset(): KhusyukDataset {
  const recitations: Recitation[] = [
    {
      id: 'preview_rec_opening',
      variantGroup: 'preview_opening_group',
      isDefaultVariant: true,
      titleBM: '[Pratonton] Bacaan Pembukaan A',
      titleEN: '[Preview] Opening Recitation A',
      khusyukNoteBM:
        'Kad Refleksi Khusyuk (Pratonton Struktur): Di sinilah penghayatan rohani dipaparkan sebelum pecah kata.',
      khusyukNoteEN:
        'Khusyuk Reflection Card (Structural Preview): Spiritual context appears here above the lexical breakdown.',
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
        hanafi: {
          mazhabId: 'hanafi',
          classification: 'wajib',
          requiresTumaninah: false,
          summaryBM: '[Pratonton] Contoh klasifikasi Wajib dalam matriks Mazhab Hanafi.',
          summaryEN: '[Preview] Sample Wajib classification in the Hanafi jurisprudential matrix.',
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
          summaryBM: "[Pratonton] Contoh lencana Sunat Hai'at (hijau).",
          summaryEN: "[Preview] Sample Sunat Hai'at badge (green).",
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
      khusyukNoteBM: "Pratonton kad refleksi bagi postur tunduk dengan keperluan tuma'ninah.",
      khusyukNoteEN: 'Preview reflection card for bowing posture paired with tumaninah.',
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
          summaryBM:
            "[Pratonton] Bacaan segmen bertaraf Sunat Hai'at walaupun postur bertaraf Rukun Fi'li.",
          summaryEN:
            "[Preview] Segment-level Sunat Hai'at badge alongside step-level Rukun Fi'li.",
          sourceCitation: '[Preview Fixture] Replace via curated src/data/recitations.json',
          verificationStatus: 'draft',
        },
        hanbali: {
          mazhabId: 'hanbali',
          classification: 'wajib',
          requiresTumaninah: false,
          summaryBM: '[Pratonton] Contoh perbezaan klasifikasi Wajib bagi bacaan ini dalam Hanbali.',
          summaryEN: '[Preview] Sample Wajib ruling distinction in Mazhab Hanbali.',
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
          summaryBM: "[Pratonton] Contoh lencana Sunat Ab'ad (biru) bagi ujian modul kuiz.",
          summaryEN: "[Preview] Sample Sunat Ab'ad badge (blue) for quiz & drawer testing.",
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
      model3DAnimationKey: 'qiyam',
      rulesByMazhab: {
        syafii: {
          mazhabId: 'syafii',
          classification: 'rukun_fili',
          requiresTumaninah: false,
          summaryBM: '[Pratonton] Contoh Qiyam dengan posisi tangan Qabd (Mazhab Syafi\'i).',
          summaryEN: "[Preview] Sample Qiyam with Qabd hand placement (Mazhab Syafi'i).",
          sourceCitation: '[Preview Fixture] Replace via curated src/data/steps.json',
          verificationStatus: 'draft',
        },
        maliki: {
          mazhabId: 'maliki',
          classification: 'rukun_fili',
          requiresTumaninah: false,
          summaryBM: '[Pratonton] Contoh Qiyam dengan posisi tangan Sadl (Mazhab Maliki).',
          summaryEN: '[Preview] Sample Qiyam demonstrating Sadl posture (Mazhab Maliki).',
          sourceCitation: '[Preview Fixture] Replace via curated src/data/steps.json',
          verificationStatus: 'draft',
        },
        hanafi: {
          mazhabId: 'hanafi',
          classification: 'rukun_fili',
          requiresTumaninah: false,
          summaryBM: '[Pratonton] Contoh Qiyam bagi matriks perbandingan Mazhab Hanafi.',
          summaryEN: '[Preview] Sample Qiyam for Mazhab Hanafi comparison matrix.',
          sourceCitation: '[Preview Fixture] Replace via curated src/data/steps.json',
          verificationStatus: 'draft',
        },
        hanbali: {
          mazhabId: 'hanbali',
          classification: 'rukun_fili',
          requiresTumaninah: false,
          summaryBM: '[Pratonton] Contoh Qiyam bagi matriks perbandingan Mazhab Hanbali.',
          summaryEN: '[Preview] Sample Qiyam for Mazhab Hanbali comparison matrix.',
          sourceCitation: '[Preview Fixture] Replace via curated src/data/steps.json',
          verificationStatus: 'draft',
        },
      },
      recitationIds: ['preview_rec_opening', 'preview_rec_opening_alt'],
    },
    {
      id: 'preview_step_ruku',
      order: 2,
      nameBM: "[Pratonton] Postur Tunduk (Ruku')",
      nameEN: "[Preview] Bowing Posture (Ruku')",
      arabicName: '[ركوع]',
      postureDiagram2D: 'ruku',
      model3DAnimationKey: 'ruku',
      rulesByMazhab: {
        syafii: {
          mazhabId: 'syafii',
          classification: 'rukun_fili',
          requiresTumaninah: true,
          summaryBM:
            "[Pratonton] Contoh postur yang memerlukan Tuma'ninah dan penjajaran tulang belakang.",
          summaryEN:
            "[Preview] Sample posture requiring Tuma'ninah and horizontal spinal alignment.",
          sourceCitation: '[Preview Fixture] Replace via curated src/data/steps.json',
          verificationStatus: 'draft',
        },
      },
      recitationIds: ['preview_rec_ruku'],
    },
    {
      id: 'preview_step_qunut',
      order: 3,
      nameBM: '[Pratonton] Segmen Qunut (Bersyarat Mazhab)',
      nameEN: '[Preview] Conditional Qunut Step (Mazhab-Dependent)',
      arabicName: '[قنوت]',
      postureDiagram2D: 'itidal',
      model3DAnimationKey: 'itidal',
      rulesByMazhab: {
        syafii: {
          mazhabId: 'syafii',
          classification: 'sunat_abad',
          requiresTumaninah: true,
          summaryBM:
            "[Pratonton] Disertakan secara dinamik untuk Mazhab Syafi'i (Sunat Ab'ad) dan disembunyikan dalam Hanafi/Hanbali.",
          summaryEN:
            "[Preview] Dynamically included for Mazhab Syafi'i (Sunat Ab'ad) and omitted in Hanafi/Hanbali.",
          sourceCitation: '[Preview Fixture] Replace via curated src/data/steps.json',
          verificationStatus: 'draft',
        },
        maliki: {
          mazhabId: 'maliki',
          classification: 'sunat_haiat',
          requiresTumaninah: false,
          summaryBM: '[Pratonton] Disertakan secara dinamik untuk Mazhab Maliki.',
          summaryEN: '[Preview] Dynamically included for Mazhab Maliki.',
          sourceCitation: '[Preview Fixture] Replace via curated src/data/steps.json',
          verificationStatus: 'draft',
        },
      },
      recitationIds: [],
    },
    {
      id: 'preview_step_sujud',
      order: 4,
      nameBM: '[Pratonton] Postur Sujud (7 Titik)',
      nameEN: '[Preview] Prostration Posture (7 Points)',
      arabicName: '[سجود]',
      postureDiagram2D: 'sujud',
      model3DAnimationKey: 'sujud',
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
          summaryBM: '[Pratonton] Menunjukkan 7 titik sentuhan anggota dalam diagram 2D & 3D Sujud.',
          summaryEN:
            '[Preview] Highlights the 7 anatomical grounding points in the 2D & 3D Sujud views.',
          sourceCitation: '[Preview Fixture] Replace via curated src/data/steps.json',
          verificationStatus: 'draft',
        },
      },
      recitationIds: ['preview_rec_sujud'],
    },
    {
      id: 'preview_step_tasyahhud',
      order: 5,
      nameBM: '[Pratonton] Duduk Tasyahhud',
      nameEN: '[Preview] Sitting Tasyahhud',
      arabicName: '[تشهد]',
      postureDiagram2D: 'tasyahhud',
      model3DAnimationKey: 'tasyahhud',
      rulesByMazhab: {
        syafii: {
          mazhabId: 'syafii',
          classification: 'sunat_abad',
          requiresTumaninah: true,
          summaryBM: "[Pratonton] Menunjukkan susunan jari Tasyahhud dan lencana Sunat Ab'ad.",
          summaryEN: "[Preview] Demonstrates Tasyahhud finger arrangement and Sunat Ab'ad badge.",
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
      nameBM: '[Pratonton] Aliran Fardhu 2 Rakaat',
      nameEN: '[Preview] 2-Rakaat Fardhu Walkthrough',
      rakaatCount: 2,
      stepSequence: [
        { stepId: 'preview_step_qiyam', rakaatIndex: 1 },
        { stepId: 'preview_step_ruku', rakaatIndex: 1 },
        { stepId: 'preview_step_sujud', rakaatIndex: 1 },
        { stepId: 'preview_step_qiyam', rakaatIndex: 2 },
        { stepId: 'preview_step_ruku', rakaatIndex: 2 },
        {
          stepId: 'preview_step_qunut',
          rakaatIndex: 2,
          conditionalInclusions: ['qunut_subuh'],
        },
        { stepId: 'preview_step_sujud', rakaatIndex: 2 },
        { stepId: 'preview_step_tasyahhud', rakaatIndex: 2 },
      ],
    },
    {
      id: 'preview_sunnah_dhuha',
      type: 'sunnah',
      nameBM: '[Pratonton] Modul Solat Sunat 2 Rakaat',
      nameEN: '[Preview] 2-Rakaat Sunnah Prayer Module',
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
