import { mkdirSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import type {
  FiqhClassification,
  KhusyukDataset,
  PrayerStep,
  PrayerTemplate,
  Recitation,
} from '../types/domain.js';

export interface ExportReviewArtifacts {
  markdown: string;
  stepsCsv: string;
  recitationsCsv: string;
  tokensCsv: string;
  googleDocsHtml: string;
}

export interface ExportReviewOptions {
  generatedDate?: string; // ISO YYYY-MM-DD
}

const CLASSIFICATION_LABELS: Record<FiqhClassification, string> = {
  rukun_qalbi: 'Rukun Qalbi',
  rukun_qauli: 'Rukun Qauli',
  rukun_fili: "Rukun Fi'li",
  sunat_abad: "Sunat Ab'ad",
  sunat_haiat: "Sunat Hai'at",
  wajib: 'Wajib',
  syarat: 'Syarat Sah',
  tidak_disunatkan: 'Tidak Disunatkan',
};

const CLASSIFICATION_COLORS: Record<FiqhClassification, string> = {
  rukun_qalbi: '#DC2626',
  rukun_qauli: '#DC2626',
  rukun_fili: '#DC2626',
  sunat_abad: '#2563EB',
  sunat_haiat: '#059669',
  wajib: '#B45309',
  syarat: '#7C3AED',
  tidak_disunatkan: '#64748B',
};

export function escapeCsvCell(value: string | number | boolean | undefined | null): string {
  const str = value === undefined || value === null ? '' : String(value);
  if (/[",\r\n]/.test(str)) {
    return `"${str.replace(/"/g, '""')}"`;
  }
  return str;
}

export function escapeMarkdownCell(value: string | number | boolean | undefined | null): string {
  const str = value === undefined || value === null ? '' : String(value);
  return str.replace(/\|/g, '\\|').replace(/\r?\n/g, '<br>');
}

export function escapeHtml(value: string | number | boolean | undefined | null): string {
  const str = value === undefined || value === null ? '' : String(value);
  return str
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

function buildCsv(headers: string[], rows: Array<Array<string | number | boolean | undefined | null>>): string {
  // Prepend UTF-8 BOM so Excel & Google Sheets decode Arabic harakat reliably.
  const lines = [
    headers.map(escapeCsvCell).join(','),
    ...rows.map((row) => row.map(escapeCsvCell).join(',')),
  ];
  return `\uFEFF${lines.join('\r\n')}\r\n`;
}

function formatClassification(classification: FiqhClassification | undefined): string {
  return classification ? CLASSIFICATION_LABELS[classification] : '-';
}

function generateStepsCsv(steps: PrayerStep[]): string {
  const headers = [
    'Order',
    'Step ID',
    'Name (BM)',
    'Name (EN)',
    'Arabic Name',
    'Syafii Classification',
    'Requires Tumaninah',
    'Summary (BM)',
    'Summary (EN)',
    'Recitation IDs',
    'Source Citation',
    'Verification Status',
    'Verified By',
    'Verified Date',
  ];

  const sorted = [...steps].sort((a, b) => a.order - b.order);
  const rows = sorted.map((step) => {
    const syafii = step.rulesByMazhab.syafii;
    return [
      step.order,
      step.id,
      step.nameBM,
      step.nameEN,
      step.arabicName,
      formatClassification(syafii?.classification),
      syafii ? (syafii.requiresTumaninah ? 'Yes' : 'No') : '',
      syafii?.summaryBM ?? '',
      syafii?.summaryEN ?? '',
      step.recitationIds.join('; '),
      syafii?.sourceCitation ?? '',
      syafii?.verificationStatus ?? '',
      syafii?.verifiedBy ?? '',
      syafii?.verifiedDate ?? '',
    ];
  });

  return buildCsv(headers, rows);
}

function generateRecitationsCsv(recitations: Recitation[]): string {
  const headers = [
    'Recitation ID',
    'Variant Group',
    'Default Variant',
    'Title (BM)',
    'Title (EN)',
    'Syafii Classification',
    'Full Arabic',
    'Translation (BM)',
    'Translation (EN)',
    'Khusyuk Note (BM)',
    'Khusyuk Note (EN)',
    'Source Citation',
    'Verification Status',
    'Verified By',
    'Verified Date',
  ];

  const rows = recitations.map((rec) => {
    const syafii = rec.rulesByMazhab.syafii;
    return [
      rec.id,
      rec.variantGroup ?? '',
      rec.isDefaultVariant ? 'Yes' : 'No',
      rec.titleBM,
      rec.titleEN,
      formatClassification(syafii?.classification),
      rec.fullArabic,
      rec.fullTranslationBM,
      rec.fullTranslationEN,
      rec.khusyukNoteBM ?? '',
      rec.khusyukNoteEN ?? '',
      rec.sourceCitation,
      rec.verificationStatus,
      rec.verifiedBy ?? '',
      rec.verifiedDate ?? '',
    ];
  });

  return buildCsv(headers, rows);
}

function generateTokensCsv(recitations: Recitation[]): string {
  const headers = [
    'Recitation ID',
    'Position',
    'Arabic Word',
    'Root Arabic',
    'Literal (BM)',
    'Literal (EN)',
    'Contextual (BM)',
    'Contextual (EN)',
    'Transliteration (Opt-in)',
  ];

  const rows: Array<Array<string | number | undefined>> = [];
  for (const rec of recitations) {
    for (const token of rec.tokens) {
      rows.push([
        rec.id,
        token.position,
        token.arabic,
        token.rootArabic ?? '',
        token.literalBM,
        token.literalEN,
        token.contextualBM,
        token.contextualEN,
        token.transliteration ?? '',
      ]);
    }
  }

  return buildCsv(headers, rows);
}

function generateMarkdown(dataset: KhusyukDataset, generatedDate: string): string {
  const lines: string[] = [];
  const sortedSteps = [...dataset.steps].sort((a, b) => a.order - b.order);

  lines.push('# Khusyuk — Asatizah Verification & Review Package');
  lines.push('');
  lines.push(`- **Generated Date:** ${generatedDate}`);
  lines.push('- **Primary Mazhab Scope:** Mazhab Syafi\'i (Phase 1)');
  lines.push(
    `- **Dataset Summary:** ${dataset.steps.length} Steps | ${dataset.recitations.length} Recitations | ${dataset.prayers.length} Prayer Templates`
  );
  lines.push('');
  lines.push(
    '> **Verification Lifecycle:** `draft` -> `peer_reviewed` -> `verified_by_asatizah`. Records are blocked from production release until `verifiedBy` and `verifiedDate` (`YYYY-MM-DD`) are formally signed off.'
  );
  lines.push('');

  // Section 1: Prayer Steps
  lines.push('## 1. Prayer Steps & Fiqh Rulings (Mazhab Syafi\'i)');
  lines.push('');
  if (sortedSteps.length === 0) {
    lines.push('_No curated prayer steps loaded yet in `src/data/steps.json`._');
  } else {
    lines.push(
      '| # | ID | Step (BM / EN) | Arabic | Classification | Tuma\'ninah | Source Citation | Status | Verified By | Verified Date |'
    );
    lines.push('|---:|---|---|---|---|---|---|---|---|---|');
    for (const step of sortedSteps) {
      const syafii = step.rulesByMazhab.syafii;
      lines.push(
        `| ${step.order} | \`${escapeMarkdownCell(step.id)}\` | ${escapeMarkdownCell(step.nameBM)} / ${escapeMarkdownCell(step.nameEN)} | <span dir="rtl" lang="ar">${escapeMarkdownCell(step.arabicName)}</span> | ${escapeMarkdownCell(formatClassification(syafii?.classification))} | ${syafii?.requiresTumaninah ? 'Required' : 'No'} | ${escapeMarkdownCell(syafii?.sourceCitation)} | \`${escapeMarkdownCell(syafii?.verificationStatus)}\` | ${escapeMarkdownCell(syafii?.verifiedBy ?? 'Pending')} | ${escapeMarkdownCell(syafii?.verifiedDate ?? 'Pending')} |`
      );
    }
  }
  lines.push('');

  // Section 2: Recitations
  lines.push('## 2. Recitations & Translations');
  lines.push('');
  if (dataset.recitations.length === 0) {
    lines.push('_No curated recitations loaded yet in `src/data/recitations.json`._');
  } else {
    for (const rec of dataset.recitations) {
      const syafii = rec.rulesByMazhab.syafii;
      lines.push(`### ${rec.titleBM} / ${rec.titleEN} (\`${rec.id}\`)`);
      lines.push('');
      lines.push(`- **Syafi'i Classification:** ${formatClassification(syafii?.classification)}`);
      lines.push(`- **Source Citation:** ${rec.sourceCitation}`);
      lines.push(
        `- **Status:** \`${rec.verificationStatus}\` | **Verified By:** ${rec.verifiedBy ?? 'Pending'} | **Verified Date:** ${rec.verifiedDate ?? 'Pending'}`
      );
      if (rec.variantGroup) {
        lines.push(
          `- **Variant Group:** \`${rec.variantGroup}\` (${rec.isDefaultVariant ? 'Default' : 'Alternative'})`
        );
      }
      lines.push(`- **Full Arabic:** <span dir="rtl" lang="ar">${rec.fullArabic}</span>`);
      lines.push(`- **Translation (BM):** ${rec.fullTranslationBM}`);
      lines.push(`- **Translation (EN):** ${rec.fullTranslationEN}`);
      if (rec.khusyukNoteBM || rec.khusyukNoteEN) {
        lines.push(
          `- **Khusyuk Reflection:** ${rec.khusyukNoteBM ?? '-'} / ${rec.khusyukNoteEN ?? '-'}`
        );
      }
      lines.push('');
      lines.push('| Pos | Arabic | Root | Literal (BM) | Literal (EN) | Contextual (BM) | Contextual (EN) |');
      lines.push('|---:|---|---|---|---|---|---|');
      for (const token of rec.tokens) {
        lines.push(
          `| ${token.position} | <span dir="rtl" lang="ar">${escapeMarkdownCell(token.arabic)}</span> | <span dir="rtl" lang="ar">${escapeMarkdownCell(token.rootArabic ?? '-')}</span> | ${escapeMarkdownCell(token.literalBM)} | ${escapeMarkdownCell(token.literalEN)} | ${escapeMarkdownCell(token.contextualBM)} | ${escapeMarkdownCell(token.contextualEN)} |`
        );
      }
      lines.push('');
    }
  }

  // Section 3: Prayer Templates
  lines.push('## 3. Prayer Sequence Templates');
  lines.push('');
  if (dataset.prayers.length === 0) {
    lines.push('_No curated prayer templates loaded yet in `src/data/prayers.json`._');
  } else {
    lines.push('| ID | Type | Name (BM / EN) | Rakaat | Total Sequence Steps |');
    lines.push('|---|---|---|---:|---:|');
    for (const prayer of dataset.prayers) {
      lines.push(
        `| \`${escapeMarkdownCell(prayer.id)}\` | ${escapeMarkdownCell(prayer.type)} | ${escapeMarkdownCell(prayer.nameBM)} / ${escapeMarkdownCell(prayer.nameEN)} | ${prayer.rakaatCount} | ${prayer.stepSequence.length} |`
      );
    }
  }
  lines.push('');

  // Formal Sign-Off Block
  lines.push('## 4. Asatizah Formal Sign-Off');
  lines.push('');
  lines.push('| Reviewer Name & Credentials (`verifiedBy`) | Review Date (`YYYY-MM-DD`) | Scope Reviewed | Signature / Notes |');
  lines.push('|---|---|---|---|');
  lines.push('| | | | |');
  lines.push('');

  return lines.join('\n');
}

function renderHtmlBadge(classification: FiqhClassification | undefined): string {
  if (!classification) {
    return '-';
  }
  const color = CLASSIFICATION_COLORS[classification];
  const label = CLASSIFICATION_LABELS[classification];
  return `<span class="badge" style="background:${color};color:#fff;padding:2px 8px;border-radius:4px;font-size:12px;font-weight:600;white-space:nowrap;">${escapeHtml(label)}</span>`;
}

function generateGoogleDocsHtml(dataset: KhusyukDataset, generatedDate: string): string {
  const sortedSteps = [...dataset.steps].sort((a, b) => a.order - b.order);

  const stepsRowsHtml =
    sortedSteps.length === 0
      ? '<tr><td colspan="9"><em>No curated prayer steps loaded yet in src/data/steps.json.</em></td></tr>'
      : sortedSteps
          .map((step) => {
            const syafii = step.rulesByMazhab.syafii;
            return `<tr>
  <td>${step.order}</td>
  <td><code>${escapeHtml(step.id)}</code></td>
  <td><strong>${escapeHtml(step.nameBM)}</strong><br>${escapeHtml(step.nameEN)}</td>
  <td class="arabic" dir="rtl" lang="ar">${escapeHtml(step.arabicName)}</td>
  <td>${renderHtmlBadge(syafii?.classification)}</td>
  <td>${syafii?.requiresTumaninah ? 'Required' : 'No'}</td>
  <td>${escapeHtml(syafii?.sourceCitation)}</td>
  <td><code>${escapeHtml(syafii?.verificationStatus)}</code></td>
  <td>${escapeHtml(syafii?.verifiedBy ?? 'Pending')}<br>${escapeHtml(syafii?.verifiedDate ?? 'Pending')}</td>
</tr>`;
          })
          .join('\n');

  const recitationsHtml =
    dataset.recitations.length === 0
      ? '<p><em>No curated recitations loaded yet in src/data/recitations.json.</em></p>'
      : dataset.recitations
          .map((rec) => {
            const syafii = rec.rulesByMazhab.syafii;
            const tokenRows = rec.tokens
              .map(
                (t) => `<tr>
  <td>${t.position}</td>
  <td class="arabic" dir="rtl" lang="ar">${escapeHtml(t.arabic)}</td>
  <td class="arabic" dir="rtl" lang="ar">${escapeHtml(t.rootArabic ?? '-')}</td>
  <td>${escapeHtml(t.literalBM)}</td>
  <td>${escapeHtml(t.literalEN)}</td>
  <td>${escapeHtml(t.contextualBM)}</td>
  <td>${escapeHtml(t.contextualEN)}</td>
</tr>`
              )
              .join('\n');

            return `<section class="recitation-block">
  <h3>${escapeHtml(rec.titleBM)} / ${escapeHtml(rec.titleEN)} (<code>${escapeHtml(rec.id)}</code>)</h3>
  <p>${renderHtmlBadge(syafii?.classification)} &nbsp; <strong>Citation:</strong> ${escapeHtml(rec.sourceCitation)} &nbsp; <strong>Status:</strong> <code>${escapeHtml(rec.verificationStatus)}</code> (${escapeHtml(rec.verifiedBy ?? 'Pending')} / ${escapeHtml(rec.verifiedDate ?? 'Pending')})</p>
  <p class="arabic-block" dir="rtl" lang="ar">${escapeHtml(rec.fullArabic)}</p>
  <p><strong>BM:</strong> ${escapeHtml(rec.fullTranslationBM)}<br><strong>EN:</strong> ${escapeHtml(rec.fullTranslationEN)}</p>
  <table>
    <thead>
      <tr>
        <th>Pos</th><th>Arabic</th><th>Root</th><th>Literal (BM)</th><th>Literal (EN)</th><th>Contextual (BM)</th><th>Contextual (EN)</th>
      </tr>
    </thead>
    <tbody>
${tokenRows}
    </tbody>
  </table>
</section>`;
          })
          .join('\n');

  const prayersRowsHtml =
    dataset.prayers.length === 0
      ? '<tr><td colspan="5"><em>No curated prayer templates loaded yet in src/data/prayers.json.</em></td></tr>'
      : dataset.prayers
          .map(
            (prayer: PrayerTemplate) => `<tr>
  <td><code>${escapeHtml(prayer.id)}</code></td>
  <td>${escapeHtml(prayer.type)}</td>
  <td><strong>${escapeHtml(prayer.nameBM)}</strong> / ${escapeHtml(prayer.nameEN)}</td>
  <td>${prayer.rakaatCount}</td>
  <td>${prayer.stepSequence.length}</td>
</tr>`
          )
          .join('\n');

  return `<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8">
  <title>Khusyuk — Asatizah Verification &amp; Review Package (${escapeHtml(generatedDate)})</title>
  <style>
    body { font-family: Arial, Helvetica, sans-serif; color: #111827; line-height: 1.5; max-width: 1100px; margin: 24px auto; padding: 0 16px; }
    h1, h2, h3 { color: #0F172A; }
    table { width: 100%; border-collapse: collapse; margin: 12px 0 24px; font-size: 13px; }
    th, td { border: 1px solid #CBD5E1; padding: 8px; text-align: left; vertical-align: top; }
    th { background: #F1F5F9; font-weight: 700; }
    .arabic { font-family: 'Amiri', 'Scheherazade New', 'Traditional Arabic', serif; font-size: 20px; line-height: 2.1; text-align: right; }
    .arabic-block { font-family: 'Amiri', 'Scheherazade New', 'Traditional Arabic', serif; font-size: 24px; line-height: 2.2; text-align: right; background: #F8FAFC; padding: 12px 16px; border: 1px solid #E2E8F0; border-radius: 6px; }
    .meta-box { background: #F8FAFC; border-left: 4px solid #2563EB; padding: 12px 16px; margin-bottom: 20px; }
    .recitation-block { margin-bottom: 28px; page-break-inside: avoid; }
  </style>
</head>
<body>
  <h1>Khusyuk — Asatizah Verification &amp; Review Package</h1>
  <div class="meta-box">
    <strong>Generated Date:</strong> ${escapeHtml(generatedDate)}<br>
    <strong>Primary Mazhab Scope:</strong> Mazhab Syafi'i (Phase 1)<br>
    <strong>Counts:</strong> ${dataset.steps.length} Steps | ${dataset.recitations.length} Recitations | ${dataset.prayers.length} Prayer Templates<br>
    <strong>Note:</strong> Import this HTML file directly into Google Docs or print to PDF for scholarly review and sign-off.
  </div>

  <h2>1. Prayer Steps &amp; Fiqh Rulings (Mazhab Syafi'i)</h2>
  <table>
    <thead>
      <tr>
        <th>#</th><th>ID</th><th>Step (BM / EN)</th><th>Arabic</th><th>Classification</th><th>Tuma'ninah</th><th>Source Citation</th><th>Status</th><th>Verified By / Date</th>
      </tr>
    </thead>
    <tbody>
${stepsRowsHtml}
    </tbody>
  </table>

  <h2>2. Recitations &amp; Word-by-Word Breakdown</h2>
${recitationsHtml}

  <h2>3. Prayer Sequence Templates</h2>
  <table>
    <thead>
      <tr><th>ID</th><th>Type</th><th>Name (BM / EN)</th><th>Rakaat</th><th>Sequence Steps</th></tr>
    </thead>
    <tbody>
${prayersRowsHtml}
    </tbody>
  </table>

  <h2>4. Asatizah Formal Sign-Off</h2>
  <table>
    <thead>
      <tr><th>Reviewer Name &amp; Credentials (verifiedBy)</th><th>Review Date (YYYY-MM-DD)</th><th>Scope Reviewed</th><th>Signature &amp; Notes</th></tr>
    </thead>
    <tbody>
      <tr><td style="height:48px;"></td><td></td><td></td><td></td></tr>
    </tbody>
  </table>
</body>
</html>
`;
}

export function buildReviewArtifacts(
  dataset: KhusyukDataset,
  options: ExportReviewOptions = {}
): ExportReviewArtifacts {
  const generatedDate = options.generatedDate ?? new Date().toISOString().slice(0, 10);
  return {
    markdown: generateMarkdown(dataset, generatedDate),
    stepsCsv: generateStepsCsv(dataset.steps),
    recitationsCsv: generateRecitationsCsv(dataset.recitations),
    tokensCsv: generateTokensCsv(dataset.recitations),
    googleDocsHtml: generateGoogleDocsHtml(dataset, generatedDate),
  };
}

export function writeReviewArtifacts(
  dataset: KhusyukDataset,
  exportDir: string,
  options: ExportReviewOptions = {}
): string[] {
  mkdirSync(exportDir, { recursive: true });
  const artifacts = buildReviewArtifacts(dataset, options);

  const outputs: Array<{ filename: string; content: string }> = [
    { filename: 'khusyuk-asatizah-review.md', content: artifacts.markdown },
    { filename: 'khusyuk-asatizah-review-steps.csv', content: artifacts.stepsCsv },
    { filename: 'khusyuk-asatizah-review-recitations.csv', content: artifacts.recitationsCsv },
    { filename: 'khusyuk-asatizah-review-tokens.csv', content: artifacts.tokensCsv },
    { filename: 'khusyuk-asatizah-review.html', content: artifacts.googleDocsHtml },
  ];

  const writtenPaths: string[] = [];
  for (const output of outputs) {
    const filePath = join(exportDir, output.filename);
    writeFileSync(filePath, output.content, 'utf-8');
    writtenPaths.push(filePath);
  }
  return writtenPaths;
}
