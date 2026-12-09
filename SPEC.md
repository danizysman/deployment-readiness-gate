# SPEC.md — Deployment Readiness Gate (`deployment-readiness-gate`)

## 1. Purpose & Product Thesis
An interactive, deterministic enterprise AI capital-gate and workflow-bottleneck simulator built for **Kortex Intelligence** (`kortexintelligence.com`). Operationalizes OpenAI's Forward Deployed Engineering (FDE) *Deployment Readiness Audit* alongside operations-research queuing physics (Sakasegawa $G/G/c$), asymmetric error economics, and CFO-grade Total Cost of Ownership (TCO) modeling.

**Core Diagnostic Thesis:** Foundation model capability is no longer the binding constraint. Accelerating an isolated generation step yields zero P&L impact—and frequently triggers downstream review gridlock—unless **Technology**, **Governance**, and **Organizational Structure** are aligned around end-to-end throughput, provenance verification, and internal capability transfer.

---

## 2. Non-Functional & Architectural Constraints
- **Zero-Backend Static SPA:** Runs 100% in the browser (`Vite` + `React 19` + `TypeScript` strict mode + `Tailwind CSS v4`).
- **Shareable Stateless URLs:** Full `WorkflowInput` state serializes via `zod` validation + `lz-string` (`compressToEncodedURIComponent`) into the URL hash (`#s=...`).
- **Deterministic Latency:** Full simulation recalculation must execute in `< 5ms` on every slider/input change.
- **Mobile & In-App Browser Safe:** Zero horizontal overflow at `375px` viewport width (LinkedIn in-app mobile browser target).

---

## 3. Domain Types (`src/types/readiness.ts`)

