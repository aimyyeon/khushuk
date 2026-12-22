import type {
  FiqhRule,
  KhushukDataset,
  MazhabId,
  PrayerTemplate,
  Recitation,
} from '../types/domain.js';
import {
  groupRecitationsByVariant,
  resolvePrayerSequence,
  resolvePreferredVariantId,
} from './datasetLoader.js';
import { resolveRuleForMazhab } from './mazhabResolver.js';

export type CueVoiceMode = 'heart' | 'audible' | 'quiet';
export type SimulationPace = 'slow' | 'normal' | 'fast';

export interface SimulationCue {
  index: number;
  rakaatIndex: number;
  stepId: string;
  stepNameBM: string;
  stepNameEN: string;
  postureDiagram2D: string;
  recitation: Recitation;
  variantGroup?: string;
  availableVariants: Recitation[];
  effectiveRule: FiqhRule;
  isTakbirTransition: boolean;
  repeatCount: number;
  voiceMode: CueVoiceMode;
  actionCueBM: string;
  actionCueEN: string;
  durationMs: number;
}

const JAHR_PRAYER_IDS = new Set([
  'fardhu_subuh',
  'fardhu_maghrib',
  'fardhu_isyak',
  'sunnah_tahajjud',
]);

const PACE_MULTIPLIERS: Record<SimulationPace, number> = {
  slow: 1.5,
  normal: 1.0,
  fast: 0.65,
};

export function getCueDurationForPace(baseDurationMs: number, pace: SimulationPace): number {
  return Math.max(1500, Math.round(baseDurationMs * PACE_MULTIPLIERS[pace]));
}

