import { evaluateReadiness } from '../engine/index.ts';
import {
  normalizeDisplayZero,
  safeClampInt,
  safeClampUnit,
  safeNonNeg,
} from '../engine/math.ts';
import type {
  GateEvaluation,
  GateId,
  ReadinessReport,
  WorkflowInput,
} from '../types/readiness.ts';
import { sanitizePlainText } from './sanitize.ts';

export interface RemediationStep {
  rank: number;
  gateId: GateId;
  severity: 'DISQUALIFIED' | 'WARN';
  title: string;
  action: string;
  leverChange: string;
  expectedImpact: string;
  patch: Partial<WorkflowInput>;
}

export interface HeadroomCheckItem {
  label: string;
  metric: string;
  statusNote: string;
}

export type RemediationPlan =
  | {
      kind: 'remediation';
      headline: string;
      steps: [RemediationStep, ...RemediationStep[]];
      combinedPatch: Partial<WorkflowInput>;
      projectedVerdict: ReadinessReport['overallVerdict'];
      projectedPassedGateCount: number;
    }
  | {
      kind: 'headroom';
      headline: string;
      checklist: [HeadroomCheckItem, ...HeadroomCheckItem[]];
      additionalWeeklyVolumeCapacity: number;
      maxSafeArrivalRatePerWeek: number;
      utilizationPct: number;
    };

interface DraftStep {
  gateId: GateId;
  severity: 'DISQUALIFIED' | 'WARN';
  title: string;
  action: string;
  leverChange: string;
  expectedImpact: string;
  patch: Partial<WorkflowInput>;
}

const TARGET_UTILIZATION_CEILING = 0.8;
const TARGET_PROVENANCE_COVERAGE = 0.85;
const FALLBACK_OWNER_ROLE = 'VP Operations';

function formatRho(rho: number): string {
  return Number.isFinite(rho) ? rho.toFixed(2) : '∞';
}

function formatHours(hours: number): string {
  return Number.isFinite(hours) ? `${safeNonNeg(hours).toFixed(1)}h` : '∞';
}

function formatUsdSigned(value: number): string {
  if (!Number.isFinite(value)) {
    return value < 0 ? '-$∞' : '+$∞';
  }
  const normalized = Math.round(normalizeDisplayZero(value, 0));
  const abs = Math.abs(normalized).toLocaleString('en-US');
  return normalized < 0 ? `-$${abs}` : `+$${abs}`;
}

function formatPct(fraction: number, decimals = 0): string {
  const pct = normalizeDisplayZero(safeClampUnit(fraction) * 100, decimals);
  return `${pct.toFixed(decimals)}%`;
}

function buildGate1Fix(
  working: WorkflowInput,
): { patch: Partial<WorkflowInput>; draft: Omit<DraftStep, 'severity'> } {
  const patch: Partial<WorkflowInput> = {};
  const changes: string[] = [];

  const missingOwner =
    !working.hasExecutiveOwner || working.executiveOwnerRole.trim() === '';
  if (!working.hasExecutiveOwner) {
    patch.hasExecutiveOwner = true;
  }
  if (working.executiveOwnerRole.trim() === '') {
    patch.executiveOwnerRole = FALLBACK_OWNER_ROLE;
  }
  if (missingOwner) {
    const rawRole = patch.executiveOwnerRole ?? working.executiveOwnerRole;
    const targetRole = sanitizePlainText(rawRole, 120) || FALLBACK_OWNER_ROLE;
    const beforeRole = working.hasExecutiveOwner ? 'Blank role' : 'Unassigned';
    changes.push(`Executive Owner: ${beforeRole} → ${targetRole}`);
  }

  if (!working.metricIsEnterpriseKpi) {
    patch.metricIsEnterpriseKpi = true;
    changes.push('Success Metric: Local time saved → Enterprise KPI');
  }

  return {
    patch,
    draft: {
      gateId: 'G1_TARGET_OUTCOME',
      title: 'Bind an executive sponsor and enterprise KPI',
      action:
        'Assign a named P&L owner and anchor success criteria to an enterprise SLA or financial KPI instead of local time-saved metrics.',
      leverChange: changes.join('; '),
      expectedImpact:
        'Clears Gate 1 ownership & KPI accountability so downstream efficiency gains qualify for launch.',
      patch,
    },
  };
}

