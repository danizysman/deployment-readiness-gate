import type { StructuralTrap, WorkflowInput } from '../types/readiness.ts';

const ALIGNED_SCORE_THRESHOLD = 4;

export interface TriadEvaluation {
  triadTrap: StructuralTrap;
  triadDiagnosis: string;
}

/**
 * Classifies the Tech x Governance x Organization alignment into one of five structural outcomes.
 */
export function evaluateTriad(input: WorkflowInput): TriadEvaluation {
  const techAligned = input.triadTechScore >= ALIGNED_SCORE_THRESHOLD;
  const govAligned = input.triadGovScore >= ALIGNED_SCORE_THRESHOLD;
  const orgAligned = input.triadOrgScore >= ALIGNED_SCORE_THRESHOLD;

  if (techAligned && govAligned && orgAligned) {
    return {
      triadTrap: 'BRIDGED_DEPLOYMENT',
      triadDiagnosis:
        'Technology, Governance, and Organization are all aligned (>=4/6). End-to-end throughput, provenance verification, and internal ownership transfer are in place.',
    };
  }

  if (techAligned && govAligned && !orgAligned) {
    return {
      triadTrap: 'MANUAL_HANDOFF_BOTTLENECK',
      triadDiagnosis:
        'Technology and Governance are ready, but Organization lags (<4/6). AI generation speed stalls at unredesigned human review handoffs and rigid batch cadences.',
    };
  }

  if (techAligned && !govAligned && orgAligned) {
    return {
      triadTrap: 'ISOLATED_PILOT_TRAP',
      triadDiagnosis:
        'Technology and Organization are aligned, but Governance lags (<4/6). Missing audit trails, least-privilege controls, or error boundaries block production sign-off.',
    };
  }

  if (!techAligned && govAligned && orgAligned) {
    return {
      triadTrap: 'BUREAUCRATIC_STAGNATION',
      triadDiagnosis:
        'Governance and Organization are aligned, but Technology lags (<4/6). Heavy oversight wraps an under-instrumented workflow lacking provenance citations or reliable evals.',
    };
  }

  return {
    triadTrap: 'UNALIGNED_FOUNDATION',
    triadDiagnosis:
      'Two or more Triad pillars fall below the 4/6 readiness threshold. Establish shared evaluation infrastructure, governance controls, and workflow redesign before scaling capital.',
  };
}