function getActionCue(
  stepId: string,
  recitationId: string,
  rakaatIndex: number
): { bm: string; en: string } {
  if (recitationId === 'rec_takbir_intiqal') {
    switch (stepId) {
      case 'rukuk':
        return {
          bm: 'Sambil menunduk ke posisi rukuk (tangan di lutut, belakang lurus), sebut:',
          en: "While bowing into ruku' (hands on knees, back straight), say:",
        };
      case 'sujud':
        return {
          bm: 'Sambil turun ke posisi sujud (7 anggota menyentuh lantai), sebut:',
          en: 'While going down into sujud (7 grounding points touching the floor), say:',
        };
      case 'duduk_antara_sujud':
        return {
          bm: 'Sambil bangkit duduk daripada sujud pertama, sebut:',
          en: 'While rising to sit from the first prostration, say:',
        };
      case 'duduk_tasyahhud_awal':
        return {
          bm: 'Sambil bangkit duduk untuk Tasyahhud Awal, sebut:',
          en: 'While rising to sit for the First Tasyahhud, say:',
        };
      case 'duduk_tasyahhud_akhir':
        return {
          bm: 'Sambil bangkit duduk untuk Tasyahhud Akhir, sebut:',
          en: 'While rising to sit for the Final Tasyahhud, say:',
        };
      case 'bangkit_qiyam':
        return {
          bm: `Sambil bangkit berdiri tegak untuk Rakaat ${rakaatIndex}, sebut:`,
          en: `While standing back up upright for Rak'ah ${rakaatIndex}, say:`,
        };
      default:
        return {
          bm: 'Sambil beralih ke gerakan seterusnya, sebut:',
          en: 'While transitioning to the next posture, say:',
        };
    }
  }

  if (recitationId === 'rec_taawwudh') {
    return {
      bm: 'Baca secara perlahan sebelum memulakan Surah al-Fatihah:',
      en: 'Recite quietly before starting Surah al-Fatihah:',
    };
  }
  if (recitationId === 'rec_amin') {
    return {
      bm: 'Selepas selesai Surah al-Fatihah, ucapkan:',
      en: 'After finishing Surah al-Fatihah, say:',
    };
  }

  switch (stepId) {
    case 'niat':
      return {
        bm: 'Hadirkan niat di dalam hati (contoh lafaz panduan di bawah untuk membantu fokus):',
        en: 'Form the intention in your heart (example formula below to help focus):',
      };
    case 'takbiratul_ihram':
      return {
        bm: 'Berdiri tegak menghadap kiblat, angkat kedua-dua tangan paras telinga/bahu, sebut:',
        en: 'Stand upright facing the Qiblah, raise both hands to ear/shoulder level, and say:',
      };
    case 'doa_iftitah':
      return {
        bm: 'Letakkan tangan dengan tenang dan baca Doa Iftitah secara perlahan:',
        en: 'Settle your hands calmly and recite the opening supplication quietly:',
      };
    case 'bacaan_fatihah':
      return {
        bm: 'Baca ayat Surah al-Fatihah ini dengan tartil dan tenang:',
        en: 'Recite this verse of Surah al-Fatihah calmly and clearly:',
      };
    case 'bacaan_surah':
      return {
        bm: 'Baca surah pendek pilihan (rakaat 1 & 2 sahaja):',
        en: "Recite a short surah of your choice (rak'ahs 1 & 2 only):",
      };
    case 'rukuk':
      return {
        bm: "Semasa berhenti tenang (tuma'ninah) dalam rukuk, baca 3 kali:",
        en: "While settled calmly (tuma'ninah) in ruku', recite 3 times:",
      };
    case 'itidal':
      return {
        bm: "Sambil bangkit tegak dari rukuk sebut 'Sami'allahu liman hamidah', lalu semasa berdiri lurus sebut 'Rabbana wa lakal-hamd':",
        en: "While rising upright from ruku' say 'Sami'allahu liman hamidah', then once standing upright say 'Rabbana wa lakal-hamd':",
      };
    case 'sujud':
      return {
        bm: "Semasa berhenti tenang (tuma'ninah) dalam sujud, baca 3 kali:",
        en: "While settled calmly (tuma'ninah) in sujud, recite 3 times:",
      };
    case 'duduk_antara_sujud':
      return {
        bm: "Semasa duduk tenang (tuma'ninah) antara dua sujud, baca:",
        en: "While sitting calmly (tuma'ninah) between the two prostrations, recite:",
      };
    case 'duduk_tasyahhud_awal':
      return {
        bm: 'Semasa duduk Tasyahhud Awal, baca:',
        en: 'While seated for the First Tasyahhud, recite:',
      };
    case 'membaca_tasyahhud_akhir':
      return {
        bm: 'Semasa duduk Tasyahhud Akhir, baca:',
        en: 'While seated for the Final Tasyahhud, recite:',
      };
    case 'selawat_kepada_nabi':
      return {
        bm: 'Sambung terus dengan Selawat Ibrahimiyyah:',
        en: 'Continue immediately with the Ibrahimiyyah Salawat:',
      };
    case 'doa_sebelum_salam':
      return {
        bm: 'Sebelum memberi salam, baca doa perlindungan daripada 4 ujian ini:',
        en: 'Before giving salam, recite this supplication seeking refuge from four trials:',
      };
    case 'qunut_subuh_syafii':
    case 'qunut_subuh_maliki':
      return {
        bm: 'Semasa berdiri, baca Doa Qunut Subuh dengan khusyuk:',
        en: 'While standing, recite the Subuh Qunut supplication with presence of heart:',
      };
    case 'salam_pertama':
      return {
        bm: 'Tolehkan muka ke sebelah kanan dan ucapkan salam pertama:',
        en: 'Turn your head to the right and say the first salam:',
      };
    case 'salam_kedua':
      return {
        bm: 'Tolehkan muka ke sebelah kiri dan ucapkan salam kedua untuk menamatkan solat:',
        en: 'Turn your head to the left and say the second salam to conclude the prayer:',
      };
    default:
      return {
        bm: 'Baca dengan tenang dan khusyuk:',
        en: 'Recite calmly with presence of heart:',
      };
  }
}

function getRepeatCount(stepId: string, recitationId: string): number {
  if (recitationId === 'rec_takbir_intiqal') {
    return 1;
  }
  if (stepId === 'rukuk' || stepId === 'sujud') {
    return 3;
  }
  return 1;
}