function buildGate2Fix(
  working: WorkflowInput,
  currentReport: ReadinessReport,
): { patch: Partial<WorkflowInput>; draft: Omit<DraftStep, 'severity'> } {
  const patch: Partial<WorkflowInput> = {};
  const changes: string[] = [];

  const batchSize = safeClampInt(working.batchSize, 1, 10_000);
  if (batchSize > 1) {
    patch.batchSize = 1;
    changes.push(`Batch Size (B): ${batchSize} → 1 (rolling review)`);
  }

  const baseReview = safeNonNeg(working.baseReviewHours);
  const crossCheck = safeNonNeg(working.crossCheckHours);
  let targetProv = safeClampUnit(working.provenanceCoverage);

  const g2Gate = currentReport.gates.find((g) => g.id === 'G2_WORKFLOW_DEPENDENCIES');
  const needsQueueFix =
    currentReport.aiBridged.utilization >= TARGET_UTILIZATION_CEILING ||
    (g2Gate?.status === 'DISQUALIFIED' && !currentReport.aiBridged.isUnstable);

  if (needsQueueFix && crossCheck > 0 && targetProv < TARGET_PROVENANCE_COVERAGE) {
    targetProv = TARGET_PROVENANCE_COVERAGE;
    patch.provenanceCoverage = TARGET_PROVENANCE_COVERAGE;
    changes.push(
      `Provenance Coverage: ${formatPct(working.provenanceCoverage)} → ${formatPct(TARGET_PROVENANCE_COVERAGE)}`,
    );
  }

  let reviewHoursPerWeek = safeNonNeg(working.reviewHoursPerReviewerWeek);
  if (needsQueueFix && reviewHoursPerWeek <= 0) {
    reviewHoursPerWeek = 20;
    patch.reviewHoursPerReviewerWeek = 20;
    changes.push('Review Hours/Reviewer: 0h/wk → 20h/wk');
  }

  const arrivalRate = safeNonNeg(working.arrivalRatePerWeek);
  const autoRouteShare = safeClampUnit(working.autoRouteShare);
  const effectiveArrival = arrivalRate * (1 - autoRouteShare);
  const effectiveReview = baseReview + (1 - targetProv) * crossCheck;
  const requiredCapacityHours = effectiveArrival * effectiveReview;

  let nextReviewers = safeClampInt(working.reviewerCount, 0, 1_000);
  if (requiredCapacityHours > 0 && reviewHoursPerWeek > 0) {
    const currentCapacity = nextReviewers * reviewHoursPerWeek;
    const projectedRho = currentCapacity > 0 ? requiredCapacityHours / currentCapacity : Infinity;
    if (projectedRho >= TARGET_UTILIZATION_CEILING) {
      let minReviewers = Math.max(
        1,
        Math.floor(requiredCapacityHours / (TARGET_UTILIZATION_CEILING * reviewHoursPerWeek)) + 1,
      );
      while (
        minReviewers < 1_000 &&
        requiredCapacityHours / (minReviewers * reviewHoursPerWeek) >= TARGET_UTILIZATION_CEILING
      ) {
        minReviewers += 1;
      }
      minReviewers = Math.min(1_000, minReviewers);
      if (minReviewers > nextReviewers) {
        patch.reviewerCount = minReviewers;
        changes.push(`Reviewer Count (c): ${nextReviewers} → ${minReviewers}`);
        nextReviewers = minReviewers;
      }
    }
  }

  // If cycle gain is still < 15% because aiPrepHours >= baselinePrepHours, trim prep overhead.
  let probe = evaluateReadiness({ ...working, ...patch });
  const probeG2 = probe.gates.find((g) => g.id === 'G2_WORKFLOW_DEPENDENCIES');
  if (probeG2?.status === 'DISQUALIFIED' && !probe.aiBridged.isUnstable) {
    if (crossCheck > 0 && targetProv < 0.95) {
      patch.provenanceCoverage = 0.95;
      const idx = changes.findIndex((c) => c.startsWith('Provenance Coverage:'));
      const provText = `Provenance Coverage: ${formatPct(working.provenanceCoverage)} → 95%`;
      if (idx >= 0) {
        changes[idx] = provText;
      } else {
        changes.push(provText);
      }
      probe = evaluateReadiness({ ...working, ...patch });
    }
    const stillLowGain =
      probe.gates.find((g) => g.id === 'G2_WORKFLOW_DEPENDENCIES')?.status ===
      'DISQUALIFIED';
    if (stillLowGain && working.aiPrepHours > working.baselinePrepHours * 0.25) {
      const targetAiPrep = Number(Math.max(0, working.baselinePrepHours * 0.25).toFixed(2));
      patch.aiPrepHours = targetAiPrep;
      changes.push(`AI Prep Time: ${working.aiPrepHours.toFixed(1)}h → ${targetAiPrep.toFixed(2)}h`);
      probe = evaluateReadiness({ ...working, ...patch });
    }
  }

  const beforeRho = formatRho(currentReport.aiBridged.utilization);
  const afterRho = formatRho(probe.aiBridged.utilization);
  const beforeCycle = formatHours(currentReport.aiBridged.totalCycleHours);
  const afterCycle = formatHours(probe.aiBridged.totalCycleHours);

  let expectedImpact: string;
  if (batchSize > 1 && currentReport.aiBridged.utilization < TARGET_UTILIZATION_CEILING) {
    const beforeBatchLag = formatHours(currentReport.aiNaive.batchWaitHours);
    expectedImpact = `Eliminates ${beforeBatchLag} monolithic batch wait and clears Gate 2 WARN → PASS (bridged cycle ${afterCycle}).`;
  } else {
    expectedImpact = `Drops bridged utilization from ${beforeRho} to ${afterRho} (under 0.80 cap) and stabilizes cycle time ${beforeCycle} → ${afterCycle}.`;
  }

  const title =
    batchSize > 1 && !needsQueueFix
      ? 'Switch from monolithic batching to rolling review'
      : patch.reviewerCount !== undefined && patch.provenanceCoverage !== undefined
        ? 'Add inline citations and expand reviewer capacity'
        : patch.provenanceCoverage !== undefined
          ? 'Raise inline provenance coverage to cut lookup drag'
          : 'Expand pooled human review capacity';

  const action =
    batchSize > 1 && !needsQueueFix
      ? 'Ship outputs section-by-section (B = 1) as soon as each unit is drafted instead of holding a large batch before review.'
      : 'Use claim-to-source citations and/or additional reviewer capacity so weekly review demand stays safely below 80% utilization.';

  return {
    patch,
    draft: {
      gateId: 'G2_WORKFLOW_DEPENDENCIES',
      title,
      action,
      leverChange: changes.join('; '),
      expectedImpact,
      patch,
    },
  };
}

