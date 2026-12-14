# Spec: 5-Step Guided Walkthrough, Chaperone Copy & Focused Modals (`deployment-readiness-gate`)

## 1. Objective & Invariants
Replace the long-scroll multi-card layout with a **5-Step Guided Diagnostic Flow** (`1. Choose` -> `2. Workload` -> `3. Diagnosis` -> `4. Fix & Tweak` -> `5. Export`) featuring warm editorial chaperone context on every step, focused modals for deeper configuration and proof charts, and zero duplicate header/footer clutter.

**Strict Invariants:**
- Keep `src/engine/` 100% untouched (`git diff main..HEAD -- src/engine/` must remain empty).
- Preserve `#s=` URL hash serialization/hydration (opening shared `#s=` links directly at Step 3 Diagnosis) and sanitized Markdown export (`generateExecutiveBriefMarkdown`).
- Enforce Terracotta light-only tokens (`#F3E9D8` canvas, `#FAF5EC` surface, `#1F1915` ink, `#574C43` muted ink, `#C56A3C` / `#A65329` terracotta, `#DDD0BC` borders; `DM Serif Display`, `Plus Jakarta Sans`, `JetBrains Mono`) and `375px` mobile compatibility.
- Avoid em dashes in all UI and chaperone prose.

## 2. Clean Top Bar (`56px`) & Stepper Navigation
- **Minimal Sticky Top Bar (`VerdictHeader.tsx`):** Render only `Kortex Intelligence` + `/logo.svg` on the left, and a compact `Start Over` button (returning to Step 1) + `Share Link` button on the right. Remove redundant status badges, gate counts, cycle time pills, and `Configure` buttons from the top bar.
- **5-Step Progress Stepper (`WizardStepper.tsx`):** Horizontal 5-pill progress bar (`1. Choose`, `2. Workload`, `3. Diagnosis`, `4. Fix & Tweak`, `5. Export`) allowing users to see where they are in the story and jump back to any completed step.

## 3. Five Sequential Steps & Modals
1. **Step 1 — Choose a Scenario (`StepChooseScenario.tsx`):**
   - Chaperone intro explaining why pre-seeded operational benchmarks eliminate cold-start guesswork.
   - Default initial selection to a struggling scenario (`semi-manual` or `resume-trap`) so new visitors experience a real bottleneck and remediation path.
   - 4 large clickable scenario cards (2x2 on desktop, 1-col on mobile), each telling a 2–3 sentence **Use Case & Struggle** story without inline title `<input>` boxes or `Reset Preset` clutter. Clicking a card selects it and advances to Step 2.
2. **Step 2 — Set Your Workload (`StepWorkload.tsx` + `AssumptionsModal.tsx`):**
   - Chaperone intro explaining how weekly volume and human review capacity govern queue stability.
   - Only **2 primary sliders** visible (`arrivalRatePerWeek` and `reviewerCount`), each tagged with the exact gate it impacts (e.g., `Impacts G2 Queuing & G5 TCO`).
   - Secondary button **`Fine-Tune Architecture & Physics`** opens an accessible modal (`role="dialog"`, `aria-modal="true"`, Escape/backdrop close, `375px`-safe) housing `provenanceCoverage`, `batchSize`, `TriadInputs`, `G1` governance toggles, and *Advanced Physics* sliders.
   - Primary CTA: **`Run Production Diagnosis →`** (advances to Step 3).
3. **Step 3 — See the Diagnosis (`StepDiagnosis.tsx` + `ProofChartModal.tsx`):**
   - Chaperone intro framing the 6 production gates.
   - Displays `READY` / `AT RISK` / `BLOCKED` badge + **1 plain-English diagnosis sentence** with formatted currency (`$129,733/wk`) and zero Greek symbols (`ρ=0.69`).
   - Highlights **only failing or warning gates** (`DISQUALIFIED` / `WARN`) with a simplified 3-part card (*What this checks*, *Current vs. Target*, *Recommended fix*), collapsing passing gates into an expandable *"X passing gates"* link.
   - Secondary button **`Inspect Proof Chart`** opens a focused modal displaying the auto-matched Terracotta chart (`DiagnosticChartStage`).
   - Primary CTA: **`See How to Fix It →`** (advances to Step 4).
4. **Step 4 — Fix & Tweak Live (`StepRemediation.tsx` + `AssumptionsModal.tsx`):**
   - Chaperone intro explaining how targeted operational changes flip blocked gates.
   - Renders `RemediationCard` with 1–3 ranked actions, **`Test This Fix Live`** toggle (updating the live verdict badge right inside Step 4), **`Undo / Restore Previous`**, and a **`Tweak Levers in Sandbox`** button opening `AssumptionsModal`.
   - Primary CTA: **`Continue to Export →`** (advances to Step 5).
5. **Step 5 — Export Brief (`StepExport.tsx`):**
   - Chaperone intro summarizing the completed audit.
   - Focused export card with **2 clean actions**: **`Copy Markdown Brief`** and **`Copy Shareable Link`** (plus optional `.md` download), removing the duplicate bottom `"From 1 to AI Native"` banner and multi-button footer clutter.

## 4. Verification Gate
- `git diff main..HEAD -- src/engine/` is empty.
- `npx oxlint . && npm run lint && npx vitest run && npm run build` passes with 0 warnings and 0 errors.
- Live headless preview check at `375px` mobile and `1280px` desktop confirms zero horizontal overflow, clean modal open/close, and `#s=` URL round-trip.