function getVoiceMode(
  prayerId: string,
  rakaatIndex: number,
  stepId: string,
  recitationId: string
): CueVoiceMode {
  if (stepId === 'niat') {
    return 'heart';
  }
  if (
    recitationId === 'rec_takbir' ||
    recitationId === 'rec_takbir_intiqal' ||
    stepId === 'salam_pertama' ||
    stepId === 'salam_kedua'
  ) {
    return 'audible';
  }
  if (
    JAHR_PRAYER_IDS.has(prayerId) &&
    rakaatIndex <= 2 &&
    (stepId === 'bacaan_fatihah' || stepId === 'bacaan_surah') &&
    recitationId !== 'rec_taawwudh'
  ) {
    return 'audible';
  }
  return 'quiet';
}

function estimateBaseDurationMs(tokenCount: number, repeatCount: number): number {
  const perPass = Math.max(2400, Math.min(11000, 1400 + tokenCount * 360));
  return Math.min(14000, perPass * repeatCount);
}

/**
 * Builds a complete, linear spoken recitation simulation script for a prayer and mazhab,
 * including every Takbir Intiqal between movements, voice guidance (heart/audible/quiet),
 * repetition counts (e.g. 3x tasbih), and beginner movement cues.
 */
export function buildPrayerSimulationScript(
  dataset: KhushukDataset,
  prayer: PrayerTemplate,
  activeMazhab: MazhabId = 'syafii',
  variantOverrides: Readonly<Record<string, string>> = {}
): SimulationCue[] {
  const sequence = resolvePrayerSequence(dataset, prayer, activeMazhab);
  const cues: SimulationCue[] = [];

  for (const entry of sequence) {
    // Skip steps explicitly marked not prescribed for this mazhab (e.g. Maliki Doa Iftitah)
    if (entry.effectiveRule.classification === 'tidak_disunatkan') {
      continue;
    }

    const grouped = groupRecitationsByVariant(entry.recitations);
    for (const { groupKey, variants } of grouped) {
      if (variants.length === 0) continue;

      const overrideId = variantOverrides[groupKey];
      const preferredId =
        (overrideId && variants.some((v) => v.id === overrideId) ? overrideId : null) ??
        resolvePreferredVariantId(variants, activeMazhab, prayer.id);

      const chosen = variants.find((v) => v.id === preferredId) ?? variants[0]!;
      const resolvedRecRule = resolveRuleForMazhab(chosen.rulesByMazhab, activeMazhab);
      const effectiveRule = resolvedRecRule?.rule ?? entry.effectiveRule;

      // Ta'awwudh is recited only in Rakaat 1 and skipped in mazhabs where it is not prescribed
      if (
        chosen.id === 'rec_taawwudh' &&
        (entry.rakaatIndex > 1 || effectiveRule.classification === 'tidak_disunatkan')
      ) {
        continue;
      }

      const repeatCount = getRepeatCount(entry.step.id, chosen.id);
      const actionCue = getActionCue(entry.step.id, chosen.id, entry.rakaatIndex);

      cues.push({
        index: cues.length,
        rakaatIndex: entry.rakaatIndex,
        stepId: entry.step.id,
        stepNameBM: entry.step.nameBM,
        stepNameEN: entry.step.nameEN,
        postureDiagram2D: entry.step.postureDiagram2D,
        recitation: chosen,
        variantGroup: chosen.variantGroup,
        availableVariants: variants,
        effectiveRule,
        isTakbirTransition: chosen.id === 'rec_takbir_intiqal',
        repeatCount,
        voiceMode: getVoiceMode(prayer.id, entry.rakaatIndex, entry.step.id, chosen.id),
        actionCueBM: actionCue.bm,
        actionCueEN: actionCue.en,
        durationMs: estimateBaseDurationMs(chosen.tokens.length, repeatCount),
      });
    }
  }

  return cues;
}
