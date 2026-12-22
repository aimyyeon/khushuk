# Cited & Curated Theological Datasets (`src/data/`)

> **POLICY (Sourced, Cited & Scholar-Reviewed):** Religious content in this directory must be traceable to named, verifiable primary sources, carry a non-empty `sourceCitation` per record, and pass through *asatizah* review. New or AI-assisted entries stay `verificationStatus: "draft"`; never fabricate `verifiedBy`/`verifiedDate` or self-promote a record. See `AGENTS.md` and `docs/rules/data-integrity.md`.

## Dataset Files

1. `steps.json` — 17 `PrayerStep` objects: the core pillars/postures (*rukun*, *wajib*, *syarat*, *sunat*) of solat plus `tertib`, with per-mazhab rulings (`syafii`, `hanafi`, `maliki`, `hanbali`), *tuma'ninah* requirements, and gender notes where relevant.
2. `recitations.json` — 19 `Recitation` objects: Surah al-Fatihah 1:1–7 (`fatihah_1..7`, with word-by-word tokens, API translations, Alafasy audio) and 12 recitation segments (rukun/i'tidal/sujud dhikr, iftitah, tasyahhud, selawat Ibrahimiyyah, qunut Syafi'i & Maliki, salam), each with `rulesByMazhab` covering all four mazhabs.
3. `prayers.json` — 7 `PrayerTemplate` objects: Fardhu Subuh, Zohor, Asar, Maghrib, Isyak, plus Sunnah Dhuha and Tahajjud, with conditional Qunut inclusion keys (`qunut_subuh` for Syafi'i, `qunut_subuh_maliki` for Maliki) and `tertib` at completion.

All 163 records are currently **`draft`** pending *asatizah* sign-off (163/163; `peer_reviewed=0`, `verified_by_asatizah=0`).

## Cited Provenance

- **Quran (al-Fatihah 1:1–7):** Quran.com API v4 — Uthmani text, transliteration, Saheeh International (EN, translation ID 20) and Abdullah Muhammad Basmeih (BM, translation ID 39); audio by Mishary Rashid Alafasy via `cdn.islamic.network` (128 kbps).
- **Dhikr & hadith wording:** Sahih al-Bukhari, Sahih Muslim, Sunan Abi Dawud, Jami' at-Tirmidhi, Sunan an-Nasa'i, Sunan Ibn Majah — specific hadith numbers cited per record and checked against Sunnah.com.
- **Fiqh (all four mazhabs):** *Al-Fiqh al-Manhaji 'ala Mazhab al-Imam al-Syafi'i* and *Matan Abi Syuja'* / *Safinatun Najah* (Syafi'i); *Nur al-Idah* / *Maraqi al-Falah* (Hanafi); *Mukhtasar Khalil* / *al-Sharh al-Kabir* (Maliki); *Zad al-Mustaqni'* / *al-Rawd al-Murbi'* (Hanbali); cross-mazhab comparison from *al-Jaziri, al-Fiqh 'ala al-Madhahib al-Arba'ah*; Maliki qunut position/wording from malikifiqhqa.com.

## Draft → Scholar Review Workflow

1. Populate or update entries from the cited sources, keeping every `sourceCitation` non-empty and setting `verificationStatus` to `"draft"`.
2. Validate schema & referential integrity locally:
   ```bash
   npm run validate:data
   ```
3. Export printable review tables for *asatizah* verification:
   ```bash
   npm run export:review
   ```
4. Upon formal scholarly sign-off, update `verificationStatus` to `"verified_by_asatizah"` along with `verifiedBy` and `verifiedDate` (`YYYY-MM-DD`), then verify against the production gate (this is expected to fail while any record is still a draft):
   ```bash
   npm run validate:data:prod
   ```
