# AGENTS.md — Khusyuk Global Policy Manifest

These baseline constraints are immutable across every autonomous coding session in this repository:

1. **Sourced, Cited & Scholar-Reviewed Religious Content Policy**
   - Religious content — Quranic Arabic text, *harakat*, transliteration, Bahasa Melayu/English translations, dhikr/hadith wording, and jurisprudential classifications — MUST be traced to a named, verifiable primary source and recorded in a non-empty `sourceCitation` (including the surah:ayah, kitab/bab, hadith reference, and the edition, API, or URL consulted).
   - NEVER supply religious text or rulings from model memory alone, and NEVER invent a source or citation. If a claim cannot be sourced, omit it and flag it for human review.
   - When populating `src/data/**/*.json`, prefer reproducible extraction/compilation from the cited sources (for example the Quran.com API v4, Sunnah.com hadith pages, and named fiqh works) and keep each record's provenance in `sourceCitation`.
   - New or AI-assisted entries MUST remain `verificationStatus: "draft"`. NEVER fabricate `verifiedBy` or `verifiedDate`, and NEVER self-assign `peer_reviewed` or `verified_by_asatizah`; only accredited *asatizah* sign-off after human review may promote a record.
   - `npm run validate:data:prod` is the scholar sign-off gate, not a drafting target: drafts are expected to fail it until reviewed.

2. **No AI-Generated Audio (TTS) Policy**
   - NEVER integrate or invoke synthetic text-to-speech (TTS) engines for Arabic prayer recitations. Only verified human audio recordings are permitted (deferred to Phase 2+).

3. **TypeScript Strictness**
   - Enforce TypeScript strict mode without exception (`strict: true`, `noImplicitAny: true`, `strictNullChecks: true`).
   - Do not bypass types with `any` or unsafe assertions.

4. **RTL Isolation & Arabic Typography (Phase 2+)**
   - Any UI element rendering Arabic text MUST set `dir="rtl"` and use locally bundled Arabic font variables (`Amiri`, `Scheherazade New`) to prevent *harakat* misalignment.
   - Rumi transliteration must remain opt-in (OFF by default) with an explicit theological disclaimer.

5. **Phased Scope Discipline**
   - Strictly respect phase boundaries defined in `README.md`:
     - Phase 1: Schemas, static data architecture, validation runners, and asatizah export tooling only. No UI, no 3D models, no audio assets, no browser state storage.
   - Keep external runtime dependencies minimal.

6. **Mandatory Verification Pipeline**
   - Every code change must pass:
     - `npm run validate:data`
     - `npm test`
     - `npm run build`
   - Prefer the full `./scripts/verify-all.sh` pipeline before pushing.