```ts
export type GateId =
  | 'G1_TARGET_OUTCOME'
  | 'G2_WORKFLOW_DEPENDENCIES'
  | 'G3_DATA_GOVERNANCE'
  | 'G4_VALUE_CAPTURE'
  | 'G5_RESOURCE_TCO'
  | 'G6_INVESTMENT_EXIT';

export type GateStatus = 'PASS' | 'WARN' | 'DISQUALIFIED';

export type StructuralTrap =
  | 'BRIDGED_DEPLOYMENT'
  | 'MANUAL_HANDOFF_BOTTLENECK'
  | 'ISOLATED_PILOT_TRAP'
  | 'BUREAUCRATIC_STAGNATION'
  | 'UNALIGNED_FOUNDATION';

export type KortexStage =
  | '1. Strategy & Tokenomics'
  | '2. Governance & Security'
  | '3. Cognitive Enablement'
  | '4. Evaluation & ROI';

export interface WorkflowInput {
  title: string;
  presetId: string;

  // Gate 1: Target Outcome
  targetMetricName: string;
  baselineMetricValue: string;
  targetMetricValue: string;
  hasExecutiveOwner: boolean;
  executiveOwnerRole: string;
  metricIsEnterpriseKpi: boolean; // false = local "minutes saved" vanity metric

  // Gate 2: Workflow Dependencies & Queuing Physics
  arrivalRatePerWeek: number;        // lambda (items/week)
  workHoursPerWeek: number;          // default 40
  reviewerCount: number;             // c (human reviewers/interviewers)
  reviewHoursPerReviewerWeek: number;// H_rev (dedicated review hours/week per reviewer)
  arrivalScv: number;                // c_a^2 (squared coeff of variation of arrivals, default 1.0)
  serviceScv: number;                // c_s^2 (squared coeff of variation of review times, default 1.0)

  baselinePrepHours: number;         // T_prep_base
  aiPrepHours: number;               // T_prep_ai
  baseReviewHours: number;           // T_base (irreducible human judgment per item)
  crossCheckHours: number;           // T_crosscheck (raw-file lookup overhead when provenance = 0)
  provenanceCoverage: number;        // r_prov in [0, 1] (claim-to-source citation coverage)
  batchSize: number;                 // B >= 1 (1 = rolling section/item review; >1 = monolithic batch)

  // Gate 3: Pre-Build Security & Governance
  hasLeastPrivilegeAccess: boolean;
  hasVersionBoundAuditTrail: boolean;
  hasShadowAiControls: boolean;

  // Gate 4: Value Capture & Asymmetric Error Economics
  autoRouteShare: number;            // a in [0, 1] (share bypassing human review)
  observedFalsePositiveRate: number; // p_FP in [0, 1] on auto-routed items
  downstreamErrorCost: number;       // C_FP ($ penalty when an error hits production)
  reviewerHourlyCost: number;        // $ fully loaded hourly cost
  valuePerCompletedItem: number;     // $ business/margin value per completed item
  capacityRealizationRate: number;   // alpha_real in [0, 1] (default 0.35 unless demand-elastic)
  hasDemandAbsorptionPlan: boolean;

  // Gate 5: Resource Allocation & Multi-Team TCO
  monthlyInfraAndTokenCost: number;  // C_ops ($/month)
  weeklySmeEvalHours: number;        // SME rubric/audit hours per week
  smeHourlyCost: number;             // $ fully loaded SME hourly cost
  annualModelChurnPct: number;       // default 0.10 (10%/yr maintenance churn)
  targetTeamCount: number;           // N teams (1..15) for TCO scaling curve
  usesSharedSkillFoundation: boolean;// true = shared SKILL.md/MCP core + local config

  // Gate 6: Investment Gates & Obsolescence Milestone
  pilotWeeks: number;
  hasQuantitativeKillCriteria: boolean;
  internalOwnershipTransferWeeks: number; // weeks until internal team owns evals/configs

  // Tech x Governance x Organization Triad (0 = missing, 1 = partial, 2 = production-ready)
  triadTechScore: number;            // 0..6 (sum of 3 items, 0..2 each)
  triadGovScore: number;             // 0..6
  triadOrgScore: number;             // 0..6
}

export interface StateQueueMetrics {
  label: 'BASELINE' | 'AI_NAIVE' | 'AI_BRIDGED';
  prepHours: number;
  effectiveReviewHours: number;      // T_verify
  pooledCapacityHoursWeek: number; // c * H_rev
  effectiveArrivalRate: number;      // lambda * (1 - a)
  utilization: number;               // rho (Infinity if pooledCapacity == 0)
  isUnstable: boolean;               // rho >= 1.0
  weeklyBacklogDelta: number;        // items/week accumulating when rho > 1
  batchWaitHours: number;            // W_batch
  queueWaitHours: number;            // W_q (Infinity if isUnstable)
  totalCycleHours: number;           // T_prep + W_batch + W_q + T_verify
}

export interface AsymmetricRiskMetrics {
  unitReviewCost: number;            // C_rev = T_verify * reviewerHourlyCost
  maxTolerableFpRate: number;        // p_FP,max = C_rev / C_FP
  minRequiredPrecision: number;      // 1 - p_FP,max
  isAutoRouteEconomicallySafe: boolean;
  weeklyReviewLaborCost: number;
  weeklyExpectedErrorCost: number;
  weeklyGrossSavings: number;
  weeklyRealizedSavings: number;
  weeklyOverheadCost: number;        // C_ops/4.333 + C_SME + churn
  weeklyNetEconomicValue: number;
}

export interface TcoPoint {
  teams: number;
  bespokeYear1Tco: number;
  sharedFoundationYear1Tco: number;
  netSavings: number;
  savingsPct: number;
}

export interface GateEvaluation {
  id: GateId;
  name: string;
  status: GateStatus;
  headline: string;
  disqualifierReason?: string;
  remediationAction: string;
  kortexStage: KortexStage;
}

export interface ReadinessReport {
  overallVerdict: 'APPROVED_FOR_CAPITAL' | 'CONDITIONAL_PILOT' | 'CAPITAL_HOLD';
  passedGateCount: number;
  firstFailedGate: GateId | null;
  gates: GateEvaluation[];
  baseline: StateQueueMetrics;
  aiNaive: StateQueueMetrics;
  aiBridged: StateQueueMetrics;
  naiveVsBaselineCycleGainPct: number;
  bridgedVsNaiveCycleGainPct: number;
  risk: AsymmetricRiskMetrics;
  triadTrap: StructuralTrap;
  triadDiagnosis: string;
  tcoCurve: TcoPoint[];
  tcoBreakEvenTeam: number | null;
}
```

