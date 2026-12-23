# Data Integrity & Theological Governance Rules

## 1. Sourced, Cited & Scholar-Reviewed Religious Content
- Religious content in `src/data/**/*.json` MUST come from a named, verifiable source recorded in each record's `sourceCitation` (surah:ayah plus translation ID/API, kitab/bab, or hadith reference plus the collection numbering consulted).
- Never write religious text, translations, transliteration, or rulings from model memory alone, and never invent a citation. If a claim cannot be sourced, omit it and flag it for review.
- Prefer reproducible extraction/compilation from the cited sources (for example Quran.com API v4, Sunnah.com hadith pages, named fiqh works) so the dataset can be regenerated and audited.
- State hadith gradings honestly. Where a commonly circulated wording is a fiqh compilation or a weak narration, record that fact in the entry's citation/notes rather than presenting it as an established single hadith.
- New or AI-assisted entries MUST stay `verificationStatus: "draft"`; never fabricate `verifiedBy`/`verifiedDate` or self-promote to `peer_reviewed`/`verified_by_asatizah`.
- Unit tests MUST use clearly synthetic, non-religious fixture strings (e.g., `[TEST_TOKEN_1]`, `Sample Step A`) to verify schema validation and export formatting without fabricating theological text.

## 2. Mandatory Citation & Verification Lifecycle
- Every `FiqhRule`, `Recitation`, and verification-bearing record MUST carry a non-empty `sourceCitation` pointing to a primary source. Sources used by the current dataset include:
  - Quran: *Surah al-Fatihah* 1:1–7, *Surah al-Kawthar* 108:1–3, *Surah al-Ikhlas* 112:1–4, *Surah al-Falaq* 113:1–5, and *Surah an-Nas* 114:1–6 via Quran.com / Quran.com API v4 (Uthmani text; Saheeh International EN, ID 20; Abdullah Muhammad Basmeih BM, ID 39; human audio by Mishary Rashid Alafasy via `cdn.islamic.network`).
  - Hadith: Sahih al-Bukhari, Sahih Muslim, Sunan Abi Dawud, Jami' at-Tirmidhi, Sunan an-Nasa'i, Sunan Ibn Majah (references recorded per wording, verified against Sunnah.com, with grading stated where relevant — e.g., Tirmidhi 262 hasan sahih; Abu Dawud 870 addition da'if; Tirmidhi 284 / Ibn Majah 898 da'if).
  - Fiqh: *Al-Fiqh al-Manhaji 'ala Mazhab al-Imam al-Syafi'i*, *Matan Abi Syuja'*, *Safinatun Najah*, *al-Manhaj al-Qawim*, *Nur al-Idah* / *Maraqi al-Falah*, *Mukhtasar Khalil* / *al-Sharh al-Kabir*, *Zad al-Mustaqni'* / *al-Rawd al-Murbi'*, *al-Jaziri — al-Fiqh 'ala al-Madhahib al-Arba'ah*, and malikifiqhqa.com for the Maliki Subuh qunut wording/position.
  - Malaysian government references: JAKIM e-Solat (`e-solat.gov.my`, doa/niat pages) for teaching examples and Pejabat Mufti Wilayah Persekutuan (*Irsyad al-Fatwa* Siri ke-815 on verbal niyyah; *al-Kafi li al-Fatawi* #1905 on reciting a surah after al-Fatihah).
- Lifecycle states:
  `draft` -> `peer_reviewed` -> `verified_by_asatizah`
- Production builds (`KHUSYUK_STRICT_VERIFIED=true` or `--production`) MUST reject any record not in `verified_by_asatizah` or missing `verifiedBy` / `verifiedDate` (`YYYY-MM-DD`). Drafts in `src/data` are expected to fail `npm run validate:data:prod` until *asatizah* sign-off.

## 3. Multi-Mazhab Decoupling
- Zod validation requires a `syafii` entry in `rulesByMazhab` for every `PrayerStep` and `Recitation`.
- Keep legal rulings decoupled inside `rulesByMazhab` so Hanafi, Maliki, and Hanbali entries can be added in Phase 4 without schema refactors.
- Classification vocabulary: `rukun_qalbi`, `rukun_qauli`, `rukun_fili`, `wajib`, `sunat_abad`, `sunat_haiat`, plus `syarat` (condition of validity) and `tidak_disunatkan` (not prescribed/neutral for that mazhab). The Active Recall quiz only sorts the first six into Rukun/Wajib, Sunat Ab'ad, and Sunat Hai'at buckets; `syarat` and `tidak_disunatkan` rulings are omitted from sorting questions.
