import { ChevronDown, ChevronUp } from 'lucide-react';
import { useState } from 'react';
import { safeClampInt, safeNonNeg } from '../engine/math.ts';
import type {
  GateEvaluation,
  GateId,
  GateStatus,
  ReadinessReport,
  WorkflowInput,
} from '../types/readiness.ts';
import { sanitizePlainText } from '../utils/sanitize.ts';
import { BenchmarkTooltip } from './BenchmarkTooltip.tsx';
import { buildDiagnosticTakeaway } from './charts/DiagnosticChartStage.tsx';

interface GateAccordionProps {
  gates: GateEvaluation[];
  firstFailedGate: GateId | null;
  input: WorkflowInput;
  report: ReadinessReport;
  onChange: (patch: Partial<WorkflowInput>) => void;
}

const GATE_SHORT_META: Record<GateId, { code: string; shortLabel: string }> = {
  G1_TARGET_OUTCOME: { code: 'G1', shortLabel: 'Outcome' },
  G2_WORKFLOW_DEPENDENCIES: { code: 'G2', shortLabel: 'Queuing' },
  G3_DATA_GOVERNANCE: { code: 'G3', shortLabel: 'Security' },
  G4_VALUE_CAPTURE: { code: 'G4', shortLabel: 'Value' },
  G5_RESOURCE_TCO: { code: 'G5', shortLabel: 'TCO' },
  G6_INVESTMENT_EXIT: { code: 'G6', shortLabel: 'Exit' },
};

const PILL_SURFACE_CLASS: Record<GateStatus, string> = {
  PASS: 'border-status-ready-ink/25 bg-status-ready-bg/65 text-status-ready-ink hover:border-status-ready-ink/50',
  WARN: 'border-status-risk-ink/30 bg-status-risk-bg/75 text-status-risk-ink hover:border-status-risk-ink/60',
  DISQUALIFIED:
    'border-status-blocked-ink/30 bg-status-blocked-bg/75 text-status-blocked-ink hover:border-status-blocked-ink/60',
};

const STATUS_BADGE_CLASS: Record<GateStatus, string> = {
  PASS: 'border-status-ready-ink/25 bg-status-ready-bg text-status-ready-ink',
  WARN: 'border-status-risk-ink/25 bg-status-risk-bg text-status-risk-ink',
  DISQUALIFIED:
    'border-status-blocked-ink/25 bg-status-blocked-bg text-status-blocked-ink',
};

const VERDICT_CALLOUT_META: Record<
  ReadinessReport['overallVerdict'],
  { label: string; badgeClass: string; surfaceClass: string }
> = {
  APPROVED_FOR_CAPITAL: {
    label: 'READY',
    badgeClass: 'border-status-ready-ink/25 bg-status-ready-bg text-status-ready-ink',
    surfaceClass: 'border-status-ready-ink/25 bg-status-ready-bg/45 text-ink',
  },
  CONDITIONAL_PILOT: {
    label: 'AT RISK',
    badgeClass: 'border-status-risk-ink/25 bg-status-risk-bg text-status-risk-ink',
    surfaceClass: 'border-status-risk-ink/30 bg-status-risk-bg/55 text-ink',
  },
  CAPITAL_HOLD: {
    label: 'BLOCKED',
    badgeClass: 'border-status-blocked-ink/25 bg-status-blocked-bg text-status-blocked-ink',
    surfaceClass: 'border-status-blocked-ink/30 bg-status-blocked-bg/55 text-ink',
  },
};

interface BooleanToggleProps {
  id: string;
  label: string;
  checked: boolean;
  hint?: string;
  onChange: (checked: boolean) => void;
}

function BooleanToggle({ id, label, checked, hint, onChange }: BooleanToggleProps) {
  return (
    <label
      htmlFor={id}
      className="flex items-start gap-2.5 rounded-lg border border-border bg-surface p-2.5 cursor-pointer hover:border-terracotta/60 transition-colors"
    >
      <input
        id={id}
        type="checkbox"
        checked={checked}
        onChange={(event) => onChange(event.target.checked)}
        className="mt-0.5 h-4 w-4 shrink-0 rounded border-border accent-terracotta-hover focus:ring-terracotta"
      />
      <span className="min-w-0 space-y-0.5">
        <span className="block text-xs font-medium text-ink break-words">
          {label}
        </span>
        {hint ? (
          <span className="block text-[11px] text-ink-muted break-words">
            {hint}
          </span>
        ) : null}
      </span>
    </label>
  );
}

