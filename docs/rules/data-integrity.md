# Data Integrity & Theological Governance Rules

## 1. Zero AI-Generated Religious Content
- Autonomous agents MUST NOT write, edit, translate, transliterate, or infer any religious content inside `src/data/**/*.json`.
- Unit tests MUST use clearly synthetic, non-religious fixture strings (e.g., `[TEST_TOKEN_1]`, `Sample Step A`) to verify schema validation and export formatting without fabricating theological text.

## 2. Mandatory Citation & Verification Lifecycle
- Every `FiqhRule`, `Recitation`, and verification-bearing record MUST carry a non-empty `sourceCitation` pointing to an approved primary source:
  - *Al-Fiqh al-Manhaji 'ala Mazhab al-Imam al-Syafi'i*
  - *Safinatun Najah* / *Matan Abi Syuja'*
  - JAKIM E-Solat / *Panduan Solat Fardu dan Sunat*
  - Pejabat Mufti Wilayah Persekutuan (*Irsyad al-Fatwa*, *Al-Kafi li al-Fatawi*)
  - Verified Quranic word-by-word corpora (e.g., Quran.com)
- Lifecycle states:
  `draft` -> `peer_reviewed` -> `verified_by_asatizah`
- Production builds (`KHUSHUK_STRICT_VERIFIED=true` or `--production`) MUST reject any record not in `verified_by_asatizah` or missing `verifiedBy` / `verifiedDate` (`YYYY-MM-DD`).

## 3. Multi-Mazhab Decoupling
- Phase 1 Zod validation requires a `syafii` entry in `rulesByMazhab` for every `PrayerStep` and `Recitation`.
- Keep legal rulings decoupled inside `rulesByMazhab` so Hanafi, Maliki, and Hanbali entries can be added in Phase 4 without schema refactors.
