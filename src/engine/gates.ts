import {
  normalizeDisplayZero,
  safeClampInt,
  safeClampUnit,
  safeNonNeg,
} from './math.ts';
import { computeCycleGainPct } from './queuing.ts';
import type {
  AsymmetricRiskMetrics,
  GateEvaluation,
  GateId,
  StateQueueMetrics,
  WorkflowInput,
} from '../types/readiness.ts';

export interface GateContext {
  input: WorkflowInput;
  baseline: StateQueueMetrics;
  aiNaive: StateQueueMetrics;
  aiBridged: StateQueueMetrics;
  risk: AsymmetricRiskMetrics;
}

export interface GatesSummary {
  gates: GateEvaluation[];
  overallVerdict: 'APPROVED_FOR_CAPITAL' | 'CONDITIONAL_PILOT' | 'CAPITAL_HOLD';
  passedGateCount: number;
  firstFailedGate: GateId | null;
}

function evaluateGate1(input: WorkflowInput): GateEvaluation {
  const missingOwner =
    !input.hasExecutiveOwner || input.executiveOwnerRole.trim() === '';
  const vanityMetric = !input.metricIsEnterpriseKpi;

  if (missingOwner || vanityMetric) {
    const reasons: string[] = [];
    if (missingOwner) {
      reasons.push('no named executive owner with P&L accountability');
    }
    if (vanityMetric) {
      reasons.push(
        'target metric tracks local time saved rather than an enterprise KPI',
      );
    }
    return {
      id: 'G1_TARGET_OUTCOME',
      name: 'Target Outcome & Ownership',
      status: 'DISQUALIFIED',
      headline: 'Missing enterprise KPI anchor or executive sponsor',
      disqualifierReason: `Disqualified: ${reasons.join('; ')}.`,
      remediationAction:
        'Assign a named executive owner and bind success criteria to a measurable enterprise KPI (e.g., SLA cycle time, revenue throughput, or loss ratio).',
      kortexStage: '1. Strategy & Tokenomics',
    };
  }

  return {
    id: 'G1_TARGET_OUTCOME',
    name: 'Target Outcome & Ownership',
    status: 'PASS',
    headline: `Anchored to ${input.targetMetricName} under ${input.executiveOwnerRole}`,
    remediationAction:
      'Maintain quarterly KPI baseline tracking with executive sponsor.',
    kortexStage: '1. Strategy & Tokenomics',
  };
}

function evaluateGate2(ctx: GateContext): GateEvaluation {
  const { input, baseline, aiNaive, aiBridged } = ctx;
  const naiveGain = computeCycleGainPct(
    baseline.totalCycleHours,
    aiNaive.totalCycleHours,
  );
  const bridgedVsBaselineGain = computeCycleGainPct(
    baseline.totalCycleHours,
    aiBridged.totalCycleHours,
  );

  if (aiBridged.isUnstable) {
    const rhoLabel = Number.isFinite(aiBridged.utilization)
      ? aiBridged.utilization.toFixed(2)
      : '∞';
    return {
      id: 'G2_WORKFLOW_DEPENDENCIES',
      name: 'Workflow Dependencies & Queuing',
      status: 'DISQUALIFIED',
      headline: `Downstream review queue unstable (rho = ${rhoLabel} >= 1.0)`,
      disqualifierReason: `Disqualified: AI-Bridged utilization hits ${rhoLabel}, accumulating ${aiBridged.weeklyBacklogDelta.toFixed(1)} unreviewed items/week.`,
      remediationAction:
        'Increase provenance coverage, expand pooled reviewer capacity, or enable safe auto-routing to bring bridged utilization below 0.80.',
      kortexStage: '1. Strategy & Tokenomics',
    };
  }

  if (naiveGain < 15 && bridgedVsBaselineGain < 15) {
    return {
      id: 'G2_WORKFLOW_DEPENDENCIES',
      name: 'Workflow Dependencies & Queuing',
      status: 'DISQUALIFIED',
      headline: 'End-to-end cycle time gain remains below 15% threshold',
      disqualifierReason: `Disqualified: AI-Naive improves cycle time by ${naiveGain.toFixed(1)}% (<15%) and AI-Bridged achieves only ${bridgedVsBaselineGain.toFixed(1)}% without resolving the downstream bottleneck.`,
      remediationAction:
        'Redesign the downstream verification step with inline citations and rolling section review rather than accelerating isolated drafting.',
      kortexStage: '1. Strategy & Tokenomics',
    };
  }

  const nearSaturation = aiBridged.utilization >= 0.8;
  const batchSize = safeClampInt(input.batchSize, 1, 10_000);
  const monolithicBatch = batchSize > 1;

  if (nearSaturation || monolithicBatch) {
    const warnings: string[] = [];
    if (nearSaturation) {
      warnings.push(
        `high bridged utilization (rho = ${aiBridged.utilization.toFixed(2)} in [0.80, 1.0))`,
      );
    }
    if (monolithicBatch) {
      warnings.push(
        `monolithic batching (B = ${batchSize}) requires strict rollout of rolling review (B = 1)`,
      );
    }
    return {
      id: 'G2_WORKFLOW_DEPENDENCIES',
      name: 'Workflow Dependencies & Queuing',
      status: 'WARN',
      headline: `Conditional throughput gain (${warnings.join('; ')})`,
      remediationAction:
        'Enforce rolling item/section handoffs (B = 1) in production SOPs and maintain capacity buffer below 80% utilization.',
      kortexStage: '1. Strategy & Tokenomics',
    };
  }

  return {
    id: 'G2_WORKFLOW_DEPENDENCIES',
    name: 'Workflow Dependencies & Queuing',
    status: 'PASS',
    headline: `Queue stabilized at rho = ${aiBridged.utilization.toFixed(3)} (${aiBridged.totalCycleHours.toFixed(1)}h cycle)`,
    remediationAction:
      'Monitor arrival variance and reviewer utilization weekly to keep rho < 0.80.',
    kortexStage: '1. Strategy & Tokenomics',
  };
}