interface WeekThresholdInputProps {
  id: string;
  label: string;
  value: number;
  max: number;
  thresholdHint: string;
  onChange: (value: number) => void;
}

function WeekThresholdInput({
  id,
  label,
  value,
  max,
  thresholdHint,
  onChange,
}: WeekThresholdInputProps) {
  const safeValue = safeClampInt(value, 1, max);
  const [draft, setDraft] = useState<string | null>(null);

  return (
    <div className="rounded-lg border border-border bg-surface p-2.5 space-y-1.5">
      <div className="flex items-center justify-between gap-2">
        <label htmlFor={id} className="text-xs font-medium text-ink">
          {label}
        </label>
        <span className="font-mono text-xs font-semibold text-terracotta-hover tabular-nums">
          {safeValue}w
        </span>
      </div>
      <div className="flex items-center gap-2.5">
        <input
          id={id}
          type="range"
          min={1}
          max={max}
          step={1}
          value={safeValue}
          onChange={(event) => {
            setDraft(null);
            onChange(Number(event.target.value));
          }}
          className="w-full min-w-0 cursor-pointer"
        />
        <input
          aria-label={`${label} numeric input`}
          type="number"
          min={1}
          max={max}
          step={1}
          value={draft ?? safeValue}
          onChange={(event) => {
            const raw = event.target.value;
            setDraft(raw);
            if (raw.trim() === '') {
              return;
            }
            const parsed = Number(raw);
            if (Number.isFinite(parsed)) {
              onChange(Math.max(1, Math.min(max, Math.round(parsed))));
            }
          }}
          onBlur={() => setDraft(null)}
          className="w-16 shrink-0 rounded border border-border bg-canvas px-2 py-1 text-right font-mono text-xs text-ink tabular-nums focus:border-terracotta-hover focus:outline-none"
        />
      </div>
      <p className="text-[11px] text-ink-muted">{thresholdHint}</p>
    </div>
  );
}

function getPrimaryBottleneckGate(
  gates: GateEvaluation[],
  firstFailedGate: GateId | null,
): GateId | null {
  if (firstFailedGate) {
    return firstFailedGate;
  }
  const firstWarn = gates.find((gate) => gate.status === 'WARN');
  return firstWarn ? firstWarn.id : null;
}

/**
 * Act 2 exception-first gate strip: highlights DISQUALIFIED/WARN gates prominently,
 * auto-expands the #1 bottleneck gate, and collapses passing gates into a quiet disclosure pill.
 */
