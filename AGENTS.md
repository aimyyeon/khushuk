# AGENTS.md — Khushuk Global Policy Manifest

These baseline constraints are immutable across every autonomous coding session in this repository:

1. **Zero AI-Generated Religious Content Policy**
   - NEVER generate, infer, transliterate, paraphrase, or auto-complete any Arabic religious text, diacritical marks (*harakat*), vernacular translations (BM/EN), or jurisprudential classifications.
   - NEVER edit, populate, or mutate religious datasets under `src/data/**/*.json`. All theological entries must originate from manually curated, peer-reviewed, and version-controlled JSON datasets verified by accredited *asatizah*.

2. **No AI-Generated Audio (TTS) Policy**
   - NEVER integrate or invoke synthetic text-to-speech (TTS) engines for Arabic prayer recitations. Only verified human audio recordings are permitted (deferred to Phase 2+).

3. **TypeScript Strictness**
   - Enforce TypeScript strict mode without exception (`strict: true`, `noImplicitAny: true`, `strictNullChecks: true`).
   - Do not bypass types with `any` or unsafe assertions.

4. **RTL Isolation & Arabic Typography (Phase 2+)**
   - Any UI element rendering Arabic text MUST set `dir="rtl"` and use locally bundled Arabic font variables (`Amiri`, `Scheherazade New`) to prevent *harakat* misalignment.
   - Rumi transliteration must remain opt-in (OFF by default) with an explicit theological disclaimer.

5. **Phased Scope Discipline**
   - Strictly respect phase boundaries defined in `README-khushuk.md`:
     - Phase 1: Schemas, static data architecture, validation runners, and asatizah export tooling only. No UI, no 3D models, no audio assets, no browser state storage.
   - Keep external runtime dependencies minimal.

6. **Mandatory Verification Pipeline**
   - Every code change must pass:
     - `npm run validate:data`
     - `npm test`
     - `npm run build`
