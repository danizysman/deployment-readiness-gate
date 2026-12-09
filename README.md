# Deployment Readiness Gate

An interactive, deterministic enterprise AI capital-gate and workflow-bottleneck simulator built by **[Kortex Intelligence](https://kortexintelligence.com)**.

- **Live App:** [readiness.kortexintelligence.com](https://readiness.kortexintelligence.com)
- **Source Repository:** [github.com/danizysman/deployment-readiness-gate](https://github.com/danizysman/deployment-readiness-gate)

---

## Why This Exists

Foundation model capability is no longer the primary bottleneck in enterprise AI. Organizations stall in the **deployment gap**—the distance between faster local task execution and realized P&L throughput—when upstream generation speed collides with fixed human review capacity, monolithic batch handoffs, missing provenance trails, and unaligned governance.

Operationalizing **OpenAI Forward Deployed Engineering's *Deployment Readiness Audit*** alongside operations-research queuing physics and Kortex Intelligence's **From 1 to AI Native** framework, this tool lets technical and executive leaders stress-test an agentic workflow before committing capital.

---

## Core Capabilities

1. **6-Gate Sequential Capital Circuit-Breaker (`src/engine/gates.ts`)**
   - Evaluates proposals sequentially across **Target Outcome**, **Workflow Dependencies**, **Pre-Build Data Governance**, **Value Capture & Asymmetric Risk**, **Resource & Multi-Team TCO**, and **Investment & Internal Ownership Exit**.
   - Halts proposals (`CAPITAL_HOLD`) when downstream bottlenecks, missing access/audit controls, or unbudgeted SME verification overhead wipe out gross gains.

2. **Sakasegawa $G/G/c$ Queuing & Batch Simulator (`src/engine/queuing.ts`)**
   - Compares **Baseline**, **AI-Naive** (faster drafting only), and **AI-Bridged** (claim-to-source provenance + rolling unit review + selective auto-routing) states across prep time, batch accumulation wait $\frac{B-1}{2\lambda}$, multi-reviewer queue wait $W_q$, and decomposed verification time $T_{\text{verify}} = T_{\text{base}} + (1 - r_{\text{prov}})T_{\text{crosscheck}}$.
   - Explicitly detects unstable queue regimes ($\rho \ge 1.0$) and computes weekly backlog accumulation.

3. **Asymmetric Error Economics & Financial Realism (`src/engine/risk.ts`)**
   - Computes unit human inspection cost ($C_{\text{rev}}$) and the break-even false-positive ceiling ($p_{\text{FP, max}} = C_{\text{rev}} / C_{\text{FP}}$) required before unsupervised auto-routing is net value-positive.
   - Applies capacity realization haircuts ($\alpha_{\text{real}}$), SME rubric maintenance costs, and annual model-churn overhead.

4. **Multi-Team Year-1 TCO & Tech × Gov × Org Triad (`src/engine/tco.ts`, `src/engine/triad.ts`)**
   - Models Year-1 Total Cost of Ownership across $N \in \{1..10\}$ teams comparing bespoke per-team wrappers against a shared `SKILL.md`/MCP core foundation (break-even at Team 2; 82.3% savings at Team 10).
   - Diagnoses structural traps (*Manual Hand-Off Bottleneck*, *Isolated AI Pilot Trap*, *Bureaucratic Stagnation*, *Unaligned Foundation*).

5. **4 Calibrated Case Study Presets (`src/data/presets.ts`)**
   - `lending-memo` — Corporate Lending Credit Memo (`34h -> 0.5h` drafting + provenance linking restores $\rho < 1$).
   - `semi-manual` — Semiconductor 1,000-Page Reference Manual (demonstrates why 97% faster drafting yields only 9% cycle reduction until batch size drops from 50 to rolling section review).
   - `resume-trap` — The Resume Screening Trap (anti-pattern showing 95% faster screening hitting a fixed interviewer wall at $\rho = 1.20$).
   - `compliance-triage` — High-Volume Compliance & Billing Triage (narrow-precision routine auto-routing under strict $p_{\text{FP, max}}$ bounds).

6. **Stateless URL Sharing & Executive Brief Export (`src/utils/`)**
   - Runs 100% client-side with zero backend or LLM token costs.
   - Encodes full scenario state into compressed `#s=` URL hashes (`lz-string` + strict `zod` schema validation) and exports sanitized Markdown / print-ready PDF capital memos mapped to Kortex Intelligence's four pillars.

---

## Architecture & Repository Layout

```text
src/
├── types/readiness.ts         # Strict domain contracts for inputs, gates, queuing, risk, and TCO
├── engine/                    # Pure TypeScript simulation core (zero React/DOM imports)
│   ├── queuing.ts             # Sakasegawa G/G/c queuing, batch wait, and provenance decomposition
│   ├── risk.ts                # Asymmetric error thresholds and realization-adjusted net value
│   ├── tco.ts                 # Bespoke vs. shared foundation Year-1 TCO scaling curve
│   ├── triad.ts               # Tech x Governance x Organization trap classifier
│   ├── gates.ts               # 6-gate sequential circuit-breaker & Kortex pillar mapping
│   └── math.ts                # IEEE-754 boundary stabilization and finite clamping
├── data/presets.ts            # Calibrated benchmark scenarios
├── components/                # Responsive dark-mode UI, controls, export toolbar, and SVG charts
└── utils/                     # Zod + lz-string URL state sync, sanitization, and Markdown brief export
tests/
├── engine/                    # Deterministic math, preset, and IEEE-754 boundary unit tests
├── utils/                     # URL hydration, fuzz recovery, and XSS/Markdown injection tests
└── ui/                        # React Testing Library & SVG geometry tests
```

---

## Local Development & Quality Gates

```bash
# Install dependencies
npm install

# Start local dev server
npm run dev

# Run type-checking + Oxlint (--deny-warnings)
npm run lint

# Run Vitest unit & UI test suite (60 tests across 9 suites)
npm test

# Build production bundle
npm run build
```

---

## Planned Improvements

See [`UI_BACKLOG.md`](./UI_BACKLOG.md) for the upcoming UX declutter pass (collapsible configuration rail, single-active gate drawer, progressive slider disclosure, and tabbed chart stage).

---

## Theoretical & Empirical Foundations

- **OpenAI Forward Deployed Engineering:** *The deployment gap: What enterprises must bridge to create business impact* (Colin Jarvis).
- **Queuing Theory:** Sakasegawa, H. (1977), *An approximation formula $L_q \approx \alpha \cdot \beta \cdot \gamma$ for general multi-server queues* ($G/G/c$).
- **Empirical Engineering & Governance Benchmarks:** DORA *2025 State of AI-Assisted Software Development*, Faros AI engineering telemetry, and AvePoint / Osterman Research *State of AI 2026*.