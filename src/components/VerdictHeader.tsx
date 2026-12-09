import { AlertOctagon, AlertTriangle, CheckCircle2, Gauge } from 'lucide-react';
import { normalizeDisplayZero, safeNonNeg } from '../engine/math.ts';
import type { ReadinessReport, StateQueueMetrics } from '../types/readiness.ts';
import { sanitizePlainText } from '../utils/sanitize.ts';

interface VerdictHeaderProps {
  report: ReadinessReport;
}

const VERDICT_META: Record<
  ReadinessReport['overallVerdict'],
  {
    label: string;
    description: string;
    badgeClass: string;
    borderClass: string;
  }
> = {
  APPROVED_FOR_CAPITAL: {
    label: 'APPROVED_FOR_CAPITAL',
    description: 'All 6 sequential gates pass with stabilized downstream review and positive net economics.',
    badgeClass: 'border-kortex-pass/40 bg-kortex-pass/15 text-kortex-pass',
    borderClass: 'border-kortex-pass/30',
  },
  CONDITIONAL_PILOT: {
    label: 'CONDITIONAL_PILOT',
    description: 'Zero hard disqualifiers, but active operational warnings require gated mitigation.',
    badgeClass: 'border-kortex-warn/40 bg-kortex-warn/15 text-kortex-warn',
    borderClass: 'border-kortex-warn/30',
  },
  CAPITAL_HOLD: {
    label: 'CAPITAL_HOLD',
    description: 'Sequential circuit breaker tripped. Resolve disqualifying bottleneck before capital release.',
    badgeClass: 'border-kortex-fail/40 bg-kortex-fail/15 text-kortex-fail',
    borderClass: 'border-kortex-fail/40',
  },
};

function VerdictIcon({ verdict }: { verdict: ReadinessReport['overallVerdict'] }) {
  if (verdict === 'APPROVED_FOR_CAPITAL') {
    return <CheckCircle2 className="h-5 w-5 text-kortex-pass shrink-0" aria-hidden="true" />;
  }
  if (verdict === 'CONDITIONAL_PILOT') {
    return <AlertTriangle className="h-5 w-5 text-kortex-warn shrink-0" aria-hidden="true" />;
  }
  return <AlertOctagon className="h-5 w-5 text-kortex-fail shrink-0" aria-hidden="true" />;
}

function formatUtilization(rho: number): string {
  if (!Number.isFinite(rho)) {
    return '∞';
  }
  return rho.toFixed(3);
}

function formatHours(hours: number, decimals: number): string {
  if (!Number.isFinite(hours)) {
    return '∞';
  }
  return `${safeNonNeg(hours).toFixed(decimals)}h`;
}

function formatCycleGainBadge(gainPct: number, gainLabel: string): string {
  if (!Number.isFinite(gainPct) || Math.abs(gainPct) < 0.5) {
    return `0% ${gainLabel}`;
  }
  if (gainPct > 0) {
    return `-${gainPct.toFixed(0)}% ${gainLabel}`;
  }
  return `+${Math.abs(gainPct).toFixed(0)}% ${gainLabel}`;
}

function utilizationTone(metrics: StateQueueMetrics): string {
  if (metrics.isUnstable) {
    return 'text-kortex-fail';
  }
  if (metrics.utilization >= 0.8) {
    return 'text-kortex-warn';
  }
  return 'text-kortex-pass';
}

/**
 * Displays the overall capital verdict, passed gate counter, halt callout, and 3-state queuing summary.
 */
