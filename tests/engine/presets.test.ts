import { describe, expect, it } from 'vitest';
import { getPresetById, WORKFLOW_PRESETS } from '../../src/data/presets.ts';
import { evaluateReadiness } from '../../src/engine/index.ts';

function requirePresetInput(id: string) {
  const preset = getPresetById(id);
  if (!preset) {
    throw new Error(`Missing preset: ${id}`);
  }
  return preset.input;
}

describe('Calibrated Case Study Presets', () => {
  it('defines all four expected preset IDs', () => {
    expect(WORKFLOW_PRESETS.map((p) => p.id)).toEqual([
      'lending-memo',
      'semi-manual',
      'resume-trap',
      'compliance-triage',
    ]);
  });

  it('lending-memo matches OpenAI FDE case study outputs and approves capital', () => {
    const report = evaluateReadiness(requirePresetInput('lending-memo'));

    expect(report.baseline.utilization).toBeCloseTo(1.125, 3);
    expect(report.baseline.isUnstable).toBe(true);
    expect(report.baseline.totalCycleHours).toBe(Infinity);
    expect(report.baseline.weeklyBacklogDelta).toBeCloseTo(4.444, 3);

    expect(report.aiNaive.utilization).toBeCloseTo(1.125, 3);
    expect(report.aiNaive.isUnstable).toBe(true);
    expect(report.aiNaive.totalCycleHours).toBe(Infinity);

    expect(report.aiBridged.effectiveReviewHours).toBeCloseTo(2.75, 4);
    expect(report.aiBridged.utilization).toBeCloseTo(0.6875, 4);
    expect(report.aiBridged.isUnstable).toBe(false);
    expect(report.aiBridged.totalCycleHours).toBeCloseTo(4.124, 2);

    expect(report.risk.unitReviewCost).toBeCloseTo(302.5, 2);
    expect(report.risk.maxTolerableFpRate).toBeCloseTo(0.0121, 4);
    expect(report.risk.weeklyNetEconomicValue).toBeGreaterThan(0);

    expect(report.triadTrap).toBe('BRIDGED_DEPLOYMENT');
    expect(report.overallVerdict).toBe('APPROVED_FOR_CAPITAL');
    expect(report.passedGateCount).toBe(6);
    expect(report.firstFailedGate).toBeNull();
  });

  it('semi-manual matches 1,000-page reference manual queuing physics', () => {
    const report = evaluateReadiness(requirePresetInput('semi-manual'));

    expect(report.baseline.utilization).toBeCloseTo(0.9583, 3);
    expect(report.baseline.isUnstable).toBe(false);
    expect(report.baseline.batchWaitHours).toBeCloseTo(39.2, 2);
    expect(report.baseline.totalCycleHours).toBeCloseTo(85.247, 1);

    expect(report.aiNaive.utilization).toBeCloseTo(0.9583, 3);
    expect(report.aiNaive.totalCycleHours).toBeCloseTo(77.497, 1);
    expect(report.naiveVsBaselineCycleGainPct).toBeCloseTo(9.09, 1);

    expect(report.aiBridged.utilization).toBeCloseTo(0.4896, 3);
    expect(report.aiBridged.batchWaitHours).toBe(0);
    expect(report.aiBridged.totalCycleHours).toBeCloseTo(1.861, 1);
    expect(report.bridgedVsNaiveCycleGainPct).toBeCloseTo(97.6, 1);

    const bridgedVsBaselinePct =
      ((report.baseline.totalCycleHours - report.aiBridged.totalCycleHours) /
        report.baseline.totalCycleHours) *
      100;
    expect(bridgedVsBaselinePct).toBeCloseTo(97.8, 0);

    expect(report.gates[1]?.status).toBe('WARN');
    expect(report.overallVerdict).toBe('CONDITIONAL_PILOT');
    expect(report.firstFailedGate).toBeNull();
  });

  it('resume-trap triggers CAPITAL_HOLD at G2_WORKFLOW_DEPENDENCIES', () => {
    const report = evaluateReadiness(requirePresetInput('resume-trap'));

    expect(report.baseline.utilization).toBeCloseTo(1.2, 4);
    expect(report.baseline.isUnstable).toBe(true);

    expect(report.aiNaive.utilization).toBeCloseTo(1.2, 4);
    expect(report.aiNaive.isUnstable).toBe(true);

    expect(report.aiBridged.utilization).toBeCloseTo(1.2, 4);
    expect(report.aiBridged.isUnstable).toBe(true);
    expect(report.aiBridged.weeklyBacklogDelta).toBeCloseTo(6, 4);

    expect(report.triadTrap).toBe('MANUAL_HANDOFF_BOTTLENECK');
    expect(report.overallVerdict).toBe('CAPITAL_HOLD');
    expect(report.firstFailedGate).toBe('G2_WORKFLOW_DEPENDENCIES');
    expect(report.gates[0]?.status).toBe('PASS');
    expect(report.gates[1]?.status).toBe('DISQUALIFIED');
  });

  it('compliance-triage matches high-volume auto-route ceiling and approves capital', () => {
    const report = evaluateReadiness(requirePresetInput('compliance-triage'));

    expect(report.baseline.utilization).toBeCloseTo(1.3333, 3);
    expect(report.baseline.isUnstable).toBe(true);

    expect(report.aiBridged.effectiveReviewHours).toBeCloseTo(0.25, 4);
    expect(report.aiBridged.effectiveArrivalRate).toBeCloseTo(360, 4);
    expect(report.aiBridged.utilization).toBeCloseTo(0.4286, 3);
    expect(report.aiBridged.isUnstable).toBe(false);
    expect(report.aiBridged.totalCycleHours).toBeCloseTo(0.278, 2);

    expect(report.risk.unitReviewCost).toBeCloseTo(21.25, 2);
    expect(report.risk.maxTolerableFpRate).toBeCloseTo(0.004722, 5);
    expect(report.risk.minRequiredPrecision).toBeCloseTo(0.995278, 5);
    expect(report.risk.isAutoRouteEconomicallySafe).toBe(true);
    expect(report.risk.weeklyNetEconomicValue).toBeGreaterThan(0);

    expect(report.triadTrap).toBe('BRIDGED_DEPLOYMENT');
    expect(report.overallVerdict).toBe('APPROVED_FOR_CAPITAL');
    expect(report.passedGateCount).toBe(6);
    expect(report.firstFailedGate).toBeNull();
  });
});
