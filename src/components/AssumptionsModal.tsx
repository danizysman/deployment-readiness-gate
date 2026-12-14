import { safeClampInt, safeClampUnit, safeNonNeg } from '../engine/math.ts';
import type { ReadinessReport, WorkflowInput } from '../types/readiness.ts';
import { Modal } from './Modal.tsx';
import { SliderControl } from './SliderControl.tsx';
import { TriadInputs } from './TriadInputs.tsx';

interface AssumptionsModalProps {
  isOpen: boolean;
  onClose: () => void;
  input: WorkflowInput;
  report: ReadinessReport;
  onChange: (patch: Partial<WorkflowInput>) => void;
}

interface ToggleRowProps {
  id: string;
  label: string;
  hint: string;
  checked: boolean;
  onChange: (checked: boolean) => void;
}

function ToggleRow({ id, label, hint, checked, onChange }: ToggleRowProps) {
  return (
    <label
      htmlFor={id}
      className="flex min-h-11 items-start gap-2.5 rounded-lg border border-border bg-canvas/70 p-3 cursor-pointer hover:border-terracotta/60 transition-colors"
    >
      <input
        id={id}
        type="checkbox"
        checked={checked}
        onChange={(event) => onChange(event.target.checked)}
        className="mt-0.5 h-4 w-4 shrink-0 rounded border-border accent-terracotta-hover"
      />
      <span className="min-w-0 space-y-0.5">
        <span className="block text-xs font-medium text-ink break-words">
          {label}
        </span>
        <span className="block text-[11px] text-ink-muted break-words">
          {hint}
        </span>
      </span>
    </label>
  );
}

/**
 * Focused accessible modal housing provenance, batch size, TriadInputs, G1/G3/G4/G6
 * governance toggles, value capture, TCO architecture, and Advanced Physics sliders.
 */
