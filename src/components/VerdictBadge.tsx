import { AlertOctagon, AlertTriangle, CheckCircle2 } from 'lucide-react';
import type { ReadinessReport } from '../types/readiness.ts';

export const VERDICT_META: Record<
  ReadinessReport['overallVerdict'],
  {
    label: string;
    description: string;
    badgeClass: string;
    surfaceClass: string;
  }
> = {
  APPROVED_FOR_CAPITAL: {
    label: 'READY',
    description:
      'All 6 sequential gates pass with stabilized downstream review and positive net economics.',
    badgeClass:
      'border-status-ready-ink/25 bg-status-ready-bg text-status-ready-ink',
    surfaceClass: 'border-status-ready-ink/25 bg-status-ready-bg/45 text-ink',
  },
  CONDITIONAL_PILOT: {
    label: 'AT RISK',
    description:
      'Zero hard disqualifiers, but active operational warnings require gated mitigation.',
    badgeClass:
      'border-status-risk-ink/25 bg-status-risk-bg text-status-risk-ink',
    surfaceClass: 'border-status-risk-ink/30 bg-status-risk-bg/55 text-ink',
  },
  CAPITAL_HOLD: {
    label: 'BLOCKED',
    description:
      'Sequential circuit breaker tripped. Resolve disqualifying bottleneck before capital release.',
    badgeClass:
      'border-status-blocked-ink/25 bg-status-blocked-bg text-status-blocked-ink',
    surfaceClass: 'border-status-blocked-ink/30 bg-status-blocked-bg/55 text-ink',
  },
};

function VerdictIcon({ verdict }: { verdict: ReadinessReport['overallVerdict'] }) {
  if (verdict === 'APPROVED_FOR_CAPITAL') {
    return <CheckCircle2 className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />;
  }
  if (verdict === 'CONDITIONAL_PILOT') {
    return <AlertTriangle className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />;
  }
  return <AlertOctagon className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />;
}

interface VerdictBadgeProps {
  verdict: ReadinessReport['overallVerdict'];
  testId?: string;
}

/**
 * Displays the READY, AT RISK, or BLOCKED executive verdict pill.
 */
export function VerdictBadge({
  verdict,
  testId = 'overall-verdict-badge',
}: VerdictBadgeProps) {
  const meta = VERDICT_META[verdict];

  return (
    <span
      data-testid={testId}
      title={meta.description}
      className={`inline-flex items-center gap-1.5 rounded-full border px-3 py-1 font-mono text-xs font-bold tracking-wide whitespace-nowrap shrink-0 ${meta.badgeClass}`}
    >
      <VerdictIcon verdict={verdict} />
      <span>{meta.label}</span>
    </span>
  );
}
