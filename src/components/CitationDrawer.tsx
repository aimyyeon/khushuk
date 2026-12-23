import { useEffect, useRef } from 'react';
import { BookOpen, CheckCircle2, Clock, ShieldAlert, X } from 'lucide-react';
import type { AppLanguage } from '../db/khusyukDb.js';
import { MAZHAB_PROFILES } from '../engine/mazhabResolver.js';
import type { FiqhClassification, FiqhRule } from '../types/domain.js';
import { getClassificationLabel } from './FiqhBadge.js';

export interface CitationDrawerProps {
  rule: FiqhRule | null;
  scope: 'posture' | 'recitation';
  language: AppLanguage;
  onClose: () => void;
}

function getConsequenceText(classification: FiqhClassification, language: AppLanguage): string {
  if (
    classification === 'rukun_qalbi' ||
    classification === 'rukun_qauli' ||
    classification === 'rukun_fili'
  ) {
    return language === 'bm'
      ? 'Wajib dilaksanakan. Meninggalkan Rukun membatalkan solat.'
      : 'Mandatory pillar. Omitting a Rukun invalidates the prayer.';
  }
  if (classification === 'wajib') {
    return language === 'bm'
      ? 'Wajib (istilah mazhab Hanafi/Hanbali). Jika tertinggal, solat tidak sempurna dan perlu ditampung mengikut ketetapan mazhab (lazimnya Sujud Sahwi).'
      : 'Wajib (Hanafi/Hanbali category). If omitted, the prayer is deficient and must be compensated as the school requires (usually Sujud Sahwi).';
  }
  if (classification === 'syarat') {
    return language === 'bm'
      ? 'Syarat sah solat. Tanpa syarat ini solat tidak sah, walaupun ia bukan dikira sebagai rukun.'
      : 'Condition of validity. Without this condition the prayer is invalid, even though it is not counted among the pillars.';
  }
  if (classification === 'tidak_disunatkan') {
    return language === 'bm'
      ? 'Tidak disunatkan (neutral) dalam mazhab ini. Meninggalkannya tidak membatalkan solat dan tidak memerlukan Sujud Sahwi.'
      : 'Not prescribed (neutral) in this school. Omitting it neither invalidates the prayer nor requires Sujud Sahwi.';
  }
  if (classification === 'sunat_abad') {
    return language === 'bm'
      ? 'Sunat muakkad yang utama. Jika tertinggal, ditampung dengan Sujud Sahwi.'
      : 'Major recommended act. Omission is compensated via Sujud Sahwi.';
  }
  return language === 'bm'
    ? 'Sunat penyempurna ibadah. Meninggalkannya tidak mewajibkan Sujud Sahwi.'
    : 'Supplementary devotional act. Omission does not require Sujud Sahwi.';
}

