import { describe, expect, it } from 'vitest';
import { getRecommendedChartTab } from '../../src/components/charts/DiagnosticChartStage.tsx';
import { getPresetById } from '../../src/data/presets.ts';
import { evaluateReadiness } from '../../src/engine/index.ts';
import type { WorkflowInput } from '../../src/types/readiness.ts';
import { buildRemediationPlan, type RemediationPlan } from '../../src/utils/remediationPlan.ts';

function requirePreset(id: string): WorkflowInput {
  const preset = getPresetById(id);
  if (!preset) {
    throw new Error(`Missing preset ${id}`);
  }
  return { ...preset.input };
}

function asHeadroomPlan(
  plan: RemediationPlan,
): Extract<RemediationPlan, { kind: 'headroom' }> {
  if (plan.kind !== 'headroom') {
    throw new Error(`Expected headroom plan, got ${plan.kind}`);
  }
  return plan;
}

function asRemediationPlan(
  plan: RemediationPlan,
): Extract<RemediationPlan, { kind: 'remediation' }> {
  if (plan.kind !== 'remediation') {
    throw new Error(`Expected remediation plan, got ${plan.kind}`);
  }
  return plan;
}

describe('buildRemediationPlan', () => {
  it('returns a production headroom checklist with 80% utilization margin when READY', () => {
    const lending = requirePreset('lending-memo');
    const lendingReport = evaluateReadiness(lending);
    const plan = asHeadroomPlan(buildRemediationPlan(lending, lendingReport));

    expect(plan.kind).toBe('headroom');
    expect(plan.checklist).toHaveLength(3);
    expect(plan.additionalWeeklyVolumeCapacity).toBeCloseTo(6.545, 2);
    expect(plan.maxSafeArrivalRatePerWeek).toBeCloseTo(46.545, 2);
    expect(plan.utilizationPct).toBe(69);
    expect(plan.checklist[0]?.metric).toContain('+6.5 items/wk headroom');

    const compliance = requirePreset('compliance-triage');
    const complianceReport = evaluateReadiness(compliance);
    const compliancePlan = asHeadroomPlan(
      buildRemediationPlan(compliance, complianceReport),
    );
    expect(compliancePlan.checklist[1]?.label).toBe('Auto-Route Error Safety Margin');
    expect(compliancePlan.checklist[1]?.metric).toContain('0.40% vs. 0.47% cap');
  });

  it('produces a single rolling-batch fix for AT RISK semi-manual that flips verdict to READY', () => {
    const semi = requirePreset('semi-manual');
    const report = evaluateReadiness(semi);
    expect(report.overallVerdict).toBe('CONDITIONAL_PILOT');

    const plan = asRemediationPlan(buildRemediationPlan(semi, report));

    expect(plan.steps).toHaveLength(1);
    expect(plan.steps[0].gateId).toBe('G2_WORKFLOW_DEPENDENCIES');
    expect(plan.steps[0].severity).toBe('WARN');
    expect(plan.steps[0].leverChange).toContain('Batch Size (B): 50 → 1');
    expect(plan.combinedPatch).toEqual({ batchSize: 1 });
    expect(plan.projectedVerdict).toBe('APPROVED_FOR_CAPITAL');
    expect(plan.projectedPassedGateCount).toBe(6);

    const patchedReport = evaluateReadiness({ ...semi, ...plan.combinedPatch });
    expect(patchedReport.overallVerdict).toBe('APPROVED_FOR_CAPITAL');
    expect(patchedReport.passedGateCount).toBe(6);
  });

  it('ranks DISQUALIFIED gates before WARN gates on resume-trap (4 flagged -> 3 steps) and flips BLOCKED to READY', () => {
    const resume = requirePreset('resume-trap');
    const report = evaluateReadiness(resume);
    expect(report.overallVerdict).toBe('CAPITAL_HOLD');
    expect(report.passedGateCount).toBe(2);

    const plan = asRemediationPlan(buildRemediationPlan(resume, report));

    expect(plan.steps).toHaveLength(3);
    expect(plan.steps[0]?.rank).toBe(1);
    expect(plan.steps[0]?.gateId).toBe('G2_WORKFLOW_DEPENDENCIES');
    expect(plan.steps[0]?.severity).toBe('DISQUALIFIED');
    expect(plan.steps[0]?.leverChange).toContain('Reviewer Count (c): 4 → 7');

    expect(plan.steps[1]?.rank).toBe(2);
    expect(plan.steps[1]?.gateId).toBe('G4_VALUE_CAPTURE');
    expect(plan.steps[1]?.severity).toBe('DISQUALIFIED');
    expect(plan.steps[1]?.leverChange).toContain('Demand-Absorption Plan: Off → Committed');

    expect(plan.steps[2]?.rank).toBe(3);
    expect(plan.steps[2]?.severity).toBe('WARN');
    expect(plan.steps[2]?.leverChange).toContain('Shadow-AI Controls: Off → On');
    expect(plan.steps[2]?.leverChange).toContain('Ownership Transfer: 12w → 8w');

    expect(plan.projectedVerdict).toBe('APPROVED_FOR_CAPITAL');
    expect(plan.projectedPassedGateCount).toBe(6);

    const patchedReport = evaluateReadiness({ ...resume, ...plan.combinedPatch });
    expect(patchedReport.overallVerdict).toBe('APPROVED_FOR_CAPITAL');
    expect(patchedReport.passedGateCount).toBe(6);
  });

  it('remediates G1, G3, G4 FP ceiling, G5 SME overhead/bespoke, G6 exit bounds, and 0-reviewer edge cases', () => {
    // G1 + G3 + G6 failure
    const g1g3g6: WorkflowInput = {
      ...requirePreset('lending-memo'),
      hasExecutiveOwner: false,
      executiveOwnerRole: '',
      metricIsEnterpriseKpi: false,
      hasLeastPrivilegeAccess: false,
      hasVersionBoundAuditTrail: false,
      pilotWeeks: 18,
      hasQuantitativeKillCriteria: false,
      internalOwnershipTransferWeeks: 20,
    };
    const plan136 = asRemediationPlan(
      buildRemediationPlan(g1g3g6, evaluateReadiness(g1g3g6)),
    );
    expect(plan136.steps).toHaveLength(3);
    expect(plan136.projectedVerdict).toBe('APPROVED_FOR_CAPITAL');
    expect(evaluateReadiness({ ...g1g3g6, ...plan136.combinedPatch }).overallVerdict).toBe(
      'APPROVED_FOR_CAPITAL',
    );

    // G4 FP ceiling breach on compliance-triage
    const fpBreach: WorkflowInput = {
      ...requirePreset('compliance-triage'),
      observedFalsePositiveRate: 0.012,
    };
    const fpPlan = asRemediationPlan(
      buildRemediationPlan(fpBreach, evaluateReadiness(fpBreach)),
    );
    expect(fpPlan.steps[0]?.gateId).toBe('G4_VALUE_CAPTURE');
    expect(fpPlan.steps[0]?.leverChange).toContain('False-Positive Rate (p_FP): 1.20% →');
    expect(fpPlan.projectedVerdict).toBe('APPROVED_FOR_CAPITAL');

    // G5 SME eval overhead + multi-team bespoke build
    const g5Broken: WorkflowInput = {
      ...requirePreset('lending-memo'),
      weeklySmeEvalHours: 40,
      smeHourlyCost: 500,
      targetTeamCount: 4,
      usesSharedSkillFoundation: false,
    };
    const g5Plan = asRemediationPlan(
      buildRemediationPlan(g5Broken, evaluateReadiness(g5Broken)),
    );
    expect(g5Plan.steps.some((s) => s.gateId === 'G5_RESOURCE_TCO')).toBe(true);
    expect(g5Plan.projectedVerdict).toBe('APPROVED_FOR_CAPITAL');

    // Zero reviewers edge case -> finite reviewerCount patch, no NaN/Infinity
    const zeroReviewers: WorkflowInput = {
      ...requirePreset('lending-memo'),
      reviewerCount: 0,
    };
    const zeroPlan = asRemediationPlan(
      buildRemediationPlan(zeroReviewers, evaluateReadiness(zeroReviewers)),
    );
    expect(zeroPlan.combinedPatch.reviewerCount).toBeGreaterThanOrEqual(4);
    expect(zeroPlan.combinedPatch.provenanceCoverage).toBe(0.85);
    expect(Number.isFinite(zeroPlan.combinedPatch.reviewerCount)).toBe(true);
    expect(zeroPlan.projectedVerdict).toBe('APPROVED_FOR_CAPITAL');
  });
});

