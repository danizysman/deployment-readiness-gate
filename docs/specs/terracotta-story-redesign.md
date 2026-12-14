# Spec: Terracotta Light Migration, Story Framing & UI Declutter (`deployment-readiness-gate`)

## 1. Objective & Invariants
Reduce visual density by ~60%, add a clear top-level story intro explaining the pre-seeded baselines, and migrate `deployment-readiness-gate` (`readiness.kortexintelligence.com`) to the `kortexintelligence.com` Terracotta light-only identity.

**Strict Invariants:**
- Keep `src/engine/` completely untouched (no changes to queuing math, risk scoring, TCO formulas, triad geometry, or gate thresholds).
- Preserve existing URL query param state serialization/hydration and sanitized Markdown export contracts.
- Maintain full `375px` mobile viewport compatibility with zero horizontal overflow.
- Enforce Terracotta light-only palette (`~/.gemini/config/skills`); no dark mode toggle.

## 2. Design Tokens (Tailwind v4 `@theme` in `src/index.css`)
- Canvas: `#F3E9D8` | Surface: `#FAF5EC` | Surface Muted: `#EFE3CE`
- Ink: `#1F1915` | Ink Muted: `#574C43` | Border: `#DDD0BC`
- Terracotta Primary: `#C56A3C` | Terracotta Hover/Stroke: `#A65329`
- Status Ready: bg `#E6EFE8`, ink `#245233`
- Status At Risk: bg `#F9EBD6`, ink `#8A4B14`
- Status Blocked: bg `#F6E0DC`, ink `#8E2A1E`
- Fonts (`index.html`): `DM Serif Display` (headings), `Plus Jakarta Sans` (body/UI), `JetBrains Mono` (eyebrows, `G1`–`G6` pills, metrics).

## 3. Architecture & Backlog Mapping

### A. Slim Sticky `VerdictHeader` (`56px`)
- Compress `VerdictHeader` into a `56px` sticky top bar (`bg-surface/95 backdrop-blur border-b border-border`):
  - Left: `Kortex Intelligence` mark + Verdict Badge (`READY` / `AT RISK` / `BLOCKED`).
  - Center: `X / 6 Gates` pill + `AI-Bridged Cycle Time` (`font-mono`).
  - Right: Primary export button (`Copy Audit Markdown`) + drawer toggle on mobile/collapsed desktop.

### B. Story Header & Scenario Presets (Above Workspace)
- **Hero Story Block (`bg-canvas`):**
  - Eyebrow: `PRE-BUILD PRODUCTION DIAGNOSTIC`
  - Headline (`font-serif`): `Will Your AI System Survive Production?`
  - Intro paragraph explaining the prototype-to-production gap and why the 4 presets are seeded with realistic operational benchmarks so visitors do not have to guess queuing/variance parameters from scratch.
  - 3-Step Micro-Guide Strip (`bg-surface border border-border rounded-xl`): `01 / Pick a Baseline` -> `02 / Check the Verdict` -> `03 / Inspect What Breaks`.
- **Scenario Preset Selector:** Keep existing preset IDs while giving each card a plain-English title and 1-line failure-mode description.

### C. Collapsible `380px` Left Configuration Drawer
- House `SensitivityControls` and `TriadInputs` inside a collapsible `380px` left drawer on desktop (slide-over/collapsible panel at `375px`).
- **Progressive Slider Disclosure:**
  - Visible by default (4 primary levers): `arrivalRatePerWeek`, `reviewerCount`, `provenanceCoverage`, `batchSize`.
  - Collapsed by default under `<details>` (`Advanced Physics`): `arrivalScv`, `serviceScv`, `weeklySmeEvalHours`, `annualModelChurnPct`.

### D. Right Diagnostic Stage (Compact Gate Strip + Tabbed Chart Stage)
- **Compact Gate Strip (`G1`–`G6`):**
  - Replace the vertically stacked `GateAccordion` with a horizontal 6-pill bar (`G1`–`G6`) showing pass/warn/fail status.
  - Clicking any pill expands **only that single gate's detail panel** below the strip (or collapses if clicked again).
- **Segmented Tabbed Chart Stage:**
  - Consolidate `CycleWaterfallChart`, `TcoScalingChart`, and `TriadMatrixCard` into one segmented tab card (`Cycle Waterfall` | `TCO Scaling` | `Triad Matrix`).
  - Render a dynamic **1-line plain-English diagnostic takeaway** directly above the active chart naming the #1 bottleneck and actual vs. threshold values.
  - Re-skin all custom SVGs to Terracotta tokens (`#DDD0BC` gridlines, `#574C43` mono labels, `#C56A3C` at 18% fill + `#A65329` `2px` stroke).

## 4. Goldfish Slices & Potato Verification Gate
- **Slice 1 (Tokens & Sticky Header):** Add Google Fonts, Tailwind v4 `@theme` Terracotta tokens, and compress `VerdictHeader` to `56px` sticky bar.
- **Slice 2 (Story Header & `380px` Progressive Drawer):** Add Story Intro + 3-step strip + preset subtitles; move `SensitivityControls` & `TriadInputs` into the collapsible `380px` left drawer with the 4 primary levers visible and 4 under *Advanced Physics*.
- **Slice 3 (Compact `G1`–`G6` Strip & Tabbed Terracotta Charts):** Replace stacked `GateAccordion` with horizontal `G1`–`G6` single-expand strip; consolidate `CycleWaterfallChart`, `TcoScalingChart`, and `TriadMatrixCard` into the segmented tab card with the 1-line diagnostic takeaway and Terracotta SVG palette.
- **Slice 4 (Potato Gate):** Verify `git diff src/engine/` is empty, run `npx oxlint . && npx vitest run && npm run build`, and audit `375px` mobile + `1280px` desktop layout, URL state round-trip, and Markdown export.