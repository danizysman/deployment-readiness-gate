import { useState } from 'react';
import { safeClampInt, safeClampUnit, safeNonNeg } from '../engine/math.ts';
import type { ReadinessReport, WorkflowInput } from '../types/readiness.ts';
import { BenchmarkTooltip } from './BenchmarkTooltip.tsx';

interface SensitivityControlsProps {
  input: WorkflowInput;
  report: ReadinessReport;
  onChange: (patch: Partial<WorkflowInput>) => void;
}

interface SliderControlProps {
  id: string;
  label: string;
  value: number;
  min: number;
  max: number;
  step: number;
  displayValue: string;
  benchmark?: string;
  helperText?: string;
  onChange: (value: number) => void;
}

function SliderControl({
  id,
  label,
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
    <div className="space-y-1.5 rounded-lg border border-kortex-border bg-kortex-bg/60 p-3">
      <div className="flex items-start justify-between gap-2">
        <div className="min-w-0 flex items-center gap-1.5 flex-wrap">
          <label htmlFor={id} className="text-xs font-medium text-slate-200 break-words">
            {label}
          </label>
          {benchmark ? <BenchmarkTooltip label={label} benchmark={benchmark} /> : null}
        </div>
        <span className="shrink-0 text-xs font-semibold text-kortex-accent tabular-nums">
          {displayValue}
        </span>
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
          className="w-full min-w-0 cursor-pointer"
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
          className="w-20 shrink-0 rounded border border-kortex-border bg-kortex-bg px-2 py-1 text-right text-xs text-slate-100 tabular-nums focus:border-kortex-accent focus:outline-none"
        />
      </div>

      {helperText ? (
        <p className="text-[11px] text-slate-400 break-words">{helperText}</p>
      ) : null}
    </div>
  );
}

/**
 * Live simulation controls for queuing physics, error economics, realization, and multi-team TCO.
 */
