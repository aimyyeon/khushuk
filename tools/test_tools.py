"""Unit tests for Khushuk Python auditing & manifest tools (non-religious fixtures)."""

from __future__ import annotations

import json
import sys
import tempfile
import unittest
from pathlib import Path

TOOLS_DIR = Path(__file__).resolve().parent
if str(TOOLS_DIR) not in sys.path:
    sys.path.insert(0, str(TOOLS_DIR))

from audit_dataset import audit_dataset, count_arabic_metrics  # noqa: E402
from audit_mobile_ui import audit_mobile_gui  # noqa: E402
from generate_manifest import build_integrity_manifest  # noqa: E402


class TestKhushukPythonTools(unittest.TestCase):
    def test_count_arabic_metrics(self) -> None:
        # Arabic letters with tashkeel marks (synthetic non-religious sequence)
        sample = "\u0643\u064e\u062a\u064e\u0628\u064e"
        metrics = count_arabic_metrics(sample)
        self.assertEqual(metrics["letters"], 3)
        self.assertEqual(metrics["harakat"], 3)
        self.assertEqual(metrics["is_nfc"], 1)

    def test_audit_and_manifest_on_synthetic_dataset(self) -> None:
        with tempfile.TemporaryDirectory() as tmp:
            data_dir = Path(tmp)
            (data_dir / "steps.json").write_text(
                json.dumps(
                    [
                        {
                            "id": "sample_step",
                            "rulesByMazhab": {
                                "syafii": {
                                    "sourceCitation": "Synthetic Ref p. 1",
                                    "verificationStatus": "verified_by_asatizah",
                                }
                            },
                        }
                    ]
                ),
                encoding="utf-8",
            )
            (data_dir / "recitations.json").write_text(
                json.dumps(
                    [
                        {
                            "id": "sample_rec",
                            "sourceCitation": "Synthetic Ref p. 2",
                            "verificationStatus": "draft",
                            "fullArabic": "\u0643\u064e\u062a\u064e\u0628\u064e",
                            "tokens": [
                                {"position": 1, "audioStartMs": 0, "audioEndMs": 400},
                                {"position": 2},
                            ],
                        }
                    ]
                ),
                encoding="utf-8",
            )
            (data_dir / "prayers.json").write_text("[]", encoding="utf-8")

            report = audit_dataset(data_dir)
            self.assertEqual(report["counts"]["steps"], 1)
            self.assertEqual(report["counts"]["recitations"], 1)
            self.assertEqual(report["counts"]["tokens"], 2)
            self.assertEqual(report["counts"]["tokensWithAudioOffsets"], 1)
            self.assertEqual(report["missingCitations"], [])
            self.assertEqual(report["arabicTypography"]["harakatDensity"], 1.0)

            manifest_a = build_integrity_manifest(data_dir, generated_at="2026-12-22T00:00:00Z")
            manifest_b = build_integrity_manifest(data_dir, generated_at="2026-12-22T00:00:00Z")
            self.assertEqual(manifest_a["bundleSha256"], manifest_b["bundleSha256"])
            self.assertEqual(len(manifest_a["bundleSha256"]), 64)
            self.assertIn("steps.json", manifest_a["files"])

    def test_detects_missing_citation(self) -> None:
        with tempfile.TemporaryDirectory() as tmp:
            data_dir = Path(tmp)
            (data_dir / "steps.json").write_text("[]", encoding="utf-8")
            (data_dir / "recitations.json").write_text(
                json.dumps(
                    [
                        {
                            "id": "uncited_rec",
                            "sourceCitation": "   ",
                            "verificationStatus": "draft",
                            "fullArabic": "",
                            "tokens": [],
                        }
                    ]
                ),
                encoding="utf-8",
            )
            (data_dir / "prayers.json").write_text("[]", encoding="utf-8")

            report = audit_dataset(data_dir)
            self.assertEqual(report["missingCitations"], ["recitations.uncited_rec"])

    def test_mobile_gui_audit_passes_for_workspace(self) -> None:
        repo_root = TOOLS_DIR.parent
        report = audit_mobile_gui(repo_root)
        self.assertEqual(report["failedChecks"], [])
        self.assertEqual(report["passedChecks"], report["totalChecks"])


if __name__ == "__main__":
    unittest.main()
