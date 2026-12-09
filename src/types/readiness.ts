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
  arrivalRatePerWeek: number; // lambda (items/week)
  workHoursPerWeek: number; // default 40
  reviewerCount: number; // c (human reviewers/interviewers)
  reviewHoursPerReviewerWeek: number; // H_rev (dedicated review hours/week per reviewer)
  arrivalScv: number; // c_a^2 (squared coeff of variation of arrivals, default 1.0)
  serviceScv: number; // c_s^2 (squared coeff of variation of review times, default 1.0)

  baselinePrepHours: number; // T_prep_base
  aiPrepHours: number; // T_prep_ai
  baseReviewHours: number; // T_base (irreducible human judgment per item)
  crossCheckHours: number; // T_crosscheck (raw-file lookup overhead when provenance = 0)
  provenanceCoverage: number; // r_prov in [0, 1] (claim-to-source citation coverage)
  batchSize: number; // B >= 1 (1 = rolling section/item review; >1 = monolithic batch)

  // Gate 3: Pre-Build Security & Governance
  hasLeastPrivilegeAccess: boolean;
  hasVersionBoundAuditTrail: boolean;
  hasShadowAiControls: boolean;

  // Gate 4: Value Capture & Asymmetric Error Economics
  autoRouteShare: number; // a in [0, 1] (share bypassing human review)
  observedFalsePositiveRate: number; // p_FP in [0, 1] on auto-routed items
  downstreamErrorCost: number; // C_FP ($ penalty when an error hits production)
  reviewerHourlyCost: number; // $ fully loaded hourly cost
  valuePerCompletedItem: number; // $ business/margin value per completed item
  capacityRealizationRate: number; // alpha_real in [0, 1] (default 0.35 unless demand-elastic)
  hasDemandAbsorptionPlan: boolean;

  // Gate 5: Resource Allocation & Multi-Team TCO
  monthlyInfraAndTokenCost: number; // C_ops ($/month)
  weeklySmeEvalHours: number; // SME rubric/audit hours per week
  smeHourlyCost: number; // $ fully loaded SME hourly cost
  annualModelChurnPct: number; // default 0.10 (10%/yr maintenance churn)
  targetTeamCount: number; // N teams (1..15) for TCO scaling curve
  usesSharedSkillFoundation: boolean; // true = shared SKILL.md/MCP core + local config

  // Gate 6: Investment Gates & Obsolescence Milestone
  pilotWeeks: number;
  hasQuantitativeKillCriteria: boolean;
  internalOwnershipTransferWeeks: number; // weeks until internal team owns evals/configs

  // Tech x Governance x Organization Triad (0 = missing, 1 = partial, 2 = production-ready)
  triadTechScore: number; // 0..6 (sum of 3 items, 0..2 each)
  triadGovScore: number; // 0..6
  triadOrgScore: number; // 0..6
}

export interface StateQueueMetrics {
  label: 'BASELINE' | 'AI_NAIVE' | 'AI_BRIDGED';
  prepHours: number;
  effectiveReviewHours: number; // T_verify
  pooledCapacityHoursWeek: number; // c * H_rev
  effectiveArrivalRate: number; // lambda * (1 - a)
  utilization: number; // rho (Infinity if pooledCapacity == 0)
  isUnstable: boolean; // rho >= 1.0
  weeklyBacklogDelta: number; // items/week accumulating when rho > 1
  batchWaitHours: number; // W_batch
  queueWaitHours: number; // W_q (Infinity if isUnstable)
  totalCycleHours: number; // T_prep + W_batch + W_q + T_verify
}

export interface AsymmetricRiskMetrics {
  unitReviewCost: number; // C_rev = T_verify * reviewerHourlyCost
  maxTolerableFpRate: number; // p_FP,max = C_rev / C_FP
  minRequiredPrecision: number; // 1 - p_FP,max
  isAutoRouteEconomicallySafe: boolean;
  weeklyReviewLaborCost: number;
  weeklyExpectedErrorCost: number;
  weeklyGrossSavings: number;
  weeklyRealizedSavings: number;
  weeklyOverheadCost: number; // C_ops/4.333 + C_SME + churn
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
