#!/usr/bin/env bash
set -euo pipefail

echo "==> [1/6] Validating static JSON datasets (TypeScript/Zod)..."
npm run validate:data

echo "==> [2/6] Running Python unit tests, harakat audit, phone GUI audit & SHA-256 manifest..."
python3 -m unittest discover -s tools -v
python3 tools/audit_dataset.py --data-dir src/data
python3 tools/audit_mobile_ui.py --root .
python3 tools/generate_manifest.py --data-dir src/data --out exports/dataset-integrity-manifest.json

echo "==> [3/6] Compiling & running Java 21 Fiqh Citation Verifier (when javac available)..."
if command -v javac >/dev/null 2>&1 && command -v java >/dev/null 2>&1; then
  javac -d services/fiqh-verifier/build \
    services/fiqh-verifier/src/main/java/com/khushuk/verifier/*.java \
    services/fiqh-verifier/src/test/java/com/khushuk/verifier/*.java
  java -cp services/fiqh-verifier/build com.khushuk.verifier.KhushukVerifierTest
  java -cp services/fiqh-verifier/build com.khushuk.verifier.KhushukDatasetVerifier --data-dir src/data
else
  echo "[java-verifier] Skipped locally (javac not installed in WSL; verified in GitHub Actions Java 21)."
fi

echo "==> [4/6] Running Vitest unit suite & coverage thresholds..."
npm run test:coverage

echo "==> [5/6] Exporting printable asatizah review tables..."
npm run export:review

echo "==> [6/6] Running TypeScript strict check & Vite PWA production build..."
npm run build

echo "All Khushuk verification checks passed cleanly."
