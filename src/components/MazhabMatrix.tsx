import { Scale } from 'lucide-react';
import type { AppLanguage } from '../db/khusyukDb.js';
import {
  MAZHAB_LIST,
  MAZHAB_PROFILES,
  buildJurisprudentialMatrix,
} from '../engine/mazhabResolver.js';
import type { FiqhRule, KhusyukDataset, MazhabId } from '../types/domain.js';
import { FiqhBadge } from './FiqhBadge.js';

export interface MazhabMatrixProps {
  dataset: KhusyukDataset;
  activeMazhab: MazhabId;
  language: AppLanguage;
  onSelectMazhab: (mazhab: MazhabId) => void;
  onInspectRule: (rule: FiqhRule, scope: 'posture' | 'recitation') => void;
}

export function MazhabMatrix({
  dataset,
  activeMazhab,
  language,
  onSelectMazhab,
  onInspectRule,
}: MazhabMatrixProps) {
  const rows = buildJurisprudentialMatrix(dataset);

  return (
    <div className="space-y-4 sm:space-y-5">
      {/* 4-Mazhab Profile Cards */}
      <section className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm sm:p-5">
        <div className="flex items-center gap-2 text-teal-700">
          <Scale className="h-5 w-5 shrink-0" />
          <span className="text-xs font-bold uppercase tracking-wider">
            {language === 'bm'
              ? 'Matriks Perbandingan Empat Mazhab (Fasa 4)'
              : 'Four-Mazhab Jurisprudential Matrix (Phase 4)'}
          </span>
        </div>
        <h2 className="mt-1.5 text-base font-bold text-slate-900 sm:text-lg">
          {language === 'bm'
            ? 'Pilih Mazhab Aktif & Bandingkan Hukum Solat'
            : 'Switch Active Mazhab & Compare Solat Rulings'}
        </h2>

        <div className="mt-4 grid gap-2.5 sm:grid-cols-2 sm:gap-3 lg:grid-cols-4">
          {MAZHAB_LIST.map((mazhabId) => {
            const profile = MAZHAB_PROFILES[mazhabId];
            const isSelected = mazhabId === activeMazhab;
            return (
              <button
                key={mazhabId}
                type="button"
                onClick={() => onSelectMazhab(mazhabId)}
                className={`flex flex-col items-start rounded-xl border p-3.5 text-left transition active:scale-[0.99] ${
                  isSelected
                    ? 'border-teal-600 bg-teal-50/70 ring-2 ring-teal-500/20'
                    : 'border-slate-200 bg-slate-50/60 hover:border-teal-300 hover:bg-white'
                }`}
              >
                <div className="flex w-full items-center justify-between gap-2">
                  <span className="text-sm font-bold text-slate-900">
                    {language === 'bm' ? profile.labelBM : profile.labelEN}
                  </span>
                  {isSelected && (
                    <span className="rounded-full bg-teal-700 px-2 py-0.5 text-[0.625rem] font-bold text-white">
                      {language === 'bm' ? 'Aktif' : 'Active'}
                    </span>
                  )}
                </div>
                <p className="mt-1.5 text-xs leading-relaxed text-slate-600">
                  {language === 'bm' ? profile.summaryBM : profile.summaryEN}
                </p>
                <div className="mt-2.5 flex flex-wrap gap-1.5 text-[0.625rem] font-semibold">
                  <span className="rounded bg-white px-2 py-0.5 text-slate-700 ring-1 ring-slate-200">
                    Qiyam: {profile.handPosture.toUpperCase()}
                  </span>
                  <span className="rounded bg-white px-2 py-0.5 text-slate-700 ring-1 ring-slate-200">
                    Qunut Subuh: {profile.includesQunutSubuh ? '✓' : '—'}
                  </span>
                </div>
              </button>
            );
          })}
        </div>
      </section>

      {/* Responsive Comparison: Stacked Phone Cards (<md) + Side-by-Side Table (md+) */}
      <section className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm">
        <div className="border-b border-slate-100 px-4 py-3.5 sm:px-5">
          <h3 className="text-sm font-bold text-slate-900">
            {language === 'bm'
              ? 'Jadual Hukum Langkah & Bacaan Mengikut Mazhab'
              : 'Step & Recitation Rulings Across Mazhabs'}
          </h3>
          <p className="text-xs text-slate-500">
            {language === 'bm'
              ? 'Klik mana-mana lencana hukum untuk menyemak rujukan kitab primer.'
              : 'Tap any fiqh badge to inspect its primary textual citation.'}
          </p>
        </div>

        {rows.length === 0 ? (
          <p className="p-6 text-center text-sm text-slate-500">
            {language === 'bm'
              ? 'Tiada rekod dimuatkan untuk dibandingkan.'
              : 'No curated records loaded to compare yet.'}
          </p>
        ) : (
          <>
            {/* Mobile Stacked Cards View (No horizontal table scrolling needed on phone) */}
            <div
              data-testid="mazhab-mobile-cards"
              className="divide-y divide-slate-100 md:hidden"
            >
              {rows.map((row) => (
                <div key={row.id} className="space-y-2.5 p-3.5">
                  <div>
                    <span className="inline-block rounded bg-slate-100 px-1.5 py-0.5 text-[0.625rem] font-bold uppercase text-slate-600">
                      {row.scope}
                    </span>
                    <p className="mt-1 text-sm font-bold text-slate-900">
                      {language === 'bm' ? row.titleBM : row.titleEN}
                    </p>
                  </div>
                  <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
                    {MAZHAB_LIST.map((m) => {
                      const rule = row.rules[m];
                      const isActive = m === activeMazhab;
                      return (
                        <div
                          key={m}
                          className={`flex flex-wrap items-center justify-between gap-2 rounded-xl border p-2.5 ${
                            isActive
                              ? 'border-teal-200 bg-teal-50/50'
                              : 'border-slate-100 bg-slate-50/70'
                          }`}
                        >
                          <span
                            className={`text-xs font-bold ${
                              isActive ? 'text-teal-900' : 'text-slate-700'
                            }`}
                          >
                            {MAZHAB_PROFILES[m].shortLabel}
                          </span>
                          {rule ? (
                            <FiqhBadge
                              rule={rule}
                              scope={row.scope}
                              language={language}
                              onInspect={onInspectRule}
                            />
                          ) : (
                            <span className="text-[0.6875rem] italic text-slate-400">
                              {language === 'bm' ? 'Belum dikurasi' : 'Pending curation'}
                            </span>
                          )}
                        </div>
                      );
                    })}
                  </div>
                </div>
              ))}
            </div>

            {/* Desktop Side-by-Side Comparison Table */}
            <div className="hidden overflow-x-auto md:block">
              <table className="w-full min-w-[720px] border-collapse text-left text-xs">
                <thead>
                  <tr className="border-b border-slate-200 bg-slate-50 text-slate-600">
                    <th className="sticky left-0 z-10 bg-slate-50 px-4 py-3 font-bold">
                      {language === 'bm' ? 'Langkah / Bacaan' : 'Step / Recitation'}
                    </th>
                    {MAZHAB_LIST.map((m) => (
                      <th
                        key={m}
                        className={`px-3 py-3 font-bold ${
                          m === activeMazhab ? 'bg-teal-50 text-teal-900' : ''
                        }`}
                      >
                        {MAZHAB_PROFILES[m].shortLabel}
                      </th>
                    ))}
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {rows.map((row) => (
                    <tr key={row.id} className="hover:bg-slate-50/70">
                      <td className="sticky left-0 z-10 bg-white px-4 py-3">
                        <span className="inline-block rounded bg-slate-100 px-1.5 py-0.5 text-[0.625rem] font-bold uppercase text-slate-600">
                          {row.scope}
                        </span>
                        <p className="mt-1 font-semibold text-slate-900">
                          {language === 'bm' ? row.titleBM : row.titleEN}
                        </p>
                      </td>
                      {MAZHAB_LIST.map((m) => {
                        const rule = row.rules[m];
                        return (
                          <td
                            key={m}
                            className={`px-3 py-3 align-middle ${
                              m === activeMazhab ? 'bg-teal-50/30' : ''
                            }`}
                          >
                            {rule ? (
                              <FiqhBadge
                                rule={rule}
                                scope={row.scope}
                                language={language}
                                onInspect={onInspectRule}
                              />
                            ) : (
                              <span className="text-[0.6875rem] italic text-slate-400">
                                {language === 'bm' ? 'Belum dikurasi' : 'Pending curation'}
                              </span>
                            )}
                          </td>
                        );
                      })}
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </>
        )}
      </section>
    </div>
  );
}