function buildGate3Fix(
  working: WorkflowInput,
): { patch: Partial<WorkflowInput>; draft: Omit<DraftStep, 'severity'> } {
  const patch: Partial<WorkflowInput> = {};
  const enabled: string[] = [];

  if (!working.hasLeastPrivilegeAccess) {
    patch.hasLeastPrivilegeAccess = true;
    enabled.push('Least-Privilege Access');
  }
  if (!working.hasVersionBoundAuditTrail) {
    patch.hasVersionBoundAuditTrail = true;
    enabled.push('Version-Bound Audit Trail');
  }
  if (!working.hasShadowAiControls) {
    patch.hasShadowAiControls = true;
    enabled.push('Shadow-AI Controls');
  }

  const beforeCount = [
    working.hasLeastPrivilegeAccess,
    working.hasVersionBoundAuditTrail,
    working.hasShadowAiControls,
  ].filter(Boolean).length;

  return {
    patch,
    draft: {
      gateId: 'G3_DATA_GOVERNANCE',
      title: 'Enable required security & shadow-AI controls',
      action:
        'Turn on RBAC data scoping, immutable prompt/source audit logging, and egress telemetry before exposing production traffic.',
      leverChange:
        enabled.length === 1
          ? `${enabled[0]}: Off → On`
          : `Governance Controls: ${beforeCount}/3 → 3/3 active (${enabled.join(', ')})`,
      expectedImpact: 'Clears Gate 3 security & compliance clearance (3/3 controls active).',
      patch,
    },
  };
}

