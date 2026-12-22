import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import type {
  KhushukDataset,
  PrayerStep,
  PrayerTemplate,
  Recitation,
} from '../types/domain.js';
import {
  validateRawDataset,
  type ValidateDatasetOptions,
  type ValidationResult,
} from './datasetValidator.js';

function readJsonFile(filePath: string): unknown {
  const raw = readFileSync(filePath, 'utf-8');
  return JSON.parse(raw) as unknown;
}

export function loadRawDatasetFromDir(dataDir: string): {
  steps: unknown;
  recitations: unknown;
  prayers: unknown;
} {
  return {
    steps: readJsonFile(join(dataDir, 'steps.json')),
    recitations: readJsonFile(join(dataDir, 'recitations.json')),
    prayers: readJsonFile(join(dataDir, 'prayers.json')),
  };
}

export function loadValidatedDatasetFromDir(
  dataDir: string,
  options: ValidateDatasetOptions = {}
): { dataset: KhushukDataset; result: ValidationResult } {
  const raw = loadRawDatasetFromDir(dataDir);
  const result = validateRawDataset(raw, options);
  if (!result.valid) {
    const summary = result.errors.map((e) => `[${e.scope}] ${e.path}: ${e.message}`).join('\n');
    throw new Error(`Dataset validation failed with ${result.errors.length} error(s):\n${summary}`);
  }
  return {
    dataset: {
      steps: raw.steps as PrayerStep[],
      recitations: raw.recitations as Recitation[],
      prayers: raw.prayers as PrayerTemplate[],
    },
    result,
  };
}
