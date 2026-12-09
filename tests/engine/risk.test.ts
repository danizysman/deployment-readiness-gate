import { describe, expect, it } from 'vitest';
import { getPresetById } from '../../src/data/presets.ts';
import { computeAllQueueStates } from '../../src/engine/queuing.ts';
import { computeAsymmetricRisk } from '../../src/engine/risk.ts';
import type { WorkflowInput } from '../../src/types/readiness.ts';

function buildRisk(overrides: Partial<WorkflowInput> = {}) {
  const preset = getPresetById('compliance-triage');
  if (!preset) {
    throw new Error('Missing compliance-triage preset');
  }
  const input: WorkflowInput = { ...preset.input, ...overrides };
  const queues = computeAllQueueStates(input);
  return computeAsymmetricRisk(input, queues.baseline, queues.aiBridged);
}

describe('Asymmetric Risk & Realization Economics', () => {
  it('handles C_FP = 0 safely with maxTolerableFpRate = 1 and minRequiredPrecision = 0', () => {
    const risk = buildRisk({
      downstreamErrorCost: 0,
      observedFalsePositiveRate: 0.25,
      autoRouteShare: 0.5,
    });

    expect(risk.maxTolerableFpRate).toBe(1);
    expect(risk.minRequiredPrecision).toBe(0);
    expect(risk.isAutoRouteEconomicallySafe).toBe(true);
    expect(risk.weeklyExpectedErrorCost).toBe(0);
  });

  it('clamps maxTolerableFpRate to 1 when unitReviewCost exceeds downstreamErrorCost', () => {
    const risk = buildRisk({
      downstreamErrorCost: 10,
      reviewerHourlyCost: 100,
      baseReviewHours: 0.5,
      crossCheckHours: 0,
      provenanceCoverage: 1,
    });

    expect(risk.unitReviewCost).toBe(50);
    expect(risk.maxTolerableFpRate).toBe(1);
    expect(risk.minRequiredPrecision).toBe(0);
  });

  it('flags auto-route unsafe when p_FP > p_FP,max and autoRouteShare > 0', () => {
    const risk = buildRisk({
      autoRouteShare: 0.5,
      observedFalsePositiveRate: 0.01,
      downstreamErrorCost: 4_500,
    });

    expect(risk.maxTolerableFpRate).toBeCloseTo(0.004722, 5);
    expect(risk.isAutoRouteEconomicallySafe).toBe(false);
  });

  it('considers auto-route economically safe when autoRouteShare === 0 regardless of p_FP', () => {
    const risk = buildRisk({
      autoRouteShare: 0,
      observedFalsePositiveRate: 0.5,
      downstreamErrorCost: 10_000,
    });

    expect(risk.isAutoRouteEconomicallySafe).toBe(true);
    expect(risk.weeklyExpectedErrorCost).toBe(0);
  });

  it('caps realization at 0.15 when hasDemandAbsorptionPlan is false', () => {
    const withoutPlan = buildRisk({
      hasDemandAbsorptionPlan: false,
      capacityRealizationRate: 0.8,
    });
    const withPlan = buildRisk({
      hasDemandAbsorptionPlan: true,
      capacityRealizationRate: 0.8,
    });

    expect(withoutPlan.weeklyGrossSavings).toBeCloseTo(
      withPlan.weeklyGrossSavings,
      4,
    );
    expect(withoutPlan.weeklyRealizedSavings).toBeCloseTo(
      0.15 * withoutPlan.weeklyGrossSavings,
      4,
    );
    expect(withPlan.weeklyRealizedSavings).toBeCloseTo(
      0.8 * withPlan.weeklyGrossSavings,
      4,
    );
  });

  it('computes weekly overhead including monthly churn and SME evaluation hours', () => {
    const risk = buildRisk({
      monthlyInfraAndTokenCost: 4_333,
      annualModelChurnPct: 0.1,
      weeklySmeEvalHours: 10,
      smeHourlyCost: 150,
    });

    const expectedOverhead = (4_333 * 1.1) / 4.333 + 10 * 150;
    expect(risk.weeklyOverheadCost).toBeCloseTo(expectedOverhead, 4);
  });
});
