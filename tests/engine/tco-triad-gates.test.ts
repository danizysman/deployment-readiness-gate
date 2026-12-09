import { describe, expect, it } from 'vitest';
import { getPresetById } from '../../src/data/presets.ts';
import { evaluateReadiness } from '../../src/engine/index.ts';
import { computeTcoCurve } from '../../src/engine/tco.ts';
import { evaluateTriad } from '../../src/engine/triad.ts';
import type { WorkflowInput } from '../../src/types/readiness.ts';

function baseInput(overrides: Partial<WorkflowInput> = {}): WorkflowInput {
  const preset = getPresetById('lending-memo');
  if (!preset) {
    throw new Error('Missing lending-memo preset');
  }
  return { ...preset.input, ...overrides };
}

describe('Multi-Team TCO Scaling Curve', () => {
  it('evaluates N = [1, 2, 3, 5, 8, 10] with break-even at Team 2', () => {
    const { tcoCurve, tcoBreakEvenTeam } = computeTcoCurve();

    expect(tcoCurve.map((p) => p.teams)).toEqual([1, 2, 3, 5, 8, 10]);
    expect(tcoBreakEvenTeam).toBe(2);

    const team1 = tcoCurve[0];
    expect(team1?.bespokeYear1Tco).toBe(88_000);
    expect(team1?.sharedFoundationYear1Tco).toBe(93_000);
    expect(team1?.netSavings).toBe(-5_000);

    const team2 = tcoCurve[1];
    expect(team2?.bespokeYear1Tco).toBe(176_000);
    expect(team2?.sharedFoundationYear1Tco).toBe(100_000);
    expect(team2?.netSavings).toBe(76_000);
    expect(team2?.savingsPct).toBeCloseTo(43.1818, 2);

    const team10 = tcoCurve[5];
    expect(team10?.bespokeYear1Tco).toBe(880_000);
    expect(team10?.sharedFoundationYear1Tco).toBe(156_000);
    expect(team10?.netSavings).toBe(724_000);
  });
});

describe('Tech x Governance x Organization Triad Matrix', () => {
  it('classifies all five structural trap combinations accurately', () => {
    expect(
      evaluateTriad(baseInput({ triadTechScore: 4, triadGovScore: 4, triadOrgScore: 4 }))
        .triadTrap,
    ).toBe('BRIDGED_DEPLOYMENT');

    expect(
      evaluateTriad(baseInput({ triadTechScore: 5, triadGovScore: 4, triadOrgScore: 3 }))
        .triadTrap,
    ).toBe('MANUAL_HANDOFF_BOTTLENECK');

    expect(
      evaluateTriad(baseInput({ triadTechScore: 4, triadGovScore: 3, triadOrgScore: 5 }))
        .triadTrap,
    ).toBe('ISOLATED_PILOT_TRAP');

    expect(
      evaluateTriad(baseInput({ triadTechScore: 3, triadGovScore: 5, triadOrgScore: 4 }))
        .triadTrap,
    ).toBe('BUREAUCRATIC_STAGNATION');

    expect(
      evaluateTriad(baseInput({ triadTechScore: 3, triadGovScore: 3, triadOrgScore: 5 }))
        .triadTrap,
    ).toBe('UNALIGNED_FOUNDATION');
  });
});

