import { ArrowRight, SlidersHorizontal } from 'lucide-react';
import type { ReadinessReport, WorkflowInput } from '../types/readiness.ts';
import { RemediationCard } from './RemediationCard.tsx';

interface StepRemediationProps {
  input: WorkflowInput;
  report: ReadinessReport;
  canUndo: boolean;
  onApplyFix: (patch: Partial<WorkflowInput>) => void;
  onUndoFix: () => void;
  onOpenSandbox: () => void;
  onNextStep: () => void;
}

/**
 * Step 4: Chaperone intro, live RemediationCard with Test This Fix Live + Undo,
 * sandbox modal trigger, and CTA to advance to Step 5 Export.
 */
export function StepRemediation({
  input,
  report,
  canUndo,
  onApplyFix,
  onUndoFix,
  onOpenSandbox,
  onNextStep,
}: StepRemediationProps) {
  return (
    <section
      aria-label="Step 4: Fix and Tweak Live"
      data-testid="step-remediation"
      className="space-y-5"
    >
      <div className="rounded-xl border border-border bg-surface p-4 sm:p-6 space-y-2">
        <p className="font-mono text-xs font-semibold uppercase tracking-wider text-terracotta-hover">
          STEP 4 OF 5 · FIX &amp; TWEAK LIVE
        </p>
        <h1 className="font-serif text-2xl sm:text-3xl leading-tight text-ink">
          Test targeted changes before you commit budget
        </h1>
        <p
          data-testid="chaperone-step-4"
          className="text-sm leading-relaxed text-ink-muted max-w-3xl"
        >
          Small operational shifts, such as moving from monolithic batch handoffs to rolling
          reviews or adding inline citations, often flip blocked gates to green. Apply the ranked
          remediation plan below to watch your live verdict update, or open the sandbox to tune
          individual levers yourself.
        </p>
      </div>

      <RemediationCard
        input={input}
        report={report}
        canUndo={canUndo}
        onApplyFix={onApplyFix}
        onUndoFix={onUndoFix}
      />

      <div className="rounded-xl border border-border bg-surface p-4 sm:p-5 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
        <button
          type="button"
          data-testid="open-sandbox-modal-btn"
          onClick={onOpenSandbox}
          className="inline-flex min-h-11 w-full sm:w-auto items-center justify-center gap-2 rounded-lg border border-border bg-canvas px-4 py-2.5 text-xs sm:text-sm font-medium text-ink hover:border-terracotta-hover transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-terracotta cursor-pointer"
        >
          <SlidersHorizontal className="h-4 w-4 shrink-0" aria-hidden="true" />
          <span>Tweak Levers in Sandbox</span>
        </button>

        <button
          type="button"
          data-testid="continue-to-export-btn"
          onClick={onNextStep}
          className="inline-flex min-h-11 w-full sm:w-auto items-center justify-center gap-2 rounded-lg bg-terracotta-hover px-5 py-2.5 text-xs sm:text-sm font-semibold text-surface hover:bg-ink transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-terracotta cursor-pointer"
        >
          <span>Continue to Export</span>
          <ArrowRight className="h-4 w-4 shrink-0" aria-hidden="true" />
        </button>
      </div>
    </section>
  );
}
