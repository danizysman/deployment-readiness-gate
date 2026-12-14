import { CheckCircle2, Sparkles, Undo2 } from 'lucide-react';
import { useMemo } from 'react';
import { trackEvent } from '../lib/analytics.ts';
import type { GateStatus, ReadinessReport, WorkflowInput } from '../types/readiness.ts';
import { buildRemediationPlan } from '../utils/remediationPlan.ts';
import { VERDICT_META, VerdictBadge } from './VerdictBadge.tsx';

interface RemediationCardProps {
  input: WorkflowInput;
  report: ReadinessReport;
  canUndo: boolean;
  onApplyFix: (patch: Partial<WorkflowInput>) => void;
  onUndoFix: () => void;
}

const SEVERITY_BADGE_CLASS: Record<Exclude<GateStatus, 'PASS'>, string> = {
  WARN: 'border-status-risk-ink/25 bg-status-risk-bg text-status-risk-ink',
  DISQUALIFIED:
    'border-status-blocked-ink/25 bg-status-blocked-bg text-status-blocked-ink',
};

/**
 * Deterministic remediation card presenting 1-3 ranked fixes with concrete
 * before -> after lever changes, a live verdict badge, "Test This Fix Live", and Undo/Restore.
 */
export function RemediationCard({
  input,
  report,
  canUndo,
  onApplyFix,
  onUndoFix,
}: RemediationCardProps) {
  const plan = useMemo(() => buildRemediationPlan(input, report), [input, report]);

  return (
    <section
      aria-label="Ranked Remediation Plan"
      data-testid="remediation-card"
      className="print-surface rounded-xl border border-border bg-surface p-4 sm:p-6 space-y-4"
    >
      <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
        <div className="min-w-0 space-y-1">
          <h2 className="font-serif text-lg sm:text-xl leading-snug text-ink">
            {plan.kind === 'remediation'
              ? 'Ranked fixes to get this system production-ready:'
              : 'All 6 gates clear. Production headroom checklist:'}
          </h2>
        </div>

        <div className="flex items-center gap-2 shrink-0">
          <VerdictBadge
            verdict={report.overallVerdict}
            testId="remediation-live-verdict-badge"
          />
          <span
            data-testid="remediation-gate-count"
            className="font-mono text-xs font-medium text-ink-muted tabular-nums"
          >
            {report.passedGateCount} / 6 gates
          </span>
        </div>
      </div>

      {canUndo ? (
        <div
          role="status"
          data-testid="fix-applied-banner"
          className="no-print rounded-xl border border-status-ready-ink/25 bg-status-ready-bg/65 p-3.5 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3"
        >
          <div className="min-w-0 flex items-start sm:items-center gap-2 text-xs text-status-ready-ink">
            <CheckCircle2 className="h-4 w-4 shrink-0 mt-0.5 sm:mt-0" aria-hidden="true" />
            <span className="font-medium leading-relaxed break-words">
              {report.overallVerdict === 'APPROVED_FOR_CAPITAL'
                ? 'Applied recommended changes: live verdict flipped to READY (6 / 6 gates cleared).'
                : `Applied recommended changes: live verdict updated to ${VERDICT_META[report.overallVerdict].label} (${report.passedGateCount} / 6 gates cleared).`}
            </span>
          </div>
          <button
            type="button"
            data-testid="undo-fix-btn"
            onClick={onUndoFix}
            className="inline-flex min-h-11 w-full sm:w-auto shrink-0 items-center justify-center gap-1.5 rounded-lg border border-border bg-surface px-3.5 py-2 text-xs font-semibold text-ink hover:border-terracotta-hover transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-terracotta cursor-pointer"
          >
            <Undo2 className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
            <span>Undo / Restore Previous</span>
          </button>
        </div>
      ) : null}

      <p className="text-xs sm:text-sm text-ink-muted leading-relaxed break-words">
        {plan.headline}
      </p>

      {plan.kind === 'remediation' ? (
        <>
          <ol data-testid="remediation-steps-list" className="space-y-3">
            {plan.steps.map((step) => (
              <li
                key={`${step.rank}-${step.gateId}`}
                data-testid={`remediation-step-${step.rank}`}
                className="rounded-xl border border-border bg-canvas/70 p-3.5 sm:p-4 space-y-2"
              >
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="min-w-0 flex items-center gap-2">
                    <span className="inline-flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-terracotta-hover font-mono text-xs font-bold text-surface">
                      {step.rank}
                    </span>
                    <h3 className="font-serif text-sm sm:text-base text-ink break-words">
                      {step.title}
                    </h3>
                  </div>

                  <div className="flex items-center gap-1.5 shrink-0">
                    <span className="rounded border border-border bg-surface px-1.5 py-0.5 font-mono text-[10px] font-semibold text-ink-muted">
                      {step.gateId.slice(0, 2)}
                    </span>
                    <span
                      className={`rounded border px-1.5 py-0.5 font-mono text-[10px] font-bold tracking-wide ${SEVERITY_BADGE_CLASS[step.severity]}`}
                    >
                      {step.severity}
                    </span>
                  </div>
                </div>

                <p className="text-xs leading-relaxed text-ink-muted break-words">
                  {step.action}
                </p>

                <div className="rounded-lg border border-border bg-surface px-3 py-2 space-y-1">
                  <div className="font-mono text-[11px] font-semibold text-terracotta-hover break-words">
                    {step.leverChange}
                  </div>
                  <div className="text-[11px] text-ink-muted break-words">
                    <span className="font-semibold text-ink">Expected impact:</span>{' '}
                    {step.expectedImpact}
                  </div>
                </div>
              </li>
            ))}
          </ol>

          <div className="no-print flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3 pt-1">
            <div className="text-xs text-ink-muted">
              Projected outcome:{' '}
              <span className="font-mono font-semibold text-ink">
                {VERDICT_META[plan.projectedVerdict].label} ({plan.projectedPassedGateCount} / 6 gates)
              </span>
            </div>

            <button
              type="button"
              data-testid="test-fix-live-btn"
              onClick={() => {
                trackEvent('remediation_applied', {
                  preset_id: input.presetId,
                  gate_id: plan.steps[0].gateId,
                });
                onApplyFix(plan.combinedPatch);
              }}
              className="inline-flex min-h-11 w-full sm:w-auto items-center justify-center gap-2 rounded-lg bg-terracotta-hover px-4 py-2.5 text-xs sm:text-sm font-semibold text-surface hover:bg-ink transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-terracotta cursor-pointer"
            >
              <Sparkles className="h-4 w-4 shrink-0" aria-hidden="true" />
              <span>Test This Fix Live</span>
            </button>
          </div>
        </>
      ) : (
        <ul
          data-testid="headroom-checklist"
          className="grid grid-cols-1 gap-2.5"
        >
          {plan.checklist.map((item) => (
            <li
              key={item.label}
              className="rounded-xl border border-status-ready-ink/20 bg-status-ready-bg/40 p-3.5 space-y-1"
            >
              <div className="flex flex-wrap items-center justify-between gap-2">
                <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-ink">
                  <CheckCircle2
                    className="h-3.5 w-3.5 shrink-0 text-status-ready-ink"
                    aria-hidden="true"
                  />
                  <span>{item.label}</span>
                </span>
                <span className="font-mono text-[11px] font-semibold text-status-ready-ink tabular-nums">
                  {item.metric}
                </span>
              </div>
              <p className="text-xs text-ink-muted leading-relaxed break-words">
                {item.statusNote}
              </p>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}
