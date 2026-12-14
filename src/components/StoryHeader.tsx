import { ArrowRight } from 'lucide-react';

const MICRO_GUIDE_STEPS = [
  {
    step: '01 / Set Your Workload',
    description: 'Pick a baseline story, then adjust weekly volume and reviewer count.',
  },
  {
    step: '02 / Spot the Bottleneck',
    description: 'See which readiness gate breaks or warns first when traffic arrives.',
  },
  {
    step: '03 / See Why It Happens',
    description: 'Inspect the queuing, TCO, or triad curve driving the bottleneck.',
  },
  {
    step: '04 / Fix It Live',
    description: 'Test concrete operational changes and watch blocked gates turn ready.',
  },
] as const;

/**
 * Top-level editorial hero framing the 4-step interactive production troubleshooting walkthrough.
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
          INTERACTIVE TROUBLESHOOTING WALKTHROUGH
        </p>
        <h1 className="font-serif text-3xl sm:text-4xl lg:text-[40px] leading-tight tracking-tight text-ink">
          Let’s Stress-Test Your AI System Before Launch Day
        </h1>
        <p className="max-w-[65ch] text-sm sm:text-base leading-relaxed text-ink-muted">
          Imagine your AI workflow just aced its internal demo—and now real users are about to hit
          it next Monday. Let’s walk through what actually happens when real weekly volume meets
          your human review team. We have pre-loaded a realistic baseline so you don’t have to
          guess queuing math from scratch.{' '}
          <strong className="font-semibold text-ink">Follow the four steps below:</strong> set
          your workload, see where the pipeline bottlenecks first, inspect the proof, and test a
          concrete fix.
        </p>
      </div>

      <div
        data-testid="story-micro-guide"
        className="bg-surface border border-border rounded-xl p-3.5 sm:p-4"
      >
        <ol className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3 md:gap-4">
          {MICRO_GUIDE_STEPS.map((item, idx) => (
            <li
              key={item.step}
              className="min-w-0 flex items-start justify-between gap-2 lg:border-r lg:last:border-r-0 lg:border-border lg:pr-4 lg:last:pr-0"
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
                  className="hidden lg:block mt-0.5 h-3.5 w-3.5 shrink-0 text-terracotta/70"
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
