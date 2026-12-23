#!/usr/bin/env python3
"""
Khusyuk Offline Dataset Integrity & SHA-256 Manifest Generator.

Produces a deterministic cryptographic manifest of curated JSON stores in
src/data/ so asatizah sign-offs and CI pipelines can detect silent dataset drift.

Usage:
  python3 tools/generate_manifest.py --data-dir src/data --out exports/dataset-integrity-manifest.json
"""

from __future__ import annotations

import argparse
import hashlib
import json
from datetime import datetime, timezone
from pathlib import Path
from typing import Any

from audit_dataset import audit_dataset

DATASET_FILES = ("steps.json", "recitations.json", "prayers.json")


def sha256_file(path: Path) -> str:
    digest = hashlib.sha256()
    with path.open("rb") as handle:
        for chunk in iter(lambda: handle.read(65536), b""):
            digest.update(chunk)
    return digest.hexdigest()


def build_integrity_manifest(data_dir: Path, generated_at: str | None = None) -> dict[str, Any]:
    audit = audit_dataset(data_dir)
    file_hashes: dict[str, dict[str, Any]] = {}

    combined_hasher = hashlib.sha256()
    for filename in DATASET_FILES:
        file_path = data_dir / filename
        file_digest = sha256_file(file_path)
        combined_hasher.update(f"{filename}:{file_digest}\n".encode("utf-8"))
        file_hashes[filename] = {
            "sha256": file_digest,
            "bytes": file_path.stat().st_size,
        }

    return {
        "schemaVersion": "1.0.0",
        "generatedAt": generated_at or datetime.now(timezone.utc).strftime("%Y-%m-%dT%H:%M:%SZ"),
        "bundleSha256": combined_hasher.hexdigest(),
        "files": file_hashes,
        "audit": audit,
    }


def main() -> int:
    parser = argparse.ArgumentParser(description="Generate SHA-256 manifest for Khusyuk datasets.")
    parser.add_argument("--data-dir", type=Path, default=Path("src/data"))
    parser.add_argument(
        "--out",
        type=Path,
        default=Path("exports/dataset-integrity-manifest.json"),
    )
    args = parser.parse_args()

    manifest = build_integrity_manifest(args.data_dir)
    args.out.parent.mkdir(parents=True, exist_ok=True)
    args.out.write_text(json.dumps(manifest, indent=2, ensure_ascii=False) + "\n", encoding="utf-8")

    print(
        f"[generate_manifest] Wrote {args.out} (bundleSha256={manifest['bundleSha256'][:16]}...)"
    )
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
