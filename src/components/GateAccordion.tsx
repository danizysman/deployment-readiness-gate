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

interface GateAccordionProps {
  gates: GateEvaluation[];
  firstFailedGate: GateId | null;
  input: WorkflowInput;
  report: ReadinessReport;
  onChange: (patch: Partial<WorkflowInput>) => void;
}

const STATUS_BADGE_CLASS: Record<GateStatus, string> = {
  PASS: 'border-kortex-pass/40 bg-kortex-pass/15 text-kortex-pass',
  WARN: 'border-kortex-warn/40 bg-kortex-warn/15 text-kortex-warn',
  DISQUALIFIED: 'border-kortex-fail/40 bg-kortex-fail/15 text-kortex-fail',
};

const STEP_DOT_CLASS: Record<GateStatus, string> = {
  PASS: 'bg-kortex-pass text-slate-950',
  WARN: 'bg-kortex-warn text-slate-950',
  DISQUALIFIED: 'bg-kortex-fail text-white',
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
      className="flex items-start gap-2.5 rounded-lg border border-kortex-border bg-kortex-surface/70 p-2.5 cursor-pointer hover:border-slate-600 transition-colors"
    >
      <input
        id={id}
        type="checkbox"
        checked={checked}
        onChange={(event) => onChange(event.target.checked)}
        className="mt-0.5 h-4 w-4 shrink-0 rounded border-slate-600 bg-kortex-bg text-kortex-accent focus:ring-kortex-accent"
      />
      <span className="min-w-0 space-y-0.5">
        <span className="block text-xs font-medium text-slate-100 break-words">
          {label}
        </span>
        {hint ? (
          <span className="block text-[11px] text-slate-400 break-words">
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
    <div className="rounded-lg border border-kortex-border bg-kortex-surface/70 p-2.5 space-y-1.5">
      <div className="flex items-center justify-between gap-2">
        <label htmlFor={id} className="text-xs font-medium text-slate-100">
          {label}
        </label>
        <span className="text-xs font-semibold text-kortex-accent tabular-nums">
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
          className="w-16 shrink-0 rounded border border-kortex-border bg-kortex-bg px-2 py-1 text-right text-xs text-slate-100 tabular-nums focus:border-kortex-accent focus:outline-none"
        />
      </div>
      <p className="text-[11px] text-slate-400">{thresholdHint}</p>
    </div>
  );
}

function getInitialExpandedGates(
  gates: GateEvaluation[],
  firstFailedGate: GateId | null,
): Set<GateId> {
  if (firstFailedGate) {
    return new Set([firstFailedGate]);
  }
  const firstWarn = gates.find((gate) => gate.status === 'WARN');
  if (firstWarn) {
    return new Set([firstWarn.id]);
  }
  return new Set(['G1_TARGET_OUTCOME']);
}

/**
 * Interactive 6-gate sequential stepper with live disqualifier callouts and inline governance controls.
 */
export function GateAccordion({
  gates,
  firstFailedGate,
  input,
  report,
  onChange,
}: GateAccordionProps) {
  const [expandedGates, setExpandedGates] = useState<Set<GateId>>(() =>
    getInitialExpandedGates(gates, firstFailedGate),
  );

  function toggleGate(gateId: GateId) {
    setExpandedGates((prev) => {
      const next = new Set(prev);
      if (next.has(gateId)) {
        next.delete(gateId);
      } else {
        next.add(gateId);
      }
      return next;
    });
  }

  function renderGateControls(gateId: GateId) {
    switch (gateId) {
      case 'G1_TARGET_OUTCOME': {
        return (
          <div className="space-y-2.5 pt-2 border-t border-kortex-border/70">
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
                  className="block text-[11px] font-medium text-slate-300"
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
                  className="w-full rounded-lg border border-kortex-border bg-kortex-bg px-2.5 py-1.5 text-xs text-slate-100 placeholder:text-slate-500 focus:border-kortex-accent focus:outline-none"
                />
              </div>
              <div className="min-w-0 space-y-1">
                <label
                  htmlFor="g1-target-metric"
                  className="block text-[11px] font-medium text-slate-300"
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
                  className="w-full rounded-lg border border-kortex-border bg-kortex-bg px-2.5 py-1.5 text-xs text-slate-100 placeholder:text-slate-500 focus:border-kortex-accent focus:outline-none"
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
          <div className="pt-2 border-t border-kortex-border/70 grid grid-cols-2 sm:grid-cols-3 gap-2 text-xs">
            <div className="rounded-lg border border-kortex-border bg-kortex-bg/70 p-2">
              <div className="text-[11px] text-slate-400">Bridged ρ</div>
              <div className="font-semibold text-white tabular-nums">
                {Number.isFinite(report.aiBridged.utilization)
                  ? report.aiBridged.utilization.toFixed(3)
                  : '∞'}
              </div>
            </div>
            <div className="rounded-lg border border-kortex-border bg-kortex-bg/70 p-2">
              <div className="text-[11px] text-slate-400">AI-Naive Gain</div>
              <div className="font-semibold text-white tabular-nums">
                {naiveGainLabel}%
              </div>
            </div>
            <div className="col-span-2 sm:col-span-1 rounded-lg border border-kortex-border bg-kortex-bg/70 p-2">
              <div className="text-[11px] text-slate-400">Batch Size (B)</div>
              <div className="font-semibold text-white tabular-nums">
                {safeBatchSize}{' '}
                {safeBatchSize > 1 ? '(Rolling = 1 in Bridged)' : '(Rolling)'}
              </div>
            </div>
          </div>
        );
      }
      case 'G3_DATA_GOVERNANCE': {
        return (
          <div className="space-y-2.5 pt-2 border-t border-kortex-border/70">
            <div className="flex items-center gap-1.5 text-[11px] font-medium text-slate-300">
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
          <div className="space-y-2.5 pt-2 border-t border-kortex-border/70">
            <div className="grid grid-cols-2 sm:grid-cols-3 gap-2 text-xs">
              <div className="rounded-lg border border-kortex-border bg-kortex-bg/70 p-2">
                <div className="text-[11px] text-slate-400">Break-Even FP Ceiling</div>
                <div className="font-semibold text-white tabular-nums">
                  {(report.risk.maxTolerableFpRate * 100).toFixed(2)}%
                </div>
              </div>
              <div className="rounded-lg border border-kortex-border bg-kortex-bg/70 p-2">
                <div className="text-[11px] text-slate-400">Min Precision</div>
                <div className="font-semibold text-white tabular-nums">
                  {(report.risk.minRequiredPrecision * 100).toFixed(2)}%
                </div>
              </div>
              <div className="col-span-2 sm:col-span-1 rounded-lg border border-kortex-border bg-kortex-bg/70 p-2">
                <div className="text-[11px] text-slate-400">Realized Savings</div>
                <div className="font-semibold text-white tabular-nums">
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
          <div className="pt-2 border-t border-kortex-border/70 grid grid-cols-1 sm:grid-cols-3 gap-2 text-xs">
            <div className="rounded-lg border border-kortex-border bg-kortex-bg/70 p-2">
              <div className="text-[11px] text-slate-400">Weekly SME Eval Cost</div>
              <div className="font-semibold text-white tabular-nums">
                ${weeklySmeCost.toFixed(0)}/wk
              </div>
            </div>
            <div className="rounded-lg border border-kortex-border bg-kortex-bg/70 p-2">
              <div className="text-[11px] text-slate-400">Gross Labor Saved</div>
              <div className="font-semibold text-white tabular-nums">
                ${report.risk.weeklyGrossSavings.toFixed(0)}/wk
              </div>
            </div>
            <div className="rounded-lg border border-kortex-border bg-kortex-bg/70 p-2">
              <div className="text-[11px] text-slate-400">Shared Break-Even</div>
              <div className="font-semibold text-kortex-accent tabular-nums">
                {report.tcoBreakEvenTeam ? `Team ${report.tcoBreakEvenTeam}` : 'N/A'}
              </div>
            </div>
          </div>
        );
      }
      case 'G6_INVESTMENT_EXIT': {
        return (
          <div className="space-y-2.5 pt-2 border-t border-kortex-border/70">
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

  return (
    <section
      aria-label="Six-Gate Capital Stepper"
      className="rounded-xl border border-kortex-border bg-kortex-surface p-4 sm:p-5 space-y-3"
    >
      <div className="flex items-center justify-between gap-2">
        <div className="min-w-0">
          <h2 className="text-sm sm:text-base font-semibold text-white">
            Sequential 6-Gate Capital Audit
          </h2>
          <p className="text-xs text-slate-400">
            Click any gate to inspect remediation actions or toggle governance thresholds.
          </p>
        </div>
      </div>

      <ol className="space-y-2.5">
        {gates.map((gate, index) => {
          const isExpanded = expandedGates.has(gate.id);
          const panelId = `gate-panel-${gate.id}`;

          return (
            <li
              key={gate.id}
              data-testid={`gate-item-${gate.id}`}
              className="rounded-lg border border-kortex-border bg-kortex-bg/60 overflow-hidden"
            >
              <button
                type="button"
                aria-expanded={isExpanded}
                aria-controls={panelId}
                onClick={() => toggleGate(gate.id)}
                className="w-full text-left p-3 sm:p-3.5 flex items-start gap-3 hover:bg-kortex-bg transition-colors"
              >
                <span
                  aria-hidden="true"
                  className={`mt-0.5 flex h-6 w-6 shrink-0 items-center justify-center rounded-full text-xs font-bold tabular-nums ${STEP_DOT_CLASS[gate.status]}`}
                >
                  {index + 1}
                </span>

                <div className="min-w-0 flex-1 space-y-1">
                  <div className="flex flex-wrap items-center gap-1.5">
                    <span className="text-xs sm:text-sm font-semibold text-white break-words">
                      {gate.name}
                    </span>
                    <span
                      data-testid={`gate-status-${gate.id}`}
                      className={`inline-flex items-center rounded border px-1.5 py-0.5 text-[10px] font-bold tracking-wide ${STATUS_BADGE_CLASS[gate.status]}`}
                    >
                      {gate.status}
                    </span>
                    <span className="inline-flex items-center rounded border border-kortex-border bg-kortex-surface px-1.5 py-0.5 text-[10px] font-medium text-slate-300">
                      {gate.kortexStage}
                    </span>
                  </div>
                  <p className="text-xs text-slate-300 break-words">
                    {sanitizePlainText(gate.headline, 300)}
                  </p>
                </div>

                <span className="mt-1 shrink-0 text-slate-400">
                  {isExpanded ? (
                    <ChevronUp className="h-4 w-4" aria-hidden="true" />
                  ) : (
                    <ChevronDown className="h-4 w-4" aria-hidden="true" />
                  )}
                </span>
              </button>

              {isExpanded ? (
                <div
                  id={panelId}
                  className="border-t border-kortex-border bg-kortex-bg/90 p-3 sm:p-3.5 space-y-3"
                >
                  {gate.disqualifierReason ? (
                    <div
                      role="alert"
                      className="rounded-lg border border-kortex-fail/40 bg-kortex-fail/10 p-2.5 text-xs text-red-100 break-words"
                    >
                      {sanitizePlainText(gate.disqualifierReason, 500)}
                    </div>
                  ) : null}

                  <div className="rounded-lg border border-kortex-border bg-kortex-surface/50 p-2.5 text-xs space-y-1">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <span className="font-semibold text-kortex-accent">
                        Remediation Action
                      </span>
                      <span className="text-[11px] text-slate-400">
                        Kortex Stage: {gate.kortexStage}
                      </span>
                    </div>
                    <p className="text-slate-300 leading-relaxed break-words">
                      {gate.remediationAction}
                    </p>
                  </div>

                  {renderGateControls(gate.id)}
                </div>
              ) : null}
            </li>
          );
        })}
      </ol>
    </section>
  );
}
