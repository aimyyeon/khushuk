import 'dotenv/config';
import { resolve } from 'node:path';
import { loadRawDatasetFromDir } from '../src/validators/datasetFsLoader.js';
import { validateRawDataset } from '../src/validators/datasetValidator.js';

function main(): void {
  const args = new Set(process.argv.slice(2));
  const strictVerified =
    args.has('--production') || process.env.KHUSYUK_STRICT_VERIFIED === 'true';

  const dataDir = resolve(process.cwd(), process.env.KHUSYUK_DATA_DIR ?? 'src/data');

  let raw: ReturnType<typeof loadRawDatasetFromDir>;
  try {
    raw = loadRawDatasetFromDir(dataDir);
  } catch (err) {
    const message = err instanceof Error ? err.message : String(err);
    console.error(`[validate:data] Failed to read JSON datasets from ${dataDir}: ${message}`);
    process.exit(1);
  }

  const result = validateRawDataset(raw, { strictVerified });

  console.log(`[validate:data] Source directory: ${dataDir}`);
  console.log(
    `[validate:data] Mode: ${strictVerified ? 'PRODUCTION (strict verified_by_asatizah gate)' : 'DEVELOPMENT (allows draft & peer_reviewed)'}`
  );
  console.log(
    `[validate:data] Counts: ${result.stats.stepCount} steps, ${result.stats.recitationCount} recitations, ${result.stats.prayerCount} prayers, ${result.stats.tokenCount} word tokens`
  );
  console.log(
    `[validate:data] Verification breakdown: draft=${result.stats.verificationBreakdown.draft}, peer_reviewed=${result.stats.verificationBreakdown.peer_reviewed}, verified_by_asatizah=${result.stats.verificationBreakdown.verified_by_asatizah}`
  );

  for (const warning of result.warnings) {
    console.warn(`[WARNING] [${warning.scope}] ${warning.path}: ${warning.message}`);
  }

  if (!result.valid) {
    console.error(`\n[validate:data] FAILED with ${result.errors.length} error(s):`);
    for (const issue of result.errors) {
      console.error(`  - [${issue.scope}] ${issue.path}: ${issue.message}`);
    }
    process.exit(1);
  }

  console.log('[validate:data] PASSED with 0 errors.');
}

main();
