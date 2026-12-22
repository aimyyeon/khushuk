# Curated Theological Datasets (`src/data/`)

> **STRICT POLICY:** Under the Khushuk PRD (*Section 2: Zero AI-Generated Religious Content Policy*), autonomous AI coding agents are strictly prohibited from generating, inferring, transliterating, or modifying any religious content in this directory.

## Dataset Files

1. `steps.json` — Array of `PrayerStep` objects covering the canonical 13 Rukun Solat (Mazhab Syafi'i), Sunat Ab'ad, and Sunat Hai'at postures.
2. `recitations.json` — Array of `Recitation` objects with dual-language (BM/EN) translations, `khushukNoteBM`/`EN`, `rulesByMazhab`, and word-by-word `tokens`.
3. `prayers.json` — Array of `PrayerTemplate` objects sequencing Fardhu prayers (`subuh`, `zohor`, `asar`, `maghrib`, `isyak`).

## Manual Curation & Verification Workflow

1. Curate entries manually from approved primary sources (*Al-Fiqh al-Manhaji*, *Safinatun Najah*, *Matan Abi Syuja'*, JAKIM E-Solat, Pejabat Mufti Wilayah Persekutuan, Quran.com verified datasets).
2. Set `verificationStatus` to `"draft"` during initial entry, accompanied by a non-empty `sourceCitation`.
3. Validate schema & referential integrity locally:
   ```bash
   npm run validate:data
   ```
4. Export printable review tables for *asatizah* verification:
   ```bash
   npm run export:review
   ```
5. Upon formal scholarly sign-off, update `verificationStatus` to `"verified_by_asatizah"` along with `verifiedBy` and `verifiedDate` (`YYYY-MM-DD`), then verify against the production gate:
   ```bash
   npm run validate:data:prod
   ```
