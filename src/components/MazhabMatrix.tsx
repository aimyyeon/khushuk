import { Scale } from 'lucide-react';
import type { AppLanguage } from '../db/khushukDb.js';
import {
  MAZHAB_LIST,
  MAZHAB_PROFILES,
  buildJurisprudentialMatrix,
} from '../engine/mazhabResolver.js';
import type { FiqhRule, KhushukDataset, MazhabId } from '../types/domain.js';
import { FiqhBadge } from './FiqhBadge.js';

export interface MazhabMatrixProps {
  dataset: KhushukDataset;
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
    <div className="space-y-5">
      {/* 4-Mazhab Profile Cards */}
      <section className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
        <div className="flex items-center gap-2 text-teal-700">
          <Scale className="h-5 w-5" />
          <span className="text-xs font-bold uppercase tracking-wider">
            {language === 'bm'
              ? 'Matriks Perbandingan Empat Mazhab (Fasa 4)'
              : 'Four-Mazhab Jurisprudential Matrix (Phase 4)'}
          </span>
        </div>
        <h2 className="mt-1.5 text-lg font-bold text-slate-900">
          {language === 'bm'
            ? 'Pilih Mazhab Aktif & Bandingkan Hukum Solat'
            : 'Switch Active Mazhab & Compare Solat Rulings'}
        </h2>

        <div className="mt-4 grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
          {MAZHAB_LIST.map((mazhabId) => {
            const profile = MAZHAB_PROFILES[mazhabId];
            const isSelected = mazhabId === activeMazhab;
            return (
              <button
                key={mazhabId}
                type="button"
                onClick={() => onSelectMazhab(mazhabId)}
                className={`flex flex-col items-start rounded-xl border p-3.5 text-left transition ${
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
                    <span className="rounded-full bg-teal-700 px-2 py-0.5 text-[10px] font-bold text-white">
                      {language === 'bm' ? 'Aktif' : 'Active'}
                    </span>
                  )}
                </div>
                <p className="mt-1.5 text-xs leading-relaxed text-slate-600">
                  {language === 'bm' ? profile.summaryBM : profile.summaryEN}
                </p>
                <div className="mt-2.5 flex flex-wrap gap-1.5 text-[10px] font-semibold">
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

      {/* Side-by-Side Comparison Table */}
      <section className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm">
        <div className="border-b border-slate-100 px-5 py-3.5">
          <h3 className="text-sm font-bold text-slate-900">
            {language === 'bm'
              ? 'Jadual Hukum Langkah & Bacaan Mengikut Mazhab'
              : 'Step & Recitation Rulings Across Mazhabs'}
          </h3>
          <p className="text-xs text-slate-500">
            {language === 'bm'
              ? 'Klik mana-mana lencana hukum untuk menyemak rujukan kitab primer.'
              : 'Click any fiqh badge to inspect its primary textual citation.'}
          </p>
        </div>

        {rows.length === 0 ? (
          <p className="p-6 text-center text-sm text-slate-500">
            {language === 'bm'
              ? 'Tiada rekod dimuatkan untuk dibandingkan.'
              : 'No curated records loaded to compare yet.'}
          </p>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full min-w-[720px] border-collapse text-left text-xs">
              <thead>
                <tr className="border-b border-slate-200 bg-slate-50 text-slate-600">
                  <th className="px-4 py-3 font-bold">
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
                    <td className="px-4 py-3">
                      <span className="inline-block rounded bg-slate-100 px-1.5 py-0.5 text-[10px] font-bold uppercase text-slate-600">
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
                            <span className="text-[11px] italic text-slate-400">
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
        )}
      </section>
    </div>
  );
}
