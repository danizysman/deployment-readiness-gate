import { ArrowRight } from 'lucide-react';

const MICRO_GUIDE_STEPS = [
  {
    step: '01 / Pick a Baseline',
    description: 'Start with a pre-seeded industry case or rename your own workflow.',
  },
  {
    step: '02 / Check the Verdict',
    description: 'Read the sticky readiness badge, gate count, and bridged cycle time.',
  },
  {
    step: '03 / Inspect What Breaks',
    description: 'Tune capacity, provenance, and error tolerances to clear bottlenecks.',
  },
] as const;

/**
 * Top-level editorial hero framing the prototype-to-production gap and pre-seeded baselines.
 */
export function StoryHeader() {
  return (
    <section
      aria-label="Production Diagnostic Introduction"
      data-testid="story-header"
      className="bg-canvas space-y-5"
    >
      <div className="space-y-3">
        <p className="font-mono text-xs font-semibold uppercase tracking-widest text-terracotta">
          PRE-BUILD PRODUCTION DIAGNOSTIC
        </p>
        <h1 className="font-serif text-3xl sm:text-4xl lg:text-[40px] leading-tight tracking-tight text-ink">
          Will Your AI System Survive Production?
        </h1>
        <p className="max-w-3xl text-sm sm:text-base leading-relaxed text-ink-muted">
          Most AI prototypes look fast in isolation—then stall in production when accelerated
          drafting swamps human reviewers, monolithic batches delay feedback, or error penalties
          outweigh labor savings. Each of the four presets below is seeded with realistic
          operational benchmarks (arrival rates, queuing variance, verification overhead, and error
          costs) so you do not have to guess queuing or variance parameters from scratch.
        </p>
      </div>

      <div
        data-testid="story-micro-guide"
        className="bg-surface border border-border rounded-xl p-3.5 sm:p-4"
      >
        <ol className="grid grid-cols-1 md:grid-cols-3 gap-3 md:gap-4">
          {MICRO_GUIDE_STEPS.map((item, idx) => (
            <li
              key={item.step}
              className="min-w-0 flex items-start justify-between gap-2 md:border-r md:last:border-r-0 md:border-border md:pr-4 md:last:pr-0"
            >
              <div className="min-w-0 space-y-1">
                <span className="block font-mono text-xs font-semibold text-terracotta-hover">
                  {item.step}
                </span>
                <p className="text-xs leading-relaxed text-ink-muted break-words">
                  {item.description}
                </p>
              </div>
              {idx < MICRO_GUIDE_STEPS.length - 1 ? (
                <ArrowRight
                  className="hidden md:block mt-0.5 h-3.5 w-3.5 shrink-0 text-terracotta/70"
                  aria-hidden="true"
                />
              ) : null}
            </li>
          ))}
        </ol>
      </div>
    </section>
  );
}
