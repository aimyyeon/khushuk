#!/usr/bin/env python3
"""
Khusyuk Dataset Lexical & Harakat Audit Utility (Zero External Dependencies).

Inspects static curated JSON stores in src/data/ for:
  - Arabic diacritic (harakat) presence & Unicode normalization (NFC)
  - Source citation completeness & verification lifecycle breakdown
  - Word token lexical statistics for asatizah review preparation

Usage:
  python3 tools/audit_dataset.py --data-dir src/data
"""

from __future__ import annotations

import argparse
import json
import sys
import unicodedata
from collections import Counter
from pathlib import Path
from typing import Any

# Arabic diacritics (Tashkeel / Harakat) Unicode codepoint range
HARAKAT_RANGE = set(range(0x064B, 0x065F)) | {0x0670}
ARABIC_LETTER_RANGE = set(range(0x0621, 0x064B))


def count_arabic_metrics(text: str) -> dict[str, int]:
    letters = 0
    harakat = 0
    for ch in text:
        cp = ord(ch)
        if cp in ARABIC_LETTER_RANGE:
            letters += 1
        elif cp in HARAKAT_RANGE:
            harakat += 1
    return {
        "letters": letters,
        "harakat": harakat,
        "is_nfc": int(unicodedata.is_normalized("NFC", text)),
    }


def load_json_array(path: Path) -> list[dict[str, Any]]:
    if not path.exists():
        raise FileNotFoundError(f"Missing dataset file: {path}")
    data = json.loads(path.read_text(encoding="utf-8"))
    if not isinstance(data, list):
        raise ValueError(f"Expected JSON array in {path}")
    return data


def audit_dataset(data_dir: Path) -> dict[str, Any]:
    steps = load_json_array(data_dir / "steps.json")
    recitations = load_json_array(data_dir / "recitations.json")
    prayers = load_json_array(data_dir / "prayers.json")

    status_counts: Counter[str] = Counter()
    missing_citations: list[str] = []
    non_nfc_entries: list[str] = []
    total_arabic_letters = 0
    total_harakat = 0
    total_tokens = 0
    tokens_with_audio_offsets = 0

    for step in steps:
        step_id = step.get("id", "<unknown>")
        for mazhab, rule in (step.get("rulesByMazhab") or {}).items():
            if not isinstance(rule, dict):
                continue
            status_counts[rule.get("verificationStatus", "unknown")] += 1
            if not str(rule.get("sourceCitation", "")).strip():
                missing_citations.append(f"steps.{step_id}.rulesByMazhab.{mazhab}")

    for rec in recitations:
        rec_id = rec.get("id", "<unknown>")
        status_counts[rec.get("verificationStatus", "unknown")] += 1
        if not str(rec.get("sourceCitation", "")).strip():
            missing_citations.append(f"recitations.{rec_id}")

        full_arabic = str(rec.get("fullArabic", ""))
        metrics = count_arabic_metrics(full_arabic)
        total_arabic_letters += metrics["letters"]
        total_harakat += metrics["harakat"]
        if full_arabic and not metrics["is_nfc"]:
            non_nfc_entries.append(f"recitations.{rec_id}.fullArabic")

        for token in rec.get("tokens") or []:
            total_tokens += 1
            if token.get("audioStartMs") is not None and token.get("audioEndMs") is not None:
                tokens_with_audio_offsets += 1

    harakat_density = (
        round(total_harakat / total_arabic_letters, 3) if total_arabic_letters > 0 else 0.0
    )

    return {
        "dataDir": str(data_dir),
        "counts": {
            "steps": len(steps),
            "recitations": len(recitations),
            "prayers": len(prayers),
            "tokens": total_tokens,
            "tokensWithAudioOffsets": tokens_with_audio_offsets,
        },
        "arabicTypography": {
            "arabicLetters": total_arabic_letters,
            "harakatMarks": total_harakat,
            "harakatDensity": harakat_density,
            "nonNfcEntries": non_nfc_entries,
        },
        "verificationStatus": dict(status_counts),
        "missingCitations": missing_citations,
    }


def main() -> int:
    parser = argparse.ArgumentParser(description="Audit Khusyuk static JSON datasets.")
    parser.add_argument(
        "--data-dir",
        type=Path,
        default=Path("src/data"),
        help="Path to directory containing steps.json, recitations.json, prayers.json",
    )
    parser.add_argument(
        "--json",
        action="store_true",
        help="Output machine-readable JSON summary",
    )
    args = parser.parse_args()

    try:
        report = audit_dataset(args.data_dir)
    except Exception as exc:  # noqa: BLE001
        print(f"[audit_dataset] ERROR: {exc}", file=sys.stderr)
        return 1

    if args.json:
        print(json.dumps(report, indent=2, ensure_ascii=False))
    else:
        c = report["counts"]
        t = report["arabicTypography"]
        print(f"[audit_dataset] Directory: {report['dataDir']}")
        print(
            f"[audit_dataset] Records: {c['steps']} steps | {c['recitations']} recitations | "
            f"{c['prayers']} prayers | {c['tokens']} tokens ({c['tokensWithAudioOffsets']} audio-synced)"
        )
        print(
            f"[audit_dataset] Arabic Typography: {t['arabicLetters']} letters | "
            f"{t['harakatMarks']} harakat (density={t['harakatDensity']})"
        )
        print(f"[audit_dataset] Verification: {report['verificationStatus']}")
        if report["missingCitations"]:
            print(
                f"[audit_dataset] FAILED: Missing citations on {report['missingCitations']}",
                file=sys.stderr,
            )
            return 1

    return 0


if __name__ == "__main__":
    raise SystemExit(main())