export function AssumptionsModal({
  isOpen,
  onClose,
  input,
  report,
  onChange,
}: AssumptionsModalProps) {
  const provenancePct = Math.round(safeClampUnit(input.provenanceCoverage) * 100);
  const batchSize = safeClampInt(input.batchSize, 1, 100);
  const arrivalScv = Math.min(5, Math.max(0, Number(safeNonNeg(input.arrivalScv).toFixed(2))));
  const serviceScv = Math.min(5, Math.max(0, Number(safeNonNeg(input.serviceScv).toFixed(2))));
  const weeklySmeEvalHours = safeClampInt(input.weeklySmeEvalHours, 0, 40);
  const annualChurnPct = Math.round(safeClampUnit(input.annualModelChurnPct) * 100);
  const reviewHoursPerWeek = safeClampInt(input.reviewHoursPerReviewerWeek, 1, 60);
  const autoRoutePct = Math.round(safeClampUnit(input.autoRouteShare) * 100);
  const fpRatePct = Number((safeClampUnit(input.observedFalsePositiveRate) * 100).toFixed(2));
  const realizationPct = Math.round(safeClampUnit(input.capacityRealizationRate) * 100);
  const targetTeamCount = safeClampInt(input.targetTeamCount, 1, 15);
  const pilotWeeks = safeClampInt(input.pilotWeeks, 1, 24);
  const transferWeeks = safeClampInt(input.internalOwnershipTransferWeeks, 1, 24);

  return (
    <Modal
      isOpen={isOpen}
      onClose={onClose}
      testId="assumptions-modal"
      title="Fine-Tune Architecture & Physics"
      subtitle="Adjust provenance coverage, batching, queuing physics, governance gates, and organizational readiness."
      maxWidthClass="max-w-3xl"
    >
      <div className="space-y-6">
        <section className="space-y-2.5" aria-label="Provenance and Batching">
          <h3 className="font-mono text-[11px] font-semibold uppercase tracking-wider text-ink-muted">
            Provenance &amp; Batching
          </h3>
          <SliderControl
            id="ctrl-provenance"
            label="Provenance Coverage"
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
            benchmark="Monolithic batches add (B-1)/(2*arrivalRate)*workHours wait lag before review begins; rolling review (B=1) eliminates batch accumulation delay."
            onChange={(val) => onChange({ batchSize: Math.max(1, Math.round(val)) })}
          />
        </section>

        <section
          className="space-y-2.5 border-t border-border pt-4"
          aria-label="G1 Outcome and Governance Toggles"
        >
          <h3 className="font-mono text-[11px] font-semibold uppercase tracking-wider text-ink-muted">
            G1 Governance &amp; Security Toggles
          </h3>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
            <ToggleRow
              id="g1-has-owner"
              label="Named Executive Owner (G1)"
              hint="Requires P&L accountability to pass Gate 1."
              checked={input.hasExecutiveOwner}
              onChange={(checked) => onChange({ hasExecutiveOwner: checked })}
            />
            <ToggleRow
              id="g1-enterprise-kpi"
              label="Metric Is Enterprise KPI (G1)"
              hint="Uncheck for local 'minutes saved' vanity metric."
              checked={input.metricIsEnterpriseKpi}
              onChange={(checked) => onChange({ metricIsEnterpriseKpi: checked })}
            />
            <ToggleRow
              id="g3-least-privilege"
              label="Least-Privilege Access (G3)"
              hint="RBAC/ABAC scoping across source systems."
              checked={input.hasLeastPrivilegeAccess}
              onChange={(checked) => onChange({ hasLeastPrivilegeAccess: checked })}
            />
            <ToggleRow
              id="g3-audit-trail"
              label="Version-Bound Audit Trail (G3)"
              hint="Immutable prompt, model, and source logging."
              checked={input.hasVersionBoundAuditTrail}
              onChange={(checked) => onChange({ hasVersionBoundAuditTrail: checked })}
            />
            <ToggleRow
              id="g3-shadow-ai"
              label="Shadow-AI Controls (G3)"
              hint="Egress and DLP telemetry (WARN if off)."
              checked={input.hasShadowAiControls}
              onChange={(checked) => onChange({ hasShadowAiControls: checked })}
            />
            <ToggleRow
              id="g6-kill-criteria"
              label="Quantitative Kill Criteria (G6)"
              hint="Pre-committed stop thresholds for pilot exit."
              checked={input.hasQuantitativeKillCriteria}
              onChange={(checked) => onChange({ hasQuantitativeKillCriteria: checked })}
            />
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 pt-1">
            <SliderControl
              id="g6-pilot-weeks"
              label="Pilot Horizon (weeks)"
              value={pilotWeeks}
              min={1}
              max={24}
              step={1}
              displayValue={`${pilotWeeks}w`}
              helperText="Disqualified in G6 if > 12 weeks."
              onChange={(val) => onChange({ pilotWeeks: Math.max(1, Math.round(val)) })}
            />
            <SliderControl
              id="g6-transfer-weeks"
              label="Internal Ownership Transfer (weeks)"
              value={transferWeeks}
              min={1}
              max={24}
              step={1}
              displayValue={`${transferWeeks}w`}
              helperText="WARN if > 8 weeks; DISQUALIFIED if > 16 weeks."
              onChange={(val) =>
                onChange({ internalOwnershipTransferWeeks: Math.max(1, Math.round(val)) })
              }
            />
          </div>
        </section>

        <section
          className="space-y-2.5 border-t border-border pt-4"
          aria-label="Advanced Physics"
        >
          <h3 className="font-mono text-[11px] font-semibold uppercase tracking-wider text-ink-muted">
            Advanced Physics
          </h3>
          <SliderControl
            id="ctrl-arrival-scv"
            label="Arrival Variance (c_a^2)"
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
            label="Service Variance (c_s^2)"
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
            helperText={`Weekly SME rubric cost: $${(weeklySmeEvalHours * safeNonNeg(input.smeHourlyCost)).toLocaleString('en-US')}/wk`}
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
            helperText="Annual prompt and eval maintenance multiplier on monthly infra spend."
            onChange={(val) =>
              onChange({ annualModelChurnPct: Math.max(0, Math.round(val)) / 100 })
            }
          />
          <SliderControl
            id="ctrl-review-hours"
            label="Review Hours / Reviewer / Week"
            value={reviewHoursPerWeek}
            min={1}
            max={60}
            step={1}
            displayValue={`${reviewHoursPerWeek}h/wk`}
            onChange={(val) =>
              onChange({ reviewHoursPerReviewerWeek: Math.max(1, Math.round(val)) })
            }
          />
        </section>

        <section
          className="space-y-2.5 border-t border-border pt-4"
          aria-label="Value Capture and Multi-Team TCO"
        >
          <h3 className="font-mono text-[11px] font-semibold uppercase tracking-wider text-ink-muted">
            Value Capture &amp; Multi-Team TCO
          </h3>
          <SliderControl
            id="ctrl-auto-route"
            label="Auto-Route Share"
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
            label="Observed False-Positive Rate"
            value={fpRatePct}
            min={0}
            max={5}
            step={0.05}
            displayValue={`${fpRatePct.toFixed(2)}%`}
            benchmark="Asymmetric error ceiling equals unit review cost divided by downstream error cost. Exceeding it erases review savings."
            helperText={`Break-even ceiling: ${(safeClampUnit(report.risk.maxTolerableFpRate) * 100).toFixed(2)}% (min precision ${(safeClampUnit(report.risk.minRequiredPrecision) * 100).toFixed(2)}%)`}
            onChange={(val) =>
              onChange({ observedFalsePositiveRate: Math.round(val * 100) / 10_000 })
            }
          />
          <SliderControl
            id="ctrl-realization"
            label="Capacity Realization Rate"
            value={realizationPct}
            min={0}
            max={100}
            step={1}
            displayValue={`${realizationPct}%`}
            benchmark="35% default capacity realization haircut unless demand is backlog-elastic or backed by a formal demand-absorption plan (capped at 15% without a plan)."
            onChange={(val) => onChange({ capacityRealizationRate: Math.round(val) / 100 })}
          />
          <ToggleRow
            id="ctrl-demand-absorption"
            label="Demand-Absorption Plan Committed (G4)"
            hint="Unlocks full capacity realization instead of the 15% unabsorbed cap."
            checked={input.hasDemandAbsorptionPlan}
            onChange={(checked) => onChange({ hasDemandAbsorptionPlan: checked })}
          />
          <SliderControl
            id="ctrl-team-count"
            label="Target Team Count"
            value={targetTeamCount}
            min={1}
            max={15}
            step={1}
            displayValue={`${targetTeamCount} ${targetTeamCount === 1 ? 'team' : 'teams'}`}
            benchmark="Shared SKILL.md/MCP core ($86k + $7k/team) vs. bespoke per-team builds ($88k/team) breaks even at Team 2 (43.2% Year-1 savings)."
            onChange={(val) => onChange({ targetTeamCount: Math.max(1, Math.round(val)) })}
          />
          <ToggleRow
            id="ctrl-shared-foundation"
            label="Uses Shared SKILL.md / MCP Foundation (G5)"
            hint="Prevents Gate 5 bespoke-build warning when scaling to 2 or more teams."
            checked={input.usesSharedSkillFoundation}
            onChange={(checked) => onChange({ usesSharedSkillFoundation: checked })}
          />
        </section>

        <TriadInputs
          input={input}
          triadTrap={report.triadTrap}
          triadDiagnosis={report.triadDiagnosis}
          onChange={onChange}
          embedded
        />

        <div className="flex justify-end border-t border-border pt-4">
          <button
            type="button"
            data-testid="assumptions-modal-done-btn"
            onClick={onClose}
            className="inline-flex min-h-11 w-full sm:w-auto items-center justify-center rounded-lg bg-terracotta-hover px-5 py-2.5 text-xs sm:text-sm font-semibold text-surface hover:bg-ink transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-terracotta cursor-pointer"
          >
            Done
          </button>
        </div>
      </div>
    </Modal>
  );
}
