import {
  compressToEncodedURIComponent,
  decompressFromEncodedURIComponent,
} from 'lz-string';
import { z } from 'zod';
import {
  DEFAULT_PRESET_ID,
  WORKFLOW_PRESETS,
  getPresetById,
} from '../data/presets.ts';
import type { WorkflowInput } from '../types/readiness.ts';
import { stripControlChars } from './sanitize.ts';

const HASH_PREFIX = '#s=';
const MAX_COMPRESSED_HASH_LENGTH = 4_096;
const MAX_DECOMPRESSED_JSON_LENGTH = 8_192;

const safeWorkflowText = z.string().max(120).transform(stripControlChars);

const finiteNumber = (min: number, max: number) =>
  z.number().finite().min(min).max(max);

const finiteInt = (min: number, max: number) =>
  z.number().finite().int().min(min).max(max);

export const WorkflowInputSchema = z
  .object({
    title: safeWorkflowText,
    presetId: z.string().refine(
      (id) => WORKFLOW_PRESETS.some((preset) => preset.id === id),
      { message: 'Unknown workflow presetId' },
    ),

    // Gate 1: Target Outcome
    targetMetricName: safeWorkflowText,
    baselineMetricValue: safeWorkflowText,
    targetMetricValue: safeWorkflowText,
    hasExecutiveOwner: z.boolean(),
    executiveOwnerRole: safeWorkflowText,
    metricIsEnterpriseKpi: z.boolean(),

    // Gate 2: Workflow Dependencies & Queuing Physics
    arrivalRatePerWeek: finiteNumber(0, 100_000),
    workHoursPerWeek: z.number().finite().gt(0).max(168),
    reviewerCount: finiteInt(0, 1_000),
    reviewHoursPerReviewerWeek: finiteNumber(0, 168),
    arrivalScv: finiteNumber(0, 100),
    serviceScv: finiteNumber(0, 100),

    baselinePrepHours: finiteNumber(0, 1_000),
    aiPrepHours: finiteNumber(0, 1_000),
    baseReviewHours: finiteNumber(0, 1_000),
    crossCheckHours: finiteNumber(0, 1_000),
    provenanceCoverage: finiteNumber(0, 1),
    batchSize: finiteInt(1, 10_000),

    // Gate 3: Pre-Build Security & Governance
    hasLeastPrivilegeAccess: z.boolean(),
    hasVersionBoundAuditTrail: z.boolean(),
    hasShadowAiControls: z.boolean(),

    // Gate 4: Value Capture & Asymmetric Error Economics
    autoRouteShare: finiteNumber(0, 1),
    observedFalsePositiveRate: finiteNumber(0, 1),
    downstreamErrorCost: finiteNumber(0, 100_000_000),
    reviewerHourlyCost: finiteNumber(0, 10_000),
    valuePerCompletedItem: finiteNumber(0, 10_000_000),
    capacityRealizationRate: finiteNumber(0, 1),
    hasDemandAbsorptionPlan: z.boolean(),

    // Gate 5: Resource Allocation & Multi-Team TCO
    monthlyInfraAndTokenCost: finiteNumber(0, 100_000_000),
    weeklySmeEvalHours: finiteNumber(0, 1_000),
    smeHourlyCost: finiteNumber(0, 10_000),
    annualModelChurnPct: finiteNumber(0, 10),
    targetTeamCount: finiteInt(1, 100),
    usesSharedSkillFoundation: z.boolean(),

    // Gate 6: Investment Gates & Obsolescence Milestone
    pilotWeeks: finiteInt(1, 104),
    hasQuantitativeKillCriteria: z.boolean(),
    internalOwnershipTransferWeeks: finiteInt(1, 104),

    // Tech x Governance x Organization Triad
    triadTechScore: finiteInt(0, 6),
    triadGovScore: finiteInt(0, 6),
    triadOrgScore: finiteInt(0, 6),
  })
  .strict();

// Compile-time check ensuring schema output matches WorkflowInput exactly.
type SchemaWorkflowInput = z.infer<typeof WorkflowInputSchema>;
const assertExactSchemaMatch: SchemaWorkflowInput extends WorkflowInput
  ? WorkflowInput extends SchemaWorkflowInput
    ? true
    : never
  : never = true;
void assertExactSchemaMatch;

/**
 * Returns a fresh clone of the requested preset or falls back to DEFAULT_PRESET_ID.
 */
export function clonePresetInput(presetId: string): WorkflowInput {
  const preset =
    getPresetById(presetId) ??
    getPresetById(DEFAULT_PRESET_ID) ??
    WORKFLOW_PRESETS[0];
  if (!preset) {
    throw new Error('No workflow presets configured.');
  }
  return { ...preset.input };
}

/**
 * Validates and compresses a WorkflowInput into a `#s=<payload>` URL hash fragment.
 */
export function encodeWorkflowToHash(input: WorkflowInput): string {
  const validated = WorkflowInputSchema.parse(input);
  const compressed = compressToEncodedURIComponent(JSON.stringify(validated));
  return `${HASH_PREFIX}${compressed}`;
}

/**
 * Builds a complete shareable URL preserving origin/path/query while replacing the hash.
 */
export function buildShareUrl(input: WorkflowInput, currentUrl: string): string {
  const baseWithoutHash = currentUrl.split('#')[0] ?? currentUrl;
  return `${baseWithoutHash}${encodeWorkflowToHash(input)}`;
}

/**
 * Attempts to decode and validate a `#s=...` hash fragment.
 * Returns null if missing, malformed, corrupted, or failing zod bounds.
 */
export function parseWorkflowFromHash(hash: string): WorkflowInput | null {
  if (!hash) {
    return null;
  }

  const normalized = hash.startsWith('#') ? hash : `#${hash}`;
  if (!normalized.startsWith(HASH_PREFIX)) {
    return null;
  }

  const payload = normalized.slice(HASH_PREFIX.length).trim();
  if (!payload || payload.length > MAX_COMPRESSED_HASH_LENGTH) {
    return null;
  }

  try {
    const decompressed = decompressFromEncodedURIComponent(payload);
    if (!decompressed || decompressed.length > MAX_DECOMPRESSED_JSON_LENGTH) {
      return null;
    }

    const parsedJson: unknown = JSON.parse(decompressed);
    const result = WorkflowInputSchema.safeParse(parsedJson);
    return result.success ? result.data : null;
  } catch {
    return null;
  }
}

/**
 * Hydrates WorkflowInput from the URL hash, falling back cleanly to DEFAULT_PRESET_ID on any failure.
 */
export function hydrateWorkflowFromHash(hash: string): WorkflowInput {
  return parseWorkflowFromHash(hash) ?? clonePresetInput(DEFAULT_PRESET_ID);
}