function buildGate4Fix(
  working: WorkflowInput,
  currentReport: ReadinessReport,
): { patch: Partial<WorkflowInput>; draft: Omit<DraftStep, 'severity'> } {
  const patch: Partial<WorkflowInput> = {};
  const changes: string[] = [];

  const maxFp = safeClampUnit(currentReport.risk.maxTolerableFpRate);
  const observedFp = safeClampUnit(working.observedFalsePositiveRate);

  if (!currentReport.risk.isAutoRouteEconomicallySafe) {
    if (maxFp >= 0.0005) {
      const targetFp = Math.floor(maxFp * 8_000) / 10_000;
      patch.observedFalsePositiveRate = targetFp;
      changes.push(
        `False-Positive Rate (p_FP): ${formatPct(observedFp, 2)} → ${formatPct(targetFp, 2)} (ceiling ${formatPct(maxFp, 2)})`,
      );
    } else {
      patch.autoRouteShare = 0;
      changes.push(`Auto-Route Share (a): ${formatPct(working.autoRouteShare)} → 0%`);
    }
  }

  if (!working.hasDemandAbsorptionPlan) {
    patch.hasDemandAbsorptionPlan = true;
    changes.push('Demand-Absorption Plan: Off → Committed');
  }

  let probe = evaluateReadiness({ ...working, ...patch });
  const rawRealization = safeClampUnit(working.capacityRealizationRate);

  if (probe.risk.weeklyNetEconomicValue <= 0 || rawRealization < 0.25) {
    const gross = safeNonNeg(probe.risk.weeklyGrossSavings);
    const overheadAndError =
      safeNonNeg(probe.risk.weeklyOverheadCost) +
      safeNonNeg(probe.risk.weeklyExpectedErrorCost);

    if (gross > 0) {
      const breakEvenRealization = overheadAndError / gross;
      const targetRealization = Math.min(
        1,
        Math.max(0.5, Math.ceil((breakEvenRealization + 0.1) * 20) / 20),
      );
      if (targetRealization > rawRealization) {
        patch.capacityRealizationRate = targetRealization;
        changes.push(
          `Capacity Realization (α_real): ${formatPct(rawRealization)} → ${formatPct(targetRealization)}`,
        );
      }
    } else if (rawRealization < 0.35) {
      patch.capacityRealizationRate = 0.35;
      changes.push(`Capacity Realization (α_real): ${formatPct(rawRealization)} → 35%`);
    }
    probe = evaluateReadiness({ ...working, ...patch });
  }

  const beforeNet = formatUsdSigned(currentReport.risk.weeklyNetEconomicValue);
  const afterNet = formatUsdSigned(probe.risk.weeklyNetEconomicValue);

  const action = !currentReport.risk.isAutoRouteEconomicallySafe
    ? 'Tighten confidence thresholds to pull false positives below the C_rev / C_FP ceiling so auto-routed errors do not erase review savings.'
    : 'Commit a demand-absorption plan to unlock saved reviewer hours for revenue-generating or backlog-clearing work.';

  return {
    patch,
    draft: {
      gateId: 'G4_VALUE_CAPTURE',
      title: !currentReport.risk.isAutoRouteEconomicallySafe
        ? 'Bring auto-route error rate below break-even ceiling'
        : 'Unlock realized value with a demand-absorption plan',
      action,
      leverChange: changes.join('; '),
      expectedImpact: `Moves weekly net value ${beforeNet}/wk → ${afterNet}/wk and clears Gate 4 ROI economics.`,
      patch,
    },
  };
}

function buildGate5Fix(
  working: WorkflowInput,
  currentReport: ReadinessReport,
): { patch: Partial<WorkflowInput>; draft: Omit<DraftStep, 'severity'> } {
  const patch: Partial<WorkflowInput> = {};
  const changes: string[] = [];

  const smeHourly = safeNonNeg(working.smeHourlyCost);
  const currentSmeHours = safeNonNeg(working.weeklySmeEvalHours);
  const currentSmeCost = currentSmeHours * smeHourly;
  const grossSavings = safeNonNeg(currentReport.risk.weeklyGrossSavings);

  if (currentSmeCost > grossSavings && smeHourly > 0) {
    const targetHours =
      grossSavings <= 0
        ? 0
        : Math.max(0, Math.floor((grossSavings * 0.5) / smeHourly));
    patch.weeklySmeEvalHours = targetHours;
    changes.push(`Weekly SME Eval Hours: ${Math.round(currentSmeHours)}h/wk → ${targetHours}h/wk`);
  }

  const teams = safeClampInt(working.targetTeamCount, 1, 100);
  if (teams >= 2 && !working.usesSharedSkillFoundation) {
    patch.usesSharedSkillFoundation = true;
    changes.push('Architecture: Bespoke Per-Team → Shared SKILL.md / MCP Foundation');
  }

  if (working.annualModelChurnPct > 0.15) {
    patch.annualModelChurnPct = 0.1;
    changes.push(
      `Annual Model Churn: ${Math.round(safeClampUnit(working.annualModelChurnPct) * 100)}% → 10%`,
    );
  }

  const probe = evaluateReadiness({ ...working, ...patch });
  const afterSmeCost =
    safeNonNeg(patch.weeklySmeEvalHours ?? working.weeklySmeEvalHours) * smeHourly;

  const expectedImpact =
    currentSmeCost > grossSavings
      ? `Cuts SME eval overhead $${Math.round(currentSmeCost)}/wk → $${Math.round(afterSmeCost)}/wk (net value ${formatUsdSigned(probe.risk.weeklyNetEconomicValue)}/wk).`
      : `Captures shared foundation savings across ${teams} teams (break-even at Team ${probe.tcoBreakEvenTeam ?? 2}).`;

  return {
    patch,
    draft: {
      gateId: 'G5_RESOURCE_TCO',
      title: 'Automate regression evals & consolidate shared core',
      action:
        'Replace manual SME spot-checks with automated golden-set evals and share one SKILL.md / MCP core across teams.',
      leverChange: changes.join('; '),
      expectedImpact,
      patch,
    },
  };
}

