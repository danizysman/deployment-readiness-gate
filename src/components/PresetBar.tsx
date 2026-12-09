import { RotateCcw, ShieldCheck } from 'lucide-react';
import { WORKFLOW_PRESETS } from '../data/presets.ts';

interface PresetBarProps {
  activePresetId: string;
  workflowTitle: string;
  onSelectPreset: (presetId: string) => void;
  onTitleChange: (title: string) => void;
  onResetPreset: () => void;
}

/**
 * Top diagnostic bar with Kortex Intelligence branding, 4-preset switcher, and scenario title.
 */
export function PresetBar({
  activePresetId,
  workflowTitle,
  onSelectPreset,
  onTitleChange,
  onResetPreset,
}: PresetBarProps) {
  return (
    <header className="rounded-xl border border-kortex-border bg-kortex-surface p-4 sm:p-5 space-y-4">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div className="min-w-0 space-y-1">
          <div className="flex items-center gap-2 text-xs font-semibold uppercase tracking-wider text-kortex-accent">
            <ShieldCheck className="h-4 w-4 shrink-0" aria-hidden="true" />
            <span className="truncate">Kortex Intelligence · Capital Gate</span>
          </div>
          <h1 className="text-lg sm:text-xl font-semibold text-white tracking-tight break-words">
            Deployment Readiness Gate
          </h1>
          <p className="text-xs text-slate-400">
            FDE 6-Gate Capital Audit · Sakasegawa G/G/c Queuing · Asymmetric Error Economics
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
              className="w-full rounded-lg border border-kortex-border bg-kortex-bg px-3 py-1.5 text-sm text-slate-100 placeholder:text-slate-500 focus:border-kortex-accent focus:outline-none"
            />
          </div>
          <button
            type="button"
            onClick={onResetPreset}
            className="inline-flex items-center justify-center gap-1.5 rounded-lg border border-kortex-border bg-kortex-bg px-3 py-1.5 text-xs font-medium text-slate-200 hover:border-kortex-accent/60 hover:text-white transition-colors shrink-0"
          >
            <RotateCcw className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
            <span>Reset Preset</span>
          </button>
        </div>
      </div>

      <div
        role="group"
        aria-label="Calibrated workflow presets"
        className="no-print grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-2.5"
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
              className={`min-w-0 text-left rounded-lg border p-3 transition-colors ${
                isActive
                  ? 'border-kortex-accent bg-kortex-accent/10 text-white'
                  : 'border-kortex-border bg-kortex-bg/60 text-slate-300 hover:border-slate-600 hover:bg-kortex-bg'
              }`}
            >
              <div className="flex items-center justify-between gap-2">
                <span className="min-w-0 text-xs font-semibold leading-snug break-words">
                  {preset.name}
                </span>
                {isActive ? (
                  <span className="shrink-0 rounded bg-kortex-accent/20 px-1.5 py-0.5 text-[10px] font-semibold uppercase tracking-wide text-kortex-accent">
                    Active
                  </span>
                ) : null}
              </div>
              <p className="mt-1 text-[11px] leading-relaxed text-slate-400 break-words">
                {preset.subtitle}
              </p>
            </button>
          );
        })}
      </div>
    </header>
  );
}
