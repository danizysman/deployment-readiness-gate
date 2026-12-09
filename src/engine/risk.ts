import { safeClampUnit, safeNonNeg } from './math.ts';
import type {
  AsymmetricRiskMetrics,
  StateQueueMetrics,
  WorkflowInput,
} from '../types/readiness.ts';

const WEEKS_PER_MONTH = 4.333;
const UNPLANNED_REALIZATION_CAP = 0.15;
const FP_TOLERANCE_EPSILON = 1e-12;

/**
 * Computes unit verification cost, false-positive break-even ceiling, and realization-adjusted net weekly value.
 */
export function computeAsymmetricRisk(
  input: WorkflowInput,
  baseline: StateQueueMetrics,
  aiBridged: StateQueueMetrics,
): AsymmetricRiskMetrics {
  const reviewerHourlyCost = safeNonNeg(input.reviewerHourlyCost);
  const downstreamErrorCost = safeNonNeg(input.downstreamErrorCost);
  const autoRouteShare = safeClampUnit(input.autoRouteShare);
  const observedFalsePositiveRate = safeClampUnit(input.observedFalsePositiveRate);
  const arrivalRate = safeNonNeg(input.arrivalRatePerWeek);

  const baselinePrepHours = safeNonNeg(baseline.prepHours);
  const baselineVerifyHours = safeNonNeg(baseline.effectiveReviewHours);
  const bridgedPrepHours = safeNonNeg(aiBridged.prepHours);
  const bridgedVerifyHours = safeNonNeg(aiBridged.effectiveReviewHours);

  const unitReviewCost = bridgedVerifyHours * reviewerHourlyCost;

  const maxTolerableFpRate =
    downstreamErrorCost <= 0
      ? 1
      : Math.min(1, unitReviewCost / downstreamErrorCost);
  const minRequiredPrecision = 1 - maxTolerableFpRate;

  const isAutoRouteEconomicallySafe =
    autoRouteShare === 0 ||
    observedFalsePositiveRate <= maxTolerableFpRate + FP_TOLERANCE_EPSILON;

  const baselineUnitHours = baselinePrepHours + baselineVerifyHours;
  const bridgedUnitHours =
    bridgedPrepHours + (1 - autoRouteShare) * bridgedVerifyHours;

  const weeklyReviewLaborCost =
    arrivalRate * bridgedPrepHours * reviewerHourlyCost +
    arrivalRate * (1 - autoRouteShare) * unitReviewCost;

  const rawGrossSavings =
    arrivalRate * (baselineUnitHours - bridgedUnitHours) * reviewerHourlyCost;
  const weeklyGrossSavings = Number.isFinite(rawGrossSavings)
    ? Math.max(0, rawGrossSavings)
    : rawGrossSavings > 0
      ? Number.MAX_VALUE
      : 0;

  const rawRealizationRate = safeClampUnit(input.capacityRealizationRate);
  const effectiveRealizationRate = input.hasDemandAbsorptionPlan
    ? rawRealizationRate
    : Math.min(rawRealizationRate, UNPLANNED_REALIZATION_CAP);

  const weeklyRealizedSavings =
    effectiveRealizationRate === 0
      ? 0
      : effectiveRealizationRate * weeklyGrossSavings;

  const weeklyExpectedErrorCost =
    arrivalRate *
    autoRouteShare *
    observedFalsePositiveRate *
    downstreamErrorCost;

  const monthlyOpsCost = safeNonNeg(input.monthlyInfraAndTokenCost);
  const annualModelChurnPct = safeNonNeg(input.annualModelChurnPct);
  const weeklySmeCost =
    safeNonNeg(input.weeklySmeEvalHours) * safeNonNeg(input.smeHourlyCost);

  const weeklyOverheadCost =
    (monthlyOpsCost * (1 + annualModelChurnPct)) / WEEKS_PER_MONTH +
    weeklySmeCost;

  const rawNetValue =
    weeklyRealizedSavings - weeklyExpectedErrorCost - weeklyOverheadCost;
  const weeklyNetEconomicValue = Number.isFinite(rawNetValue)
    ? rawNetValue
    : Number.isFinite(weeklyRealizedSavings)
      ? -Number.MAX_VALUE
      : 0;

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
