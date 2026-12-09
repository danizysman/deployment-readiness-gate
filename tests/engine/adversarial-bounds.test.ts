import { describe, expect, it } from 'vitest';
import { getPresetById } from '../../src/data/presets.ts';
import { computeCycleGainPct, computeTcoForTeams, evaluateReadiness } from '../../src/engine/index.ts';
import type { WorkflowInput } from '../../src/types/readiness.ts';

function requirePreset(id: string): WorkflowInput {
  const preset = getPresetById(id);
  if (!preset) {
    throw new Error(`Missing preset ${id}`);
  }
  return { ...preset.input };
}

describe('Engine Adversarial Bounds & NaN/Infinity Containment', () => {
  it('treats exact mathematical rho = 1.0 under IEEE-754 drift (1 - 0.8) as unstable CAPITAL_HOLD', () => {
    const input: WorkflowInput = {
      ...requirePreset('compliance-triage'),
      arrivalRatePerWeek: 500,
      reviewerCount: 1,
      reviewHoursPerReviewerWeek: 35,
      provenanceCoverage: 0,
      autoRouteShare: 0.8,
    };

    const report = evaluateReadiness(input);
    expect(report.aiBridged.utilization).toBe(1);
    expect(report.aiBridged.isUnstable).toBe(true);
    expect(report.aiBridged.queueWaitHours).toBe(Infinity);
    expect(report.aiBridged.totalCycleHours).toBe(Infinity);
    expect(report.overallVerdict).toBe('CAPITAL_HOLD');
    expect(report.firstFailedGate).toBe('G2_WORKFLOW_DEPENDENCIES');
  });

  it('treats exact break-even p_FP = p_FP,max under IEEE-754 drift (1.1 / 100 === 0.011000000000000001) as safe', () => {
    const input: WorkflowInput = {
      ...requirePreset('lending-memo'),
      provenanceCoverage: 0.8,
      autoRouteShare: 0.5,
      observedFalsePositiveRate: 1.1 / 100,
    };

    const report = evaluateReadiness(input);
    expect(report.risk.maxTolerableFpRate).toBeCloseTo(0.011, 10);
    expect(report.risk.isAutoRouteEconomicallySafe).toBe(true);
    const gate4 = report.gates.find((g) => g.id === 'G4_VALUE_CAPTURE');
    expect(gate4?.status).toBe('PASS');
  });

  it('normalizes negative zero (-0.5 < net < 0) and prevents Infinity - Infinity NaN on extreme finite inputs', () => {
    const negZeroInput: WorkflowInput = {
      ...requirePreset('lending-memo'),
      arrivalRatePerWeek: 1,
      provenanceCoverage: 0.5,
      capacityRealizationRate: 0.55,
    };
    const negZeroReport = evaluateReadiness(negZeroInput);
    expect(negZeroReport.risk.weeklyNetEconomicValue).toBeLessThan(0);
    expect(negZeroReport.risk.weeklyNetEconomicValue).toBeGreaterThan(-0.5);
    const g4 = negZeroReport.gates.find((g) => g.id === 'G4_VALUE_CAPTURE');
    expect(g4?.disqualifierReason).not.toContain('$-0');
    expect(g4?.disqualifierReason).not.toContain('-$0');

    const hugeFiniteInput: WorkflowInput = {
      ...requirePreset('lending-memo'),
      arrivalRatePerWeek: 1e308,
      baselinePrepHours: 10,
      aiPrepHours: 10,
      reviewerHourlyCost: 10,
    };
    const hugeReport = evaluateReadiness(hugeFiniteInput);
    expect(Number.isNaN(hugeReport.risk.weeklyGrossSavings)).toBe(false);
    expect(Number.isNaN(hugeReport.risk.weeklyRealizedSavings)).toBe(false);
    expect(Number.isNaN(hugeReport.risk.weeklyNetEconomicValue)).toBe(false);

    expect(Number.isFinite(computeCycleGainPct(1e-307, 1000))).toBe(true);
    expect(computeTcoForTeams(Number.NaN).teams).toBe(1);
    expect(Number.isFinite(computeTcoForTeams(Number.POSITIVE_INFINITY).netSavings)).toBe(true);
  });

  it('handles reviewerCount = 0 without raw "Infinity" text or NaN propagation', () => {
    const input: WorkflowInput = {
      ...requirePreset('lending-memo'),
      reviewerCount: 0,
      autoRouteShare: 0,
    };

    const report = evaluateReadiness(input);
    expect(report.aiBridged.utilization).toBe(Infinity);
    expect(report.aiBridged.isUnstable).toBe(true);
    expect(report.aiBridged.weeklyBacklogDelta).toBe(40);
    expect(Number.isNaN(report.risk.weeklyNetEconomicValue)).toBe(false);
    expect(Number.isNaN(report.naiveVsBaselineCycleGainPct)).toBe(false);
    expect(Number.isNaN(report.bridgedVsNaiveCycleGainPct)).toBe(false);

    const gate2 = report.gates.find((g) => g.id === 'G2_WORKFLOW_DEPENDENCIES');
    expect(gate2?.status).toBe('DISQUALIFIED');
    expect(gate2?.headline).toContain('∞');
    expect(gate2?.headline).not.toContain('Infinity');
    expect(gate2?.disqualifierReason).not.toContain('Infinity');
  });

  it('prevents NaN propagation if non-finite numeric fields reach the engine', () => {
    const input: WorkflowInput = {
      ...requirePreset('lending-memo'),
      arrivalRatePerWeek: Number.NaN,
      provenanceCoverage: Number.NaN,
      batchSize: Number.NaN,
      autoRouteShare: Number.POSITIVE_INFINITY,
      observedFalsePositiveRate: Number.NaN,
      capacityRealizationRate: Number.NaN,
      downstreamErrorCost: Number.NaN,
      reviewerHourlyCost: Number.NaN,
    };

    const report = evaluateReadiness(input);
    expect(Number.isNaN(report.aiBridged.utilization)).toBe(false);
    expect(Number.isNaN(report.aiBridged.totalCycleHours)).toBe(false);
    expect(Number.isNaN(report.aiBridged.weeklyBacklogDelta)).toBe(false);
    expect(Number.isNaN(report.risk.unitReviewCost)).toBe(false);
    expect(Number.isNaN(report.risk.maxTolerableFpRate)).toBe(false);
    expect(Number.isNaN(report.risk.weeklyNetEconomicValue)).toBe(false);
  });

  it('stays deterministic and NaN-free across extreme upper and zero slider bounds', () => {
    const upperExtreme: WorkflowInput = {
      ...requirePreset('compliance-triage'),
      arrivalRatePerWeek: 1000,
      reviewerCount: 25,
      reviewHoursPerReviewerWeek: 60,
      provenanceCoverage: 1,
      batchSize: 100,
      autoRouteShare: 1,
      observedFalsePositiveRate: 0.05,
      capacityRealizationRate: 1,
      targetTeamCount: 15,
    };

    const upperReport = evaluateReadiness(upperExtreme);
    expect(upperReport.aiBridged.utilization).toBe(0);
    expect(upperReport.aiBridged.effectiveReviewHours).toBeCloseTo(0.15, 6);
    expect(Number.isFinite(upperReport.aiBridged.totalCycleHours)).toBe(true);
    expect(Number.isFinite(upperReport.risk.weeklyNetEconomicValue)).toBe(true);

    const zeroExtreme: WorkflowInput = {
      ...requirePreset('compliance-triage'),
      arrivalRatePerWeek: 1,
      reviewerCount: 0,
      reviewHoursPerReviewerWeek: 1,
      provenanceCoverage: 0,
      batchSize: 1,
      autoRouteShare: 0,
      observedFalsePositiveRate: 0,
      capacityRealizationRate: 0,
      downstreamErrorCost: 0,
      targetTeamCount: 1,
    };

    const zeroReport = evaluateReadiness(zeroExtreme);
    expect(zeroReport.risk.maxTolerableFpRate).toBe(1);
    expect(zeroReport.risk.minRequiredPrecision).toBe(0);
    expect(Number.isFinite(zeroReport.risk.weeklyNetEconomicValue)).toBe(true);
  });
});
