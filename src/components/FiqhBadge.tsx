import { Info } from 'lucide-react';
import type { AppLanguage } from '../db/khusyukDb.js';
import type { FiqhClassification, FiqhRule } from '../types/domain.js';

export interface FiqhBadgeProps {
  rule: FiqhRule;
  scope: 'posture' | 'recitation';
  language: AppLanguage;
  onInspect: (rule: FiqhRule, scope: 'posture' | 'recitation') => void;
}

const CLASSIFICATION_STYLES: Record<
  FiqhClassification,
  { bg: string; labelBM: string; labelEN: string }
> = {
  rukun_qalbi: {
    bg: 'bg-[#DC2626] hover:bg-red-700 text-white',
    labelBM: 'Rukun Qalbi',
    labelEN: 'Rukun Qalbi (Heart)',
  },
  rukun_qauli: {
    bg: 'bg-[#DC2626] hover:bg-red-700 text-white',
    labelBM: 'Rukun Qauli',
    labelEN: 'Rukun Qauli (Verbal)',
  },
  rukun_fili: {
    bg: 'bg-[#DC2626] hover:bg-red-700 text-white',
    labelBM: "Rukun Fi'li",
    labelEN: "Rukun Fi'li (Physical)",
  },
  sunat_abad: {
    bg: 'bg-[#2563EB] hover:bg-blue-700 text-white',
    labelBM: "Sunat Ab'ad",
    labelEN: "Sunat Ab'ad",
  },
  sunat_haiat: {
    bg: 'bg-[#059669] hover:bg-emerald-700 text-white',
    labelBM: "Sunat Hai'at",
    labelEN: "Sunat Hai'at",
  },
  wajib: {
    bg: 'bg-[#B45309] hover:bg-amber-800 text-white',
    labelBM: 'Wajib',
    labelEN: 'Wajib',
  },
  syarat: {
    bg: 'bg-[#7C3AED] hover:bg-violet-700 text-white',
    labelBM: 'Syarat Sah',
    labelEN: 'Condition of Validity (Shart)',
  },
  tidak_disunatkan: {
    bg: 'bg-slate-500 hover:bg-slate-600 text-white',
    labelBM: 'Tidak Disunatkan',
    labelEN: 'Not Prescribed',
  },
};

export function getClassificationLabel(
  classification: FiqhClassification,
  language: AppLanguage
): string {
  const style = CLASSIFICATION_STYLES[classification];
  return language === 'bm' ? style.labelBM : style.labelEN;
}

export function FiqhBadge({ rule, scope, language, onInspect }: FiqhBadgeProps) {
  const style = CLASSIFICATION_STYLES[rule.classification];
  const label = language === 'bm' ? style.labelBM : style.labelEN;
  const scopePrefix =
    scope === 'posture'
      ? language === 'bm'
        ? 'Postur'
        : 'Step'
      : language === 'bm'
        ? 'Bacaan'
        : 'Segment';

  return (
    <button
      type="button"
      onClick={() => onInspect(rule, scope)}
      className={`inline-flex min-h-[34px] max-w-full items-center gap-1.5 rounded-full px-3 py-1.5 text-xs font-semibold shadow-sm transition active:scale-[0.98] focus:outline-none focus:ring-2 focus:ring-slate-400 focus:ring-offset-1 sm:min-h-0 sm:py-1 ${style.bg}`}
      aria-label={`${scopePrefix}: ${label} — ${language === 'bm' ? 'Lihat rujukan' : 'View citation'}`}
    >
      <span className="opacity-85">{scopePrefix}:</span>
      <span className="truncate">{label}</span>
      <Info className="h-3.5 w-3.5 shrink-0 opacity-90" aria-hidden="true" />
    </button>
  );
}
