# Cited & Curated Theological Datasets (`src/data/`)

> **POLICY (Sourced, Cited & Scholar-Reviewed):** Religious content in this directory must be traceable to named, verifiable primary sources, carry a non-empty `sourceCitation` per record, and pass through *asatizah* review. New or AI-assisted entries stay `verificationStatus: "draft"`; never fabricate `verifiedBy`/`verifiedDate` or self-promote a record. See `AGENTS.md` and `docs/rules/data-integrity.md`.

## Dataset Files

1. `steps.json` — 21 `PrayerStep` objects: the core pillars/postures (*rukun*, *wajib*, *syarat*, *sunat*) from *Niat* through *Doa Sebelum Salam*, *Salam Pertama* (right), *Salam Kedua* (left), and `tertib`, including `bangkit_qiyam` (rising with *Takbir Intiqal* into rakaat 2–4) and `bacaan_surah` (surah recitation after al-Fatihah in the first two rak'ahs), with per-mazhab rulings (`syafii`, `hanafi`, `maliki`, `hanbali`), *tuma'ninah* requirements, and gender notes where relevant.
2. `recitations.json` — 44 `Recitation` objects (539 word tokens): Surah al-Fatihah 1:1–7 (`fatihah_1..7`) framed by *ta'awwudh* (`rec_taawwudh`) and *amin* (`rec_amin`), plus 4 short surah variants (`surah_ikhlas`, `surah_kawthar`, `surah_falaq`, `surah_nas`) with word-by-word tokens, Quran.com translations and human Alafasy audio; 7 prayer-specific *lafaz niat* teaching examples (`lafaz_niat`); *takbiratul ihram* and *takbir intiqal* (transition `Allahu Akbar` between movements, Sahih al-Bukhari 789); 3 *doa iftitah* variants (`doa_iftitah`); 2 *ruku'*, 2 *i'tidal*, 2 *sujud*, and 3 *duduk antara dua sujud* variants; complete *tasyahhud awal* & *akhir* in both Ibn Abbas (Syafi'i) and Ibn Mas'ud (Hanafi/Hanbali) wordings; *selawat Ibrahimiyyah* (Bukhari 3370); *doa sebelum salam* (Sahih Muslim 588a); *qunut* Syafi'i & Maliki; and *salam pertama* & *salam kedua* — each with `rulesByMazhab` covering all four mazhabs.
3. `prayers.json` — 7 `PrayerTemplate` objects: Fardhu Subuh, Zohor, Asar, Maghrib, Isyak, plus Sunnah Dhuha and Tahajjud, with `bangkit_qiyam` for rakaat 2–4, `bacaan_surah` wired into rakaat 1–2 only, conditional Qunut inclusion keys (`qunut_subuh` for Syafi'i, `qunut_subuh_maliki` for Maliki), `doa_sebelum_salam`, `salam_pertama`, `salam_kedua`, and `tertib` at completion.

All 304 verification-bearing records (recitations and per-mazhab rules) are currently **`draft`** pending *asatizah* sign-off (304/304; `peer_reviewed=0`, `verified_by_asatizah=0`).

## Cited Provenance

- **Quran (al-Fatihah 1:1–7; al-Kawthar 108:1–3; al-Ikhlas 112:1–4; al-Falaq 113:1–5; an-Nas 114:1–6):** Quran.com / Quran.com API v4 — Uthmani text, transliteration, Saheeh International (EN, translation ID 20) and Abdullah Muhammad Basmeih (BM, translation ID 39); human audio by Mishary Rashid Alafasy via `cdn.islamic.network` (128 kbps; ayah audio for al-Fatihah, full-surah audio for short surahs).
- **Dhikr & hadith wording:** Sahih al-Bukhari (744, 757, 780, 794, 796, 799, 831, 3370, 6265), Sahih Muslim (397, 402, 403, 406, 410, 411, 484, 582, 588a, 598, 601, 771a), Sunan Abi Dawud (775, 850, 870, 874, 1425), Jami' at-Tirmidhi (242, 262, 284), Sunan an-Nasa'i (1325, 1746), and Sunan Ibn Majah (897, 898) — specific hadith numbers cited per record and checked against Sunnah.com. Gradings are disclosed per record: e.g., ruku'/sujud use Jami' at-Tirmidhi 262 (hasan sahih) and explicitly flag the Abu Dawud 870 *"wa bihamdihi"* addition as da'if; *duduk antara dua sujud* offers the eight-phrase Malaysian compilation from *al-Manhaj al-Qawim* alongside the strongest single narration (Abu Dawud 850, hasan, 5 phrases) and the concise sahih wording (Abu Dawud 874 / Ibn Majah 897).
- **Fiqh (all four mazhabs):** *Al-Fiqh al-Manhaji 'ala Mazhab al-Imam al-Syafi'i* and *Matan Abi Syuja'* / *Safinatun Najah* (Syafi'i); *Nur al-Idah* / *Maraqi al-Falah* (Hanafi); *Mukhtasar Khalil* / *al-Sharh al-Kabir* (Maliki); *Zad al-Mustaqni'* / *al-Rawd al-Murbi'* (Hanbali); cross-mazhab comparison from *al-Jaziri, al-Fiqh 'ala al-Madhahib al-Arba'ah*; Maliki qunut position/wording from malikifiqhqa.com.
- **Malaysian government references:** JAKIM e-Solat doa/niat pages (`e-solat.gov.my`, pageId=33) for the 7 prayer-specific teaching examples of *lafaz niat*, Syafi'i *doa iftitah* pairing (Sahih Muslim 601 + 771a), and ruku' wording; Pejabat Mufti Wilayah Persekutuan *Irsyad al-Fatwa* Siri ke-815 (verbal niyyah is mustahabb in the Syafi'i school, not a condition) and *al-Kafi li al-Fatawi* #1905 (surah after al-Fatihah is *sunat hai'ah* in the Syafi'i school).

## Recitation-Phase Notes

- **Niyyah:** `lafaz_niat` provides 7 prayer-specific **teaching examples** (`rec_niat` for Subuh, plus Zohor, Asar, Maghrib, Isyak, Dhuha, Tahajjud) that auto-match the active prayer in the UI. The actual *niyyah* is the heart's resolve (*qasd*) at *takbiratul ihram*; verbalising it is mustahabb in the Syafi'i school, not a condition of validity (Mufti WP Irsyad al-Fatwa #815).
- **Doa Iftitah:** Defaults to the Malaysian/Syafi'i *Allahu Akbar kabira & Wajjahtu* pairing (Sahih Muslim 601 + 771a) for Syafi'i, auto-switches to *Subhanakallahumma* (Abu Dawud 775 / Tirmidhi 242) for Hanafi/Hanbali, and also offers *Allahumma ba'id bayni* (Sahih al-Bukhari 744).
- **Surah after al-Fatihah:** `surah_pilihan` provides 4 selectable short surahs (`surah_ikhlas`, `surah_kawthar`, `surah_falaq`, `surah_nas`); any surah or portion of the Quran may be recited. Ruling: Syafi'i *sunat hai'ah* (no Sujud Sahwi if omitted), Hanafi *wajib* (compensated by Sujud Sahwi), Maliki and Hanbali *sunat* (not wajib). Active in rakaat 1–2 only.
- **Tasyahhud Awal & Akhir:** Both carry complete word-by-word text through the *shahadatain* in both Ibn Abbas (Sahih Muslim 403 — Syafi'i default) and Ibn Mas'ud (Sahih al-Bukhari 831 / Muslim 402 — Hanafi/Hanbali/Maliki default) wordings.
- **Selawat Ibrahimiyyah & Doa Sebelum Salam:** Selawat follows Sahih al-Bukhari 3370 (naming Ibrahim and the family of Ibrahim in both halves), followed by `rec_doa_sebelum_salam` (seeking refuge from four trials — Sahih Muslim 588a) prior to `salam_pertama`.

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
