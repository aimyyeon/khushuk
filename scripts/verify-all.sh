#!/usr/bin/env bash
set -euo pipefail

echo "==> [1/5] Validating static JSON datasets..."
npm run validate:data

echo "==> [2/5] Running Python harakat & citation audit..."
python3 tools/audit_dataset.py --data-dir src/data

echo "==> [3/5] Running Vitest unit suite & coverage thresholds..."
npm run test:coverage

echo "==> [4/5] Exporting printable asatizah review tables..."
npm run export:review

echo "==> [5/5] Running TypeScript strict check & Vite PWA production build..."
npm run build

echo "All Khushuk verification checks passed cleanly."
