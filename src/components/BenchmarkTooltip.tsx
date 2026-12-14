import { Info } from 'lucide-react';
import { useId, useState } from 'react';

interface BenchmarkTooltipProps {
  label: string;
  benchmark: string;
}

/**
 * Mobile-safe inline disclosure tooltip displaying empirical FDE / industry benchmarks.
 */
export function BenchmarkTooltip({ label, benchmark }: BenchmarkTooltipProps) {
  const [open, setOpen] = useState(false);
  const noteId = useId();

  return (
    <span className="inline-flex flex-col items-start max-w-full">
      <button
        type="button"
        onClick={() => setOpen((prev) => !prev)}
        aria-expanded={open}
        aria-controls={noteId}
        aria-label={`Empirical benchmark for ${label}`}
        className="inline-flex min-h-11 min-w-11 sm:min-h-0 sm:min-w-0 items-center justify-center rounded-full p-2.5 sm:p-0.5 text-ink-muted hover:text-terracotta-hover focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-terracotta transition-colors cursor-pointer"
      >
        <Info className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
      </button>
      {open ? (
        <span
          id={noteId}
          role="note"
          className="mt-1.5 block w-full rounded-md border border-terracotta/30 bg-surface-muted px-2.5 py-2 text-xs leading-relaxed text-ink break-words"
        >
          {benchmark}
        </span>
      ) : null}
    </span>
  );
}
