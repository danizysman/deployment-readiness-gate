import { ArrowRight } from 'lucide-react';
import { WORKFLOW_PRESETS } from '../data/presets.ts';
import { trackEvent } from '../lib/analytics.ts';

interface StepChooseScenarioProps {
  activePresetId: string;
  onSelectScenario: (presetId: string) => void;
  onNextStep: () => void;
}

/**
 * Step 1: Chaperone introduction, 4 selectable scenario cards (2x2 desktop, 1-col mobile),
 * and a primary CTA to advance to Step 2.
 */
export function StepChooseScenario({
  activePresetId,
  onSelectScenario,
  onNextStep,
}: StepChooseScenarioProps) {
  return (
    <section
      aria-label="Step 1: Choose a Scenario"
      data-testid="step-choose-scenario"
      className="space-y-5"
    >
      <div className="rounded-xl border border-border bg-surface p-4 sm:p-6 space-y-2">
        <p className="font-mono text-xs font-semibold uppercase tracking-wider text-terracotta-hover">
          STEP 1 OF 5 · CHOOSE A SCENARIO
        </p>
        <h2 className="font-serif text-2xl sm:text-3xl leading-tight text-ink">
          Start with a real AI workflow bottleneck
        </h2>
        <p
          data-testid="chaperone-step-1"
          className="text-sm leading-relaxed text-ink-muted max-w-3xl"
        >
          Entering thirty operational metrics from scratch is guesswork before you know what breaks.
          We pre-seeded four calibrated industry benchmarks with real queuing physics, governance
          rules, and cost traps so you can pick the closest match and stress-test it immediately.
        </p>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        {WORKFLOW_PRESETS.map((preset) => {
          const isSelected = preset.id === activePresetId;

          return (
            <button
              key={preset.id}
              type="button"
              data-testid={`scenario-card-${preset.id}`}
              aria-pressed={isSelected}
              onClick={() => {
                trackEvent('preset_selected', { preset_id: preset.id });
                onSelectScenario(preset.id);
              }}
              className={`group flex flex-col justify-between gap-4 rounded-xl border p-5 text-left transition-all cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-terracotta ${
                isSelected
                  ? 'border-terracotta-hover bg-surface ring-2 ring-terracotta/30 shadow-xs'
                  : 'border-border bg-surface hover:border-terracotta-hover hover:shadow-xs'
              }`}
            >
              <div className="space-y-2.5">
                <div className="flex flex-wrap items-start justify-between gap-2">
                  <h3 className="font-serif text-lg sm:text-xl leading-snug text-ink group-hover:text-terracotta-hover transition-colors">
                    {preset.name}
                  </h3>
                  {isSelected ? (
                    <span
                      data-testid={`scenario-selected-badge-${preset.id}`}
                      className="inline-flex shrink-0 items-center rounded-full border border-terracotta/30 bg-terracotta/12 px-2.5 py-0.5 font-mono text-[10px] font-bold uppercase tracking-wider text-terracotta-hover"
                    >
                      SELECTED
                    </span>
                  ) : null}
                </div>

                <div className="space-y-1">
                  <div className="font-mono text-[10px] font-semibold uppercase tracking-wider text-ink-muted">
                    Use Case &amp; Struggle
                  </div>
                  <p className="text-xs sm:text-sm leading-relaxed text-ink-muted">
                    {preset.story}
                  </p>
                </div>
              </div>

              <div className="flex flex-wrap items-center justify-between gap-2 border-t border-border pt-3">
                <div className="flex flex-wrap items-center gap-2 font-mono text-[11px] text-ink-muted tabular-nums">
                  <span className="rounded border border-border bg-canvas px-2 py-0.5">
                    {preset.input.arrivalRatePerWeek}/wk volume
                  </span>
                  <span className="rounded border border-border bg-canvas px-2 py-0.5">
                    {preset.input.reviewerCount} reviewers
                  </span>
                  <span className="rounded border border-border bg-canvas px-2 py-0.5">
                    Batch {preset.input.batchSize}
                  </span>
                </div>

                <span
                  data-testid={`scenario-card-status-${preset.id}`}
                  className={`font-sans text-xs ${
                    isSelected
                      ? 'font-semibold text-terracotta-hover'
                      : 'font-medium text-ink-muted'
                  }`}
                >
                  {isSelected ? 'Selected' : 'Click to select'}
                </span>
              </div>
            </button>
          );
        })}
      </div>

      <div className="flex justify-end">
        <button
          type="button"
          data-testid="continue-to-workload-btn"
          onClick={onNextStep}
          className="inline-flex min-h-11 w-full sm:w-auto items-center justify-center gap-2 rounded-lg bg-terracotta px-5 py-2.5 text-sm font-semibold text-surface hover:bg-terracotta-hover transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-terracotta cursor-pointer"
        >
          <span>Continue to Workload</span>
          <ArrowRight className="h-4 w-4 shrink-0" aria-hidden="true" />
        </button>
      </div>
    </section>
  );
}
