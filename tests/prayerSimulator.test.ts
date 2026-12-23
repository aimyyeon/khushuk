import { describe, expect, it } from 'vitest';
import rawPrayers from '../src/data/prayers.json';
import rawRecitations from '../src/data/recitations.json';
import rawSteps from '../src/data/steps.json';
import {
  buildPrayerSimulationScript,
  getCueDurationForPace,
} from '../src/engine/prayerSimulator.js';
import type { KhusyukDataset, PrayerStep, PrayerTemplate, Recitation } from '../src/types/domain.js';

const fullDataset: KhusyukDataset = {
  steps: rawSteps as PrayerStep[],
  recitations: rawRecitations as Recitation[],
  prayers: rawPrayers as PrayerTemplate[],
};

describe('Prayer Recitation Simulator Engine', () => {
  it('builds complete Subuh spoken script including Takbir Intiqal transitions, 3x tasbih, and both salams', () => {
    const subuh = fullDataset.prayers.find((p) => p.id === 'fardhu_subuh')!;
    const cues = buildPrayerSimulationScript(fullDataset, subuh, 'syafii');

    // Starts with Niat (heart), Takbiratul Ihram (audible), Doa Iftitah (quiet), Ta'awwudh (R1 only)
    expect(cues[0]!.stepId).toBe('niat');
    expect(cues[0]!.voiceMode).toBe('heart');
    expect(cues[1]!.stepId).toBe('takbiratul_ihram');
    expect(cues[1]!.voiceMode).toBe('audible');
    expect(cues[2]!.stepId).toBe('doa_iftitah');
    expect(cues[2]!.voiceMode).toBe('quiet');

    // Ta'awwudh appears once (Rakaat 1 only), never in Rakaat 2
    const taawwudhCues = cues.filter((c) => c.recitation.id === 'rec_taawwudh');
    expect(taawwudhCues).toHaveLength(1);
    expect(taawwudhCues[0]!.rakaatIndex).toBe(1);

    // Every Ruku', Sujud, Duduk Antara Sujud, Bangkit Qiyam, and Duduk Tasyahhud Akhir has a Takbir Intiqal
    const takbirCues = cues.filter((c) => c.isTakbirTransition);
    expect(takbirCues.length).toBe(10); // R1: rukuk, sujud1, duduk, sujud2 (4) + R2: bangkit, rukuk, sujud1, duduk, sujud2, tasyahhud_akhir (6)
    expect(takbirCues.every((c) => c.voiceMode === 'audible')).toBe(true);
    expect(takbirCues.every((c) => c.repeatCount === 1)).toBe(true);

    // I'tidal has NO Takbir Intiqal immediately preceding it
    const itidalIdx = cues.findIndex((c) => c.stepId === 'itidal');
    expect(itidalIdx).toBeGreaterThan(0);
    expect(cues[itidalIdx - 1]!.isTakbirTransition).toBe(false);

    // Ruku' and Sujud tasbih have 3x repeat count
    const rukukTasbih = cues.find((c) => c.stepId === 'rukuk' && !c.isTakbirTransition)!;
    const sujudTasbih = cues.find((c) => c.stepId === 'sujud' && !c.isTakbirTransition)!;
    expect(rukukTasbih.repeatCount).toBe(3);
    expect(sujudTasbih.repeatCount).toBe(3);

    // Subuh R1-2 Fatihah & Surah are audible (jahr)
    const fatihahCue = cues.find((c) => c.recitation.id === 'fatihah_1')!;
    expect(fatihahCue.voiceMode).toBe('audible');

    // Ends with Salam Pertama then Salam Kedua
    expect(cues[cues.length - 2]!.stepId).toBe('salam_pertama');
    expect(cues[cues.length - 1]!.stepId).toBe('salam_kedua');
    expect(cues[cues.length - 1]!.voiceMode).toBe('audible');
  });

  it('adapts spoken script across Zohor (4 rakaat, sirr, tasyahhud awal) and all mazhabs', () => {
    const zohor = fullDataset.prayers.find((p) => p.id === 'fardhu_zohor')!;
    const syafiiCues = buildPrayerSimulationScript(fullDataset, zohor, 'syafii');

    // Zohor uses Zohor Niat & quiet (sirr) Fatihah
    expect(syafiiCues[0]!.recitation.id).toBe('rec_niat_zohor');
    const zohorFatihah = syafiiCues.find((c) => c.recitation.id === 'fatihah_1')!;
    expect(zohorFatihah.voiceMode).toBe('quiet');

    // Includes Tasyahhud Awal with preceding Takbir Intiqal
    const tashAwalTakbir = syafiiCues.find(
      (c) => c.stepId === 'duduk_tasyahhud_awal' && c.isTakbirTransition
    );
    const tashAwalRec = syafiiCues.find(
      (c) => c.stepId === 'duduk_tasyahhud_awal' && !c.isTakbirTransition
    );
    expect(tashAwalTakbir).toBeDefined();
    expect(tashAwalRec?.recitation.id).toBe('rec_tasyahhud_awal');

    // Maliki skips Doa Iftitah and Ta'awwudh (tidak_disunatkan)
    const subuh = fullDataset.prayers.find((p) => p.id === 'fardhu_subuh')!;
    const malikiCues = buildPrayerSimulationScript(fullDataset, subuh, 'maliki');
    expect(malikiCues.some((c) => c.stepId === 'doa_iftitah')).toBe(false);
    expect(malikiCues.some((c) => c.recitation.id === 'rec_taawwudh')).toBe(false);
    expect(malikiCues.some((c) => c.stepId === 'qunut_subuh_maliki')).toBe(true);

    // Hanafi uses Subhanakallahumma & Ibn Mas'ud tasyahhud
    const hanafiCues = buildPrayerSimulationScript(fullDataset, zohor, 'hanafi');
    expect(hanafiCues.find((c) => c.stepId === 'doa_iftitah')?.recitation.id).toBe('rec_iftitah');
    expect(hanafiCues.find((c) => c.stepId === 'membaca_tasyahhud_akhir')?.recitation.id).toBe(
      'rec_tasyahhud_akhir_ibn_masud'
    );
  });

  it('supports user variant overrides, fallback action cues, and pace scaling', () => {
    const subuh = fullDataset.prayers.find((p) => p.id === 'fardhu_subuh')!;
    const cues = buildPrayerSimulationScript(fullDataset, subuh, 'syafii', {
      surah_pilihan: 'surah_kawthar',
      doa_iftitah: 'nonexistent_override',
    });

    const surahCue = cues.find((c) => c.stepId === 'bacaan_surah')!;
    expect(surahCue.recitation.id).toBe('surah_kawthar');
    // Invalid override safely falls back to mazhab preferred default
    const iftitahCue = cues.find((c) => c.stepId === 'doa_iftitah')!;
    expect(iftitahCue.recitation.id).toBe('rec_iftitah_wajjahtu');

    // Pace scaling respects slow/normal/fast and minimum floor
    expect(getCueDurationForPace(4000, 'slow')).toBe(6000);
    expect(getCueDurationForPace(4000, 'normal')).toBe(4000);
    expect(getCueDurationForPace(4000, 'fast')).toBe(2600);
    expect(getCueDurationForPace(1000, 'fast')).toBe(1500);

    // Fallback default action cue for custom step IDs and custom takbir step
    const customStep: PrayerStep = {
      ...fullDataset.steps[0]!,
      id: 'custom_step',
      recitationIds: ['rec_takbir_intiqal', 'rec_salam'],
    };
    const customPrayer: PrayerTemplate = {
      id: 'custom_prayer',
      type: 'sunnah',
      nameBM: 'Custom',
      nameEN: 'Custom',
      rakaatCount: 1,
      stepSequence: [{ stepId: 'custom_step', rakaatIndex: 1 }],
    };
    const customCues = buildPrayerSimulationScript(
      {
        steps: [customStep],
        recitations: fullDataset.recitations,
        prayers: [customPrayer],
      },
      customPrayer,
      'syafii'
    );
    expect(customCues).toHaveLength(2);
    expect(customCues[0]!.actionCueEN).toContain('next posture');
    expect(customCues[1]!.actionCueEN).toContain('presence of heart');
  });
});