describe('getRecommendedChartTab', () => {
  it('maps READY and G4 to triad, G1/G2/G3 to waterfall, and G5/G6 to tco', () => {
    const lending = requirePreset('lending-memo');
    expect(getRecommendedChartTab(evaluateReadiness(lending))).toBe('triad');

    // G1 -> waterfall
    expect(
      getRecommendedChartTab(evaluateReadiness({ ...lending, hasExecutiveOwner: false })),
    ).toBe('waterfall');

    // G2 -> waterfall
    expect(
      getRecommendedChartTab(evaluateReadiness(requirePreset('semi-manual'))),
    ).toBe('waterfall');

    // G3 -> waterfall
    expect(
      getRecommendedChartTab(
        evaluateReadiness({ ...lending, hasShadowAiControls: false }),
      ),
    ).toBe('waterfall');

    // G4 -> triad
    expect(
      getRecommendedChartTab(
        evaluateReadiness({
          ...requirePreset('compliance-triage'),
          observedFalsePositiveRate: 0.02,
        }),
      ),
    ).toBe('triad');

    // G5 -> tco
    expect(
      getRecommendedChartTab(
        evaluateReadiness({ ...lending, usesSharedSkillFoundation: false }),
      ),
    ).toBe('tco');

    // G6 -> tco
    expect(
      getRecommendedChartTab(evaluateReadiness({ ...lending, pilotWeeks: 18 })),
    ).toBe('tco');
  });
});
