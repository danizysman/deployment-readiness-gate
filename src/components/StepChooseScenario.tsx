import { ArrowRight } from 'lucide-react';
import { WORKFLOW_PRESETS } from '../data/presets.ts';

interface StepChooseScenarioProps {
  activePresetId: string;
  onSelectScenario: (presetId: string) => void;
}

/**
 * Step 1: Chaperone introduction and 4 large clickable scenario cards (2x2 desktop, 1-col mobile).
 */
export function StepChooseScenario({
  activePresetId,
  onSelectScenario,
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
        <h1 className="font-serif text-2xl sm:text-3xl leading-tight text-ink">
          Start with a real AI workflow bottleneck
        </h1>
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
              onClick={() => onSelectScenario(preset.id)}
              className={`group flex flex-col justify-between gap-4 rounded-xl border p-5 text-left transition-all cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-terracotta ${
                isSelected
                  ? 'border-terracotta-hover bg-surface ring-2 ring-terracotta/30 shadow-xs'
                  : 'border-border bg-surface hover:border-terracotta-hover hover:shadow-xs'
              }`}
            >
              <div className="space-y-2.5">
                <div className="flex flex-wrap items-start justify-between gap-2">
                  <h2 className="font-serif text-lg sm:text-xl leading-snug text-ink group-hover:text-terracotta-hover transition-colors">
                    {preset.name}
                  </h2>
                  {isSelected ? (
                    <span className="inline-flex shrink-0 items-center rounded-full border border-terracotta/30 bg-terracotta/12 px-2.5 py-0.5 font-mono text-[10px] font-bold uppercase tracking-wider text-terracotta-hover">
                      Selected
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

                <span className="inline-flex items-center gap-1 font-sans text-xs font-semibold text-terracotta-hover group-hover:translate-x-0.5 transition-transform">
                  <span>Configure Workload</span>
                  <ArrowRight className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                </span>
              </div>
            </button>
          );
        })}
      </div>
    </section>
  );
}
