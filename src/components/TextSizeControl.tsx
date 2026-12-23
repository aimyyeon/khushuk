import { ALargeSmall, Minus, Plus } from 'lucide-react';
import {
  DEFAULT_TEXT_SIZE_PERCENT,
  MAX_TEXT_SIZE_PERCENT,
  MIN_TEXT_SIZE_PERCENT,
  TEXT_SIZE_STEP_PERCENT,
  normalizeTextSizePercent,
  type AppLanguage,
} from '../db/khushukDb.js';

export function stepTextSizePercent(current: number, delta: -1 | 1): number {
  const safeCurrent = normalizeTextSizePercent(current);
  const next = safeCurrent + delta * TEXT_SIZE_STEP_PERCENT;
  return Math.min(MAX_TEXT_SIZE_PERCENT, Math.max(MIN_TEXT_SIZE_PERCENT, next));
}

export interface TextSizeControlProps {
  value: number;
  language: AppLanguage;
  onChange: (nextPercent: number) => void;
}

export function TextSizeControl({ value, language, onChange }: TextSizeControlProps) {
  const percent = normalizeTextSizePercent(value);
  const isMin = percent <= MIN_TEXT_SIZE_PERCENT;
  const isMax = percent >= MAX_TEXT_SIZE_PERCENT;
  const isDefault = percent === DEFAULT_TEXT_SIZE_PERCENT;

  return (
    <div
      role="group"
      aria-label={language === 'bm' ? 'Kawalan saiz teks' : 'Text size controls'}
      data-testid="text-size-control"
      className={`inline-flex min-h-[36px] shrink-0 items-center rounded-xl border p-0.5 text-xs font-bold transition ${
        !isDefault
          ? 'border-teal-300 bg-teal-50 text-teal-900'
          : 'border-slate-200 bg-slate-50 text-slate-700'
      }`}
    >
      <span
        className="hidden items-center pl-2 pr-1 text-teal-700 sm:inline-flex"
        aria-hidden="true"
      >
        <ALargeSmall className="h-3.5 w-3.5" />
      </span>

      <button
        type="button"
        disabled={isMin}
        onClick={() => onChange(stepTextSizePercent(percent, -1))}
        aria-label={language === 'bm' ? 'Kecilkan saiz teks' : 'Decrease text size'}
        title={language === 'bm' ? 'Kecilkan saiz teks (-10%)' : 'Decrease text size (-10%)'}
        className="inline-flex h-8 w-8 items-center justify-center rounded-lg bg-white text-slate-700 shadow-sm ring-1 ring-slate-200/80 transition active:scale-[0.95] hover:bg-teal-50 hover:text-teal-900 disabled:cursor-not-allowed disabled:opacity-40"
      >
        <Minus className="h-3.5 w-3.5" aria-hidden="true" />
      </button>

      <button
        type="button"
        disabled={isDefault}
        onClick={() => onChange(DEFAULT_TEXT_SIZE_PERCENT)}
        aria-label={
          isDefault
            ? language === 'bm'
              ? `Saiz teks ${percent}%`
              : `Text size ${percent}%`
            : language === 'bm'
              ? `Saiz teks ${percent}% — ketik untuk set semula ke 100%`
              : `Text size ${percent}% — tap to reset to 100%`
        }
        title={
          isDefault
            ? language === 'bm'
              ? 'Saiz teks semasa (100%)'
              : 'Current text size (100%)'
            : language === 'bm'
              ? 'Ketik untuk set semula ke 100%'
              : 'Tap to reset to 100%'
        }
        className={`min-w-[3.1rem] px-1.5 py-1 text-center text-xs font-extrabold tabular-nums transition ${
          isDefault
            ? 'cursor-default text-slate-800'
            : 'cursor-pointer rounded-md text-teal-900 hover:bg-teal-100/70'
        }`}
      >
        {percent}%
      </button>

      <button
        type="button"
        disabled={isMax}
        onClick={() => onChange(stepTextSizePercent(percent, 1))}
        aria-label={language === 'bm' ? 'Besarkan saiz teks' : 'Increase text size'}
        title={language === 'bm' ? 'Besarkan saiz teks (+10%)' : 'Increase text size (+10%)'}
        className="inline-flex h-8 w-8 items-center justify-center rounded-lg bg-white text-slate-700 shadow-sm ring-1 ring-slate-200/80 transition active:scale-[0.95] hover:bg-teal-50 hover:text-teal-900 disabled:cursor-not-allowed disabled:opacity-40"
      >
        <Plus className="h-3.5 w-3.5" aria-hidden="true" />
      </button>
    </div>
  );
}