export function VerdictHeader({ report }: VerdictHeaderProps) {
  const meta = VERDICT_META[report.overallVerdict];
  const failedGate = report.firstFailedGate
    ? report.gates.find((gate) => gate.id === report.firstFailedGate)
    : undefined;

  const netValueNormalized = normalizeDisplayZero(
    report.risk.weeklyNetEconomicValue,
    0,
  );
  const netValueFinite = Number.isFinite(report.risk.weeklyNetEconomicValue);

  const states: Array<{
    title: string;
    subtitle: string;
    metrics: StateQueueMetrics;
    gainPct?: number;
    gainLabel?: string;
  }> = [
    {
      title: 'Baseline',
      subtitle: 'Current manual workflow',
      metrics: report.baseline,
    },
    {
      title: 'AI-Naive',
      subtitle: 'Drafting speed only (batch + cross-check intact)',
      metrics: report.aiNaive,
      gainPct: report.naiveVsBaselineCycleGainPct,
      gainLabel: 'vs Baseline',
    },
    {
      title: 'AI-Bridged',
      subtitle: 'Provenance + rolling review + safe routing',
      metrics: report.aiBridged,
      gainPct: report.bridgedVsNaiveCycleGainPct,
      gainLabel: 'vs AI-Naive',
    },
  ];

  return (
    <section
      aria-label="Executive Readiness Verdict"
      className={`rounded-xl border bg-kortex-surface p-4 sm:p-5 space-y-4 ${meta.borderClass}`}
    >
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div className="min-w-0 space-y-1.5">
          <div className="flex flex-wrap items-center gap-2">
            <span
              data-testid="overall-verdict-badge"
              className={`inline-flex items-center gap-1.5 rounded-full border px-3 py-1 text-xs font-bold tracking-wide ${meta.badgeClass}`}
            >
              <VerdictIcon verdict={report.overallVerdict} />
              <span>{meta.label}</span>
            </span>

            <span
              data-testid="passed-gate-counter"
              className="inline-flex items-center gap-1.5 rounded-full border border-kortex-border bg-kortex-bg px-3 py-1 text-xs font-semibold text-slate-200"
            >
              <Gauge className="h-3.5 w-3.5 text-kortex-accent shrink-0" aria-hidden="true" />
              <span>{report.passedGateCount} / 6 Gates Passed</span>
            </span>
          </div>
          <p className="text-xs sm:text-sm text-slate-300 break-words">
            {meta.description}
          </p>
        </div>

        <div className="grid grid-cols-2 sm:flex sm:items-center gap-2 sm:gap-4 shrink-0 rounded-lg border border-kortex-border bg-kortex-bg/70 px-3 py-2 text-xs">
          <div className="min-w-0">
            <div className="text-[11px] text-slate-400">Net Weekly Value</div>
            <div
              className={`font-semibold tabular-nums ${
                netValueNormalized > 0 ? 'text-kortex-pass' : 'text-kortex-fail'
              }`}
            >
              {netValueFinite
                ? `${netValueNormalized < 0 ? '-' : '+'}$${Math.abs(
                    netValueNormalized,
                  ).toLocaleString(undefined, {
                    maximumFractionDigits: 0,
                  })}/wk`
                : 'Overflow'}
            </div>
          </div>
          <div className="min-w-0 sm:border-l sm:border-kortex-border sm:pl-4">
            <div className="text-[11px] text-slate-400">Max FP Ceiling</div>
            <div className="font-semibold text-slate-100 tabular-nums">
              {(report.risk.maxTolerableFpRate * 100).toFixed(2)}%
            </div>
          </div>
        </div>
      </div>

      {failedGate ? (
        <div
          role="alert"
          data-testid="first-failed-gate-callout"
          className="rounded-lg border border-kortex-fail/40 bg-kortex-fail/10 p-3 text-xs space-y-1"
        >
          <div className="font-semibold text-kortex-fail break-words">
            Halted at {failedGate.id} — {failedGate.name}
          </div>
          <p className="text-red-100 break-words">
            {sanitizePlainText(
              failedGate.disqualifierReason ?? failedGate.headline,
              500,
            )}
          </p>
        </div>
      ) : null}

      <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
        {states.map(({ title, subtitle, metrics, gainPct, gainLabel }) => (
          <div
            key={metrics.label}
            data-testid={`queue-summary-${metrics.label}`}
            className={`min-w-0 rounded-lg border p-3.5 space-y-2 ${
              metrics.label === 'AI_BRIDGED'
                ? 'border-kortex-accent/40 bg-kortex-bg'
                : 'border-kortex-border bg-kortex-bg/70'
            }`}
          >
            <div className="flex items-start justify-between gap-2">
              <div className="min-w-0">
                <h2 className="text-sm font-semibold text-white">{title}</h2>
                <p className="text-[11px] text-slate-400 break-words">{subtitle}</p>
              </div>
              {gainPct !== undefined && gainLabel ? (
                <span className="shrink-0 rounded bg-slate-800 px-1.5 py-0.5 text-[10px] font-medium text-slate-200 tabular-nums">
                  {formatCycleGainBadge(gainPct, gainLabel)}
                </span>
              ) : null}
            </div>

            <div className="grid grid-cols-2 gap-2 pt-1 border-t border-kortex-border/70">
              <div className="min-w-0">
                <div className="text-[11px] text-slate-400">Utilization (ρ)</div>
                <div className={`text-base font-bold tabular-nums ${utilizationTone(metrics)}`}>
                  {formatUtilization(metrics.utilization)}
                </div>
              </div>
              <div className="min-w-0">
                <div className="text-[11px] text-slate-400">Cycle Time</div>
                {metrics.isUnstable ? (
                  <div className="space-y-0.5">
                    <div className="text-xs font-bold text-kortex-fail break-words">
                      UNBOUNDED (ρ ≥ 1.0)
                    </div>
                    <div className="text-[11px] font-medium text-red-300 tabular-nums">
                      +{safeNonNeg(metrics.weeklyBacklogDelta).toFixed(1)} items/wk backlog
                    </div>
                  </div>
                ) : (
                  <div className="text-base font-bold text-white tabular-nums">
                    {formatHours(metrics.totalCycleHours, 1)}
                  </div>
                )}
              </div>
            </div>

            {!metrics.isUnstable ? (
              <div className="flex flex-wrap gap-x-3 gap-y-0.5 text-[11px] text-slate-400 tabular-nums">
                <span>Prep {formatHours(metrics.prepHours, 2)}</span>
                <span>Batch {formatHours(metrics.batchWaitHours, 1)}</span>
                <span>Queue {formatHours(metrics.queueWaitHours, 1)}</span>
                <span>Verify {formatHours(metrics.effectiveReviewHours, 2)}</span>
              </div>
            ) : null}
          </div>
        ))}
      </div>
    </section>
  );
}
