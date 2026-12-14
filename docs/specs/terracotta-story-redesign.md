# Spec: Terracotta Light Migration & Narrative Simplification (`deployment-readiness-gate`)

## 1. Objective
Convert `deployment-readiness-gate` (`readiness.kortexintelligence.com`) into a linear, easy-to-grasp **Pre-Build Production Diagnostic** using the `kortexintelligence.com` Terracotta light-only visual identity while preserving 100% of existing simulation math, URL state serialization, and Markdown export functionality.

## 2. Design Tokens (Tailwind v4 `@theme` in `src/index.css`)
- Canvas: `#F3E9D8` | Surface: `#FAF5EC` | Surface Muted: `#EFE3CE`
- Ink: `#1F1915` | Ink Muted: `#574C43` | Border: `#DDD0BC`
- Terracotta Primary: `#C56A3C` | Terracotta Hover/Stroke: `#A65329`
- Status Ready: bg `#E6EFE8`, ink `#245233`
- Status At Risk: bg `#F9EBD6`, ink `#8A4B14`
- Status Blocked: bg `#F6E0DC`, ink `#8E2A1E`
- Fonts: `DM Serif Display` (headings), `Plus Jakarta Sans` (body/UI), `JetBrains Mono` (eyebrows/metrics/gates).

## 3. Four-Zone Vertical Story Flow (`max-w-5xl mx-auto`)
1. **Zone 1 — Brand Header & Story Intro:**
   - Top bar: `Kortex Intelligence` wordmark + terracotta mark on left; `Copy Audit Markdown` & `Share Link` on right.
   - Hero Story (`bg-canvas`):
     - Eyebrow: `PRE-BUILD PRODUCTION DIAGNOSTIC`
     - Headline: `Will Your AI System Survive Production?`
     - Intro: Explains the prototype-to-production gap and explicitly states why the 4 presets are seeded with realistic industry production benchmarks (eliminating cold-start guesswork across 15 parameters).
   - 3-Step Micro-Guide Strip (`bg-surface border border-border rounded-xl`): `01 / Pick a Baseline` -> `02 / Check the Verdict` -> `03 / Inspect What Breaks`.
2. **Zone 2 — Scenario Selector & Progressive Disclosure:**
   - 4 named scenario cards (preserving underlying engine preset IDs):
     1. `Scrappy MVP Copilot` (*Often fails on Latency & Ops*)
     2. `Customer-Facing Support Agent` (*Often fails on Token TCO*)
     3. `Multi-Agent Research Workflow` (*Often fails on Tail Latency & Risk*)
     4. `Regulated Enterprise Rollout` (*Tests Governance & Multi-Team TCO*)
   - Primary Constraint Bar: Only 3 top-level sliders (`Daily Requests`, `Target p99 Latency SLA`, `Monthly Budget Cap`).
   - Collapsed `<details>` drawer (closed by default): `Advanced Architecture, Queuing & Team Inputs (12 parameters)` housing all remaining sliders.
3. **Zone 3 — Hero Verdict Banner & 6-Gate Strip:**
   - Status pill (`READY` / `AT RISK` / `BLOCKED`) + auto-generated plain-English diagnosis sentence naming the #1 bottleneck and actual vs. target numbers.
   - Compact 6-Gate grid (`grid-cols-2 sm:grid-cols-3 lg:grid-cols-6`) with `font-mono` readouts.
4. **Zone 4 — Tabbed Proof Visuals (2 Tabs):**
   - Tab 1: `Cost & Team Reality (TCO Breakdown)` — TCO SVG chart + 3 headline KPIs.
   - Tab 2: `Speed vs. Quality vs. Cost (Architecture Triad)` — Triad SVG + queuing curve.
   - All SVGs re-skinned with `#DDD0BC` grids, `#574C43` mono labels, `#C56A3C` (18% fill) + `#A65329` (2px stroke) primary series.

## 4. Slices & Potato Audit Gate
- **Slice 1:** Google Fonts (`index.html`) + Tailwind v4 `@theme` tokens (`src/index.css`).
- **Slice 2:** Zone 1 Story Intro + Zone 2 Scenario Cards & Progressive Disclosure Drawer.
- **Slice 3:** Zone 3 Plain-English Verdict Banner + Zone 4 Tabbed Terracotta SVGs.
- **Slice 4 (Potato Gate):** `oxlint`, `vitest`, `npm run build`, `375px` mobile overflow check, URL state & Markdown export regression check.