export function SensitivityControls({
  input,
  report,
  onChange,
}: SensitivityControlsProps) {
  const arrivalRate = safeClampInt(input.arrivalRatePerWeek, 1, 1000);
  const reviewerCount = safeClampInt(input.reviewerCount, 0, 25);
  const reviewHoursPerWeek = safeClampInt(input.reviewHoursPerReviewerWeek, 1, 60);
  const batchSize = safeClampInt(input.batchSize, 1, 100);
  const targetTeamCount = safeClampInt(input.targetTeamCount, 1, 15);
  const provenancePct = Math.round(safeClampUnit(input.provenanceCoverage) * 100);
  const autoRoutePct = Math.round(safeClampUnit(input.autoRouteShare) * 100);
  const fpRatePct = Number(
    (safeClampUnit(input.observedFalsePositiveRate) * 100).toFixed(2),
  );
  const realizationPct = Math.round(
    safeClampUnit(input.capacityRealizationRate) * 100,
  );

  return (
    <aside
      aria-label="Sensitivity and Economic Controls"
      className="no-print rounded-xl border border-kortex-border bg-kortex-surface p-4 sm:p-5 space-y-5"
    >
      <div className="space-y-1">
        <h2 className="text-sm sm:text-base font-semibold text-white">
          Queuing & Economic Sensitivity
        </h2>
        <p className="text-xs text-slate-400">
          Adjust live capacity, provenance, error boundaries, and scaling architecture.
        </p>
      </div>

      <div className="space-y-2.5">
        <h3 className="text-xs font-semibold uppercase tracking-wider text-slate-400">
          1. Queuing & Verification Physics
        </h3>

        <SliderControl
          id="ctrl-arrival-rate"
          label="Arrival Rate (λ, items/wk)"
          value={arrivalRate}
          min={1}
          max={1000}
          step={1}
          displayValue={`${arrivalRate}/wk`}
          benchmark="Sakasegawa G/G/c: queue wait explodes nonlinearly above ρ > 0.80. Faros AI (2025) measured +98% PRs merged alongside +91% review time (+441% enterprise review lag)."
          onChange={(val) => onChange({ arrivalRatePerWeek: Math.round(val) })}
        />

        <SliderControl
          id="ctrl-reviewer-count"
          label="Reviewer Count (c)"
          value={reviewerCount}
          min={0}
          max={25}
          step={1}
          displayValue={`${reviewerCount}`}
          helperText={`Pooled review capacity: ${safeNonNeg(report.aiBridged.pooledCapacityHoursWeek).toFixed(0)}h/wk`}
          onChange={(val) => onChange({ reviewerCount: Math.round(val) })}
        />

        <SliderControl
          id="ctrl-review-hours"
          label="Review Hours / Reviewer / Week (H_rev)"
          value={reviewHoursPerWeek}
          min={1}
          max={60}
          step={1}
          displayValue={`${reviewHoursPerWeek}h/wk`}
          onChange={(val) => onChange({ reviewHoursPerReviewerWeek: Math.round(val) })}
        />

        <SliderControl
          id="ctrl-provenance"
          label="Provenance Coverage (r_prov)"
          value={provenancePct}
          min={0}
          max={100}
          step={1}
          displayValue={`${provenancePct}%`}
          benchmark='G2 (2025): 45% of enterprise teams cite "bot-sitting" verification overhead as their primary blocker. Inline claim-to-source citations shrink raw-file cross-checking.'
          helperText={`Effective verify time: ${safeNonNeg(report.aiBridged.effectiveReviewHours).toFixed(2)}h/item`}
          onChange={(val) => onChange({ provenanceCoverage: Math.round(val) / 100 })}
        />

        <SliderControl
          id="ctrl-batch-size"
          label="Batch Size (B)"
          value={batchSize}
          min={1}
          max={100}
          step={1}
          displayValue={`B = ${batchSize}`}
          benchmark="Monolithic batches add (B−1)/(2λ)·W_wk wait lag before review begins; rolling review (B=1) eliminates batch accumulation delay."
          onChange={(val) => onChange({ batchSize: Math.max(1, Math.round(val)) })}
        />
      </div>

      <div className="space-y-2.5 pt-2 border-t border-kortex-border">
        <h3 className="text-xs font-semibold uppercase tracking-wider text-slate-400">
          2. Value Capture & Error Economics
        </h3>

        <SliderControl
          id="ctrl-auto-route"
          label="Auto-Route Share (a)"
          value={autoRoutePct}
          min={0}
          max={100}
          step={1}
          displayValue={`${autoRoutePct}%`}
          helperText={`Human-reviewed arrivals: ${safeNonNeg(report.aiBridged.effectiveArrivalRate).toFixed(1)}/wk`}
          onChange={(val) => onChange({ autoRouteShare: Math.round(val) / 100 })}
        />

        <SliderControl
          id="ctrl-fp-rate"
          label="Observed False-Positive Rate (p_FP)"
          value={fpRatePct}
          min={0}
          max={5}
          step={0.05}
          displayValue={`${fpRatePct.toFixed(2)}%`}
          benchmark="Asymmetric error ceiling p_FP,max = C_rev / C_FP. Exceeding this threshold means downstream error penalties outweigh review labor saved."
          helperText={`Break-even ceiling: ${(safeClampUnit(report.risk.maxTolerableFpRate) * 100).toFixed(2)}% (min precision ${(safeClampUnit(report.risk.minRequiredPrecision) * 100).toFixed(2)}%)`}
          onChange={(val) =>
            onChange({ observedFalsePositiveRate: Math.round(val * 100) / 10_000 })
          }
        />

        <SliderControl
          id="ctrl-realization"
          label="Capacity Realization Rate (α_real)"
          value={realizationPct}
          min={0}
          max={100}
          step={1}
          displayValue={`${realizationPct}%`}
          benchmark="35% default capacity realization haircut unless demand is backlog-elastic or backed by a formal demand-absorption plan (capped at 15% without a plan)."
          onChange={(val) => onChange({ capacityRealizationRate: Math.round(val) / 100 })}
        />

        <label
          htmlFor="ctrl-demand-absorption"
          className="flex items-start gap-2.5 rounded-lg border border-kortex-border bg-kortex-bg/60 p-3 cursor-pointer hover:border-slate-600 transition-colors"
        >
          <input
            id="ctrl-demand-absorption"
            type="checkbox"
            checked={input.hasDemandAbsorptionPlan}
            onChange={(event) => onChange({ hasDemandAbsorptionPlan: event.target.checked })}
            className="mt-0.5 h-4 w-4 shrink-0 rounded border-slate-600 bg-kortex-bg text-kortex-accent focus:ring-kortex-accent"
          />
          <span className="min-w-0 space-y-0.5">
            <span className="block text-xs font-medium text-slate-200">
              Demand-Absorption Plan Committed
            </span>
            <span className="block text-[11px] text-slate-400 break-words">
              Unlocks full α_real instead of 15% unabsorbed realization cap.
            </span>
          </span>
        </label>
      </div>

      <div className="space-y-2.5 pt-2 border-t border-kortex-border">
        <h3 className="text-xs font-semibold uppercase tracking-wider text-slate-400">
          3. Multi-Team TCO Architecture
        </h3>

        <SliderControl
          id="ctrl-team-count"
          label="Target Team Count (N)"
          value={targetTeamCount}
          min={1}
          max={15}
          step={1}
          displayValue={`${targetTeamCount} ${targetTeamCount === 1 ? 'team' : 'teams'}`}
          benchmark="Shared SKILL.md/MCP core ($86k + $7k/team) vs. bespoke per-team builds ($88k/team) breaks even at Team 2 (43.2% Year-1 savings)."
          onChange={(val) => onChange({ targetTeamCount: Math.max(1, Math.round(val)) })}
        />

        <label
          htmlFor="ctrl-shared-foundation"
          className="flex items-start gap-2.5 rounded-lg border border-kortex-border bg-kortex-bg/60 p-3 cursor-pointer hover:border-slate-600 transition-colors"
        >
          <input
            id="ctrl-shared-foundation"
            type="checkbox"
            checked={input.usesSharedSkillFoundation}
            onChange={(event) => onChange({ usesSharedSkillFoundation: event.target.checked })}
            className="mt-0.5 h-4 w-4 shrink-0 rounded border-slate-600 bg-kortex-bg text-kortex-accent focus:ring-kortex-accent"
          />
          <span className="min-w-0 space-y-0.5">
            <span className="block text-xs font-medium text-slate-200">
              Uses Shared SKILL.md / MCP Foundation
            </span>
            <span className="block text-[11px] text-slate-400 break-words">
              Prevents Gate 5 bespoke-build warning when scaling to 2+ teams.
            </span>
          </span>
        </label>
      </div>
    </aside>
  );
}
