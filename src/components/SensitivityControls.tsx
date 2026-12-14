import { ChevronDown } from 'lucide-react';
import { type ReactNode, useState } from 'react';
import { safeClampInt, safeClampUnit, safeNonNeg } from '../engine/math.ts';
import type { ReadinessReport, WorkflowInput } from '../types/readiness.ts';
import { BenchmarkTooltip } from './BenchmarkTooltip.tsx';

interface SensitivityControlsProps {
  input: WorkflowInput;
  report: ReadinessReport;
  onChange: (patch: Partial<WorkflowInput>) => void;
  children?: ReactNode;
}

interface SliderControlProps {
  id: string;
  label: string;
  conversationalLabel?: string;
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
  conversationalLabel,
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
    <div className="space-y-1.5 rounded-lg border border-border bg-canvas/70 p-3">
      {conversationalLabel ? (
        <p className="text-xs font-medium text-ink leading-snug break-words">
          {conversationalLabel}
        </p>
      ) : null}

      <div className="flex items-start justify-between gap-2">
        <div className="min-w-0 flex items-center gap-1.5 flex-wrap">
          <label
            htmlFor={id}
            className={`text-xs ${
              conversationalLabel ? 'font-mono text-[11px] text-ink-muted' : 'font-medium text-ink'
            } break-words`}
          >
            {label}
          </label>
          {benchmark ? <BenchmarkTooltip label={label} benchmark={benchmark} /> : null}
        </div>
        <span className="shrink-0 font-mono text-xs font-semibold text-terracotta-hover tabular-nums">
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
          className="w-20 shrink-0 rounded border border-border bg-surface px-2 py-1 text-right font-mono text-xs text-ink tabular-nums focus:border-terracotta-hover focus:outline-none"
        />
      </div>

      {helperText ? (
        <p className="text-[11px] text-ink-muted break-words">{helperText}</p>
      ) : null}
    </div>
  );
}

/**
 * Live simulation controls showing only 2 primary workload levers at top level,
 * with provenance, batch size, Triad, economics, and physics tucked inside a single disclosure.
 */
