import type {
  FiqhRule,
  KhushukDataset,
  MazhabId,
} from '../types/domain.js';

export type StandingHandPosture = 'qabd' | 'sadl';

export interface MazhabProfile {
  id: MazhabId;
  labelBM: string;
  labelEN: string;
  shortLabel: string;
  handPosture: StandingHandPosture;
  includesQunutSubuh: boolean;
  summaryBM: string;
  summaryEN: string;
}

export const MAZHAB_LIST: ReadonlyArray<MazhabId> = [
  'syafii',
  'hanafi',
  'maliki',
  'hanbali',
];

export const MAZHAB_PROFILES: Record<MazhabId, MazhabProfile> = {
  syafii: {
    id: 'syafii',
    labelBM: "Mazhab Syafi'i",
    labelEN: "Mazhab Syafi'i",
    shortLabel: "Syafi'i",
    handPosture: 'qabd',
    includesQunutSubuh: true,
    summaryBM: "Tradisi utama Malaysia & Nusantara — Qabd ketika Qiyam, Qunut Subuh sebagai Sunat Ab'ad.",
    summaryEN: "Primary Malaysian tradition — Qabd during Qiyam, Qunut in Subuh as Sunat Ab'ad.",
  },
  hanafi: {
    id: 'hanafi',
    labelBM: 'Mazhab Hanafi',
    labelEN: 'Mazhab Hanafi',
    shortLabel: 'Hanafi',
    handPosture: 'qabd',
    includesQunutSubuh: false,
    summaryBM: 'Membezakan Fardhu dan Wajib; Qabd di bawah pusat (lelaki) dan tiada Qunut Subuh rutin.',
    summaryEN: 'Distinguishes Fardhu and Wajib; Qabd placement and no routine Subuh Qunut.',
  },
  maliki: {
    id: 'maliki',
    labelBM: 'Mazhab Maliki',
    labelEN: 'Mazhab Maliki',
    shortLabel: 'Maliki',
    handPosture: 'sadl',
    includesQunutSubuh: true,
    summaryBM: 'Masyhur dengan posisi Sadl (tangan dilepaskan di sisi) ketika Qiyam serta Qunut Subuh.',
    summaryEN: 'Known for Sadl (arms relaxed at sides) during Qiyam and Subuh Qunut.',
  },
  hanbali: {
    id: 'hanbali',
    labelBM: 'Mazhab Hanbali',
    labelEN: 'Mazhab Hanbali',
    shortLabel: 'Hanbali',
    handPosture: 'qabd',
    includesQunutSubuh: false,
    summaryBM: 'Menekankan Qabd ketika Qiyam; Qunut khusus pada Witir dan Nazilah.',
    summaryEN: 'Practices Qabd during Qiyam; Qunut reserved for Witr and Nazilah.',
  },
};

export interface ResolvedMazhabRule {
  rule: FiqhRule;
  resolvedMazhab: MazhabId;
  isFallbackToSyafii: boolean;
}

export function resolveRuleForMazhab(
  rulesByMazhab: Partial<Record<MazhabId, FiqhRule>>,
  activeMazhab: MazhabId
): ResolvedMazhabRule | null {
  const exact = rulesByMazhab[activeMazhab];
  if (exact) {
    return {
      rule: exact,
      resolvedMazhab: activeMazhab,
      isFallbackToSyafii: false,
    };
  }

  const syafiiFallback = rulesByMazhab.syafii;
  if (syafiiFallback) {
    return {
      rule: syafiiFallback,
      resolvedMazhab: 'syafii',
      isFallbackToSyafii: activeMazhab !== 'syafii',
    };
  }

  return null;
}

export function getStandingHandPosture(activeMazhab: MazhabId): StandingHandPosture {
  return MAZHAB_PROFILES[activeMazhab].handPosture;
}

export function isConditionalInclusionActive(
  inclusionKey: string,
  activeMazhab: MazhabId
): boolean {
  const normalized = inclusionKey.toLowerCase();
  if (normalized === 'qunut_subuh') {
    return MAZHAB_PROFILES[activeMazhab].includesQunutSubuh;
  }
  if (normalized === 'sadl_posture') {
    return MAZHAB_PROFILES[activeMazhab].handPosture === 'sadl';
  }
  if (normalized === 'qabd_posture') {
    return MAZHAB_PROFILES[activeMazhab].handPosture === 'qabd';
  }
  return true;
}

export function shouldIncludeForMazhab(
  conditionalInclusions: ReadonlyArray<string> | undefined,
  activeMazhab: MazhabId
): boolean {
  if (!conditionalInclusions || conditionalInclusions.length === 0) {
    return true;
  }
  return conditionalInclusions.some((key) => isConditionalInclusionActive(key, activeMazhab));
}

export interface MatrixRow {
  id: string;
  scope: 'posture' | 'recitation';
  titleBM: string;
  titleEN: string;
  arabic: string;
  rules: Partial<Record<MazhabId, FiqhRule>>;
}

export function buildJurisprudentialMatrix(dataset: KhushukDataset): MatrixRow[] {
  const stepRows: MatrixRow[] = [...dataset.steps]
    .sort((a, b) => a.order - b.order)
    .map((step) => ({
      id: `step:${step.id}`,
      scope: 'posture',
      titleBM: step.nameBM,
      titleEN: step.nameEN,
      arabic: step.arabicName,
      rules: step.rulesByMazhab,
    }));

  const recitationRows: MatrixRow[] = dataset.recitations.map((rec) => ({
    id: `rec:${rec.id}`,
    scope: 'recitation',
    titleBM: rec.titleBM,
    titleEN: rec.titleEN,
    arabic: rec.fullArabic,
    rules: rec.rulesByMazhab,
  }));

  return [...stepRows, ...recitationRows];
}