---

## 4. Mathematical Specifications & Edge-Case Invariants (`src/engine/`)

### 4.1 Decomposed Verification & Sakasegawa $G/G/c$ Queuing (`src/engine/queuing.ts`)
For each modeled state (`BASELINE`, `AI_NAIVE`, `AI_BRIDGED`):
- **State Parameters:**
  - `BASELINE`: $T_{\text{prep}} = \text{baselinePrepHours}$, $r_{\text{prov}} = 0$, $B = \text{batchSize}$, $a = 0$.
  - `AI_NAIVE`: $T_{\text{prep}} = \text{aiPrepHours}$, $r_{\text{prov}} = 0$, $B = \text{batchSize}$, $a = 0$ (automates drafting only; leaves batch handoffs and raw-file cross-checking untouched).
  - `AI_BRIDGED`: $T_{\text{prep}} = \text{aiPrepHours}$, $r_{\text{prov}} = \text{provenanceCoverage}$, $B = 1$ (if rolling review enabled, else `batchSize`), $a = \text{autoRouteShare}$.

- **Effective Verification Time per Human-Reviewed Item:**
  $$T_{\text{verify}} = T_{\text{base}} + (1 - r_{\text{prov}}) \cdot T_{\text{crosscheck}}$$

- **Pooled Human Review Capacity & Utilization:**
  $$C_{\text{pool}} = c \cdot H_{\text{rev}}$$
  $$\lambda_{\text{rev}} = \lambda \cdot (1 - a)$$
  $$\rho = \begin{cases} 0 & \text{if } \lambda_{\text{rev}} = 0 \text{ or } T_{\text{verify}} = 0 \\ \infty & \text{if } C_{\text{pool}} \le 0 \text{ and } \lambda_{\text{rev}} > 0 \\ \dfrac{\lambda_{\text{rev}} \cdot T_{\text{verify}}}{C_{\text{pool}}} & \text{otherwise} \end{cases}$$

- **Stability & Backlog Growth:**
  - If $\rho \ge 1.0$: `isUnstable = true`, `queueWaitHours = Infinity`, `totalCycleHours = Infinity`, and:
    $$\text{weeklyBacklogDelta} = \max\left(0,\; \lambda_{\text{rev}} - \frac{C_{\text{pool}}}{T_{\text{verify}}}\right)$$
  - If $\rho < 1.0$: `isUnstable = false`, `weeklyBacklogDelta = 0`.

- **Batch Accumulation Delay ($W_{\text{batch}}$, in working hours):**
  $$W_{\text{batch}} = \begin{cases} 0 & \text{if } B \le 1 \text{ or } \lambda \le 0 \\ \dfrac{B - 1}{2\lambda} \cdot \text{workHoursPerWeek} & \text{otherwise} \end{cases}$$

- **Sakasegawa (1977) Multi-Reviewer Queue Wait ($W_q$, in working hours):**
  $$W_q = \begin{cases} 0 & \text{if } \rho \le 0 \\ \left(\dfrac{c_a^2 + c_s^2}{2}\right) \cdot \left(\dfrac{\rho^{\sqrt{2(c+1)} - 1}}{c(1 - \rho)}\right) \cdot T_{\text{verify}} & \text{if } 0 < \rho < 1 \end{cases}$$

- **Total End-to-End Cycle Time:**
  $$T_{\text{cycle}} = T_{\text{prep}} + W_{\text{batch}} + W_q + T_{\text{verify}}$$

### 4.2 Asymmetric Risk & Realization-Adjusted Economics (`src/engine/risk.ts`)
- **Unit Human Verification Cost ($C_{\text{rev}}$):**
  $$C_{\text{rev}} = T_{\text{verify, bridged}} \cdot \text{reviewerHourlyCost}$$
