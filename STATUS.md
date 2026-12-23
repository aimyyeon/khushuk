# Status — Phases 1–4 Complete (Ready for Curated Dataset Ingestion & Live PWA Deployment)

_Last updated: 2026-12-22_

All four application architecture phases (**Phases 1, 2, 3, and 4**) are implemented, verified with 100% core engine/schema test coverage, and configured for automated GitHub Pages deployment at <https://aimyyeon.github.io/khusyuk/>.

> **Note on `src/data/*.json`:** `src/data/steps.json` (21 steps), `src/data/recitations.json` (44 recitations, 539 tokens) and `src/data/prayers.json` (7 prayer templates) are now populated with **sourced, cited drafts** (`verificationStatus: "draft"`) awaiting *asatizah* sign-off. The recitation flow covers per-prayer *niat* formulas (7 JAKIM teaching examples auto-matched to the selected prayer, with the Mufti WP ruling that verbal niyyah is not a condition), *takbiratul ihram*, *takbir intiqal* (`Allahu Akbar` between every posture transition per Sahih al-Bukhari 789, including rising to stand for Rakaat 2–4), *doa iftitah* (3 variants: Syafi'i/JAKIM *Allahu Akbar kabira & Wajjahtu*, Hanafi/Hanbali *Subhanakallahumma*, and Bukhari 744 *Allahumma ba'id*), *ta'awwudh*, *al-Fatihah* (ayah 1–7), *amin*, short *surah* options in rakaat 1–2 (*al-Ikhlas*, *al-Kawthar*, *al-Falaq*, *an-Nas* with human Alafasy audio), *ruku'* (2 Sunnah variants), *i'tidal* (2 Sunnah variants), *sujud* (2 Sunnah variants), sitting between prostrations (3 variants: 8-phrase fiqh compilation, Abu Dawud 850 hasan 5-phrase, and Abu Dawud 874 sahih concise), complete *tasyahhud awal* & *akhir* (both Ibn Abbas / Syafi'i and Ibn Mas'ud / Hanafi-Hanbali wordings), *selawat Ibrahimiyyah* (Bukhari 3370), *doa sebelum salam* (seeking refuge from four trials — Sahih Muslim 588a), *qunut* (Syafi'i & Maliki), and both *salam pertama* (right) & *salam kedua* (left) — playable end-to-end in the beginner **Recitation Simulator** (`Simulasi Bacaan`). Quran text/translations come from Quran.com (Saheeh International EN + Abdullah Muhammad Basmeih BM), hadith/dhikr wording is referenced to Sunnah.com collections with gradings disclosed (including da'if additions and fiqh compilations), and fiqh rulings are cited to named works across all four mazhabs plus JAKIM e-Solat / Pejabat Mufti Wilayah Persekutuan references (see `src/data/README.md`). `npm run validate:data` passes; `npm run validate:data:prod` is expected to fail until scholarly review is recorded. A non-religious **Structural Preview Mode** and a local **JSON Bundle Importer** remain available in the UI.

## Run it

```bash
npm install
npm run dev            # http://localhost:5173/
npm run validate:data  # Zod schema & cross-reference checks
npm run audit:python   # Python Unicode NFC & Arabic harakat density audit
npm run export:review  # Printable Markdown, UTF-8 BOM CSV & Google Docs HTML for asatizah
npm run test:coverage  # Vitest + React Testing Library (>=95% threshold)
npm run build          # Strict TypeScript check + Vite PWA production bundle to dist/
npm run preview        # Serve production dist/ locally
./scripts/verify-all.sh
```

## What is in place

### Phase 1 — Data Architecture & Verification
- Strict TypeScript + Zod schemas (`src/schemas/fiqh.schema.ts`) enforcing required Mazhab Syafi'i rules, non-empty `sourceCitation`, sequential `WordToken` positions, valid ISO dates, and `verified_by_asatizah` production gates.
- OpenCode governance manifests (`AGENTS.md`, `opencode.jsonc`, `docs/rules/`, `.opencode/commands/`).
- Printable *asatizah* review exporter (`npm run export:review` -> Markdown, UTF-8 BOM CSVs, Google Docs HTML).
- Python lexical & *harakat* density auditor (`tools/audit_dataset.py`).

### Phase 2 — MVP Web App (PWA)
- Offline-ready React 18 + Vite 6 + Tailwind RTL (`tailwindcss-rtl`) + `vite-plugin-pwa` Service Worker with locally bundled `Amiri` & `Scheherazade New` WOFF2 Arabic fonts.
- Step-by-Step Solat Flow with jumpable Rakaat TOC, *Tertib* progress bar, and mandatory *Tuma'ninah* callouts.
- Dual-scope Fiqh Status Badges (`#DC2626` Rukun with sub-type, `#2563EB` Sunat Ab'ad, `#059669` Sunat Hai'at) opening a bottom-sheet `CitationDrawer`.
- Interactive Word-by-Word Recitation Explorer (`dir="rtl" lang="ar"`), Khusyuk Reflection Card, opt-in Rumi toggle (OFF by default) with explicit *makhraj*/*mad* disclaimer, and phrase-level human `<audio>` player (zero AI TTS).
- 2D SVG Posture Diagrams (Side & Front views) with interactive compliance hotspots including all 7 Sujud grounding points.
- 2-Minute Active Recall Quiz Engine (Modules A, B, C) with SM-2 spaced repetition persisted in IndexedDB via `Dexie.js`.

### Phase 3 — 3D Posture Engine
- Lazy-loaded Three.js / React Three Fiber interactive 3D viewport (`src/components/PostureViewport3D.tsx`) code-split into `vendor-3d`.
- Articulated faceless mannequin (`src/engine/postureKinematics.ts`) with Male/Female gender posture toggles, optional `.glb` drop-in support (`public/models/`), and custom GLSL shader markers (`src/shaders/sujudGlow.*.glsl`) for the 7 Sujud anatomical grounding points.
- Word-level millisecond audio synchronization engine (`src/engine/audioSyncEngine.ts`) wired into `WordExplorer.tsx`.

### Phase 4 — Multi-Mazhab Expansion & Sunnah Modules
- Global Mazhab Switcher (`Syafi'i`, `Hanafi`, `Maliki`, `Hanbali`) persisted in IndexedDB.
- Dynamic step/rule resolution (`src/engine/mazhabResolver.ts`) supporting conditional inclusions (e.g., `qunut_subuh`) and standing hand posture rewrites (`Qabd` vs. Maliki `Sadl`) across both 2D SVG and 3D kinematics.
- Four-Mazhab Jurisprudential Comparison Matrix (`src/components/MazhabMatrix.tsx`).
- Fardhu & Sunnah prayer category modules in `SolatFlow.tsx`.

### Mobile / Phone GUI Ergonomics
- PWA safe-area viewport (`viewport-fit=cover`, iOS/Android standalone meta tags) and touch ergonomics (`touch-action: manipulation`, tap-highlight suppression, `100dvh` layout).
- Fixed native-style bottom tab navigation bar on phones (`<768px`) transitioning to the top tab bar on desktop (`>=768px`), with a compact mobile top app bar and safe-area padding.
- Sticky thumb-zone step navigation dock + horizontal swipe support and bottom-sheet Jumpable TOC in `SolatFlow.tsx`, plus tappable bookmark jump-to-step in `App.tsx`.
- Word-by-Word Prev/Next stepper controls in `WordExplorer.tsx`, enlarged SVG hotspot touch targets in `PostureDiagram2D.tsx`, `touch-none` pinch/orbit 3D viewport in `PostureViewport3D.tsx`, stacked phone comparison cards in `MazhabMatrix.tsx`, and scrollable swipe-to-dismiss `CitationDrawer.tsx`.
- Zero-dependency Python Phone GUI & PWA Readiness Auditor (`tools/audit_mobile_ui.py`, `npm run audit:mobile`) wired into `scripts/verify-all.sh` and `tools/test_tools.py`.
