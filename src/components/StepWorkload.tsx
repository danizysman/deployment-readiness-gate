import { ArrowRight, SlidersHorizontal } from 'lucide-react';
import { safeClampInt, safeNonNeg } from '../engine/math.ts';
import { trackEvent } from '../lib/analytics.ts';
import type { ReadinessReport, WorkflowInput } from '../types/readiness.ts';
import { SliderControl } from './SliderControl.tsx';

interface StepWorkloadProps {
  input: WorkflowInput;
  report: ReadinessReport;
  onChange: (patch: Partial<WorkflowInput>) => void;
  onOpenAssumptions: () => void;
  onNextStep: () => void;
}

/**
 * Step 2: Chaperone context and 2 primary workload sliders with exact gate impact tags,
 * secondary modal trigger for architecture & physics, and primary CTA to run diagnosis.
 */
export function StepWorkload({
  input,
  report,
  onChange,
  onOpenAssumptions,
  onNextStep,
}: StepWorkloadProps) {
  const arrivalRate = safeClampInt(input.arrivalRatePerWeek, 1, 1000);
  const reviewerCount = safeClampInt(input.reviewerCount, 0, 25);

  return (
    <section
      aria-label="Step 2: Set Your Workload"
      data-testid="step-workload"
      className="space-y-5"
    >
      <div className="rounded-xl border border-border bg-surface p-4 sm:p-6 space-y-2">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <p className="font-mono text-xs font-semibold uppercase tracking-wider text-terracotta-hover">
            STEP 2 OF 5 · SET YOUR WORKLOAD
          </p>
          <span className="rounded-full border border-border bg-canvas px-2.5 py-0.5 font-mono text-[11px] font-medium text-ink-muted">
            Scenario: {input.title}
          </span>
        </div>
        <h1 className="font-serif text-2xl sm:text-3xl leading-tight text-ink">
          Calibrate weekly traffic and review capacity
        </h1>
        <p
          data-testid="chaperone-step-2"
          className="text-sm leading-relaxed text-ink-muted max-w-3xl"
        >
          AI drafting speeds up first passes, yet every output still hits human verification. When
          weekly arrivals approach or exceed pooled reviewer capacity, queue wait time climbs
          exponentially and turns paper savings into an operational backlog.
        </p>
      </div>

      <div className="rounded-xl border border-border bg-surface p-4 sm:p-6 space-y-5">
        <div className="space-y-3" data-testid="primary-workload-levers">
          <SliderControl
            id="ctrl-arrival-rate"
            conversationalLabel="How many requests or cases hit the AI each week?"
            label="Arrival Rate (items/wk)"
            gateImpactTag="Impacts G2 Queuing, G4 Value & G5 TCO"
            value={arrivalRate}
            min={1}
            max={1000}
            step={1}
            displayValue={`${arrivalRate}/wk`}
            benchmark="Sakasegawa G/G/c: queue wait explodes nonlinearly above 0.80 utilization. Faros AI (2025) measured +98% PRs merged alongside +91% review time (+441% enterprise review lag)."
            onChange={(val) => onChange({ arrivalRatePerWeek: Math.round(val) })}
          />

          <SliderControl
            id="ctrl-reviewer-count"
            conversationalLabel="How many people can verify flagged or uncertain outputs?"
            label="Reviewer Count (c)"
            gateImpactTag="Impacts G2 Queuing"
            value={reviewerCount}
            min={0}
            max={25}
            step={1}
            displayValue={`${reviewerCount}`}
            helperText={`Pooled review capacity: ${safeNonNeg(report.aiBridged.pooledCapacityHoursWeek).toFixed(0)}h/wk`}
            onChange={(val) => onChange({ reviewerCount: Math.round(val) })}
          />
        </div>

        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3 border-t border-border pt-4">
          <button
            type="button"
            data-testid="open-assumptions-modal-btn"
            onClick={onOpenAssumptions}
            className="inline-flex min-h-11 w-full sm:w-auto items-center justify-center gap-2 rounded-lg border border-border bg-canvas px-4 py-2.5 text-xs sm:text-sm font-medium text-ink hover:border-terracotta-hover transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-terracotta cursor-pointer"
          >
            <SlidersHorizontal className="h-4 w-4 shrink-0" aria-hidden="true" />
            <span>Fine-Tune Architecture &amp; Physics</span>
          </button>

          <button
            type="button"
            data-testid="run-diagnosis-btn"
            onClick={() => {
              trackEvent('diagnosis_viewed', {
                preset_id: input.presetId,
                passing_gates: report.passedGateCount,
              });
              onNextStep();
            }}
            className="inline-flex min-h-11 w-full sm:w-auto items-center justify-center gap-2 rounded-lg bg-terracotta-hover px-5 py-2.5 text-xs sm:text-sm font-semibold text-surface hover:bg-ink transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-terracotta cursor-pointer"
          >
            <span>Run Production Diagnosis</span>
            <ArrowRight className="h-4 w-4 shrink-0" aria-hidden="true" />
          </button>
        </div>
      </div>
    </section>
  );
}