function evaluateGate3(input: WorkflowInput): GateEvaluation {
  if (!input.hasLeastPrivilegeAccess || !input.hasVersionBoundAuditTrail) {
    const missing: string[] = [];
    if (!input.hasLeastPrivilegeAccess) {
      missing.push('least-privilege access scoping');
    }
    if (!input.hasVersionBoundAuditTrail) {
      missing.push('version-bound prompt/model/source audit trail');
    }
    return {
      id: 'G3_DATA_GOVERNANCE',
      name: 'Pre-Build Security & Governance',
      status: 'DISQUALIFIED',
      headline: 'Mandatory security and auditability controls missing',
      disqualifierReason: `Disqualified: missing ${missing.join(' and ')}.`,
      remediationAction:
        'Enforce RBAC/ABAC data scoping and immutable version-bound audit logging before connecting production data.',
      kortexStage: '2. Governance & Security',
    };
  }

  if (!input.hasShadowAiControls) {
    return {
      id: 'G3_DATA_GOVERNANCE',
      name: 'Pre-Build Security & Governance',
      status: 'WARN',
      headline: 'Core governance present, but shadow-AI controls unverified',
      remediationAction:
        'Deploy egress/DLP policies and approved tool telemetry to eliminate unmonitored shadow-AI usage.',
      kortexStage: '2. Governance & Security',
    };
  }

  return {
    id: 'G3_DATA_GOVERNANCE',
    name: 'Pre-Build Security & Governance',
    status: 'PASS',
    headline: 'Least-privilege access, audit trail, and shadow-AI controls active',
    remediationAction:
      'Re-verify access scopes and audit log retention during quarterly security reviews.',
    kortexStage: '2. Governance & Security',
  };
}

function evaluateGate4(ctx: GateContext): GateEvaluation {
  const { input, risk } = ctx;
  const reasons: string[] = [];
  const observedFp = safeClampUnit(input.observedFalsePositiveRate);
  const realizationRate = safeClampUnit(input.capacityRealizationRate);
  const displayNetValue = normalizeDisplayZero(risk.weeklyNetEconomicValue, 0);

  if (!risk.isAutoRouteEconomicallySafe) {
    reasons.push(
      `observed false-positive rate (${(observedFp * 100).toFixed(2)}%) exceeds break-even ceiling (${(risk.maxTolerableFpRate * 100).toFixed(2)}%)`,
    );
  }
  if (risk.weeklyNetEconomicValue <= 0) {
    reasons.push(
      `weekly net economic value is non-positive ($${displayNetValue.toFixed(0)}/wk)`,
    );
  }
  if (!input.hasDemandAbsorptionPlan && realizationRate < 0.25) {
    reasons.push(
      'no demand-absorption plan with capacity realization below 25%',
    );
  }

  if (reasons.length > 0) {
    return {
      id: 'G4_VALUE_CAPTURE',
      name: 'Value Capture & Error Economics',
      status: 'DISQUALIFIED',
      headline: 'Asymmetric error exposure or negative net realized economics',
      disqualifierReason: `Disqualified: ${reasons.join('; ')}.`,
      remediationAction:
        'Lower auto-route share until p_FP <= C_rev/C_FP, establish a demand-absorption plan, and reduce operating overhead below realized savings.',
      kortexStage: '4. Evaluation & ROI',
    };
  }

  return {
    id: 'G4_VALUE_CAPTURE',
    name: 'Value Capture & Error Economics',
    status: 'PASS',
    headline: `Positive net value ($${displayNetValue.toFixed(0)}/wk) within FP ceiling`,
    remediationAction:
      'Track production false-positive rate against break-even ceiling on every model update.',
    kortexStage: '4. Evaluation & ROI',
  };
}

