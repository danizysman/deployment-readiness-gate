import type {
  AsymmetricRiskMetrics,
  StateQueueMetrics,
  WorkflowInput,
} from '../types/readiness.ts';

const WEEKS_PER_MONTH = 4.333;
const UNPLANNED_REALIZATION_CAP = 0.15;

function clampUnit(value: number): number {
  return Math.min(1, Math.max(0, value));
}

/**
 * Computes unit verification cost, false-positive break-even ceiling, and realization-adjusted net weekly value.
 */
export function computeAsymmetricRisk(
  input: WorkflowInput,
  baseline: StateQueueMetrics,
  aiBridged: StateQueueMetrics,
): AsymmetricRiskMetrics {
  const reviewerHourlyCost = Math.max(0, input.reviewerHourlyCost);
  const downstreamErrorCost = Math.max(0, input.downstreamErrorCost);
  const autoRouteShare = clampUnit(input.autoRouteShare);
  const observedFalsePositiveRate = clampUnit(input.observedFalsePositiveRate);
  const arrivalRate = Math.max(0, input.arrivalRatePerWeek);

  const unitReviewCost = aiBridged.effectiveReviewHours * reviewerHourlyCost;

  const maxTolerableFpRate =
    downstreamErrorCost <= 0
      ? 1
      : Math.min(1, unitReviewCost / downstreamErrorCost);
  const minRequiredPrecision = 1 - maxTolerableFpRate;

  const isAutoRouteEconomicallySafe =
    autoRouteShare === 0 || observedFalsePositiveRate <= maxTolerableFpRate;

  const baselineLaborCost =
    arrivalRate *
    (baseline.prepHours + baseline.effectiveReviewHours) *
    reviewerHourlyCost;

  const weeklyReviewLaborCost =
    arrivalRate * aiBridged.prepHours * reviewerHourlyCost +
    arrivalRate * (1 - autoRouteShare) * unitReviewCost;

  const weeklyGrossSavings = Math.max(
    0,
    baselineLaborCost - weeklyReviewLaborCost,
  );

  const rawRealizationRate = clampUnit(input.capacityRealizationRate);
  const effectiveRealizationRate = input.hasDemandAbsorptionPlan
    ? rawRealizationRate
    : Math.min(rawRealizationRate, UNPLANNED_REALIZATION_CAP);

  const weeklyRealizedSavings = effectiveRealizationRate * weeklyGrossSavings;

  const weeklyExpectedErrorCost =
    arrivalRate *
    autoRouteShare *
    observedFalsePositiveRate *
    downstreamErrorCost;

  const monthlyOpsCost = Math.max(0, input.monthlyInfraAndTokenCost);
  const annualModelChurnPct = Math.max(0, input.annualModelChurnPct);
  const weeklySmeCost =
    Math.max(0, input.weeklySmeEvalHours) * Math.max(0, input.smeHourlyCost);

  const weeklyOverheadCost =
    (monthlyOpsCost * (1 + annualModelChurnPct)) / WEEKS_PER_MONTH +
    weeklySmeCost;

  const weeklyNetEconomicValue =
    weeklyRealizedSavings - weeklyExpectedErrorCost - weeklyOverheadCost;

  return {
    unitReviewCost,
    maxTolerableFpRate,
    minRequiredPrecision,
    isAutoRouteEconomicallySafe,
    weeklyReviewLaborCost,
    weeklyExpectedErrorCost,
    weeklyGrossSavings,
    weeklyRealizedSavings,
    weeklyOverheadCost,
    weeklyNetEconomicValue,
  };
}
