# Spec: Tutorial-Style Sequential Walkthrough & Remediation Plan (`deployment-readiness-gate`)

## 1. Objective & Invariants
Transform `deployment-readiness-gate` (`readiness.kortexintelligence.com`) from an open multi-lever dashboard into a **guided, hand-holding 4-Act diagnostic walkthrough** that:
1. Opens with a warm, tutorial-style narrative hook walking a founder/CTO step-by-step through discovering *why* an AI workflow stalls after demo day.
2. Starts with **one default case study** (`semi-manual` or `lending-memo` — Customer-Facing / Operational AI Triage) and **only 2 primary levers** (`arrivalRatePerWeek` and `reviewerCount`), tucking preset switching and deeper parameters out of the initial path.
3. Highlights **only what is broken or at risk first** (collapsing passing gates into a quiet summary chip) and auto-matches the single proof chart to the #1 bottleneck.
4. Concludes with **Act 4: How to Fix It** — a deterministic, quantified **3-Step Remediation Plan** with a one-click **"Test This Fix Live"** button that applies the recommended lever changes so the user watches `BLOCKED` flip to `READY` in real time.

**Strict Invariants:**
- Keep `src/engine/` 100% untouched (`git diff main..HEAD -- src/engine/` must remain empty).
- Preserve all existing URL `#s=` hash serialization/hydration and sanitized Markdown export contracts.
- Maintain Terracotta light-only tokens (`#F3E9D8`, `#FAF5EC`, `#1F1915`, `#574C43`, `#C56A3C`, `#A65329`, `#DDD0BC`, `DM Serif Display`, `Plus Jakarta Sans`, `JetBrains Mono`) and `375px` mobile compatibility.

---

## 2. Tutorial-Style Narrative Copy & 4-Act Flow (`max-w-4xl mx-auto`)

### Top Hook: Guided Walkthrough Intro (`StoryHeader.tsx`)
- **Eyebrow (`font-mono text-terracotta`):** `INTERACTIVE TROUBLESHOOTING WALKTHROUGH`
- **Headline (`font-serif text-ink`):** `Let’s Stress-Test Your AI System Before Launch Day`
- **Tutorial Narrative Hook (`text-ink-muted max-w-[65ch] leading-relaxed`):**
  > Imagine your AI workflow just aced its internal demo—and now real users are about to hit it next Monday. Let’s walk through what actually happens when real weekly volume meets your human review team. We have pre-loaded a realistic baseline so you don’t have to guess queuing math from scratch. **Follow the four steps below:** set your workload, see where the pipeline bottlenecks first, inspect the proof, and test a concrete fix.

### Act 1: Set Your Workload (One Active Story + 2 Core Knobs)
- **Section Label (`font-mono text-xs uppercase text-terracotta`):** `STEP 1 OF 4 · SET YOUR WORKLOAD`
- **Section Prompt (`font-serif text-xl text-ink`):** `"First, how much work is coming in—and who is checking edge cases?"`
- **Single Active Case Study Card (`bg-surface border border-border rounded-xl p-5`):**
  - Displays the currently loaded scenario's plain-English story (defaulting to a single clear operational baseline on initial load rather than 4 competing cards).
  - Includes a compact **"Switch case study ▾"** `<select>` dropdown in the top-right corner of the card so users can switch between the 4 presets without visual clutter.
- **Only 2 Primary Sliders Visible by Default:**
  1. **Weekly Incoming Volume (`arrivalRatePerWeek`):** *"How many requests or cases hit the AI each week?"*
  2. **Human Reviewers Available (`reviewerCount`):** *"How many people can verify flagged or uncertain outputs?"*
- **Collapsed Secondary Drawer (`<details>` closed by default):**
  - Label: `Fine-tune architecture & queuing assumptions (provenance, batch size & physics)`
  - Houses `provenanceCoverage`, `batchSize`, `TriadInputs`, and the *Advanced Physics* sliders (`arrivalScv`, `serviceScv`, `weeklySmeEvalHours`, `annualModelChurnPct`, `reviewHoursPerReviewerWeek`).