function evaluateGate5(ctx: GateContext): GateEvaluation {
  const { input, risk } = ctx;
  const weeklySmeCost =
    safeNonNeg(input.weeklySmeEvalHours) * safeNonNeg(input.smeHourlyCost);
  const teamCount = safeClampInt(input.targetTeamCount, 1, 100);

  if (weeklySmeCost > risk.weeklyGrossSavings) {
    return {
      id: 'G5_RESOURCE_TCO',
      name: 'Resource Allocation & Multi-Team TCO',
      status: 'DISQUALIFIED',
      headline: 'SME evaluation overhead exceeds gross labor savings',
      disqualifierReason: `Disqualified: weekly SME eval cost ($${normalizeDisplayZero(weeklySmeCost, 0).toFixed(0)}/wk) exceeds gross labor saved ($${normalizeDisplayZero(risk.weeklyGrossSavings, 0).toFixed(0)}/wk).`,
      remediationAction:
        'Automate golden-set regression checks and amortize SME rubric maintenance across a shared skill foundation.',
      kortexStage: '3. Cognitive Enablement',
    };
  }

  if (teamCount >= 2 && !input.usesSharedSkillFoundation) {
    return {
      id: 'G5_RESOURCE_TCO',
      name: 'Resource Allocation & Multi-Team TCO',
      status: 'WARN',
      headline: `Bespoke builds across ${teamCount} teams forfeit shared TCO savings`,
      remediationAction:
        'Consolidate onto a shared SKILL.md / MCP core with local eval configs to capture Year-1 savings past Team 2.',
      kortexStage: '3. Cognitive Enablement',
    };
  }

  return {
    id: 'G5_RESOURCE_TCO',
    name: 'Resource Allocation & Multi-Team TCO',
    status: 'PASS',
    headline:
      teamCount >= 2
        ? `Shared foundation scales across ${teamCount} teams`
        : 'SME evaluation budget sustainable relative to gross savings',
    remediationAction:
      'Audit model churn and token spend monthly against Year-1 TCO benchmarks.',
    kortexStage: '3. Cognitive Enablement',
  };
}

function evaluateGate6(input: WorkflowInput): GateEvaluation {
  const pilotWeeks = safeClampInt(input.pilotWeeks, 1, 104);
  const transferWeeks = safeClampInt(
    input.internalOwnershipTransferWeeks,
    1,
    104,
  );
  const missingKill = !input.hasQuantitativeKillCriteria;
  const pilotTooLong = pilotWeeks > 12;
  const transferTooSlow = transferWeeks > 16;

  if (missingKill || pilotTooLong || transferTooSlow) {
    const reasons: string[] = [];
    if (missingKill) {
      reasons.push('no quantitative kill criteria defined');
    }
    if (pilotTooLong) {
      reasons.push(`pilot duration (${pilotWeeks}w) exceeds 12 weeks`);
    }
    if (transferTooSlow) {
      reasons.push(
        `internal ownership transfer (${transferWeeks}w) exceeds 16 weeks`,
      );
    }
    return {
      id: 'G6_INVESTMENT_EXIT',
      name: 'Investment Gates & Ownership Transfer',
      status: 'DISQUALIFIED',
      headline: 'Unbounded pilot horizon or missing exit governance',
      disqualifierReason: `Disqualified: ${reasons.join('; ')}.`,
      remediationAction:
        'Cap pilot horizon at <=12 weeks with pre-committed kill thresholds and <=8-16 week internal eval ownership transfer.',
      kortexStage: '4. Evaluation & ROI',
    };
  }

  if (transferWeeks > 8) {
    return {
      id: 'G6_INVESTMENT_EXIT',
      name: 'Investment Gates & Ownership Transfer',
      status: 'WARN',
      headline: `Ownership transfer (${transferWeeks}w) exceeds 8-week target`,
      remediationAction:
        'Schedule paired eval-rubric handoff sessions starting Week 3 so internal owners lead by Week 8.',
      kortexStage: '4. Evaluation & ROI',
    };
  }

  return {
    id: 'G6_INVESTMENT_EXIT',
    name: 'Investment Gates & Ownership Transfer',
    status: 'PASS',
    headline: `${pilotWeeks}w bounded pilot with Week ${transferWeeks} internal ownership transfer`,
    remediationAction:
      'Execute formal Week-6 / end-of-pilot kill-gate review against target KPIs.',
    kortexStage: '4. Evaluation & ROI',
  };
}

/**
 * Evaluates all six sequential capital-gate rules and determines the overall investment verdict.
 */
export function evaluateGates(ctx: GateContext): GatesSummary {
  const gates: GateEvaluation[] = [
    evaluateGate1(ctx.input),
    evaluateGate2(ctx),
    evaluateGate3(ctx.input),
    evaluateGate4(ctx),
    evaluateGate5(ctx),
    evaluateGate6(ctx.input),
  ];

  const firstDisqualified = gates.find(
    (gate) => gate.status === 'DISQUALIFIED',
  );
  const hasWarn = gates.some((gate) => gate.status === 'WARN');

  let overallVerdict: GatesSummary['overallVerdict'];
  if (firstDisqualified) {
    overallVerdict = 'CAPITAL_HOLD';
  } else if (hasWarn) {
    overallVerdict = 'CONDITIONAL_PILOT';
  } else {
    overallVerdict = 'APPROVED_FOR_CAPITAL';
  }

  const passedGateCount = gates.filter((gate) => gate.status === 'PASS').length;

  return {
    gates,
    overallVerdict,
    passedGateCount,
    firstFailedGate: firstDisqualified ? firstDisqualified.id : null,
  };
}
