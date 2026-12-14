import { useState } from 'react';
import { BenchmarkTooltip } from './BenchmarkTooltip.tsx';

export interface SliderControlProps {
  id: string;
  label: string;
  conversationalLabel?: string;
  gateImpactTag?: string;
  value: number;
  min: number;
  max: number;
  step: number;
  displayValue: string;
  benchmark?: string;
  helperText?: string;
  onChange: (value: number) => void;
}

/**
 * Range slider paired with a buffered numeric input, optional gate impact tag, and benchmark tooltip.
 */
export function SliderControl({
  id,
  label,
  conversationalLabel,
  gateImpactTag,
  value,
  min,
  max,
  step,
  displayValue,
  benchmark,
  helperText,
  onChange,
}: SliderControlProps) {
  const safeValue = Number.isFinite(value)
    ? Math.min(max, Math.max(min, value))
    : min;
  const [draft, setDraft] = useState<string | null>(null);

  return (
    <div className="space-y-2 rounded-xl border border-border bg-canvas/70 p-3.5">
      <div className="flex flex-wrap items-start justify-between gap-2">
        <div className="min-w-0 flex-1 space-y-1">
          {conversationalLabel ? (
            <p className="text-sm font-medium text-ink leading-snug break-words">
              {conversationalLabel}
            </p>
          ) : null}

          <div className="flex items-center gap-1.5 flex-wrap">
            <label
              htmlFor={id}
              className={`text-xs ${
                conversationalLabel
                  ? 'font-mono text-[11px] text-ink-muted'
                  : 'font-medium text-ink'
              } break-words`}
            >
              {label}
            </label>
            {benchmark ? (
              <BenchmarkTooltip label={label} benchmark={benchmark} />
            ) : null}
          </div>
        </div>

        <div className="flex flex-col items-end gap-1 shrink-0">
          {gateImpactTag ? (
            <span className="inline-flex items-center rounded-full border border-terracotta/30 bg-terracotta/10 px-2 py-0.5 font-mono text-[10px] font-semibold text-terracotta-hover whitespace-nowrap">
              {gateImpactTag}
            </span>
          ) : null}
          <span className="font-mono text-xs font-semibold text-terracotta-hover tabular-nums">
            {displayValue}
          </span>
        </div>
      </div>

      <div className="flex items-center gap-2.5">
        <input
          id={id}
          type="range"
          min={min}
          max={max}
          step={step}
          value={safeValue}
          onChange={(event) => {
            setDraft(null);
            onChange(Number(event.target.value));
          }}
          className="h-6 w-full min-w-0 cursor-pointer"
        />
        <input
          aria-label={`${label} value`}
          type="number"
          min={min}
          max={max}
          step={step}
          value={draft ?? safeValue}
          onChange={(event) => {
            const raw = event.target.value;
            setDraft(raw);
            if (raw.trim() === '') {
              return;
            }
            const parsed = Number(raw);
            if (Number.isFinite(parsed)) {
              onChange(Math.min(max, Math.max(min, parsed)));
            }
          }}
          onBlur={() => setDraft(null)}
          className="min-h-10 w-20 shrink-0 rounded-lg border border-border bg-surface px-2 py-1 text-right font-mono text-xs text-ink tabular-nums focus:border-terracotta-hover focus:outline-none"
        />
      </div>

      {helperText ? (
        <p className="text-xs text-ink-muted break-words">{helperText}</p>
      ) : null}
    </div>
  );
}
