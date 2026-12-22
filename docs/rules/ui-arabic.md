# Arabic Typography & RTL UI Rules

> Applies to Phase 2+ UI components and Phase 1 HTML/Markdown review exports.

1. **Strict RTL Isolation**
   - Every container rendering Arabic script MUST explicitly specify `dir="rtl"` and `lang="ar"`.
   - Never interleave inline LTR punctuation or Latin labels inside an unisolated RTL text node.

2. **Diacritic (*Harakat*) Preservation**
   - Use locally bundled WOFF2 `Amiri` or `Scheherazade New` font faces with generous line-height (`>= 2.0`) so *fathah*, *kasrah*, *dammah*, *sukun*, *shaddah*, and *mad* marks never clip or collide.

3. **Rumi Transliteration Guardrail**
   - Rumi transliteration is **OFF by default** (opt-in only).
   - Whenever enabled, display a prominent notice explaining that Latin scripts cannot accurately convey Arabic *makhraj* (articulation points) or *tajwid* vowel lengths (*mad*).

4. **Fiqh Badge Color Semantics**
   - **Rukun** (`rukun_qalbi`, `rukun_qauli`, `rukun_fili`): Solid Red (`#DC2626`) with explicit sub-type label.
   - **Sunat Ab'ad** (`sunat_abad`): Blue (`#2563EB`).
   - **Sunat Hai'at** (`sunat_haiat`): Neutral Slate/Green (`#059669`).
