import type { KhusyukDataset, PrayerStep, PrayerTemplate, Recitation } from '../../src/types/domain.js';

/**
 * Strictly non-religious synthetic fixtures used exclusively to exercise
 * Phase 1 Zod schemas, cross-reference validators, and scholar export tables
 * without generating or simulating any real religious text.
 */
export function createSyntheticDataset(): KhusyukDataset {
  const recitations: Recitation[] = [
    {
      id: 'sample_recitation_primary',
      variantGroup: 'sample_group',
      isDefaultVariant: true,
      titleBM: 'Contoh Bacaan Utama',
      titleEN: 'Sample Primary Recitation',
      khusyukNoteBM: 'Nota fokus sintetik untuk ujian unit.',
      khusyukNoteEN: 'Synthetic focus note for unit testing.',
      fullArabic: '[SYNTHETIC_ARABIC_TEXT_1]',
      transliteration: 'synthetic-translit-1',
      fullTranslationBM: 'Terjemahan contoh pertama.',
      fullTranslationEN: 'First synthetic translation.',
      audioUrl: '/audio/synthetic/sample_1.opus',
      sourceCitation: 'Synthetic Test Source Vol. 1, p. 10',
      verificationStatus: 'verified_by_asatizah',
      verifiedBy: 'Test Scholar A',
      verifiedDate: '2026-12-20',
      rulesByMazhab: {
        syafii: {
          mazhabId: 'syafii',
          classification: 'rukun_qauli',
          requiresTumaninah: false,
          summaryBM: 'Ringkasan ujian Syafii.',
          summaryEN: 'Synthetic Syafii summary.',
          sourceCitation: 'Synthetic Test Source Vol. 1, p. 10',
          verificationStatus: 'verified_by_asatizah',
          verifiedBy: 'Test Scholar A',
          verifiedDate: '2026-12-20',
        },
        hanafi: {
          mazhabId: 'hanafi',
          classification: 'wajib',
          requiresTumaninah: false,
          summaryBM: 'Ringkasan ujian Hanafi.',
          summaryEN: 'Synthetic Hanafi summary.',
          sourceCitation: 'Synthetic Test Source Vol. 2, p. 22',
          verificationStatus: 'verified_by_asatizah',
          verifiedBy: 'Test Scholar B',
          verifiedDate: '2026-12-21',
        },
      },
      tokens: [
        {
          position: 1,
          arabic: '[TOKEN_1]',
          transliteration: 'tok-1',
          rootArabic: '[ROOT_1]',
          literalBM: 'Harfiah 1',
          literalEN: 'Literal 1',
          contextualBM: 'Konteks 1',
          contextualEN: 'Contextual 1',
          audioStartMs: 0,
          audioEndMs: 450,
        },
        {
          position: 2,
          arabic: '[TOKEN_2]',
          literalBM: 'Harfiah 2',
          literalEN: 'Literal 2',
          contextualBM: 'Konteks 2',
          contextualEN: 'Contextual 2',
        },
      ],
    },
    {
      id: 'sample_recitation_alt',
      variantGroup: 'sample_group',
      isDefaultVariant: false,
      titleBM: 'Contoh Bacaan Alternatif',
      titleEN: 'Sample Alternate Recitation',
      fullArabic: '[SYNTHETIC_ARABIC_TEXT_2]',
      fullTranslationBM: 'Terjemahan contoh kedua, dengan koma & "petikan".',
      fullTranslationEN: 'Second synthetic translation | with pipe.',
      sourceCitation: 'Synthetic Test Source Vol. 1, p. 12',
      verificationStatus: 'peer_reviewed',
      rulesByMazhab: {
        syafii: {
          mazhabId: 'syafii',
          classification: 'sunat_haiat',
          requiresTumaninah: false,
          summaryBM: 'Ringkasan sunat haiat ujian.',
          summaryEN: 'Synthetic sunat haiat summary.',
          sourceCitation: 'Synthetic Test Source Vol. 1, p. 12',
          verificationStatus: 'peer_reviewed',
        },
      },
      tokens: [
        {
          position: 1,
          arabic: '[ALT_TOKEN_1]',
          literalBM: 'Alt Harfiah',
          literalEN: 'Alt Literal',
          contextualBM: 'Alt Konteks',
          contextualEN: 'Alt Contextual | piped',
        },
      ],
    },
  ];

  const steps: PrayerStep[] = [
    {
      id: 'sample_step_two',
      order: 2,
      nameBM: 'Langkah Contoh Dua',
      nameEN: 'Sample Step Two',
      arabicName: '[ARABIC_STEP_2]',
      postureDiagram2D: 'assets/diagrams/sample_step_2.svg',
      model3DAnimationKey: null,
      rulesByMazhab: {
        syafii: {
          mazhabId: 'syafii',
          classification: 'rukun_fili',
          requiresTumaninah: true,
          genderNotes: {
            maleBM: 'Nota lelaki contoh.',
            maleEN: 'Sample male note.',
            femaleBM: 'Nota wanita contoh.',
            femaleEN: 'Sample female note.',
          },
          summaryBM: 'Postur dengan tumaninah contoh.',
          summaryEN: 'Sample posture requiring repose.',
          sourceCitation: 'Synthetic Fiqh Manual p. 45',
          verificationStatus: 'verified_by_asatizah',
          verifiedBy: 'Test Scholar A',
          verifiedDate: '2026-12-20',
        },
      },
      recitationIds: ['sample_recitation_alt'],
    },
    {
      id: 'sample_step_one',
      order: 1,
      nameBM: 'Langkah Contoh Satu',
      nameEN: 'Sample Step One',
      arabicName: '[ARABIC_STEP_1]',
      postureDiagram2D: 'assets/diagrams/sample_step_1.svg',
      model3DAnimationKey: null,
      rulesByMazhab: {
        syafii: {
          mazhabId: 'syafii',
          classification: 'rukun_qalbi',
          requiresTumaninah: false,
          summaryBM: 'Langkah permulaan contoh.',
          summaryEN: 'Sample opening step.',
          sourceCitation: 'Synthetic Fiqh Manual p. 10',
          verificationStatus: 'verified_by_asatizah',
          verifiedBy: 'Test Scholar A',
          verifiedDate: '2026-12-20',
        },
      },
      recitationIds: ['sample_recitation_primary'],
    },
  ];

  const prayers: PrayerTemplate[] = [
    {
      id: 'sample_prayer_two_rakaat',
      type: 'fardhu',
      nameBM: 'Solat Contoh Dua Rakaat',
      nameEN: 'Sample Two-Rakaat Prayer',
      rakaatCount: 2,
      stepSequence: [
        {
          stepId: 'sample_step_one',
          rakaatIndex: 1,
        },
        {
          stepId: 'sample_step_two',
          rakaatIndex: 2,
          overrides: {
            classification: 'sunat_abad',
            verificationStatus: 'verified_by_asatizah',
            verifiedBy: 'Test Scholar A',
            verifiedDate: '2026-12-20',
          },
          conditionalInclusions: ['sample_optional_segment'],
        },
      ],
    },
  ];

  return { steps, recitations, prayers };
}
