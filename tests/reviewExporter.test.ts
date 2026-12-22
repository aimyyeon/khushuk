import { existsSync, mkdtempSync, readFileSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { afterEach, describe, expect, it } from 'vitest';
import {
  buildReviewArtifacts,
  escapeCsvCell,
  escapeHtml,
  escapeMarkdownCell,
  writeReviewArtifacts,
} from '../src/exporters/reviewExporter.js';
import { createSyntheticDataset } from './fixtures/syntheticDataset.js';

const tempDirs: string[] = [];

afterEach(() => {
  while (tempDirs.length > 0) {
    const dir = tempDirs.pop()!;
    rmSync(dir, { recursive: true, force: true });
  }
});

describe('Asatizah Review Exporter', () => {
  it('escapes CSV, Markdown, and HTML cells safely', () => {
    expect(escapeCsvCell('simple')).toBe('simple');
    expect(escapeCsvCell('has, comma and "quote"')).toBe('"has, comma and ""quote"""');
    expect(escapeCsvCell(undefined)).toBe('');
    expect(escapeCsvCell(null)).toBe('');

    expect(escapeMarkdownCell('a | b\nc')).toBe('a \\| b<br>c');
    expect(escapeMarkdownCell(undefined)).toBe('');

    expect(escapeHtml('<script>"\'&</script>')).toBe('&lt;script&gt;&quot;&#39;&amp;&lt;/script&gt;');
    expect(escapeHtml(null)).toBe('');
  });

  it('generates Markdown, BOM-prefixed CSVs, and Google Docs HTML with RTL Arabic attributes', () => {
    const dataset = createSyntheticDataset();
    const artifacts = buildReviewArtifacts(dataset, { generatedDate: '2026-12-22' });

    // Markdown checks: steps sorted by order (1 before 2)
    expect(artifacts.markdown).toContain('Generated Date:** 2026-12-22');
    const idxStep1 = artifacts.markdown.indexOf('sample_step_one');
    const idxStep2 = artifacts.markdown.indexOf('sample_step_two');
    expect(idxStep1).toBeGreaterThan(-1);
    expect(idxStep2).toBeGreaterThan(idxStep1);
    expect(artifacts.markdown).toContain('dir="rtl" lang="ar"');
    expect(artifacts.markdown).toContain('Asatizah Formal Sign-Off');
    expect(artifacts.markdown).toContain('Alt Contextual \\| piped');

    // CSV checks: UTF-8 BOM + properly escaped cells
    expect(artifacts.stepsCsv.startsWith('\uFEFF')).toBe(true);
    expect(artifacts.recitationsCsv.startsWith('\uFEFF')).toBe(true);
    expect(artifacts.tokensCsv.startsWith('\uFEFF')).toBe(true);
    expect(artifacts.recitationsCsv).toContain(
      '"Terjemahan contoh kedua, dengan koma & ""petikan""."'
    );
    expect(artifacts.tokensCsv).toContain('[TOKEN_1]');

    // HTML checks: RTL spans, badge colors, print-friendly structure
    expect(artifacts.googleDocsHtml).toContain('<!DOCTYPE html>');
    expect(artifacts.googleDocsHtml).toContain('dir="rtl" lang="ar"');
    expect(artifacts.googleDocsHtml).toContain('#DC2626');
    expect(artifacts.googleDocsHtml).toContain('#059669');
    expect(artifacts.googleDocsHtml).toContain('Sample Two-Rakaat Prayer');
  });

  it('handles empty datasets cleanly without crashing', () => {
    const artifacts = buildReviewArtifacts(
      { steps: [], recitations: [], prayers: [] },
      { generatedDate: '2026-12-22' }
    );
    expect(artifacts.markdown).toContain('No curated prayer steps loaded yet');
    expect(artifacts.markdown).toContain('No curated recitations loaded yet');
    expect(artifacts.markdown).toContain('No curated prayer templates loaded yet');
    expect(artifacts.googleDocsHtml).toContain('No curated prayer steps loaded yet');
  });

  it('writes all 5 scholar review files to disk', () => {
    const dataset = createSyntheticDataset();
    const outDir = mkdtempSync(join(tmpdir(), 'khushuk-export-'));
    tempDirs.push(outDir);

    const written = writeReviewArtifacts(dataset, outDir);
    expect(written).toHaveLength(5);
    for (const filePath of written) {
      expect(existsSync(filePath)).toBe(true);
      expect(readFileSync(filePath, 'utf-8').length).toBeGreaterThan(0);
    }
  });

  it('gracefully handles optional metadata omissions and missing syafii rule fallbacks', () => {
    const dataset = createSyntheticDataset();
    // Simulate sparse step/recitation records passed directly to exporter
    const sparseStep = structuredClone(dataset.steps[0]!);
    sparseStep.rulesByMazhab = {};
    const sparseRecA = structuredClone(dataset.recitations[1]!);
    delete sparseRecA.variantGroup;
    sparseRecA.khushukNoteBM = 'Nota BM sahaja.';
    sparseRecA.rulesByMazhab = {};
    const sparseRecB = structuredClone(dataset.recitations[1]!);
    sparseRecB.id = 'sample_rec_en_only';
    delete sparseRecB.variantGroup;
    sparseRecB.khushukNoteEN = 'EN note only.';

    const artifacts = buildReviewArtifacts({
      steps: [sparseStep],
      recitations: [sparseRecA, sparseRecB],
      prayers: [],
    });

    expect(artifacts.markdown).toContain('Nota BM sahaja. / -');
    expect(artifacts.markdown).toContain('- / EN note only.');
    expect(artifacts.markdown).toContain('| - |');
    expect(artifacts.googleDocsHtml).toContain('<td>-</td>');
    expect(artifacts.stepsCsv).toContain('sample_step_two');
  });
});
