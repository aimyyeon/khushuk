# Khushuk — Interactive Solat Meaning & Fiqh Companion

![CI & Deploy](https://github.com/aimyyeon/khushuk/actions/workflows/ci-deploy.yml/badge.svg)
![Live Demo](https://img.shields.io/badge/Live%20PWA-GitHub%20Pages-0F766E?logo=githubpages&logoColor=white)
![TypeScript Strict](https://img.shields.io/badge/TypeScript-Strict-3178C6?logo=typescript&logoColor=white)
![Multi-Mazhab](https://img.shields.io/badge/Mazhab-Syafi'i%20%7C%20Hanafi%20%7C%20Maliki%20%7C%20Hanbali-059669)
![Sourced & Cited Religious Content](https://img.shields.io/badge/Policy-Sourced%20%7C%20Cited%20%7C%20Scholar--Reviewed-0F766E)

> **Live App:** [https://aimyyeon.github.io/khushuk/](https://aimyyeon.github.io/khushuk/)  
> **Offline-capable pre-prayer trainer & active-recall engine** for learning word-by-word solat meanings alongside source-verified fiqh rulings (*Rukun* vs. *Sunat Ab'ad* vs. *Sunat Hai'at*) across all four Sunni mazhabs. Designed strictly for **pre-prayer study**, never live in-prayer viewing.

## Quick Start

```bash
cp .env.example .env
npm install
npm run dev
```

## Key Scripts & Verification Pipeline

| Command | Purpose |
| :--- | :--- |
| `npm run dev` | Start local Vite development server |
| `npm run validate:data` | Validate `src/data/*.json` against Phase 1 Zod schemas & cross-references |
| `npm run validate:data:prod` | Strict production gate (`verified_by_asatizah` required on all records) |
| `npm run export:review` | Export printable Markdown, UTF-8 BOM CSV & Google Docs HTML for *asatizah* review |
| `python3 tools/audit_dataset.py` | Python lexical, Unicode NFC & *harakat* density audit utility |
| `npm run test:coverage` | Run Vitest + React Testing Library suite with >=95% coverage thresholds |
| `npm run build` | Strict TypeScript typecheck + Vite PWA production bundle |
| `./scripts/verify-all.sh` | Run the complete local & CI verification pipeline end-to-end |

## Deployment (GitHub Pages)

Automated CI verification and GitHub Pages deployment are configured in [`.github/workflows/ci-deploy.yml`](.github/workflows/ci-deploy.yml). Every push to `main` validates schemas, runs the Python *harakat* audit, passes coverage gates, builds the PWA with `VITE_BASE_PATH=/khushuk/`, and publishes `./dist` to GitHub Pages.

---

# **Product Requirements Document (PRD): Khushuk — Interactive Solat Meaning & Fiqh Companion**

System-Level Architectural & Product Specification \| Target Engine: OpenCode

# **1\. Executive Summary & Product Philosophy**

## **Product Vision**

To empower Muslims to achieve deeper spiritual presence and cognitive focus (*khushuk*) during prayer. Khushuk bridges the comprehension gap by enabling users to learn and retain the exact word-by-word meanings of recitations alongside source-verified physical and legal rulings (*Rukun* versus *Sunat* postures).

## **The Khushuk Paradox (Core Design Constraint)**

A worshipper cannot and must not interact with or view a screen while performing solat. Consequently, this system is architected as an **offline-capable pre-prayer trainer and active-recall engine**, strictly rejecting in-prayer teleprompter or head-up display mechanics. Mental presence in prayer is earned through prior internalization, not live digital assistance.

## **Target Audience & Geographic Scope**

* **Phase 1 Launch:** Malaysian Muslims operating in dual-language environments (Bahasa Melayu and English), utilizing the Mazhab Syafi'i legal tradition.  
* **Platform Scalability:** Data normalization rules and entity definitions must decouple legal judgments from prayer sequences, allowing zero-refactor expansion into Hanafi, Maliki, and Hanbali schools of jurisprudence in subsequent releases.

# **2\. Theological Integrity & Source Governance**

## **Sourced, Cited & Scholar-Reviewed Religious Content Policy**

Religious content — Quranic Arabic text, diacritical marks (*harakat*), transliteration, vernacular translations (BM/EN), dhikr/hadith wording, and jurisprudential classifications — **must be traced to named, verifiable primary sources** and recorded in a non-empty `sourceCitation` on every record. Agents must never supply religious content from model memory alone or invent citations; where a claim cannot be sourced, it is omitted and flagged for review. Extraction should be reproducible (API queries, hadith pages, named kitab/bab references). New or AI-assisted entries remain `verificationStatus: "draft"` until accredited *asatizah* sign off; `verifiedBy`/`verifiedDate` are never fabricated or self-assigned.

## **No AI-Generated Audio (TTS) Policy**

AI text-to-speech (TTS) engines are **strictly prohibited** for Arabic prayer recitations. Synthetic voices consistently distort *makhraj* (precise articulation points) and violate essential *tajwid* rules. Only verified human audio recordings (or licensed/verified canonical reciters for Surah Al-Fatihah and auxiliary surahs) are permitted in the application runtime.

## **Primary Trusted Sources (Populated Across All Four Mazhabs)**

* **Quran:** *Surah al-Fatihah* 1:1–7, *Surah al-Kawthar* 108:1–3, *Surah al-Ikhlas* 112:1–4, *Surah al-Falaq* 113:1–5, and *Surah an-Nas* 114:1–6 via [Quran.com](https://quran.com/) / [Quran.com API v4](https://api.quran.com/api/v4) — Uthmani text, transliteration, Saheeh International (EN, translation ID 20) and Abdullah Muhammad Basmeih (BM, translation ID 39); human audio by Mishary Rashid Alafasy via `cdn.islamic.network` (128 kbps).  
* **Hadith & dhikr wording:** Sahih al-Bukhari, Sahih Muslim, Sunan Abi Dawud, Jami' at-Tirmidhi, Sunan an-Nasa'i, and Sunan Ibn Majah — specific hadith numbers and gradings recorded per entry and checked against [Sunnah.com](https://sunnah.com/).  
* **Fiqh (Syafi'i):** *Al-Fiqh al-Manhaji 'ala Mazhab al-Imam al-Syafi'i* (Dr. Mustafa al-Khin, Dr. Mustafa al-Bugha, Ali al-Syarbaji), *Matan Abi Syuja'* / *al-Ghayah wa al-Taqrib*, *Safinatun Najah* (Salim bin Sumair al-Hadhrami), and *al-Manhaj al-Qawim*.  
* **Fiqh (Hanafi, Maliki, Hanbali):** *Nur al-Idah* / *Maraqi al-Falah* (Hanafi); *Mukhtasar Khalil* / *al-Sharh al-Kabir* and [malikifiqhqa.com](https://malikifiqhqa.com/) for the Maliki Subuh qunut wording/position; *Zad al-Mustaqni'* / *al-Rawd al-Murbi'* (Hanbali); cross-mazhab comparison from *al-Jaziri, al-Fiqh 'ala al-Madhahib al-Arba'ah*.  
* **Malaysian context:** JAKIM E-Solat guidance (`e-solat.gov.my`, doa/niat pages) and Pejabat Mufti Wilayah Persekutuan (*Irsyad al-Fatwa* Siri ke-815 on verbal niyyah; *al-Kafi li al-Fatawi* #1905 on surah after al-Fatihah) remain the reference frame for local Syafi'i practice.

## **Verification Lifecycle**

No JSON data payload will be consumed by production build processes unless it satisfies the state transition pipeline:

```
[draft] ---> [peer_reviewed] ---> [verified_by_asatizah] ---> (Production Release)
```

Each record must validate against strict cryptographic or string-level citation audits via a non-empty `sourceCitation` field.

## **Asatizah Review Export Workflow**

Because religious scholars (*asatizah*) will not audit raw JSON data structures or Git diffs, Phase 1 must include a dedicated export script (`npm run export:review`). This tool parses static datasets into clean, printable tabular formats (Markdown, CSV, and Google Docs formats) tailored for manual scholarly review, recording explicit `verifiedBy` and `verifiedDate` metadata upon formal sign-off.

# **3\. Phased Development Roadmap**

| Phase | Scope | Primary Deliverable | Explicit Exclusions (Out of Scope) |
| :---- | :---- | :---- | :---- |
| **Phase 1: Data Architecture & Verification** | Schemas, static datasets, validation runners | Validated TypeScript/Zod schemas; JSON stores of the 13 Rukun Solat (Syafi'i), Sunat Ab'ad, and Sunat Hai'at with dual-language lexical breakdowns; automated scholar review export script (`npm run export:review`). | No visual UI development, zero 3D models, no audio assets, no state storage. |
| **Phase 2: MVP Web App** | Core web app, visual diagrams, active recall | PWA with Step-by-Step Solat Flow, Fiqh Badges, Citation Drawers, Word-by-Word Inspector, 2D SVG Posture Callouts, phrase-level verified human audio playback, and 2-minute Active Recall Quizzes. | No 3D WebGL viewers, no Sunnah prayers (Dhuha/Tahajjud), no multi-mazhab selector, no word-level audio timestamps (`audioStartMs`/`audioEndMs`), and no Solat Rukhsah (seated/lying prayer, Jamak & Qasar). |
| **Phase 3: 3D Posture Engine** | Kinematics, 3D interaction | Lazy-loaded Three.js / React Three Fiber interactive viewport; rigged faceless mannequin (.glb); gender posture toggles; 7 Sujud points; word-level audio synchronization engine. | No motion-capture live camera tracking, no automated voice recitation recognition. |
| **Phase 4: Multi-Mazhab Expansion** | Jurisprudential matrix, additional prayers | Global Mazhab Switcher (Hanafi, Maliki, Hanbali); dynamic step rewrites (e.g., Qunut, Sadl vs. Qabd); Sunnah prayer modules. | No social features, community forums, or non-verified crowd-sourced rulings. |

# **4\. Functional Requirements (MVP — Phase 2\)**

## **FR-1: Step-by-Step Solat Flow**

* The application must provide a sequential walkthrough of standard Fardhu prayers (Subuh, Zohor, Asar, Maghrib, Isyak).  
* Must support linear forward/backward step-by-step navigation and a jumpable visual table of contents.  
* Must enforce the canonical 13 Rukun Solat of Mazhab Syafi'i, explicitly representing *Tuma'ninah* (repose/stillness) as a distinct, mandatory validation criteria within its associated physical postures (*Ruku'*, *I'tidal*, *Sujud*, and *Duduk Antara Dua Sujud*), as well as *Tertib* (sequence continuity).

## **FR-2: Multi-Level Fiqh Status Badges & Citation Drawer**

* **Dual-Scope Application:** Fiqh badges must attach at BOTH the **posture/step level** AND the **recitation/segment level**. This captures crucial Mazhab Syafi'i nuances where a single posture encompasses mixed legal rulings (e.g., in *Tasyahhud Akhir*, sitting and minimum *Selawat* upon the Prophet is *Rukun Qauli*, whereas reciting full *Selawat Ibrahimiyyah* is *Sunat Hai'at*).  
* **Rukun:** Solid Red badge (`#DC2626`). Must expose sub-type labels: *Rukun Qalbi* (Heart/Intent), *Rukun Qauli* (Spoken/Verbal), or *Rukun Fi'li* (Physical Action). Missing a Rukun invalidates prayer.  
* **Sunat Ab'ad:** Blue badge (`#2563EB`). Denotes major recommended acts. Missing requires compensation via *Sujud Sahwi*.  
* **Sunat Hai'at:** Neutral Slate/Green badge (`#059669`). Denotes supplementary devotional acts. Missing does not require *Sujud Sahwi*.  
* **Interaction:** Clicking any fiqh badge must mount a bottom-sheet sliding `CitationDrawer` containing the primary textual citation, page/volume reference, verification timestamp, and reviewing authority.

## **FR-3: Interactive Word-by-Word Recitation Explorer**

* Renders Arabic text in high-legibility Unicode, constrained strictly to right-to-left (`dir="rtl"`) context.  
* Features a persistent dual-language toggle for Bahasa Melayu (BM) and English (EN) translations. Rumi transliteration is **opt-in (OFF by default)** accompanied by an explicit theological disclaimer noting that Latin scripts cannot accurately represent Arabic *makhraj* or elongated vowels (*mad*).  
* **Khushuk Reflection Card:** Displays a contextual "Khushuk Meaning Chunk" above or alongside the word breakdown to contextualize the spiritual and emotional arc of each passage (e.g., Surah Al-Fatihah as an intimate dialogue between servant and Allah, or *Ruku'* as physical surrender) rather than presenting disjointed lexical fragments.  
* Every recitation sentence is parsed into discrete, tappable lexical word chips.  
* Selecting a word chip opens an inspection panel detailing: root word (*kata akar*), literal meaning, and full contextual meaning. MVP playback is powered by **phrase/sentence-level verified human audio** per recitation; word-level millisecond offset slicing remains an optional progressive enhancement.

## **FR-4: 2D Vector Posture Diagrams**

* Clean, minimalist 2D SVG posture graphics depicting front and sagittal (side) views.  
* Interactive visual hot-spots/callouts pinpointing physical compliance points:  
  * Flat horizontal spinal alignment during *Ruku'*.  
  * The 7 specific anatomical grounding points required during *Sujud* (forehead/bare skin contact, both palms, both knees, underside of the toes of both feet flexed toward Qibla).  
  * Proper finger arrangement during *Tasyahhud*.

## **FR-5: Active Recall & Retention Engine**

* 2-minute pre-prayer micro-quizzes focusing on retrieval practice rather than passive re-reading:  
  * **Module A:** Arabic Word-to-Meaning association.  
  * **Module B:** Recitation sequence and fill-in-the-blank contextual matching.  
  * **Module C:** Fiqh classification sorting (Rukun vs. Sunat Ab'ad vs. Sunat Hai'at).  
* Quiz scores, repetition schedules, and retention metrics persist entirely in local browser storage.

## **MVP Explicit Exclusions**

* **No Solat Rukhsah:** Concessions such as seated prayer, lying down, or traveler prayers (*Jamak & Qasar*) are deferred to post-MVP releases.  
* **No AI Audio / TTS:** Zero synthetic speech engines permitted across all prayer recitations.  
* **No Crowd-Sourced Fiqh:** No user submissions or public edits to fiqh rulings or textual translations.

# **5\. Technical Architecture & Data Model**

## **Production Stack Configuration**

* **Framework:** React 18+ with TypeScript (Strict Mode enabled), bundled using Vite.  
* **Styling:** Tailwind CSS with explicit RTL extensions (`tailwindcss-rtl`).  
* **PWA & Offline Runtime:** Vite PWA plugin backed by Service Workers caching UI assets, SVGs, and JSON manifests. Verified human audio files are compressed (Opus or low-bitrate MP3) and lazy-cached per prayer sequence on demand to keep initial installation package lightweight.  
* **Data Layer Validation:** Zod schemas enforcing strict typing at compile time, runtime unit tests, and pre-commit checks.  
* **Client-Side Persistence:** IndexedDB powered by `Dexie.js` for quiz metrics, user progress, bookmarks, and configuration flags.  
* **Typography:** Locally bundled `Amiri` and `Scheherazade New` font faces with explicit OpenType ligature and harakat positioning support.  
* **Testing Suite:** Vitest with React Testing Library, maintaining \>95% branch coverage on schema parsers and evaluation engines.

## **Multi-Mazhab Relational Data Schema**

```ts
// Core Data Contracts for Khushuk Domain
export type MazhabId = 'syafii' | 'hanafi' | 'maliki' | 'hanbali';

export type FiqhClassification =
  | 'rukun_qalbi'
  | 'rukun_qauli'
  | 'rukun_fili'
  | 'sunat_abad'
  | 'sunat_haiat'
  | 'wajib';

export type VerificationStatus = 'draft' | 'peer_reviewed' | 'verified_by_asatizah';

export interface VerificationMeta {
  sourceCitation: string;
  verificationStatus: VerificationStatus;
  verifiedBy?: string;
  verifiedDate?: string; // ISO YYYY-MM-DD
}

export interface WordToken {
  position: number;
  arabic: string;
  transliteration?: string;
  rootArabic?: string;
  literalBM: string;
  literalEN: string;
  contextualBM: string;
  contextualEN: string;
  audioStartMs?: number; // Optional in MVP; populated in Phase 2.5/3
  audioEndMs?: number;
}

export interface FiqhRule extends VerificationMeta {
  mazhabId: MazhabId;
  classification: FiqhClassification;
  requiresTumaninah: boolean;
  genderNotes?: {
    maleBM: string;
    maleEN: string;
    femaleBM: string;
    femaleEN: string;
  };
  summaryBM: string;
  summaryEN: string;
}

export interface Recitation extends VerificationMeta {
  id: string;
  variantGroup?: string; // Groups valid alternatives, e.g., "doa_iftitah"
  isDefaultVariant: boolean;
  titleBM: string;
  titleEN: string;
  khushukNoteBM?: string; // Spiritual/contextual reflection for focus
  khushukNoteEN?: string;
  fullArabic: string;
  transliteration?: string;
  fullTranslationBM: string;
  fullTranslationEN: string;
  audioUrl?: string; // Phrase-level verified human recording
  rulesByMazhab: Partial<Record<MazhabId, FiqhRule>>; // 'syafii' required in Phase 1 Zod check
  tokens: WordToken[];
}

export interface PrayerStep {
  id: string;
  order: number;
  nameBM: string;
  nameEN: string;
  arabicName: string;
  postureDiagram2D: string; // SVG path reference
  model3DAnimationKey: string | null; // Reserved for Phase 3
  rulesByMazhab: Partial<Record<MazhabId, FiqhRule>>; // 'syafii' required in Phase 1 Zod check
  recitationIds: string[];
}

export interface PrayerTemplate {
  id: string;
  type: 'fardhu' | 'sunnah';
  nameBM: string;
  nameEN: string;
  rakaatCount: number;
  stepSequence: {
    stepId: string;
    rakaatIndex: number;
    overrides?: Partial<FiqhRule>;
    conditionalInclusions?: string[]; // e.g., "qunut_subuh"
  }[];
}
```

# **6\. OpenCode Workflow & Agent Guardrails**

To guarantee theological integrity and deterministic software delivery, development workflows in OpenCode must strictly conform to the following architectural guardrails and permissions configuration:

## **Global Policy Manifest: `AGENTS.md`**

Located at the root of the workspace and automatically loaded into every OpenCode session, setting immutable baseline constraints:

* Enforce TypeScript strictness without exception (`noImplicitAny`, `strictNullChecks`).  
* Never supply religious content in `src/data/` from model memory alone; every entry must trace to a cited primary source and stay `draft` until *asatizah* sign-off.  
* Force RTL isolation: Any element rendering Arabic text must feature `dir="rtl"` and use localized font variables to prevent harakat misalignment.  
* Keep external runtime dependencies minimal; avoid unnecessary state libraries when React Context or IndexedDB suffices.

## **Hard Permission Enforcement: `opencode.jsonc`**

OpenCode provides native workspace permissions while loading specialized instructions from `docs/rules/`. Data integrity is enforced through the citation/schema validators, the `draft -> peer_reviewed -> verified_by_asatizah` lifecycle, and the production sign-off gate rather than by blocking edits to `src/data/**/*.json`:

```json
{
  "$schema": "https://opencode.ai/config.json",
  "instructions": [
    "docs/rules/ui-arabic.md",
    "docs/rules/data-integrity.md"
  ],
  "permissions": {
    "edit": {
      "*": "allow"
    },
    "terminal": {
      "*": "allow"
    }
  }
}
```

## **Native Plan vs. Build Agent Protocol**

Developers must leverage OpenCode's dual-agent architecture (toggled via the native `Tab` switcher):

1. **Plan Agent (Read-Only Exploration):** Use the read-only `plan` agent to inspect schemas, explore dependencies, and emit structured architectural blueprints without risk of unintended codebase mutations.  
2. **Human Gate & Switch:** The engineer audits the proposed plan, validates potential side effects, and confirms execution paths.  
3. **Build Agent (Implementation):** Switch to the `build` agent to apply edits and run automated test commands within configured permissions.

## **Custom Workspace Commands: `.opencode/commands/`**

OpenCode slash commands are configured for standardized verification and scholar collaboration workflows:

4. **`/validate`**: Executes schema data validation, vitest unit tests, and production TypeScript typechecks sequentially.  
5. **`/export-review`**: Compiles and exports verified datasets into scholar-friendly review tables (Markdown/CSV/Docs) ready for manual asatizah sign-off.

## **Local Verification Pipeline**

Every implementation task in OpenCode must conclude with clean validation passes across the standard pipeline:

```
# 1. Strict Data & Citation Validation
npm run validate:data

# 2. Automated Test Suite Execution
npm test

# 3. Production Build & TypeScript Typecheck
npm run build
```

# **7\. Risks, Mitigations & Success Metrics**

## **Risk Matrix**

| Identified Risk | Severity | Mitigation Strategy |
| :---- | :---- | :---- |
| **Theological Inaccuracy / Hallucination** | Critical | Sourced, cited & scholar-reviewed content policy: every record carries a non-empty `sourceCitation`, untraceable claims are omitted, and final promotion to `verified_by_asatizah` requires manual sign-off from accredited *asatizah* before merging. |
| **Premature 3D Scope Creep** | High | Structural Phase Gate. Three.js / WebGL build chains are strictly excluded from Phase 1 and 2 codebases. Mannequin assets restricted to Phase 3\. |
| **Passive Memorization Failure** | Medium | Elevate the 2-Minute Active Recall Quiz directly on the primary landing viewport. Implement spaced-repetition logic rather than static reading lists. |
| **Broken Diacritic / Harakat Typography** | Medium | Package pre-tested WOFF2 Arabic fonts directly in-tree; establish visual regression test baselines checking harakat rendering across Android and iOS viewports. **Audio Recording & Slicing Bottleneck** High Adopt phrase/sentence-level verified human audio for MVP; utilize Quran.com verified recitations for Al-Fatihah; strictly forbid AI TTS; defer word-level millisecond timestamp slicing to Phase 2.5/3. **Asatizah Review Friction** High Automate printable tabular exports via `npm run export:review` (generating Markdown, CSV, and Google Docs formats) rather than expecting scholars to audit JSON files or Git diffs. **Rumi Transliteration Mispronunciation** Medium Keep Latin transliteration opt-in (disabled by default) with an explicit notice that Latin letters fail to convey Arabic *makhraj* and *tajwid*; encourage reliance on Arabic script paired with authentic human audio.  |

## **MVP Launch Success Criteria**

* **Verification Completeness:** 100% of all Phase 1 Mazhab Syafi'i Fardhu prayer steps and associated recitations documented, translated, and backed by verifiable citations.  
* **Pipeline Integrity:** Zero Zod validation failures; clean TypeScript builds with zero warnings under full strict-mode compiler settings.  
* **Functional Validation:** A target user can complete an end-to-end, two-rakaat walkthrough and an active-recall evaluation completely offline on mobile and desktop web environments within a 5-minute session window.