- **Break-Even False-Positive Ceiling & Minimum Precision:**
  $$p_{\text{FP, max}} = \begin{cases} 1 & \text{if } C_{\text{FP}} \le 0 \\ \min\left(1,\; \dfrac{C_{\text{rev}}}{C_{\text{FP}}}\right) & \text{otherwise} \end{cases}$$
  $$\text{minRequiredPrecision} = 1 - p_{\text{FP, max}}$$
  `isAutoRouteEconomicallySafe = (autoRouteShare === 0) || (observedFalsePositiveRate <= p_FP,max)`
- **Weekly Net Economic Value:**
  - Baseline labor cost: $L_{\text{base}} = \lambda \cdot (T_{\text{prep, base}} + T_{\text{verify, base}}) \cdot \text{reviewerHourlyCost}$
  - Bridged labor cost: $L_{\text{bridged}} = \lambda \cdot T_{\text{prep, ai}} \cdot \text{reviewerHourlyCost} + \lambda(1 - a) \cdot C_{\text{rev}}$
  - Gross labor + throughput savings: $V_{\text{gross}} = \max(0, L_{\text{base}} - L_{\text{bridged}})$
  - Effective realization factor: $\alpha_{\text{eff}} = \text{hasDemandAbsorptionPlan} ? \text{capacityRealizationRate} : \min(\text{capacityRealizationRate}, 0.15)$
  - Realized value: $V_{\text{realized}} = \alpha_{\text{eff}} \cdot V_{\text{gross}}$
  - Expected downstream error liability: $E_{\text{FP}} = \lambda \cdot a \cdot p_{\text{FP}} \cdot C_{\text{FP}}$
  - Weekly operating & SME overhead:
    $$O_{\text{wk}} = \frac{C_{\text{ops}} \cdot (1 + \text{annualModelChurnPct})}{4.333} + (\text{weeklySmeEvalHours} \cdot \text{smeHourlyCost})$$
  - Net weekly economic value:
    $$\text{NetValue}_{\text{wk}} = V_{\text{realized}} - E_{\text{FP}} - O_{\text{wk}}$$

### 4.3 Multi-Team Year-1 TCO Scaling Curve (`src/engine/tco.ts`)
Evaluated for $N \in \{1, 2, 3, 5, 8, 10\}$ teams using empirical FDE engineering benchmarks ($125/hr):
- **Bespoke Per-Team Path:** $\text{TCO}_{\text{bespoke}}(N) = N \cdot (\$40{,}000_{\text{build}} + \$48{,}000_{\text{maint}}) = 88{,}000 \cdot N$
- **Shared Foundation Path (`SKILL.md` / MCP Core + Local Evals):**
  $$\text{TCO}_{\text{shared}}(N) = \$50{,}000_{\text{core}} + \$36{,}000_{\text{coreMaint}} + N \cdot (\$1{,}000_{\text{onboard}} + \$6{,}000_{\text{localMaint}}) = 86{,}000 + 7{,}000 \cdot N$$
- Break-even occurs at $N = 2$ ($\text{TCO}_{\text{bespoke}}(2) = \$176{,}000$ vs. $\text{TCO}_{\text{shared}}(2) = \$100{,}000$, saving $\$76{,}000$ or $43.2\%$).

### 4.4 Six-Gate Sequential Circuit-Breaker Rules (`src/engine/gates.ts`)
1. **`G1_TARGET_OUTCOME` (Strategy & Tokenomics):**
   - `DISQUALIFIED` if `!hasExecutiveOwner` or `!metricIsEnterpriseKpi` or `executiveOwnerRole.trim() === ''`.
2. **`G2_WORKFLOW_DEPENDENCIES` (Strategy & Tokenomics):**
   - `DISQUALIFIED` if `aiBridged.isUnstable` ($\rho_{\text{bridged}} \ge 1.0$) OR (`aiNaive.totalCycleHours` improves $<15\%$ over `baseline.totalCycleHours` while `aiBridged` fails to resolve the bottleneck).
   - `WARN` if $0.80 \le \rho_{\text{bridged}} < 1.0$ or `batchSize > 1` without rolling review.
