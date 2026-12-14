import { RotateCcw, SlidersHorizontal } from 'lucide-react';
import { WORKFLOW_PRESETS, getPresetById } from '../data/presets.ts';

interface PresetBarProps {
  activePresetId: string;
  workflowTitle: string;
  onSelectPreset: (presetId: string) => void;
  onTitleChange: (title: string) => void;
  onResetPreset: () => void;
  onOpenControls?: () => void;
}

/**
 * Act 1 single active case-study card with a compact preset switcher, editable title, and reset.
 */
export function PresetBar({
  activePresetId,
  workflowTitle,
  onSelectPreset,
  onTitleChange,
  onResetPreset,
  onOpenControls,
}: PresetBarProps) {
  const activePreset = getPresetById(activePresetId) ?? WORKFLOW_PRESETS[0];

  return (
    <section
      aria-label="Step 1: Set Your Workload"
      data-testid="preset-bar"
      className="rounded-xl border border-border bg-surface p-4 sm:p-5 space-y-4"
    >
      <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
        <div className="min-w-0 space-y-1">
          <p className="font-mono text-xs font-semibold uppercase tracking-wider text-terracotta">
            STEP 1 OF 4 · SET YOUR WORKLOAD
          </p>
          <h2 className="font-serif text-lg sm:text-xl leading-snug text-ink">
            First, how much work is coming in—and who is checking edge cases?
          </h2>
        </div>

        <div className="no-print flex flex-col gap-1 sm:items-end shrink-0">
          <label
            htmlFor="case-study-select"
            className="font-mono text-[11px] font-semibold uppercase tracking-wider text-ink-muted"
          >
            Switch case study
          </label>
          <select
            id="case-study-select"
            data-testid="case-study-select"
            value={activePreset?.id ?? activePresetId}
            onChange={(event) => onSelectPreset(event.target.value)}
            className="h-11 sm:h-10 w-full sm:w-64 rounded-lg border border-border bg-canvas px-3 text-xs font-medium text-ink focus:border-terracotta-hover focus:outline-none cursor-pointer"
          >
            {WORKFLOW_PRESETS.map((preset) => (
              <option key={preset.id} value={preset.id}>
                {preset.name}
              </option>
            ))}
          </select>
        </div>
      </div>

      {activePreset ? (
        <div
          data-testid="active-case-study-card"
          data-preset-id={activePreset.id}
          className="rounded-xl border border-border bg-canvas/70 p-4 space-y-3"
        >
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="min-w-0 space-y-1">
              <span className="inline-flex items-center rounded bg-terracotta-hover px-2 py-0.5 font-mono text-[10px] font-semibold uppercase tracking-wide text-surface">
                Active Case Study
              </span>
              <h3 className="font-serif text-base sm:text-lg text-ink break-words">
                {activePreset.name}
              </h3>
            </div>
            <span className="font-mono text-[11px] text-ink-muted shrink-0">
              Owner: {activePreset.input.executiveOwnerRole}
            </span>
          </div>

          <p className="text-xs sm:text-sm leading-relaxed text-ink-muted break-words">
            {activePreset.subtitle}
          </p>

          <div className="no-print flex flex-col sm:flex-row items-stretch sm:items-center gap-2 pt-1">
            <div className="min-w-0 flex-1">
              <label htmlFor="workflow-title-input" className="sr-only">
                Workflow scenario title
              </label>
              <input
                id="workflow-title-input"
                type="text"
                maxLength={120}
                value={workflowTitle}
                onChange={(event) => onTitleChange(event.target.value)}
                placeholder="Workflow title..."
                className="h-11 sm:h-10 w-full rounded-lg border border-border bg-surface px-3 text-sm text-ink placeholder:text-ink-muted/70 focus:border-terracotta-hover focus:outline-none"
              />
            </div>

            <div className="flex items-center gap-2 shrink-0">
              {onOpenControls ? (
                <button
                  type="button"
                  onClick={onOpenControls}
                  className="lg:hidden inline-flex h-11 flex-1 sm:flex-initial items-center justify-center gap-1.5 rounded-lg border border-terracotta-hover/50 bg-surface px-3 text-xs font-semibold text-terracotta-hover hover:border-terracotta-hover transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-terracotta cursor-pointer"
                >
                  <SlidersHorizontal className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                  <span>Adjust Levers</span>
                </button>
              ) : null}

              <button
                type="button"
                onClick={onResetPreset}
                className="inline-flex h-11 sm:h-10 flex-1 sm:flex-initial items-center justify-center gap-1.5 rounded-lg border border-border bg-surface px-3 text-xs font-medium text-ink hover:border-terracotta-hover transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-terracotta shrink-0 cursor-pointer"
              >
                <RotateCcw className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                <span>Reset Preset</span>
              </button>
            </div>
          </div>
        </div>
      ) : null}
    </section>
  );
}
