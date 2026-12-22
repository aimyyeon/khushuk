import { ALargeSmall, Minus, Plus, RotateCcw, X } from 'lucide-react';
import type { AppLanguage, TextSizePreset } from '../db/khushukDb.js';

export interface TextSizeOption {
  id: TextSizePreset;
  percent: number;
  shortLabel: string;
  labelBM: string;
  labelEN: string;
}

export const TEXT_SIZE_OPTIONS: readonly TextSizeOption[] = [
  { id: 'sm', percent: 90, shortLabel: 'S', labelBM: 'Kecil', labelEN: 'Small' },
  { id: 'md', percent: 100, shortLabel: 'M', labelBM: 'Biasa', labelEN: 'Default' },
  { id: 'lg', percent: 115, shortLabel: 'L', labelBM: 'Besar', labelEN: 'Large' },
  { id: 'xl', percent: 130, shortLabel: 'XL', labelBM: 'Sangat Besar', labelEN: 'Extra Large' },
] as const;

export const TEXT_SIZE_PANEL_ID = 'khushuk-text-size-panel';

export function getTextSizeOption(preset: TextSizePreset): TextSizeOption {
  return TEXT_SIZE_OPTIONS.find((opt) => opt.id === preset) ?? TEXT_SIZE_OPTIONS[1]!;
}

export function stepTextSize(current: TextSizePreset, delta: -1 | 1): TextSizePreset {
  const idx = TEXT_SIZE_OPTIONS.findIndex((opt) => opt.id === current);
  const safeIdx = idx >= 0 ? idx : 1;
  const nextIdx = Math.min(Math.max(0, safeIdx + delta), TEXT_SIZE_OPTIONS.length - 1);
  return TEXT_SIZE_OPTIONS[nextIdx]!.id;
}

export interface TextSizeButtonProps {
  value: TextSizePreset;
  language: AppLanguage;
  isOpen: boolean;
  onToggleOpen: () => void;
}

export function TextSizeButton({
  value,
  language,
  isOpen,
  onToggleOpen,
}: TextSizeButtonProps) {
  const activeOption = getTextSizeOption(value);

  return (
    <button
      type="button"
      onClick={onToggleOpen}
      aria-expanded={isOpen}
      aria-controls={TEXT_SIZE_PANEL_ID}
      aria-label={language === 'bm' ? 'Laraskan saiz teks' : 'Adjust text size'}
      className={`inline-flex min-h-[36px] shrink-0 items-center gap-1.5 rounded-xl border px-3 py-1.5 text-xs font-bold transition active:scale-[0.98] ${
        isOpen || value !== 'md'
          ? 'border-teal-300 bg-teal-50 text-teal-900'
          : 'border-slate-200 bg-slate-50 text-slate-700 hover:bg-slate-100'
      }`}
    >
      <ALargeSmall className="h-3.5 w-3.5 text-teal-700" aria-hidden="true" />
      <span>{value === 'md' ? 'Aa' : `${activeOption.percent}%`}</span>
    </button>
  );
}

export interface TextSizePanelProps {
  value: TextSizePreset;
  language: AppLanguage;
  onChange: (next: TextSizePreset) => void;
  onClose: () => void;
}

export function TextSizePanel({
  value,
  language,
  onChange,
  onClose,
}: TextSizePanelProps) {
  const activeOption = getTextSizeOption(value);
  const isMin = value === TEXT_SIZE_OPTIONS[0]!.id;
  const isMax = value === TEXT_SIZE_OPTIONS[TEXT_SIZE_OPTIONS.length - 1]!.id;

  return (
    <div
      id={TEXT_SIZE_PANEL_ID}
      role="region"
      aria-label={language === 'bm' ? 'Kawalan saiz teks' : 'Text size controls'}
      className="absolute right-3 top-full z-50 mt-1.5 w-72 max-w-[calc(100vw-1.5rem)] rounded-2xl border border-slate-200 bg-white p-3.5 shadow-xl ring-1 ring-slate-900/5 sm:right-4"
    >
      <div className="flex items-center justify-between gap-2 border-b border-slate-100 pb-2">
        <div>
          <p className="text-xs font-bold text-slate-900">
            {language === 'bm' ? 'Saiz Teks' : 'Text Size'}
          </p>
          <p className="text-[0.6875rem] font-medium text-teal-800">
            {activeOption.percent}% •{' '}
            {language === 'bm' ? activeOption.labelBM : activeOption.labelEN}
          </p>
        </div>
        <button
          type="button"
          onClick={onClose}
          aria-label={language === 'bm' ? 'Tutup kawalan saiz teks' : 'Close text size controls'}
          className="inline-flex h-8 w-8 items-center justify-center rounded-lg text-slate-500 transition hover:bg-slate-100 hover:text-slate-800"
        >
          <X className="h-4 w-4" aria-hidden="true" />
        </button>
      </div>

      {/* Stepper Controls: A- / Presets / A+ */}
      <div className="mt-3 flex items-center gap-1.5">
        <button
          type="button"
          disabled={isMin}
          onClick={() => onChange(stepTextSize(value, -1))}
          aria-label={language === 'bm' ? 'Kecilkan saiz teks' : 'Decrease text size'}
          className="inline-flex min-h-[42px] min-w-[42px] items-center justify-center rounded-xl border border-slate-200 bg-slate-50 text-slate-700 transition active:scale-[0.97] hover:bg-slate-100 disabled:cursor-not-allowed disabled:opacity-40"
        >
          <Minus className="h-4 w-4" aria-hidden="true" />
        </button>

        <div className="grid flex-1 grid-cols-4 gap-1 rounded-xl bg-slate-100 p-1">
          {TEXT_SIZE_OPTIONS.map((option) => {
            const active = option.id === value;
            return (
              <button
                key={option.id}
                type="button"
                aria-pressed={active}
                aria-label={`${language === 'bm' ? option.labelBM : option.labelEN} (${option.percent}%)`}
                onClick={() => onChange(option.id)}
                className={`min-h-[34px] rounded-lg px-1.5 py-1 text-xs font-bold transition ${
                  active
                    ? 'bg-teal-700 text-white shadow-sm'
                    : 'text-slate-600 hover:bg-white hover:text-slate-900'
                }`}
              >
                {option.shortLabel}
              </button>
            );
          })}
        </div>

        <button
          type="button"
          disabled={isMax}
          onClick={() => onChange(stepTextSize(value, 1))}
          aria-label={language === 'bm' ? 'Besarkan saiz teks' : 'Increase text size'}
          className="inline-flex min-h-[42px] min-w-[42px] items-center justify-center rounded-xl border border-slate-200 bg-slate-50 text-slate-700 transition active:scale-[0.97] hover:bg-slate-100 disabled:cursor-not-allowed disabled:opacity-40"
        >
          <Plus className="h-4 w-4" aria-hidden="true" />
        </button>
      </div>

      {value !== 'md' && (
        <button
          type="button"
          onClick={() => onChange('md')}
          className="mt-2.5 inline-flex min-h-[36px] w-full items-center justify-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3 py-1.5 text-xs font-semibold text-slate-700 transition hover:bg-slate-50"
        >
          <RotateCcw className="h-3.5 w-3.5 text-teal-700" aria-hidden="true" />
          <span>{language === 'bm' ? 'Set Semula (100%)' : 'Reset to Default (100%)'}</span>
        </button>
      )}
    </div>
  );
}