function buildGate6Fix(
  working: WorkflowInput,
): { patch: Partial<WorkflowInput>; draft: Omit<DraftStep, 'severity'> } {
  const patch: Partial<WorkflowInput> = {};
  const changes: string[] = [];

  if (!working.hasQuantitativeKillCriteria) {
    patch.hasQuantitativeKillCriteria = true;
    changes.push('Kill Criteria: Unset → Pre-committed thresholds');
  }
  const pilotWeeks = safeClampInt(working.pilotWeeks, 1, 104);
  if (pilotWeeks > 12) {
    patch.pilotWeeks = 12;
    changes.push(`Pilot Horizon: ${pilotWeeks}w → 12w`);
  }
  const transferWeeks = safeClampInt(working.internalOwnershipTransferWeeks, 1, 104);
  if (transferWeeks > 8) {
    patch.internalOwnershipTransferWeeks = 8;
    changes.push(`Ownership Transfer: ${transferWeeks}w → 8w`);
  }

  return {
    patch,
    draft: {
      gateId: 'G6_INVESTMENT_EXIT',
      title: 'Bound pilot horizon and internalize ownership',
      action:
        'Lock in quantitative stop/kill thresholds, cap the pilot at 12 weeks, and transfer eval ownership internally by Week 8.',
      leverChange: changes.join('; '),
      expectedImpact: 'Clears Gate 6 exit governance and eliminates open-ended vendor lock-in.',
      patch,
    },
  };
}

function buildFixForGate(
  gate: GateEvaluation,
  working: WorkflowInput,
  report: ReadinessReport,
): { patch: Partial<WorkflowInput>; draft: DraftStep } {
  const severity: 'DISQUALIFIED' | 'WARN' =
    gate.status === 'DISQUALIFIED' ? 'DISQUALIFIED' : 'WARN';

  switch (gate.id) {
    case 'G1_TARGET_OUTCOME': {
      const res = buildGate1Fix(working);
      return { patch: res.patch, draft: { ...res.draft, severity } };
    }
    case 'G2_WORKFLOW_DEPENDENCIES': {
      const res = buildGate2Fix(working, report);
      return { patch: res.patch, draft: { ...res.draft, severity } };
    }
    case 'G3_DATA_GOVERNANCE': {
      const res = buildGate3Fix(working);
      return { patch: res.patch, draft: { ...res.draft, severity } };
    }
    case 'G4_VALUE_CAPTURE': {
      const res = buildGate4Fix(working, report);
      return { patch: res.patch, draft: { ...res.draft, severity } };
    }
    case 'G5_RESOURCE_TCO': {
      const res = buildGate5Fix(working, report);
      return { patch: res.patch, draft: { ...res.draft, severity } };
    }
    case 'G6_INVESTMENT_EXIT': {
      const res = buildGate6Fix(working);
      return { patch: res.patch, draft: { ...res.draft, severity } };
    }
    default: {
      const exhaustive: never = gate.id;
      return exhaustive;
    }
  }
}