describe('Six-Gate Circuit Breaker Rules', () => {
  it('disqualifies G1 on missing executive owner, whitespace role, or vanity metric', () => {
    const noOwner = evaluateReadiness(baseInput({ hasExecutiveOwner: false }));
    expect(noOwner.firstFailedGate).toBe('G1_TARGET_OUTCOME');
    expect(noOwner.overallVerdict).toBe('CAPITAL_HOLD');

    const blankRole = evaluateReadiness(baseInput({ executiveOwnerRole: '   ' }));
    expect(blankRole.firstFailedGate).toBe('G1_TARGET_OUTCOME');

    const vanity = evaluateReadiness(baseInput({ metricIsEnterpriseKpi: false }));
    expect(vanity.firstFailedGate).toBe('G1_TARGET_OUTCOME');
  });

  it('disqualifies G2 when AI-Naive and AI-Bridged both gain <15% on stable workflow', () => {
    const report = evaluateReadiness(
      baseInput({
        arrivalRatePerWeek: 10,
        baselinePrepHours: 1.0,
        aiPrepHours: 0.95,
        baseReviewHours: 2.0,
        crossCheckHours: 0,
        provenanceCoverage: 0,
      }),
    );

    expect(report.baseline.isUnstable).toBe(false);
    expect(report.naiveVsBaselineCycleGainPct).toBeLessThan(15);
    expect(report.firstFailedGate).toBe('G2_WORKFLOW_DEPENDENCIES');
    expect(report.overallVerdict).toBe('CAPITAL_HOLD');
  });

  it('warns on G2 when 0.80 <= rho_bridged < 1.0 and yields CONDITIONAL_PILOT', () => {
    const report = evaluateReadiness(
      baseInput({
        arrivalRatePerWeek: 50,
        reviewerCount: 5,
        reviewHoursPerReviewerWeek: 32,
        provenanceCoverage: 0.7,
      }),
    );

    expect(report.aiBridged.utilization).toBeCloseTo(0.8594, 3);
    expect(report.gates[1]?.status).toBe('WARN');
    expect(report.overallVerdict).toBe('CONDITIONAL_PILOT');
    expect(report.firstFailedGate).toBeNull();
  });

  it('evaluates G3 disqualifiers and shadow-AI warning', () => {
    const noAudit = evaluateReadiness(
      baseInput({ hasVersionBoundAuditTrail: false }),
    );
    expect(noAudit.firstFailedGate).toBe('G3_DATA_GOVERNANCE');

    const noShadowControls = evaluateReadiness(
      baseInput({ hasShadowAiControls: false }),
    );
    expect(noShadowControls.gates[2]?.status).toBe('WARN');
    expect(noShadowControls.overallVerdict).toBe('CONDITIONAL_PILOT');
  });

  it('disqualifies G4 on unsafe auto-route, negative net value, or unabsorbed low realization', () => {
    const unsafeFp = evaluateReadiness(
      baseInput({
        autoRouteShare: 0.2,
        observedFalsePositiveRate: 0.05,
        downstreamErrorCost: 25_000,
      }),
    );
    expect(unsafeFp.firstFailedGate).toBe('G4_VALUE_CAPTURE');

    const negativeValue = evaluateReadiness(
      baseInput({
        monthlyInfraAndTokenCost: 1_000_000,
      }),
    );
    expect(negativeValue.firstFailedGate).toBe('G4_VALUE_CAPTURE');

    const unabsorbed = evaluateReadiness(
      baseInput({
        hasDemandAbsorptionPlan: false,
        capacityRealizationRate: 0.2,
      }),
    );
    expect(unabsorbed.firstFailedGate).toBe('G4_VALUE_CAPTURE');
  });

  it('evaluates G5 SME cost disqualifier and multi-team bespoke warning', () => {
    const highSme = evaluateReadiness(
      baseInput({
        weeklySmeEvalHours: 1_000,
        smeHourlyCost: 200,
      }),
    );
    expect(highSme.gates[4]?.status).toBe('DISQUALIFIED');

    const bespokeMulti = evaluateReadiness(
      baseInput({
        targetTeamCount: 4,
        usesSharedSkillFoundation: false,
      }),
    );
    expect(bespokeMulti.gates[4]?.status).toBe('WARN');
    expect(bespokeMulti.overallVerdict).toBe('CONDITIONAL_PILOT');
  });

  it('evaluates G6 kill criteria, pilot horizon, and ownership transfer thresholds', () => {
    const noKill = evaluateReadiness(
      baseInput({ hasQuantitativeKillCriteria: false }),
    );
    expect(noKill.firstFailedGate).toBe('G6_INVESTMENT_EXIT');

    const longPilot = evaluateReadiness(baseInput({ pilotWeeks: 14 }));
    expect(longPilot.firstFailedGate).toBe('G6_INVESTMENT_EXIT');

    const slowTransferDisqualified = evaluateReadiness(
      baseInput({ internalOwnershipTransferWeeks: 18 }),
    );
    expect(slowTransferDisqualified.firstFailedGate).toBe('G6_INVESTMENT_EXIT');

    const slowTransferWarn = evaluateReadiness(
      baseInput({ internalOwnershipTransferWeeks: 10 }),
    );
    expect(slowTransferWarn.gates[5]?.status).toBe('WARN');
    expect(slowTransferWarn.overallVerdict).toBe('CONDITIONAL_PILOT');
  });
});