### Act 2: Spot Where It Breaks First (Focused Diagnosis)
- **Section Label (`font-mono text-xs uppercase text-terracotta`):** `STEP 2 OF 4 · SPOT THE BOTTLENECK`
- **Section Prompt (`font-serif text-xl text-ink`):** `"Here is what happens when Monday traffic hits your current setup:"`
- **Plain-English Diagnosis Callout (`bg-surface border border-border rounded-xl p-5`):**
  - Status pill (`READY` / `AT RISK` / `BLOCKED`) + conversational walkthrough sentence explaining *why* it passed or stalled in plain language (naming the #1 failing gate, actual metric vs. threshold, and practical consequence).
- **Exception-First Gate Strip (`GateAccordion.tsx`):**
  - When gates are `DISQUALIFIED` or `WARN`, render those failing/warning gate pills prominently at the top and auto-expand the #1 bottleneck gate panel.
  - Collapse passing gates into a single quiet disclosure pill (`"✓ {passingCount} other gates passing — click to inspect"`), keeping all 6 gates (`G1`–`G6`) accessible without overwhelming first-time readers.

### Act 3: See Why It Happens (Auto-Matched Proof Chart)
- **Section Label (`font-mono text-xs uppercase text-terracotta`):** `STEP 3 OF 4 · SEE WHY IT HAPPENS`
- **Section Prompt (`font-serif text-xl text-ink`):** `"Let’s look under the hood at the specific curve driving that bottleneck:"`
- **Auto-Selected Chart (`DiagnosticChartStage.tsx`):**
  - Automatically selects the chart tab matching the #1 bottleneck (`G1`/`G2`/`G3` → `Cycle Waterfall`; `G5`/`G6` → `TCO Scaling`; `G4` or `READY` → `Triad Matrix`), while keeping the segmented tab switcher available if the user wants to explore the other two views.
  - Displays the dynamic 1-line diagnostic takeaway directly above the Terracotta SVG.

### Act 4: How to Fix It (Deterministic Remediation Plan)
- **Section Label (`font-mono text-xs uppercase text-terracotta`):** `STEP 4 OF 4 · HOW TO FIX IT`
- **Section Prompt (`font-serif text-xl text-ink`):** `"Here is the exact sequence of changes to get this system production-ready:"`
- **Remediation Card (`src/components/RemediationCard.tsx` + `src/utils/remediationPlan.ts`):**
  - Deterministically inspects `AuditResult` and `WorkflowInput` (zero changes to `src/engine/`) to produce **1 to 3 ranked, plain-English troubleshooting steps** with concrete before $\rightarrow$ after numbers:
    - *Queue / Reviewer Saturation (`G2` / `G3`):* Recommend adding reviewers (`reviewerCount`) or increasing automated provenance filtering (`provenanceCoverage`) so fewer cases stall in the human queue, showing the target utilization/wait reduction.
    - *Quality / Provenance Leakage (`G1` / `G4`):* Recommend raising `provenanceCoverage` to `>= 85%` and tightening `batchSize` to contain false-positive escalation.
    - *TCO / Eval & Model Churn Overhead (`G5` / `G6`):* Recommend automating regression evals to bring `weeklySmeEvalHours` down and decoupling evaluation harnesses from model swaps.
    - *When `READY`:* Shows a **"Production Headroom Checklist"** (e.g., how much extra weekly volume the setup can absorb before hitting the 80% utilization ceiling).
  - **Interactive "Test This Fix Live" Button:**
    - Applies the recommended `Partial<WorkflowInput>` patch in one click, scrolls smoothly or shows a confirmation banner (*"Applied recommended changes — watch Step 2 flip to READY"*), plus an **"Undo / Reset to Baseline"** button so the user can toggle back and forth during a live demo.
  - **Markdown Export Integration (`ExportToolbar.tsx`):**
    - Appends the `## Recommended Remediation Plan` bullets to the copied/downloaded Markdown audit brief.

---

## 3. Slices & Potato Gate
- **Slice A (4-Act Narrative Spine & 2-Lever Focus):** Update `StoryHeader.tsx`, replace the 4-card `PresetBar` with the single active case-study card + `<select>` switcher, reduce default visible controls to `arrivalRatePerWeek` + `reviewerCount` (tucking `provenanceCoverage`, `batchSize`, `TriadInputs`, and *Advanced Physics* into the closed disclosure), and make `GateAccordion` highlight failing/warning gates first while collapsing passing gates.
- **Slice B (Auto-Matched Proof & Act 4 Remediation Plan):** Add `src/utils/remediationPlan.ts` + `src/components/RemediationCard.tsx` with **"Test This Fix Live"** / **"Reset"** controls, auto-select the matching proof chart tab in `DiagnosticChartStage.tsx` based on the #1 bottleneck, and append the remediation plan to `ExportToolbar.tsx` Markdown output.
- **Potato Gate:** Verify `git diff main..HEAD -- src/engine/` is empty, run `npx oxlint . && npm run lint && npx vitest run && npm run build`, and inspect `375px` mobile + `1280px` desktop preview.