3. **`G3_DATA_GOVERNANCE` (Governance & Security):**
   - `DISQUALIFIED` if `!hasLeastPrivilegeAccess` or `!hasVersionBoundAuditTrail`.
   - `WARN` if `!hasShadowAiControls`.
4. **`G4_VALUE_CAPTURE` (Evaluation & ROI):**
   - `DISQUALIFIED` if `!isAutoRouteEconomicallySafe` ($p_{\text{FP}} > p_{\text{FP, max}}$) OR `risk.weeklyNetEconomicValue <= 0` OR (`!hasDemandAbsorptionPlan` and `capacityRealizationRate < 0.25`).
5. **`G5_RESOURCE_TCO` (Cognitive Enablement & Strategy):**
   - `DISQUALIFIED` if `(weeklySmeEvalHours * smeHourlyCost) > risk.weeklyGrossSavings` (unbudgeted SME verification exceeds gross labor saved).
   - `WARN` if `targetTeamCount >= 2 && !usesSharedSkillFoundation`.
6. **`G6_INVESTMENT_EXIT` (Evaluation & ROI):**
   - `DISQUALIFIED` if `!hasQuantitativeKillCriteria` or `pilotWeeks > 12` or `internalOwnershipTransferWeeks > 16`.
   - `WARN` if `internalOwnershipTransferWeeks > 8`.

**Overall Verdict:**
- If any gate is `DISQUALIFIED` $\implies$ `CAPITAL_HOLD` (record `firstFailedGate`).
- Else if any gate is `WARN` $\implies$ `CONDITIONAL_PILOT`.
- Else $\implies$ `APPROVED_FOR_CAPITAL`.

### 4.5 Tech × Governance × Organization Triad Matrix (`src/engine/triad.ts`)
Each axis is scored $0..6$ (threshold for "aligned" is $\ge 4$):
- `Tech >= 4 && Gov >= 4 && Org >= 4` $\implies$ `BRIDGED_DEPLOYMENT`
- `Tech >= 4 && Gov >= 4 && Org < 4` $\implies$ `MANUAL_HANDOFF_BOTTLENECK`
- `Tech >= 4 && Gov < 4 && Org >= 4` $\implies$ `ISOLATED_PILOT_TRAP`
- `Tech < 4 && Gov >= 4 && Org >= 4` $\implies$ `BUREAUCRATIC_STAGNATION`
- Otherwise $\implies$ `UNALIGNED_FOUNDATION`

---

## 5. Calibrated Case Study Presets (`src/data/presets.ts`)

1. **`lending-memo` — Corporate Lending Credit Memo (OpenAI FDE Case):**
   - $\lambda = 40/\text{wk}$, $c = 5$, $H_{\text{rev}} = 32\text{h/wk}$, $c_a^2 = 1.5$, $c_s^2 = 1.0$, $T_{\text{prep}}: 34\text{h} \to 0.5\text{h}$, $T_{\text{base}} = 2.0\text{h}$, $T_{\text{crosscheck}} = 2.5\text{h}$, $r_{\text{prov}} = 0.70$, $B = 1$, $a = 0$, $C_{\text{FP}} = \$25{,}000$, $\text{hourly} = \$110$, $\alpha_{\text{real}} = 0.85$ (backlog-elastic).
   - *Expected Output:* Baseline $\rho = 1.125$ (`UNSTABLE`); AI-Naive $\rho = 1.125$ (`UNSTABLE`); AI-Bridged $\rho = 0.688$, Cycle $= 4.1\text{h}$, `APPROVED_FOR_CAPITAL`.
2. **`semi-manual` — Semiconductor 1,000-Page Reference Manual:**
   - $\lambda = 25\text{ sections/wk}$, $c = 3$, $H_{\text{rev}} = 20\text{h/wk}$, $c_a^2 = 2.2$, $c_s^2 = 2.0$, $T_{\text{prep}}: 8.0\text{h} \to 0.25\text{h}$, $T_{\text{base}} = 0.8\text{h}$, $T_{\text{crosscheck}} = 1.5\text{h}$, $r_{\text{prov}} = 0.75$, $B = 50$ (baseline/naive) $\to 1$ (bridged), $a = 0$, $C_{\text{FP}} = \$15{,}000$, $\text{hourly} = \$130$, $\alpha_{\text{real}} = 0.80$.
   - *Expected Output:* Baseline $\rho = 0.958$ (Cycle $85.2\text{h}$); AI-Naive $\rho = 0.958$ (Cycle $77.5\text{h}$, only $-9\%$); AI-Bridged $\rho = 0.490$ (Cycle $1.9\text{h}$, $-97.5\%$).
