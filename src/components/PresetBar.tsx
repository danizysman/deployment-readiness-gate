import { RotateCcw } from 'lucide-react';
import { WORKFLOW_PRESETS } from '../data/presets.ts';

interface PresetBarProps {
  activePresetId: string;
  workflowTitle: string;
  onSelectPreset: (presetId: string) => void;
  onTitleChange: (title: string) => void;
  onResetPreset: () => void;
}

/**
 * Scenario baseline selector with plain-English failure-mode cards, editable title, and reset.
 */
export function PresetBar({
  activePresetId,
  workflowTitle,
  onSelectPreset,
  onTitleChange,
  onResetPreset,
}: PresetBarProps) {
  return (
    <section
      aria-label="Scenario Baselines"
      data-testid="preset-bar"
      className="rounded-xl border border-border bg-surface p-4 sm:p-5 space-y-4"
    >
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div className="min-w-0 space-y-0.5">
          <div className="font-mono text-[11px] font-semibold uppercase tracking-wider text-ink-muted">
            Pre-Seeded Operational Baselines
          </div>
          <p className="text-xs text-ink-muted">
            Select a benchmark case or customize the workflow title for your audit brief.
          </p>
        </div>

        <div className="no-print flex flex-col sm:flex-row items-stretch sm:items-center gap-2 min-w-0">
          <div className="min-w-0 flex-1 sm:w-64">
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
              className="w-full rounded-lg border border-border bg-canvas px-3 py-2 text-sm text-ink placeholder:text-ink-muted/70 focus:border-terracotta-hover focus:outline-none"
            />
          </div>
          <button
            type="button"
            onClick={onResetPreset}
            className="inline-flex h-10 items-center justify-center gap-1.5 rounded-lg border border-border bg-canvas px-3 text-xs font-medium text-ink hover:border-terracotta-hover transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-terracotta shrink-0 cursor-pointer"
          >
            <RotateCcw className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
            <span>Reset Preset</span>
          </button>
        </div>
      </div>

      <div
        role="group"
        aria-label="Calibrated workflow presets"
        className="no-print grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3"
      >
        {WORKFLOW_PRESETS.map((preset) => {
          const isActive = preset.id === activePresetId;
          return (
            <button
              key={preset.id}
              type="button"
              aria-pressed={isActive}
              data-preset-id={preset.id}
              onClick={() => onSelectPreset(preset.id)}
              className={`min-w-0 text-left rounded-lg border p-3.5 transition-colors cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-terracotta ${
                isActive
                  ? 'border-terracotta-hover bg-terracotta/12 text-ink ring-1 ring-terracotta-hover/25'
                  : 'border-border bg-canvas/70 text-ink hover:border-terracotta/60 hover:bg-canvas'
              }`}
            >
              <div className="flex items-start justify-between gap-2">
                <span className="min-w-0 font-serif text-sm leading-snug text-ink break-words">
                  {preset.name}
                </span>
                {isActive ? (
                  <span className="shrink-0 rounded bg-terracotta-hover px-1.5 py-0.5 font-mono text-[10px] font-semibold uppercase tracking-wide text-surface">
                    Active
                  </span>
                ) : null}
              </div>
              <p className="mt-1.5 text-xs leading-relaxed text-ink-muted break-words">
                {preset.subtitle}
              </p>
            </button>
          );
        })}
      </div>
    </section>
  );
}
