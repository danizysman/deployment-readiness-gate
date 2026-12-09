# Project Guardrails: deployment-readiness-gate

- **Architecture:** 100% client-side static React + TypeScript SPA. Zero backend servers, zero paid API dependencies, zero database state.
- **Engine Purity:** `src/engine/` and `src/data/` MUST remain pure TypeScript with zero React or DOM imports. Every mathematical formula in `SPEC.md` requires deterministic unit tests in `tests/engine/`.
- **Branch Discipline:** Implement one Goldfish slice per feature branch (`feat/slice-1-engine` .. `feat/slice-4-export`). Never commit directly to `main`. Merge only after `npm run lint`, `npm test`, and `npm run build` pass with zero warnings.
- **Security:** Sanitize all user-entered workflow strings before rendering into Markdown exports or DOM attributes.