3. **`resume-trap` — The Resume Screening Trap (Anti-Pattern):**
   - $\lambda = 36\text{ finalists/wk}$, $c = 4$, $H_{\text{rev}} = 15\text{h/wk}$, $c_a^2 = 1.0$, $c_s^2 = 1.0$, $T_{\text{prep}}: 1.5\text{h} \to 0.05\text{h}$, $T_{\text{base}} = 2.0\text{h}$, $T_{\text{crosscheck}} = 0$, $r_{\text{prov}} = 0$, $B = 1$, $a = 0$, $\text{hasDemandAbsorptionPlan} = \text{false}$, $\alpha_{\text{real}} = 0.15$.
   - *Expected Output:* Baseline $\rho = 1.20$; AI-Bridged $\rho = 1.20$ (`UNSTABLE`), `CAPITAL_HOLD` triggered at `G2_WORKFLOW_DEPENDENCIES`.
4. **`compliance-triage` — Compliance & Billing Anomaly Triage:**
   - $\lambda = 800/\text{wk}$, $c = 6$, $H_{\text{rev}} = 35\text{h/wk}$, $c_a^2 = 1.2$, $c_s^2 = 1.0$, $T_{\text{prep}}: 0.35\text{h} \to 0.02\text{h}$, $T_{\text{base}} = 0.15\text{h}$, $T_{\text{crosscheck}} = 0.20\text{h}$, $r_{\text{prov}} = 0.50$, $B = 1$, $a = 0.55$, $p_{\text{FP}} = 0.0040$ ($0.40\%$), $C_{\text{FP}} = \$4{,}500$, $\text{hourly} = \$85$, $\alpha_{\text{real}} = 0.75$.
   - *Expected Output:* Break-even $p_{\text{FP, max}} = 0.48\%$ ($99.52\%$ precision); AI-Bridged $\rho = 0.429$, Cycle $= 0.3\text{h}$, `APPROVED_FOR_CAPITAL`.

---

## 6. Elephant-Goldfish (`/egm`) Slice Decomposition

1. **Slice 1 (`feat/slice-1-engine`):** `src/types/readiness.ts`, `src/engine/{queuing,risk,tco,triad,gates,index}.ts`, `src/data/presets.ts`, and `tests/engine/*.test.ts` verifying all 4 presets and numerical edge cases (`c=0`, `rho>=1`, `C_FP=0`).
2. **Slice 2 (`feat/slice-2-audit-ui`):** Preset switcher bar, executive verdict banner, 6-Gate interactive accordion/stepper with live disqualifier callouts, and sensitivity sliders (`arrivalRatePerWeek`, `reviewerCount`, `provenanceCoverage`, `batchSize`, `autoRouteShare`, `observedFalsePositiveRate`).
3. **Slice 3 (`feat/slice-3-visuals`):** Custom responsive SVG components:
   - `CycleWaterfallChart.tsx` (Baseline vs. AI-Naive vs. AI-Bridged broken down into Prep, Batch Lag, Queue Wait, and Verification).
   - `TcoScalingChart.tsx` (Bespoke vs. Shared Foundation curve highlighting the Team 2 break-even crossover).
   - `TriadMatrixCard.tsx` (3-axis radar/bar diagnostic showing the active structural trap).
4. **Slice 4 (`feat/slice-4-export`):** `zod` + `lz-string` URL-hash persistence (`src/utils/shareUrl.ts`), sanitized Markdown/Print Executive Brief generator (`src/utils/exportBrief.ts`) with Kortex Intelligence *From 1 to AI Native* remediation mapping, and Vercel deployment config.