export function GateAccordion({
  gates,
  firstFailedGate,
  input,
  report,
  onChange,
}: GateAccordionProps) {
  const autoTargetGateId = getPrimaryBottleneckGate(gates, firstFailedGate);
  const [expandedGateId, setExpandedGateId] = useState<GateId | null>(autoTargetGateId);
  const [prevAutoTarget, setPrevAutoTarget] = useState<GateId | null>(autoTargetGateId);
  const [showPassingGates, setShowPassingGates] = useState(false);

  if (prevAutoTarget !== autoTargetGateId) {
    setPrevAutoTarget(autoTargetGateId);
    if (autoTargetGateId !== null) {
      setExpandedGateId(autoTargetGateId);
    }
  }

  function toggleGate(gateId: GateId) {
    setExpandedGateId((prev) => (prev === gateId ? null : gateId));
  }

  function renderGateControls(gateId: GateId) {
    switch (gateId) {
      case 'G1_TARGET_OUTCOME': {
        return (
          <div className="space-y-2.5 pt-2.5 border-t border-border">
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
              <BooleanToggle
                id="g1-has-owner"
                label="Named Executive Owner"
                hint="Requires P&L accountability to pass Gate 1."
                checked={input.hasExecutiveOwner}
                onChange={(checked) => onChange({ hasExecutiveOwner: checked })}
              />
              <BooleanToggle
                id="g1-enterprise-kpi"
                label="Metric Is Enterprise KPI"
                hint="Uncheck for local 'minutes saved' vanity metric."
                checked={input.metricIsEnterpriseKpi}
                onChange={(checked) => onChange({ metricIsEnterpriseKpi: checked })}
              />
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
              <div className="min-w-0 space-y-1">
                <label
                  htmlFor="g1-owner-role"
                  className="block text-[11px] font-medium text-ink-muted"
                >
                  Executive Owner Role
                </label>
                <input
                  id="g1-owner-role"
                  type="text"
                  maxLength={80}
                  value={input.executiveOwnerRole}
                  onChange={(event) => onChange({ executiveOwnerRole: event.target.value })}
                  placeholder="e.g. Chief Credit Officer"
                  className="w-full rounded-lg border border-border bg-surface px-2.5 py-1.5 text-xs text-ink placeholder:text-ink-muted/60 focus:border-terracotta-hover focus:outline-none"
                />
              </div>
              <div className="min-w-0 space-y-1">
                <label
                  htmlFor="g1-target-metric"
                  className="block text-[11px] font-medium text-ink-muted"
                >
                  Target Enterprise Metric
                </label>
                <input
                  id="g1-target-metric"
                  type="text"
                  maxLength={100}
                  value={input.targetMetricName}
                  onChange={(event) => onChange({ targetMetricName: event.target.value })}
                  placeholder="e.g. Credit Decision Turnaround SLA"
                  className="w-full rounded-lg border border-border bg-surface px-2.5 py-1.5 text-xs text-ink placeholder:text-ink-muted/60 focus:border-terracotta-hover focus:outline-none"
                />
              </div>
            </div>
          </div>
        );
      }
      case 'G2_WORKFLOW_DEPENDENCIES': {
        const safeBatchSize = safeClampInt(input.batchSize, 1, 10_000);
        const naiveGainLabel = Number.isFinite(report.naiveVsBaselineCycleGainPct)
          ? report.naiveVsBaselineCycleGainPct.toFixed(1)
          : '0.0';
        return (
          <div className="pt-2.5 border-t border-border grid grid-cols-2 sm:grid-cols-3 gap-2 text-xs">
            <div className="rounded-lg border border-border bg-surface p-2.5">
              <div className="font-mono text-[11px] text-ink-muted">Bridged ρ</div>
              <div className="font-mono font-semibold text-ink tabular-nums">
                {Number.isFinite(report.aiBridged.utilization)
                  ? report.aiBridged.utilization.toFixed(3)
                  : '∞'}
              </div>
            </div>
            <div className="rounded-lg border border-border bg-surface p-2.5">
              <div className="font-mono text-[11px] text-ink-muted">AI-Naive Gain</div>
              <div className="font-mono font-semibold text-ink tabular-nums">
                {naiveGainLabel}%
              </div>
            </div>
            <div className="col-span-2 sm:col-span-1 rounded-lg border border-border bg-surface p-2.5">
              <div className="font-mono text-[11px] text-ink-muted">Batch Size (B)</div>
              <div className="font-mono font-semibold text-ink tabular-nums">
                {safeBatchSize}{' '}
                {safeBatchSize > 1 ? '(Rolling = 1 in Bridged)' : '(Rolling)'}
              </div>
            </div>
          </div>
        );
      }
      case 'G3_DATA_GOVERNANCE': {
        return (
          <div className="space-y-2.5 pt-2.5 border-t border-border">
            <div className="flex items-center gap-1.5 text-[11px] font-medium text-ink-muted">
              <span>Security & Audit Controls</span>
              <BenchmarkTooltip
                label="Gate 3 security governance"
                benchmark="AvePoint (2025): 88.4% of organizations experienced an AI agent security/data breach, and governance gaps impose an average 5.92-month deployment delay."
              />
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
              <BooleanToggle
                id="g3-least-privilege"
                label="Least-Privilege Access"
                hint="RBAC/ABAC scoping"
                checked={input.hasLeastPrivilegeAccess}
                onChange={(checked) => onChange({ hasLeastPrivilegeAccess: checked })}
              />
              <BooleanToggle
                id="g3-audit-trail"
                label="Version-Bound Audit Trail"
                hint="Prompt/model/source logs"
                checked={input.hasVersionBoundAuditTrail}
                onChange={(checked) => onChange({ hasVersionBoundAuditTrail: checked })}
              />
              <BooleanToggle
                id="g3-shadow-ai"
                label="Shadow-AI Controls"
                hint="Egress/DLP telemetry (WARN if off)"
                checked={input.hasShadowAiControls}
                onChange={(checked) => onChange({ hasShadowAiControls: checked })}
              />
            </div>
          </div>
        );
      }
      case 'G4_VALUE_CAPTURE': {
        return (
          <div className="space-y-2.5 pt-2.5 border-t border-border">
            <div className="grid grid-cols-2 sm:grid-cols-3 gap-2 text-xs">
              <div className="rounded-lg border border-border bg-surface p-2.5">
                <div className="font-mono text-[11px] text-ink-muted">Break-Even FP Ceiling</div>
                <div className="font-mono font-semibold text-ink tabular-nums">
                  {(report.risk.maxTolerableFpRate * 100).toFixed(2)}%
                </div>
              </div>
              <div className="rounded-lg border border-border bg-surface p-2.5">
                <div className="font-mono text-[11px] text-ink-muted">Min Precision</div>
                <div className="font-mono font-semibold text-ink tabular-nums">
                  {(report.risk.minRequiredPrecision * 100).toFixed(2)}%
                </div>
              </div>
              <div className="col-span-2 sm:col-span-1 rounded-lg border border-border bg-surface p-2.5">
                <div className="font-mono text-[11px] text-ink-muted">Realized Savings</div>
                <div className="font-mono font-semibold text-ink tabular-nums">
                  ${report.risk.weeklyRealizedSavings.toFixed(0)}/wk
                </div>
              </div>
            </div>
            <BooleanToggle
              id="g4-demand-plan"
              label="Demand-Absorption Plan Active"
              hint="Without a plan, effective capacity realization is capped at 15% and <25% disqualifies Gate 4."
              checked={input.hasDemandAbsorptionPlan}
              onChange={(checked) => onChange({ hasDemandAbsorptionPlan: checked })}
            />
          </div>
        );
      }
      case 'G5_RESOURCE_TCO': {
        const weeklySmeCost =
          safeNonNeg(input.weeklySmeEvalHours) * safeNonNeg(input.smeHourlyCost);
        return (
          <div className="pt-2.5 border-t border-border grid grid-cols-1 sm:grid-cols-3 gap-2 text-xs">
            <div className="rounded-lg border border-border bg-surface p-2.5">
              <div className="font-mono text-[11px] text-ink-muted">Weekly SME Eval Cost</div>
              <div className="font-mono font-semibold text-ink tabular-nums">
                ${weeklySmeCost.toFixed(0)}/wk
              </div>
            </div>
            <div className="rounded-lg border border-border bg-surface p-2.5">
              <div className="font-mono text-[11px] text-ink-muted">Gross Labor Saved</div>
              <div className="font-mono font-semibold text-ink tabular-nums">
                ${report.risk.weeklyGrossSavings.toFixed(0)}/wk
              </div>
            </div>
            <div className="rounded-lg border border-border bg-surface p-2.5">
              <div className="font-mono text-[11px] text-ink-muted">Shared Break-Even</div>
              <div className="font-mono font-semibold text-terracotta-hover tabular-nums">
                {report.tcoBreakEvenTeam ? `Team ${report.tcoBreakEvenTeam}` : 'N/A'}
              </div>
            </div>
          </div>
        );
      }
      case 'G6_INVESTMENT_EXIT': {
        return (
          <div className="space-y-2.5 pt-2.5 border-t border-border">
            <BooleanToggle
              id="g6-kill-criteria"
              label="Quantitative Kill Criteria Committed"
              hint="Requires explicit pre-committed stop thresholds to pass Gate 6."
              checked={input.hasQuantitativeKillCriteria}
              onChange={(checked) => onChange({ hasQuantitativeKillCriteria: checked })}
            />
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
              <WeekThresholdInput
                id="g6-pilot-weeks"
                label="Pilot Horizon"
                value={input.pilotWeeks}
                max={24}
                thresholdHint="Disqualified if > 12 weeks."
                onChange={(value) => onChange({ pilotWeeks: value })}
              />
              <WeekThresholdInput
                id="g6-transfer-weeks"
                label="Internal Ownership Transfer"
                value={input.internalOwnershipTransferWeeks}
                max={24}
                thresholdHint="WARN if > 8 weeks; DISQUALIFIED if > 16 weeks."
                onChange={(value) => onChange({ internalOwnershipTransferWeeks: value })}
              />
            </div>
          </div>
        );
      }
      default: {
        const exhaustive: never = gateId;
        return exhaustive;
      }
    }
  }

  const flaggedGates = [
    ...gates.filter((gate) => gate.status === 'DISQUALIFIED'),
    ...gates.filter((gate) => gate.status === 'WARN'),
  ];
  const passingGates = gates.filter((gate) => gate.status === 'PASS');

  const expandedGate =
    expandedGateId !== null
      ? gates.find((gate) => gate.id === expandedGateId) ?? null
      : null;

  const calloutMeta = VERDICT_CALLOUT_META[report.overallVerdict];
  const diagnosisText = buildDiagnosticTakeaway(input, report);

  function renderGatePill(gate: GateEvaluation, isProminent: boolean) {
    const isExpanded = expandedGate?.id === gate.id;
    const panelId = `gate-panel-${gate.id}`;
    const meta = GATE_SHORT_META[gate.id];

    return (
      <li
        key={gate.id}
        data-testid={`gate-item-${gate.id}`}
        className="min-w-0"
      >
        <button
          type="button"
          data-testid={`gate-pill-${gate.id}`}
          aria-label={`${meta.code}: ${gate.name} (${gate.status})`}
          aria-expanded={isExpanded}
          aria-controls={panelId}
          onClick={() => toggleGate(gate.id)}
          className={`w-full min-h-11 rounded-lg px-2.5 py-2 text-left transition-all cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-terracotta ${
            isProminent ? 'border-2 shadow-xs' : 'border'
          } ${PILL_SURFACE_CLASS[gate.status]} ${
            isExpanded
              ? 'ring-2 ring-terracotta border-terracotta-hover shadow-xs'
              : ''
          }`}
        >
          <div className="flex items-center justify-between gap-1">
            <span className="font-mono text-xs font-bold tracking-tight">
              {meta.code}
            </span>
            {isExpanded ? (
              <ChevronUp className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
            ) : (
              <ChevronDown className="h-3.5 w-3.5 shrink-0 opacity-70" aria-hidden="true" />
            )}
          </div>
          <div className="mt-0.5 truncate text-[11px] font-medium text-ink">
            {isProminent ? gate.name : meta.shortLabel}
          </div>
          <span
            data-testid={`gate-status-${gate.id}`}
            className={`mt-1 inline-flex max-w-full items-center truncate rounded border px-1.5 py-0.5 font-mono text-[9px] font-bold tracking-wide ${STATUS_BADGE_CLASS[gate.status]}`}
          >
            {gate.status}
          </span>
        </button>
      </li>
    );
  }

  const passingPillLabel =
    flaggedGates.length > 0
      ? `✓ ${passingGates.length} other ${passingGates.length === 1 ? 'gate' : 'gates'} passing`
      : `✓ All ${passingGates.length} gates passing`;

  return (
    <section
      aria-label="Step 2: Spot the Bottleneck"
      data-testid="gate-strip-section"
      className="rounded-xl border border-border bg-surface p-4 sm:p-5 space-y-4"
    >
      <div className="flex flex-col gap-1 sm:flex-row sm:items-end sm:justify-between">
        <div className="min-w-0 space-y-1">
          <p className="font-mono text-xs font-semibold uppercase tracking-wider text-terracotta">
            STEP 2 OF 4 · SPOT THE BOTTLENECK
          </p>
          <h2 className="font-serif text-lg sm:text-xl leading-snug text-ink">
            Here is what happens when Monday traffic hits your current setup:
          </h2>
        </div>
        <span className="font-mono text-[11px] font-medium text-ink-muted shrink-0 tabular-nums">
          {report.passedGateCount} / {gates.length} cleared
        </span>
      </div>

      <div
        data-testid="act2-diagnosis-callout"
        className={`rounded-xl border p-3.5 sm:p-4 flex flex-col sm:flex-row sm:items-center gap-2.5 ${calloutMeta.surfaceClass}`}
      >
        <span
          className={`inline-flex shrink-0 self-start sm:self-center items-center rounded-full border px-2.5 py-0.5 font-mono text-[11px] font-bold tracking-wide ${calloutMeta.badgeClass}`}
        >
          {calloutMeta.label}
        </span>
        <p className="text-xs sm:text-sm leading-relaxed text-ink break-words">
          {diagnosisText}
        </p>
      </div>

      <div data-testid="gate-pill-strip" className="space-y-2.5">
        {flaggedGates.length > 0 ? (
          <div className="space-y-1.5">
            <div className="font-mono text-[11px] font-semibold uppercase tracking-wider text-ink-muted">
              Bottlenecks &amp; Warnings ({flaggedGates.length})
            </div>
            <ol
              data-testid="flagged-gate-strip"
              className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 gap-2"
            >
              {flaggedGates.map((gate) => renderGatePill(gate, true))}
            </ol>
          </div>
        ) : null}

        {passingGates.length > 0 ? (
          <div className="space-y-2">
            <button
              type="button"
              data-testid="passing-gates-toggle"
              aria-expanded={showPassingGates}
              aria-controls="passing-gates-list"
              onClick={() => setShowPassingGates((prev) => !prev)}
              className="w-full min-h-11 flex items-center justify-between gap-2 rounded-lg border border-status-ready-ink/25 bg-status-ready-bg/45 px-3 py-2 text-left text-xs font-medium text-status-ready-ink hover:border-status-ready-ink/50 transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-terracotta cursor-pointer"
            >
              <span className="min-w-0 truncate">{passingPillLabel}</span>
              <span className="inline-flex items-center gap-1 shrink-0 font-mono text-[11px] text-ink-muted">
                <span>{showPassingGates ? 'Hide' : 'Click to inspect'}</span>
                {showPassingGates ? (
                  <ChevronUp className="h-3.5 w-3.5" aria-hidden="true" />
                ) : (
                  <ChevronDown className="h-3.5 w-3.5" aria-hidden="true" />
                )}
              </span>
            </button>

            {showPassingGates ? (
              <ol
                id="passing-gates-list"
                data-testid="passing-gate-strip"
                className="grid grid-cols-2 sm:grid-cols-3 gap-2"
              >
                {passingGates.map((gate) => renderGatePill(gate, false))}
              </ol>
            ) : null}
          </div>
        ) : null}
      </div>

      {expandedGate ? (
        <div
          id={`gate-panel-${expandedGate.id}`}
          data-testid="gate-detail-panel"
          data-gate-id={expandedGate.id}
          className="rounded-lg border border-border bg-canvas/70 p-3.5 sm:p-4 space-y-3"
        >
          <div className="flex flex-col gap-1.5 sm:flex-row sm:items-start sm:justify-between">
            <div className="min-w-0 space-y-1">
              <div className="flex flex-wrap items-center gap-1.5">
                <span className="inline-flex items-center rounded bg-ink px-1.5 py-0.5 font-mono text-[10px] font-bold text-surface">
                  {GATE_SHORT_META[expandedGate.id].code}
                </span>
                <h3 className="font-serif text-sm sm:text-base text-ink break-words">
                  {expandedGate.name}
                </h3>
                <span
                  className={`inline-flex items-center rounded border px-1.5 py-0.5 font-mono text-[10px] font-bold tracking-wide ${STATUS_BADGE_CLASS[expandedGate.status]}`}
                >
                  {expandedGate.status}
                </span>
              </div>
              <p className="text-xs text-ink-muted break-words">
                {sanitizePlainText(expandedGate.headline, 300)}
              </p>
            </div>
            <span className="inline-flex shrink-0 self-start items-center rounded border border-border bg-surface px-2 py-0.5 font-mono text-[10px] font-medium text-ink-muted">
              {expandedGate.kortexStage}
            </span>
          </div>

          {expandedGate.disqualifierReason ? (
            <div
              role="alert"
              className="rounded-lg border border-status-blocked-ink/30 bg-status-blocked-bg p-2.5 text-xs text-status-blocked-ink break-words"
            >
              {sanitizePlainText(expandedGate.disqualifierReason, 500)}
            </div>
          ) : null}

          <div className="rounded-lg border border-border bg-surface p-2.5 text-xs space-y-1">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <span className="font-semibold text-terracotta-hover">
                Remediation Action
              </span>
              <span className="font-mono text-[11px] text-ink-muted">
                Kortex Stage: {expandedGate.kortexStage}
              </span>
            </div>
            <p className="text-ink-muted leading-relaxed break-words">
              {expandedGate.remediationAction}
            </p>
          </div>

          {renderGateControls(expandedGate.id)}
        </div>
      ) : null}
    </section>
  );
}
