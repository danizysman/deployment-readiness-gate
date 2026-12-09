/**
 * Returns value if finite and positive, otherwise 0. Prevents NaN/Infinity propagation.
 */
export function safeNonNeg(value: number): number {
  return Number.isFinite(value) && value > 0 ? value : 0;
}

/**
 * Clamps a numeric fraction into [0, 1], returning 0 for non-finite inputs.
 */
export function safeClampUnit(value: number): number {
  if (!Number.isFinite(value)) {
    return 0;
  }
  return Math.min(1, Math.max(0, value));
}

/**
 * Clamps and rounds an integer into [min, max], returning min for non-finite inputs.
 */
export function safeClampInt(value: number, min: number, max: number): number {
  if (!Number.isFinite(value)) {
    return min;
  }
  return Math.min(max, Math.max(min, Math.round(value)));
}

/**
 * Normalizes values that round to zero at the target decimal precision to +0, preventing "-$0" or "$-0".
 */
export function normalizeDisplayZero(value: number, decimals = 0): number {
  if (!Number.isFinite(value)) {
    return 0;
  }
  const threshold = 0.5 * Math.pow(10, -decimals);
  return Math.abs(value) < threshold ? 0 : value;
}