function buildHeadroomChecklist(
  input: WorkflowInput,
  report: ReadinessReport,
): Extract<RemediationPlan, { kind: 'headroom' }> {
  const effectiveReviewHours = safeNonNeg(report.aiBridged.effectiveReviewHours);
  const pooledCapacity = safeNonNeg(report.aiBridged.pooledCapacityHoursWeek);
  const currentArrival = safeNonNeg(input.arrivalRatePerWeek);
  const autoRouteShare = safeClampUnit(input.autoRouteShare);
  const humanShare = 1 - autoRouteShare;

  let maxSafeArrivalRatePerWeek: number;
  let additionalWeeklyVolumeCapacity: number;
  if (effectiveReviewHours <= 0 || humanShare <= 0) {
    maxSafeArrivalRatePerWeek = Infinity;
    additionalWeeklyVolumeCapacity = Infinity;
  } else {
    const maxEffectiveArrival = (TARGET_UTILIZATION_CEILING * pooledCapacity) / effectiveReviewHours;
    maxSafeArrivalRatePerWeek = maxEffectiveArrival / humanShare;
    additionalWeeklyVolumeCapacity = Math.max(0, maxSafeArrivalRatePerWeek - currentArrival);
  }

  const utilizationPct = Number.isFinite(report.aiBridged.utilization)
    ? Math.round(report.aiBridged.utilization * 100)
    : 0;

  const volumeMetric = Number.isFinite(additionalWeeklyVolumeCapacity)
    ? `+${additionalWeeklyVolumeCapacity.toFixed(1)} items/wk headroom`
    : 'Unbounded queue headroom';
  const volumeNote = Number.isFinite(maxSafeArrivalRatePerWeek)
    ? `Current ${Math.round(currentArrival)}/wk can grow to ${maxSafeArrivalRatePerWeek.toFixed(1)}/wk before hitting the 80% utilization ceiling (utilization ${formatRho(report.aiBridged.utilization)}).`
    : 'Zero human-queue review load per item keeps utilization at 0.00.';

  const fpItem: HeadroomCheckItem =
    autoRouteShare > 0
      ? {
          label: 'Auto-Route Error Safety Margin',
          metric: `${formatPct(input.observedFalsePositiveRate, 2)} vs. ${formatPct(report.risk.maxTolerableFpRate, 2)} cap`,
          statusNote: `${((safeClampUnit(report.risk.maxTolerableFpRate) - safeClampUnit(input.observedFalsePositiveRate)) * 100).toFixed(2)}pp margin before false-positive costs exceed labor saved (${formatPct(autoRouteShare)} auto-routed).`,
        }
      : {
          label: 'Citation & Review Verification Buffer',
          metric: `${formatPct(input.provenanceCoverage)} provenance (${effectiveReviewHours.toFixed(2)}h/item)`,
          statusNote: `100% human-verified flow with rolling B=${safeClampInt(input.batchSize, 1, 10_000)} handoff keeps bridged cycle at ${formatHours(report.aiBridged.totalCycleHours)}.`,
        };

  const teams = safeClampInt(input.targetTeamCount, 1, 100);
  const netValueNote = `${formatUsdSigned(report.risk.weeklyNetEconomicValue)}/wk realized net value across ${teams} ${teams === 1 ? 'team' : 'teams'} (${input.usesSharedSkillFoundation ? 'Shared SKILL.md / MCP core' : 'Single-team deployment'}).`;

  const checklist: [HeadroomCheckItem, ...HeadroomCheckItem[]] = [
    {
      label: 'Weekly Traffic Surge Capacity (ρ < 0.80)',
      metric: volumeMetric,
      statusNote: volumeNote,
    },
    fpItem,
    {
      label: 'Unit Economics & Scale Guardrail',
      metric: `${formatUsdSigned(report.risk.weeklyNetEconomicValue)}/wk net value`,
      statusNote: netValueNote,
    },
  ];

  return {
    kind: 'headroom',
    headline:
      'All 6 sequential gates pass. Track these headroom ceilings as real-world volume scales:',
    checklist,
    additionalWeeklyVolumeCapacity,
    maxSafeArrivalRatePerWeek,
    utilizationPct,
  };
}

/**
 * Deterministically builds 1-3 ranked remediation steps (or a production headroom checklist
 * when READY) from the current WorkflowInput and ReadinessReport without mutating src/engine/.
 */
