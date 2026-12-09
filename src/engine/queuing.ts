import { safeClampUnit, safeNonNeg } from './math.ts';
import type { StateQueueMetrics, WorkflowInput } from '../types/readiness.ts';

const RHO_STABILITY_EPSILON = 1e-12;
const MAX_FINITE_GAIN_MAGNITUDE = 999_999;

interface StateQueueParams {
  label: StateQueueMetrics['label'];
  prepHours: number;
  provenanceCoverage: number;
  batchSize: number;
  autoRouteShare: number;
}

export interface QueueSimulationResult {
  baseline: StateQueueMetrics;
  aiNaive: StateQueueMetrics;
  aiBridged: StateQueueMetrics;
  naiveVsBaselineCycleGainPct: number;
  bridgedVsNaiveCycleGainPct: number;
}

/**
 * Computes Sakasegawa G/G/c queuing and cycle-time metrics for a single workflow state.
 */
export function computeStateQueueMetrics(
  input: WorkflowInput,
  params: StateQueueParams,
): StateQueueMetrics {
  const prepHours = safeNonNeg(params.prepHours);
  const provenanceCoverage = safeClampUnit(params.provenanceCoverage);
  const autoRouteShare = safeClampUnit(params.autoRouteShare);
  const batchSize = Number.isFinite(params.batchSize)
    ? Math.max(1, params.batchSize)
    : 1;

  const baseReviewHours = safeNonNeg(input.baseReviewHours);
  const crossCheckHours = safeNonNeg(input.crossCheckHours);
  const effectiveReviewHours =
    baseReviewHours + (1 - provenanceCoverage) * crossCheckHours;

  const reviewerCount = safeNonNeg(input.reviewerCount);
  const reviewHoursPerWeek = safeNonNeg(input.reviewHoursPerReviewerWeek);
  const pooledCapacityHoursWeek = reviewerCount * reviewHoursPerWeek;

  const arrivalRate = safeNonNeg(input.arrivalRatePerWeek);
  const effectiveArrivalRate = arrivalRate * (1 - autoRouteShare);

  let utilization: number;
  if (effectiveArrivalRate === 0 || effectiveReviewHours === 0) {
    utilization = 0;
  } else if (pooledCapacityHoursWeek <= 0) {
    utilization = Infinity;
  } else {
    utilization =
      (effectiveArrivalRate * effectiveReviewHours) / pooledCapacityHoursWeek;
  }

  const isUnstable = utilization >= 1.0 - RHO_STABILITY_EPSILON;
  if (isUnstable && utilization < 1.0) {
    utilization = 1.0;
  }

  let weeklyBacklogDelta = 0;
  if (isUnstable && effectiveReviewHours > 0) {
    weeklyBacklogDelta = Math.max(
      0,
      effectiveArrivalRate - pooledCapacityHoursWeek / effectiveReviewHours,
    );
  }

  const workHoursPerWeek = safeNonNeg(input.workHoursPerWeek);
  const batchWaitHours =
    batchSize <= 1 || arrivalRate <= 0
      ? 0
      : ((batchSize - 1) / (2 * arrivalRate)) * workHoursPerWeek;

  let queueWaitHours: number;
  if (isUnstable) {
    queueWaitHours = Infinity;
  } else if (utilization <= 0) {
    queueWaitHours = 0;
  } else {
    const scvAverage =
      (safeNonNeg(input.arrivalScv) + safeNonNeg(input.serviceScv)) / 2;
    const exponent = Math.sqrt(2 * (reviewerCount + 1)) - 1;
    const utilizationFactor =
      Math.pow(utilization, exponent) / (reviewerCount * (1 - utilization));
    queueWaitHours = scvAverage * utilizationFactor * effectiveReviewHours;
  }

  const totalCycleHours = isUnstable
    ? Infinity
    : prepHours + batchWaitHours + queueWaitHours + effectiveReviewHours;

  return {
    label: params.label,
    prepHours,
    effectiveReviewHours,
    pooledCapacityHoursWeek,
    effectiveArrivalRate,
    utilization,
    isUnstable,
    weeklyBacklogDelta,
    batchWaitHours,
    queueWaitHours,
    totalCycleHours,
  };
}

/**
 * Computes percentage cycle-time reduction from an initial cycle duration to a new one.
 * Returns 100 when stabilizing an infinite queue to finite time, and 0 if the target remains infinite.
 */
export function computeCycleGainPct(
  fromCycleHours: number,
  toCycleHours: number,
): number {
  if (!Number.isFinite(toCycleHours)) {
    return 0;
  }
  if (!Number.isFinite(fromCycleHours)) {
    return 100;
  }
  if (fromCycleHours <= 0) {
    return 0;
  }
  const rawPct = ((fromCycleHours - toCycleHours) / fromCycleHours) * 100;
  if (!Number.isFinite(rawPct)) {
    return rawPct > 0 ? 100 : -MAX_FINITE_GAIN_MAGNITUDE;
  }
  return rawPct;
}

/**
 * Simulates BASELINE, AI_NAIVE, and AI_BRIDGED queuing states for a workflow input.
 */
export function computeAllQueueStates(
  input: WorkflowInput,
): QueueSimulationResult {
  const baseline = computeStateQueueMetrics(input, {
    label: 'BASELINE',
    prepHours: input.baselinePrepHours,
    provenanceCoverage: 0,
    batchSize: input.batchSize,
    autoRouteShare: 0,
  });

  const aiNaive = computeStateQueueMetrics(input, {
    label: 'AI_NAIVE',
    prepHours: input.aiPrepHours,
    provenanceCoverage: 0,
    batchSize: input.batchSize,
    autoRouteShare: 0,
  });

  const aiBridged = computeStateQueueMetrics(input, {
    label: 'AI_BRIDGED',
    prepHours: input.aiPrepHours,
    provenanceCoverage: input.provenanceCoverage,
    batchSize: 1,
    autoRouteShare: input.autoRouteShare,
  });

  return {
    baseline,
    aiNaive,
    aiBridged,
    naiveVsBaselineCycleGainPct: computeCycleGainPct(
      baseline.totalCycleHours,
      aiNaive.totalCycleHours,
    ),
    bridgedVsNaiveCycleGainPct: computeCycleGainPct(
      aiNaive.totalCycleHours,
      aiBridged.totalCycleHours,
    ),
  };
}
