#!/usr/bin/env python3
"""
Khushuk Mobile/Phone GUI & PWA Readiness Auditor (Zero External Dependencies).

Verifies phone-ergonomic PWA metadata, safe-area inset CSS, touch interaction rules,
and strict RTL Arabic isolation across HTML, CSS, and React component sources.

Usage:
  python3 tools/audit_mobile_ui.py --root .
"""

from __future__ import annotations

import argparse
import json
import re
import sys
from pathlib import Path
from typing import Any


def _read_text(path: Path) -> str:
    if not path.exists():
        return ""
    return path.read_text(encoding="utf-8")


def audit_mobile_gui(root_dir: Path) -> dict[str, Any]:
    checks: list[dict[str, Any]] = []

    index_html = _read_text(root_dir / "index.html")
    offline_html = _read_text(root_dir / "public" / "offline.html")
    index_css = _read_text(root_dir / "src" / "styles" / "index.css")
    arabic_css = _read_text(root_dir / "src" / "styles" / "arabic-typography.css")
    app_tsx = _read_text(root_dir / "src" / "App.tsx")
    drawer_tsx = _read_text(root_dir / "src" / "components" / "CitationDrawer.tsx")
    matrix_tsx = _read_text(root_dir / "src" / "components" / "MazhabMatrix.tsx")

    combined_css = f"{index_css}\n{arabic_css}"

    def record(check_id: str, passed: bool, detail: str) -> None:
        checks.append({"id": check_id, "passed": passed, "detail": detail})

    record(
        "viewport_fit_cover",
        "viewport-fit=cover" in index_html and "viewport-fit=cover" in offline_html,
        "index.html and public/offline.html declare viewport-fit=cover for notched phone displays.",
    )
    record(
        "mobile_pwa_meta",
        "apple-mobile-web-app-capable" in index_html and "theme-color" in index_html,
        "index.html declares mobile standalone PWA capability and theme-color metadata.",
    )
    record(
        "safe_area_insets_css",
        "safe-area-inset-bottom" in combined_css and "safe-area-inset-top" in combined_css,
        "Stylesheets define safe-area-inset-top and safe-area-inset-bottom helpers.",
    )
    record(
        "touch_ergonomics_css",
        "touch-action: manipulation" in combined_css
        and "-webkit-tap-highlight-color" in combined_css,
        "Stylesheets enable fast touch-action manipulation and suppress harsh tap highlights.",
    )
    record(
        "arabic_harakat_line_height",
        bool(re.search(r"line-height:\s*(2\.[0-9]+|[3-9])", arabic_css)),
        "Arabic typography stylesheet enforces generous line-height (>= 2.0) to prevent harakat clipping.",
    )
    record(
        "mobile_bottom_navigation",
        "fixed inset-x-0 bottom-0" in app_tsx and "pb-nav-safe" in app_tsx,
        "App shell uses a fixed thumb-reachable bottom navigation bar on phones with safe content padding.",
    )
    record(
        "scrollable_bottom_sheet",
        "overflow-y-auto" in drawer_tsx and "max-h-" in drawer_tsx,
        "CitationDrawer constrains mobile sheet height and enables vertical scrolling.",
    )
    record(
        "mobile_mazhab_cards",
        "mazhab-mobile-cards" in matrix_tsx,
        "MazhabMatrix provides stacked comparison cards for narrow phone screens.",
    )

    rtl_missing: list[str] = []
    components_dir = root_dir / "src" / "components"
    if components_dir.exists():
        for tsx_file in sorted(components_dir.glob("*.tsx")):
            text = _read_text(tsx_file)
            if "font-arabic" in text and ('dir="rtl"' not in text or 'lang="ar"' not in text):
                rtl_missing.append(tsx_file.name)

    record(
        "rtl_arabic_isolation",
        len(rtl_missing) == 0,
        "Every component rendering Arabic script enforces dir=\"rtl\" and lang=\"ar\"."
        if not rtl_missing
        else f"Missing RTL isolation attributes in: {', '.join(rtl_missing)}",
    )

    failed = [c for c in checks if not c["passed"]]
    return {
        "rootDir": str(root_dir),
        "totalChecks": len(checks),
        "passedChecks": len(checks) - len(failed),
        "failedChecks": [c["id"] for c in failed],
        "checks": checks,
    }


def main() -> int:
    parser = argparse.ArgumentParser(
        description="Audit Khushuk mobile/phone GUI & PWA readiness."
    )
    parser.add_argument(
        "--root",
        type=Path,
        default=Path("."),
        help="Repository root directory",
    )
    parser.add_argument(
        "--json",
        action="store_true",
        help="Output machine-readable JSON report",
    )
    args = parser.parse_args()

    report = audit_mobile_gui(args.root)
    if args.json:
        print(json.dumps(report, indent=2, ensure_ascii=False))
    else:
        print(
            f"[audit_mobile_ui] Passed {report['passedChecks']}/{report['totalChecks']} "
            f"phone GUI & PWA checks."
        )
        for check in report["checks"]:
            status = "PASS" if check["passed"] else "FAIL"
            print(f"  [{status}] {check['id']}: {check['detail']}")

    return 0 if not report["failedChecks"] else 1


if __name__ == "__main__":
    raise SystemExit(main())
