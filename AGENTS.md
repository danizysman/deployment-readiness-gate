# Project Guardrails: deployment-readiness-gate

- **Architecture:** 100% client-side static React + TypeScript SPA. Zero backend servers, zero paid API dependencies, zero database state.
- **Engine Purity:** `src/engine/` and `src/data/` MUST remain pure TypeScript with zero React or DOM imports. Every mathematical formula in `SPEC.md` requires deterministic unit tests in `tests/engine/`.
- **Branch Discipline:** Implement one Goldfish slice per feature branch (`feat/slice-1-engine` .. `feat/slice-4-export`). Never commit directly to `main`. Merge only after `npm run lint`, `npm test`, and `npm run build` pass with zero warnings.
- **Security:** Sanitize all user-entered workflow strings before rendering into Markdown exports or DOM attributes.

## Design & Execution Guardrails (Terracotta + EGM)
- **Design Source of Truth:** Before editing CSS, typography, or SVGs, read the Terracotta design skills in `~/.gemini/config/skills` and `docs/specs/terracotta-story-redesign.md`.
- **Palette & Light-Only Lock:** Enforce Terracotta light-only (`#F3E9D8` canvas, `#FAF5EC` surface, `#1F1915` ink, `#574C43` muted ink, `#C56A3C` / `#A65329` terracotta, `#DDD0BC` borders; `DM Serif Display`, `Plus Jakarta Sans`, `JetBrains Mono`). Do not add dark mode toggles.
- **Engine Invariance:** Never alter queuing formulas, risk scoring, TCO math, triad geometry, 6-gate thresholds, URL query param keys, or sanitized Markdown export contracts.
- **EGM Workflow:** Execute one slice at a time (`docs/specs/terracotta-story-redesign.md`), commit per slice, and run the Potato verification gate (`oxlint`, `vitest`, `npm run build`, `375px` viewport check) before merge.