export function buildRemediationPlan(
  input: WorkflowInput,
  report: ReadinessReport,
): RemediationPlan {
  if (report.overallVerdict === 'APPROVED_FOR_CAPITAL') {
    return buildHeadroomChecklist(input, report);
  }

  const flaggedGates: GateEvaluation[] = [
    ...report.gates.filter((gate) => gate.status === 'DISQUALIFIED'),
    ...report.gates.filter((gate) => gate.status === 'WARN'),
  ];

  let workingInput: WorkflowInput = { ...input };
  let workingReport: ReadinessReport = report;
  const combinedPatch: Partial<WorkflowInput> = {};
  const draftSteps: DraftStep[] = [];

  // Build fixes in severity order so upstream queue/economics changes propagate cleanly.
  for (const gate of flaggedGates) {
    const liveGate = workingReport.gates.find((g) => g.id === gate.id);
    if (!liveGate || liveGate.status === 'PASS') {
      continue;
    }
    const { patch, draft } = buildFixForGate(liveGate, workingInput, workingReport);
    if (Object.keys(patch).length === 0) {
      continue;
    }
    Object.assign(combinedPatch, patch);
    workingInput = { ...workingInput, ...patch };
    workingReport = evaluateReadiness(workingInput);
    draftSteps.push(draft);
  }

  // Fallback safeguard if a gate was flagged without a field delta.
  if (draftSteps.length === 0) {
    const fallbackGate = flaggedGates[0] ?? report.gates[0];
    const fallbackStep: RemediationStep = {
      rank: 1,
      gateId: fallbackGate.id,
      severity: fallbackGate.status === 'DISQUALIFIED' ? 'DISQUALIFIED' : 'WARN',
      title: `Resolve ${fallbackGate.name}`,
      action: fallbackGate.remediationAction,
      leverChange: 'Review gate controls in Step 2 assumptions',
      expectedImpact: 'Addresses the primary bottleneck holding back launch clearance.',
      patch: {},
    };
    return {
      kind: 'remediation',
      headline: 'Apply the targeted change below to clear the active bottleneck:',
      steps: [fallbackStep],
      combinedPatch: {},
      projectedVerdict: report.overallVerdict,
      projectedPassedGateCount: report.passedGateCount,
    };
  }

  let finalSteps: RemediationStep[];
  if (draftSteps.length <= 3) {
    finalSteps = draftSteps.map((step, index) => ({
      ...step,
      rank: index + 1,
    }));
  } else {
    const topTwo = draftSteps.slice(0, 2);
    const tail = draftSteps.slice(2);
    const tailPatch: Partial<WorkflowInput> = {};
    for (const item of tail) {
      Object.assign(tailPatch, item.patch);
    }
    const hasTailDisqualified = tail.some((item) => item.severity === 'DISQUALIFIED');
    const tailGateLabels = tail.map((item) => item.gateId.slice(0, 2)).join(' + ');

    const consolidatedStep: DraftStep = {
      gateId: tail[0].gateId,
      severity: hasTailDisqualified ? 'DISQUALIFIED' : 'WARN',
      title: `Lock in remaining ${tailGateLabels} guardrails`,
      action: tail.map((item) => item.action).join(' '),
      leverChange: tail.map((item) => item.leverChange).join('; '),
      expectedImpact: `Clears remaining ${tailGateLabels} checks to complete 6/6 gate readiness.`,
      patch: tailPatch,
    };

    finalSteps = [...topTwo, consolidatedStep].map((step, index) => ({
      ...step,
      rank: index + 1,
    }));
  }

  const [firstStep, ...restSteps] = finalSteps;
  const nonEmptySteps: [RemediationStep, ...RemediationStep[]] = [firstStep, ...restSteps];

  const projectedReport = evaluateReadiness({ ...input, ...combinedPatch });
  const headline =
    projectedReport.overallVerdict === 'APPROVED_FOR_CAPITAL'
      ? `Follow ${nonEmptySteps.length === 1 ? 'this step' : `these ${nonEmptySteps.length} ranked steps`} to move from ${report.passedGateCount}/6 gates to READY (6/6):`
      : `Apply ${nonEmptySteps.length === 1 ? 'this fix' : `these ${nonEmptySteps.length} fixes`} to advance from ${report.passedGateCount}/6 to ${projectedReport.passedGateCount}/6 gates cleared:`;

  return {
    kind: 'remediation',
    headline,
    steps: nonEmptySteps,
    combinedPatch,
    projectedVerdict: projectedReport.overallVerdict,
    projectedPassedGateCount: projectedReport.passedGateCount,
  };
}