export function SensitivityControls({
  input,
  report,
  onChange,
  children,
}: SensitivityControlsProps) {
  const arrivalRate = safeClampInt(input.arrivalRatePerWeek, 1, 1000);
  const reviewerCount = safeClampInt(input.reviewerCount, 0, 25);
  const reviewHoursPerWeek = safeClampInt(input.reviewHoursPerReviewerWeek, 1, 60);
  const batchSize = safeClampInt(input.batchSize, 1, 100);
  const arrivalScv = Math.min(5, Math.max(0, Number(safeNonNeg(input.arrivalScv).toFixed(2))));
  const serviceScv = Math.min(5, Math.max(0, Number(safeNonNeg(input.serviceScv).toFixed(2))));
  const weeklySmeEvalHours = safeClampInt(input.weeklySmeEvalHours, 0, 40);
  const annualChurnPct = Math.round(safeClampUnit(input.annualModelChurnPct) * 100);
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
      className="no-print rounded-xl border border-border bg-surface p-4 space-y-4"
    >
      <div className="space-y-1">
        <h2 className="font-serif text-base text-ink">
          Primary Workload Levers
        </h2>
        <p className="text-xs text-ink-muted">
          Adjust incoming volume and human review capacity first to stress-test your setup.
        </p>
      </div>

      <div className="space-y-2.5" data-testid="primary-workload-levers">
        <SliderControl
          id="ctrl-arrival-rate"
          conversationalLabel="How many requests or cases hit the AI each week?"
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
          conversationalLabel="How many people can verify flagged or uncertain outputs?"
          label="Reviewer Count (c)"
          value={reviewerCount}
          min={0}
          max={25}
          step={1}
          displayValue={`${reviewerCount}`}
          helperText={`Pooled review capacity: ${safeNonNeg(report.aiBridged.pooledCapacityHoursWeek).toFixed(0)}h/wk`}
          onChange={(val) => onChange({ reviewerCount: Math.round(val) })}
        />
      </div>

      <details
        data-testid="fine-tune-assumptions-details"
        className="group rounded-lg border border-border bg-canvas/50"
      >
        <summary
          data-testid="fine-tune-assumptions-summary"
          className="flex cursor-pointer list-none items-center justify-between gap-2 px-3 py-3 text-left select-none hover:text-terracotta-hover transition-colors"
        >
          <span className="min-w-0 space-y-0.5">
            <span className="block text-xs font-semibold text-ink group-hover:text-terracotta-hover">
              Fine-tune architecture &amp; queuing assumptions
            </span>
            <span className="block text-[11px] text-ink-muted">
              Provenance, batch size, physics, error economics &amp; triad
            </span>
          </span>
          <ChevronDown
            className="h-4 w-4 shrink-0 text-ink-muted transition-transform group-open:rotate-180"
            aria-hidden="true"
          />
        </summary>

        <div className="space-y-4 border-t border-border p-3">
          <div className="space-y-2.5">
            <h3 className="font-mono text-[11px] font-semibold uppercase tracking-wider text-ink-muted">
              Provenance &amp; Batching
            </h3>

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

          <div className="space-y-2.5 pt-3 border-t border-border">
            <h3 className="font-mono text-[11px] font-semibold uppercase tracking-wider text-ink-muted">
              Advanced Physics
            </h3>

            <SliderControl
              id="ctrl-arrival-scv"
              label="Arrival Variance (c_a²)"
              value={arrivalScv}
              min={0}
              max={5}
              step={0.1}
              displayValue={arrivalScv.toFixed(1)}
              helperText="Squared coefficient of variation for arrivals (1.0 = Poisson)."
              onChange={(val) => onChange({ arrivalScv: Number(val.toFixed(2)) })}
            />

            <SliderControl
              id="ctrl-service-scv"
              label="Service Variance (c_s²)"
              value={serviceScv}
              min={0}
              max={5}
              step={0.1}
              displayValue={serviceScv.toFixed(1)}
              helperText="Squared coefficient of variation for human review times."
              onChange={(val) => onChange({ serviceScv: Number(val.toFixed(2)) })}
            />

            <SliderControl
              id="ctrl-weekly-sme-hours"
              label="Weekly SME Eval Hours"
              value={weeklySmeEvalHours}
              min={0}
              max={40}
              step={1}
              displayValue={`${weeklySmeEvalHours}h/wk`}
              helperText={`Weekly SME rubric cost: $${(weeklySmeEvalHours * safeNonNeg(input.smeHourlyCost)).toFixed(0)}/wk`}
              onChange={(val) =>
                onChange({ weeklySmeEvalHours: Math.max(0, Math.round(val)) })
              }
            />

            <SliderControl
              id="ctrl-annual-model-churn"
              label="Annual Model Churn (%)"
              value={annualChurnPct}
              min={0}
              max={100}
              step={1}
              displayValue={`${annualChurnPct}%`}
              helperText="Annual prompt/eval maintenance multiplier on monthly infra spend."
              onChange={(val) =>
                onChange({ annualModelChurnPct: Math.max(0, Math.round(val)) / 100 })
              }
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
          </div>

          <div className="space-y-2.5 pt-3 border-t border-border">
            <h3 className="font-mono text-[11px] font-semibold uppercase tracking-wider text-ink-muted">
              Value Capture &amp; Error Economics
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
              className="flex items-start gap-2.5 rounded-lg border border-border bg-canvas/70 p-3 cursor-pointer hover:border-terracotta/60 transition-colors"
            >
              <input
                id="ctrl-demand-absorption"
                type="checkbox"
                checked={input.hasDemandAbsorptionPlan}
                onChange={(event) => onChange({ hasDemandAbsorptionPlan: event.target.checked })}
                className="mt-0.5 h-4 w-4 shrink-0 rounded border-border accent-terracotta-hover"
              />
              <span className="min-w-0 space-y-0.5">
                <span className="block text-xs font-medium text-ink">
                  Demand-Absorption Plan Committed
                </span>
                <span className="block text-[11px] text-ink-muted break-words">
                  Unlocks full α_real instead of 15% unabsorbed realization cap.
                </span>
              </span>
            </label>
          </div>

          <div className="space-y-2.5 pt-3 border-t border-border">
            <h3 className="font-mono text-[11px] font-semibold uppercase tracking-wider text-ink-muted">
              Multi-Team TCO Architecture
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
              className="flex items-start gap-2.5 rounded-lg border border-border bg-canvas/70 p-3 cursor-pointer hover:border-terracotta/60 transition-colors"
            >
              <input
                id="ctrl-shared-foundation"
                type="checkbox"
                checked={input.usesSharedSkillFoundation}
                onChange={(event) => onChange({ usesSharedSkillFoundation: event.target.checked })}
                className="mt-0.5 h-4 w-4 shrink-0 rounded border-border accent-terracotta-hover"
              />
              <span className="min-w-0 space-y-0.5">
                <span className="block text-xs font-medium text-ink">
                  Uses Shared SKILL.md / MCP Foundation
                </span>
                <span className="block text-[11px] text-ink-muted break-words">
                  Prevents Gate 5 bespoke-build warning when scaling to 2+ teams.
                </span>
              </span>
            </label>
          </div>

          {children}
        </div>
      </details>
    </aside>
  );
}
