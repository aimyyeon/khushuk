// Core Data Contracts for Khushuk Domain (aligned with README.md Section 5)

export type MazhabId = 'syafii' | 'hanafi' | 'maliki' | 'hanbali';

export type FiqhClassification =
  | 'rukun_qalbi'
  | 'rukun_qauli'
  | 'rukun_fili'
  | 'sunat_abad'
  | 'sunat_haiat'
  | 'wajib'
  | 'syarat' // Condition of validity in a mazhab (e.g., Hanafi/Hanbali niyyah & takbir)
  | 'tidak_disunatkan'; // Neutral / not prescribed in a mazhab (no sujud sahwi implication)

export type VerificationStatus = 'draft' | 'peer_reviewed' | 'verified_by_asatizah';

export interface VerificationMeta {
  sourceCitation: string;
  verificationStatus: VerificationStatus;
  verifiedBy?: string;
  verifiedDate?: string; // ISO YYYY-MM-DD
}

export interface WordToken {
  position: number;
  arabic: string;
  transliteration?: string;
  rootArabic?: string;
  literalBM: string;
  literalEN: string;
  contextualBM: string;
  contextualEN: string;
  audioStartMs?: number; // Optional in MVP; populated in Phase 2.5/3
  audioEndMs?: number;
}

export interface GenderNotes {
  maleBM: string;
  maleEN: string;
  femaleBM: string;
  femaleEN: string;
}

export interface FiqhRule extends VerificationMeta {
  mazhabId: MazhabId;
  classification: FiqhClassification;
  requiresTumaninah: boolean;
  genderNotes?: GenderNotes;
  summaryBM: string;
  summaryEN: string;
}

export interface Recitation extends VerificationMeta {
  id: string;
  variantGroup?: string; // Groups valid alternatives, e.g., "doa_iftitah"
  isDefaultVariant: boolean;
  titleBM: string;
  titleEN: string;
  khushukNoteBM?: string; // Spiritual/contextual reflection for focus
  khushukNoteEN?: string;
  fullArabic: string;
  transliteration?: string;
  fullTranslationBM: string;
  fullTranslationEN: string;
  audioUrl?: string; // Phrase-level verified human recording
  rulesByMazhab: Partial<Record<MazhabId, FiqhRule>>; // 'syafii' required in Phase 1 Zod check
  tokens: WordToken[];
}

export interface PrayerStep {
  id: string;
  order: number;
  nameBM: string;
  nameEN: string;
  arabicName: string;
  postureDiagram2D: string; // SVG path reference
  model3DAnimationKey: string | null; // Reserved for Phase 3
  rulesByMazhab: Partial<Record<MazhabId, FiqhRule>>; // 'syafii' required in Phase 1 Zod check
  recitationIds: string[];
}

export interface PrayerStepSequenceItem {
  stepId: string;
  rakaatIndex: number;
  overrides?: Partial<FiqhRule>;
  conditionalInclusions?: string[]; // e.g., "qunut_subuh"
}

export interface PrayerTemplate {
  id: string;
  type: 'fardhu' | 'sunnah';
  nameBM: string;
  nameEN: string;
  rakaatCount: number;
  stepSequence: PrayerStepSequenceItem[];
}

export interface KhushukDataset {
  steps: PrayerStep[];
  recitations: Recitation[];
  prayers: PrayerTemplate[];
}