export function CitationDrawer({ rule, scope, language, onClose }: CitationDrawerProps) {
  const dragStartYRef = useRef<number | null>(null);

  useEffect(() => {
    if (!rule) return;
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';

    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        onClose();
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => {
      document.body.style.overflow = prevOverflow;
      window.removeEventListener('keydown', handleKeyDown);
    };
  }, [rule, onClose]);

  if (!rule) {
    return null;
  }

  const handleHandleTouchStart = (event: React.TouchEvent<HTMLDivElement>) => {
    const touch = event.touches[0];
    if (touch) {
      dragStartYRef.current = touch.clientY;
    }
  };

  const handleHandleTouchEnd = (event: React.TouchEvent<HTMLDivElement>) => {
    const startY = dragStartYRef.current;
    dragStartYRef.current = null;
    const touch = event.changedTouches[0];
    if (startY !== null && touch && touch.clientY - startY > 60) {
      onClose();
    }
  };

  const label = getClassificationLabel(rule.classification, language);
  const isVerified = rule.verificationStatus === 'verified_by_asatizah';
  const mazhabName =
    language === 'bm'
      ? MAZHAB_PROFILES[rule.mazhabId].labelBM
      : MAZHAB_PROFILES[rule.mazhabId].labelEN;

  return (
    <div
      className="fixed inset-0 z-50 flex items-end justify-center bg-slate-900/50 backdrop-blur-[1px]"
      onClick={onClose}
      role="dialog"
      aria-modal="true"
      aria-label={language === 'bm' ? 'Rujukan Fiqh' : 'Fiqh Citation Drawer'}
    >
      <div
        className="khusyuk-drawer-enter max-h-[85dvh] w-full max-w-2xl overflow-y-auto rounded-t-3xl bg-white p-4 pb-[calc(1.5rem+env(safe-area-inset-bottom))] shadow-2xl sm:p-6"
        onClick={(e) => e.stopPropagation()}
      >
        <div
          className="cursor-grab py-1"
          onTouchStart={handleHandleTouchStart}
          onTouchEnd={handleHandleTouchEnd}
        >
          <div className="mx-auto mb-3 h-1.5 w-12 rounded-full bg-slate-200" />
        </div>

        <div className="flex items-start justify-between gap-3 sm:gap-4">
          <div className="min-w-0">
            <p className="text-xs font-semibold uppercase tracking-wide text-slate-500">
              {scope === 'posture'
                ? language === 'bm'
                  ? `Hukum Peringkat Postur • ${mazhabName}`
                  : `Posture-Level Ruling • ${mazhabName}`
                : language === 'bm'
                  ? `Hukum Peringkat Bacaan • ${mazhabName}`
                  : `Recitation-Level Ruling • ${mazhabName}`}
            </p>
            <h2 className="mt-1 text-lg font-bold text-slate-900 sm:text-xl">{label}</h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="inline-flex h-11 w-11 shrink-0 items-center justify-center rounded-full text-slate-500 active:scale-[0.95] hover:bg-slate-100 hover:text-slate-900"
            aria-label={language === 'bm' ? 'Tutup laci rujukan' : 'Close citation drawer'}
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <div className="mt-4 space-y-4">
          <div className="rounded-xl border border-slate-200 bg-slate-50 p-3.5 text-sm text-slate-700">
            <p className="font-semibold text-slate-900">
              {getConsequenceText(rule.classification, language)}
            </p>
            <p className="mt-1.5 leading-relaxed">
              {language === 'bm' ? rule.summaryBM : rule.summaryEN}
            </p>
          </div>

          {rule.requiresTumaninah && (
            <div className="flex items-start gap-2.5 rounded-xl border border-amber-200 bg-amber-50 p-3 text-sm text-amber-900">
              <Clock className="mt-0.5 h-4 w-4 shrink-0 text-amber-700" />
              <div>
                <p className="font-semibold">
                  {language === 'bm' ? 'Tuma\'ninah Diwajibkan' : 'Tuma\'ninah (Repose) Required'}
                </p>
                <p className="text-xs text-amber-800">
                  {language === 'bm'
                    ? 'Wajib berhenti tenang seketika pada postur ini sekurang-kurangnya kadar satu tasbih.'
                    : 'Must pause in complete physical stillness in this posture before transitioning.'}
                </p>
              </div>
            </div>
          )}

          {rule.genderNotes && (
            <div className="grid gap-3 sm:grid-cols-2">
              <div className="rounded-xl border border-slate-200 p-3 text-xs">
                <p className="font-semibold text-slate-900">
                  {language === 'bm' ? 'Catatan Lelaki' : 'Male Posture Notes'}
                </p>
                <p className="mt-1 text-slate-700">
                  {language === 'bm' ? rule.genderNotes.maleBM : rule.genderNotes.maleEN}
                </p>
              </div>
              <div className="rounded-xl border border-slate-200 p-3 text-xs">
                <p className="font-semibold text-slate-900">
                  {language === 'bm' ? 'Catatan Wanita' : 'Female Posture Notes'}
                </p>
                <p className="mt-1 text-slate-700">
                  {language === 'bm' ? rule.genderNotes.femaleBM : rule.genderNotes.femaleEN}
                </p>
              </div>
            </div>
          )}

          <div className="rounded-xl border border-teal-100 bg-teal-50/50 p-4 text-sm">
            <div className="flex items-center gap-2 font-semibold text-teal-900">
              <BookOpen className="h-4 w-4 text-teal-700" />
              <span>{language === 'bm' ? 'Rujukan Sumber Utama' : 'Primary Textual Citation'}</span>
            </div>
            <p className="mt-1.5 text-slate-800">{rule.sourceCitation}</p>

            <div className="mt-3 flex flex-wrap items-center gap-3 border-t border-teal-100 pt-3 text-xs text-slate-600">
              <span
                className={`inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 font-semibold ${
                  isVerified
                    ? 'bg-emerald-100 text-emerald-800'
                    : 'bg-amber-100 text-amber-800'
                }`}
              >
                {isVerified ? (
                  <CheckCircle2 className="h-3.5 w-3.5" />
                ) : (
                  <ShieldAlert className="h-3.5 w-3.5" />
                )}
                {rule.verificationStatus}
              </span>
              <span>
                <strong>{language === 'bm' ? 'Disemak oleh:' : 'Verified by:'}</strong>{' '}
                {rule.verifiedBy ?? (language === 'bm' ? 'Menunggu semakan asatizah' : 'Pending asatizah review')}
              </span>
              {rule.verifiedDate && (
                <span>
                  <strong>{language === 'bm' ? 'Tarikh:' : 'Date:'}</strong> {rule.verifiedDate}
                </span>
              )}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
