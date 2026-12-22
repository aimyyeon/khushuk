import 'dotenv/config';
import { resolve } from 'node:path';
import { writeReviewArtifacts } from '../src/exporters/reviewExporter.js';
import { loadValidatedDatasetFromDir } from '../src/validators/datasetValidator.js';

function main(): void {
  const dataDir = resolve(process.cwd(), process.env.KHUSHUK_DATA_DIR ?? 'src/data');
  const exportDir = resolve(process.cwd(), process.env.KHUSHUK_EXPORT_DIR ?? 'exports');

  try {
    const { dataset, result } = loadValidatedDatasetFromDir(dataDir, { strictVerified: false });
    const writtenFiles = writeReviewArtifacts(dataset, exportDir);

    console.log(
      `[export:review] Exported ${result.stats.stepCount} steps, ${result.stats.recitationCount} recitations, and ${result.stats.prayerCount} prayer templates.`
    );
    console.log('[export:review] Generated scholar review files:');
    for (const filePath of writtenFiles) {
      console.log(`  - ${filePath}`);
    }
  } catch (err) {
    const message = err instanceof Error ? err.message : String(err);
    console.error(`[export:review] Failed: ${message}`);
    process.exit(1);
  }
}

main();
