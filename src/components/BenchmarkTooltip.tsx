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
        className="inline-flex items-center justify-center rounded-full p-0.5 text-slate-400 hover:text-kortex-accent focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-kortex-accent transition-colors"
      >
        <Info className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
      </button>
      {open ? (
        <span
          id={noteId}
          role="note"
          className="mt-1.5 block w-full rounded-md border border-kortex-accent/30 bg-kortex-bg/95 px-2.5 py-2 text-xs leading-relaxed text-slate-300 break-words"
        >
          {benchmark}
        </span>
      ) : null}
    </span>
  );
}
