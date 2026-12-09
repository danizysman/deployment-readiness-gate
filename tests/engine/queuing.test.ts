import { describe, expect, it } from 'vitest';
import { getPresetById } from '../../src/data/presets.ts';
import {
  computeAllQueueStates,
  computeCycleGainPct,
  computeStateQueueMetrics,
} from '../../src/engine/queuing.ts';
import type { WorkflowInput } from '../../src/types/readiness.ts';

function baseInput(overrides: Partial<WorkflowInput> = {}): WorkflowInput {
  const preset = getPresetById('lending-memo');
  if (!preset) {
    throw new Error('Missing lending-memo preset');
  }
  return { ...preset.input, ...overrides };
}

describe('Sakasegawa G/G/c Queuing Physics', () => {
  it('handles reviewerCount = 0 with positive arrival rate as infinite utilization and full backlog', () => {
    const input = baseInput({ reviewerCount: 0, autoRouteShare: 0 });
    const result = computeAllQueueStates(input);

    expect(result.aiBridged.pooledCapacityHoursWeek).toBe(0);
    expect(result.aiBridged.utilization).toBe(Infinity);
    expect(result.aiBridged.isUnstable).toBe(true);
    expect(result.aiBridged.queueWaitHours).toBe(Infinity);
    expect(result.aiBridged.totalCycleHours).toBe(Infinity);
    expect(result.aiBridged.weeklyBacklogDelta).toBeCloseTo(40, 4);
  });

  it('handles reviewerCount = 0 when effectiveArrivalRate = 0 (100% auto-route) without NaN', () => {
    const input = baseInput({ reviewerCount: 0, autoRouteShare: 1 });
    const result = computeAllQueueStates(input);

    expect(result.aiBridged.effectiveArrivalRate).toBe(0);
    expect(result.aiBridged.utilization).toBe(0);
    expect(result.aiBridged.isUnstable).toBe(false);
    expect(result.aiBridged.queueWaitHours).toBe(0);
    expect(result.aiBridged.weeklyBacklogDelta).toBe(0);
    expect(result.aiBridged.totalCycleHours).toBeCloseTo(
      input.aiPrepHours + result.aiBridged.effectiveReviewHours,
      4,
    );
  });

  it('handles effectiveReviewHours = 0 safely even when reviewerCount = 0', () => {
    const input = baseInput({
      reviewerCount: 0,
      baseReviewHours: 0,
      crossCheckHours: 0,
    });
    const metrics = computeStateQueueMetrics(input, {
      label: 'AI_BRIDGED',
      prepHours: 0.5,
      provenanceCoverage: 1,
      batchSize: 1,
      autoRouteShare: 0,
    });

    expect(metrics.utilization).toBe(0);
    expect(metrics.isUnstable).toBe(false);
    expect(metrics.weeklyBacklogDelta).toBe(0);
    expect(metrics.queueWaitHours).toBe(0);
    expect(metrics.totalCycleHours).toBe(0.5);
  });

  it('treats exact boundary rho === 1.0 as unstable with zero backlog delta', () => {
    const input = baseInput({
      arrivalRatePerWeek: 50,
      reviewerCount: 5,
      reviewHoursPerReviewerWeek: 20,
      baseReviewHours: 2,
      crossCheckHours: 0,
      provenanceCoverage: 1,
      autoRouteShare: 0,
    });
    const result = computeAllQueueStates(input);

    expect(result.aiBridged.utilization).toBe(1);
    expect(result.aiBridged.isUnstable).toBe(true);
    expect(result.aiBridged.queueWaitHours).toBe(Infinity);
    expect(result.aiBridged.totalCycleHours).toBe(Infinity);
    expect(result.aiBridged.weeklyBacklogDelta).toBe(0);
  });

  it('computes backlog delta accurately when rho > 1', () => {
    const input = baseInput({
      arrivalRatePerWeek: 60,
      reviewerCount: 2,
      reviewHoursPerReviewerWeek: 25,
      baseReviewHours: 1,
      crossCheckHours: 0,
      provenanceCoverage: 1,
      autoRouteShare: 0,
    });
    const result = computeAllQueueStates(input);

    expect(result.aiBridged.utilization).toBeCloseTo(1.2, 4);
    expect(result.aiBridged.isUnstable).toBe(true);
    expect(result.aiBridged.weeklyBacklogDelta).toBeCloseTo(10, 4);
  });

  it('computes batch wait delay for B > 1 and zero batch delay for B <= 1 or arrivalRate = 0', () => {
    const input = baseInput({
      arrivalRatePerWeek: 20,
      workHoursPerWeek: 40,
      batchSize: 11,
    });
    const result = computeAllQueueStates(input);

    expect(result.baseline.batchWaitHours).toBeCloseTo(10, 4);
    expect(result.aiBridged.batchWaitHours).toBe(0);

    const zeroArrival = computeAllQueueStates(
      baseInput({ arrivalRatePerWeek: 0, batchSize: 10 }),
    );
    expect(zeroArrival.baseline.batchWaitHours).toBe(0);
  });

  it('computes cycle gain percentages safely across finite and infinite bounds', () => {
    expect(computeCycleGainPct(Infinity, Infinity)).toBe(0);
    expect(computeCycleGainPct(Infinity, 4.1)).toBe(100);
    expect(computeCycleGainPct(10, Infinity)).toBe(0);
    expect(computeCycleGainPct(0, 5)).toBe(0);
    expect(computeCycleGainPct(100, 25)).toBeCloseTo(75, 4);
  });
});
