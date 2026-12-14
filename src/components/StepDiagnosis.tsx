import { ArrowRight, BarChart3, ChevronDown, ChevronUp } from 'lucide-react';
import { useState } from 'react';
import { computeCycleGainPct } from '../engine/index.ts';
import { safeClampInt, safeClampUnit, safeNonNeg } from '../engine/math.ts';
import type {
  GateEvaluation,
  GateId,
  GateStatus,
  ReadinessReport,
  WorkflowInput,
} from '../types/readiness.ts';
import { sanitizePlainText } from '../utils/sanitize.ts';
import { VERDICT_META, VerdictBadge } from './VerdictBadge.tsx';
import { buildDiagnosticTakeaway } from './charts/DiagnosticChartStage.tsx';

interface StepDiagnosisProps {
  input: WorkflowInput;
  report: ReadinessReport;
  onInspectProofChart: () => void;
  onNextStep: () => void;
}

const GATE_SHORT_CODE: Record<GateId, string> = {
  G1_TARGET_OUTCOME: 'G1',
  G2_WORKFLOW_DEPENDENCIES: 'G2',
  G3_DATA_GOVERNANCE: 'G3',
  G4_VALUE_CAPTURE: 'G4',
  G5_RESOURCE_TCO: 'G5',
  G6_INVESTMENT_EXIT: 'G6',
};

const STATUS_BADGE_CLASS: Record<GateStatus, string> = {
  PASS: 'border-status-ready-ink/25 bg-status-ready-bg text-status-ready-ink',
  WARN: 'border-status-risk-ink/25 bg-status-risk-bg text-status-risk-ink',
  DISQUALIFIED:
    'border-status-blocked-ink/25 bg-status-blocked-bg text-status-blocked-ink',
};

const GATE_WHAT_IT_CHECKS: Record<GateId, string> = {
  G1_TARGET_OUTCOME:
    'Verifies that a named executive owns P&L outcomes and measures an enterprise KPI rather than vanity time saved.',
  G2_WORKFLOW_DEPENDENCIES:
    'Checks whether pooled human reviewers can absorb weekly volume without unstable queues, batch lag, or sub-15% cycle gains.',
  G3_DATA_GOVERNANCE:
    'Confirms least-privilege access boundaries, version-bound audit logs, and shadow-AI egress controls.',
  G4_VALUE_CAPTURE:
    'Tests whether auto-route false positives stay below the break-even error ceiling and whether saved hours convert into realized net value.',
  G5_RESOURCE_TCO:
    'Ensures weekly SME evaluation overhead stays below gross labor savings and checks multi-team foundation scaling.',
  G6_INVESTMENT_EXIT:
    'Enforces quantitative kill criteria, a bounded 12-week pilot horizon, and timely internal ownership transfer.',
};

function formatDollars(amount: number): string {
  if (!Number.isFinite(amount)) {
    return '$∞';
  }
  const rounded = Math.round(amount);
  const abs = Math.abs(rounded).toLocaleString('en-US');
  return rounded < 0 ? `-$${abs}` : `$${abs}`;
}

function buildCurrentVsTarget(
  gateId: GateId,
  input: WorkflowInput,
  report: ReadinessReport,
): string {
  switch (gateId) {
    case 'G1_TARGET_OUTCOME': {
      const ownerStatus =
        input.hasExecutiveOwner && input.executiveOwnerRole.trim() !== ''
          ? sanitizePlainText(input.executiveOwnerRole, 80)
          : 'No named owner';
      const metricType = input.metricIsEnterpriseKpi
        ? 'Enterprise KPI'
        : 'Local time-saved metric';
      return `Current: ${ownerStatus} (${metricType}) | Target: Named P&L owner + Enterprise KPI`;
    }
    case 'G2_WORKFLOW_DEPENDENCIES': {
      const util = Number.isFinite(report.aiBridged.utilization)
        ? report.aiBridged.utilization.toFixed(2)
        : '∞';
      const batch = safeClampInt(input.batchSize, 1, 10_000);
      const gain = computeCycleGainPct(
        report.baseline.totalCycleHours,
        report.aiBridged.totalCycleHours,
      );
      return `Current: Utilization ${util}, batch size ${batch}, cycle gain ${gain.toFixed(1)}% | Target: Utilization < 0.80, batch size 1, gain >= 15%`;
    }
    case 'G3_DATA_GOVERNANCE': {
      const activeCount = [
        input.hasLeastPrivilegeAccess,
        input.hasVersionBoundAuditTrail,
        input.hasShadowAiControls,
      ].filter(Boolean).length;
      return `Current: ${activeCount}/3 security controls active | Target: 3/3 controls (least privilege, audit trail, shadow-AI telemetry)`;
    }
    case 'G4_VALUE_CAPTURE': {
      const fpPct = (safeClampUnit(input.observedFalsePositiveRate) * 100).toFixed(2);
      const ceilingPct = (safeClampUnit(report.risk.maxTolerableFpRate) * 100).toFixed(2);
      const netWeekly = formatDollars(report.risk.weeklyNetEconomicValue);
      return `Current: Net value ${netWeekly}/wk, false-positive rate ${fpPct}% | Target: Net value > $0/wk, false positives <= ${ceilingPct}%`;
    }
    case 'G5_RESOURCE_TCO': {
      const smeCost = formatDollars(
        safeNonNeg(input.weeklySmeEvalHours) * safeNonNeg(input.smeHourlyCost),
      );
      const grossSavings = formatDollars(report.risk.weeklyGrossSavings);
      const foundation = input.usesSharedSkillFoundation
        ? 'Shared core'
        : 'Bespoke per team';
      return `Current: SME eval ${smeCost}/wk vs. ${grossSavings}/wk gross savings (${foundation}) | Target: SME eval <= gross savings, shared core at 2+ teams`;
    }
    case 'G6_INVESTMENT_EXIT': {
      const pilotWeeks = safeClampInt(input.pilotWeeks, 1, 104);
      const transferWeeks = safeClampInt(input.internalOwnershipTransferWeeks, 1, 104);
      const killLabel = input.hasQuantitativeKillCriteria ? 'Set' : 'Missing';
      return `Current: Kill criteria ${killLabel}, ${pilotWeeks}w pilot, ${transferWeeks}w transfer | Target: Kill criteria set, <= 12w pilot, <= 8w transfer`;
    }
    default: {
      const exhaustive: never = gateId;
      return exhaustive;
    }
  }
}

function GateThreeRowCard({
  gate,
  input,
  report,
}: {
  gate: GateEvaluation;
  input: WorkflowInput;
  report: ReadinessReport;
}) {
  const code = GATE_SHORT_CODE[gate.id];

  return (
    <li
      data-testid={`gate-card-${gate.id}`}
      className="rounded-xl border border-border bg-canvas/65 p-4 space-y-3"
    >
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="min-w-0 flex items-center gap-2">
          <span className="inline-flex items-center rounded bg-ink px-2 py-0.5 font-mono text-[11px] font-bold text-surface">
            {code}
          </span>
          <h3 className="font-serif text-base text-ink break-words">
            {gate.name}
          </h3>
        </div>

        <span
          data-testid={`gate-status-${gate.id}`}
          className={`inline-flex shrink-0 items-center rounded-full border px-2.5 py-0.5 font-mono text-[10px] font-bold tracking-wide ${STATUS_BADGE_CLASS[gate.status]}`}
        >
          {gate.status}
        </span>
      </div>

      <dl className="grid grid-cols-1 gap-2 text-xs">
        <div className="rounded-lg border border-border bg-surface p-2.5 space-y-0.5">
          <dt className="font-mono text-[10px] font-semibold uppercase tracking-wider text-ink-muted">
            What this checks
          </dt>
          <dd className="text-ink leading-relaxed break-words">
            {GATE_WHAT_IT_CHECKS[gate.id]}
          </dd>
        </div>

        <div className="rounded-lg border border-border bg-surface p-2.5 space-y-0.5">
          <dt className="font-mono text-[10px] font-semibold uppercase tracking-wider text-ink-muted">
            Current vs. Target
          </dt>
          <dd className="font-mono text-[11px] text-ink leading-relaxed break-words">
            {buildCurrentVsTarget(gate.id, input, report)}
          </dd>
        </div>

        <div className="rounded-lg border border-border bg-surface p-2.5 space-y-0.5">
          <dt className="font-mono text-[10px] font-semibold uppercase tracking-wider text-terracotta-hover">
            Recommended fix
          </dt>
          <dd className="text-ink-muted leading-relaxed break-words">
            {sanitizePlainText(gate.remediationAction, 400)}
          </dd>
        </div>
      </dl>
    </li>
  );
}

/**
 * Step 3: Chaperone intro, verdict badge, 1 plain-English diagnosis sentence,
 * 3-row breakdown for failing/warning gates, collapsible passing gates, and Proof Chart modal trigger.
 */
export function StepDiagnosis({
  input,
  report,
  onInspectProofChart,
  onNextStep,
}: StepDiagnosisProps) {
  const [showPassingGates, setShowPassingGates] = useState(false);

  const flaggedGates = [
    ...report.gates.filter((gate) => gate.status === 'DISQUALIFIED'),
    ...report.gates.filter((gate) => gate.status === 'WARN'),
  ];
  const passingGates = report.gates.filter((gate) => gate.status === 'PASS');

  const diagnosisSentence = buildDiagnosticTakeaway(input, report);
  const calloutMeta = VERDICT_META[report.overallVerdict];

  const passingToggleLabel =
    passingGates.length === 1
      ? '1 passing gate'
      : `${passingGates.length} passing gates`;

  return (
    <section
      aria-label="Step 3: See the Diagnosis"
      data-testid="step-diagnosis"
      className="space-y-5"
    >
      <div className="rounded-xl border border-border bg-surface p-4 sm:p-6 space-y-2">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <p className="font-mono text-xs font-semibold uppercase tracking-wider text-terracotta-hover">
            STEP 3 OF 5 · SEE THE DIAGNOSIS
          </p>
          <span className="font-mono text-xs font-medium text-ink-muted tabular-nums">
            {report.passedGateCount} / {report.gates.length} gates cleared
          </span>
        </div>
        <h1 className="font-serif text-2xl sm:text-3xl leading-tight text-ink">
          Production Readiness Diagnosis
        </h1>
        <p
          data-testid="chaperone-step-3"
          className="text-sm leading-relaxed text-ink-muted max-w-3xl"
        >
          Every workflow must clear six sequential circuit breakers covering ownership, queuing
          stability, security governance, error economics, total cost, and pilot exit discipline.
          Any failing gate blocks launch until its underlying bottleneck is resolved.
        </p>
      </div>

      <div className="rounded-xl border border-border bg-surface p-4 sm:p-6 space-y-5">
        <div
          data-testid="diagnosis-callout"
          className={`rounded-xl border p-4 flex flex-col sm:flex-row sm:items-center gap-3 ${calloutMeta.surfaceClass}`}
        >
          <VerdictBadge verdict={report.overallVerdict} />
          <p
            data-testid="diagnosis-sentence"
            className="text-sm font-medium leading-relaxed text-ink break-words"
          >
            {diagnosisSentence}
          </p>
        </div>

        {flaggedGates.length > 0 ? (
          <div className="space-y-3">
            <h2 className="font-mono text-xs font-semibold uppercase tracking-wider text-ink-muted">
              Failing &amp; Warning Gates ({flaggedGates.length})
            </h2>
            <ul data-testid="flagged-gates-list" className="space-y-3">
              {flaggedGates.map((gate) => (
                <GateThreeRowCard
                  key={gate.id}
                  gate={gate}
                  input={input}
                  report={report}
                />
              ))}
            </ul>
          </div>
        ) : (
          <div
            data-testid="all-gates-clear-callout"
            className="rounded-xl border border-status-ready-ink/25 bg-status-ready-bg/45 p-4 text-sm text-status-ready-ink"
          >
            All 6 production gates clear with zero active warnings or disqualifiers.
          </div>
        )}

        {passingGates.length > 0 ? (
          <div className="space-y-3">
            <button
              type="button"
              data-testid="passing-gates-toggle"
              aria-expanded={showPassingGates}
              aria-controls="passing-gates-list"
              onClick={() => setShowPassingGates((prev) => !prev)}
              className="inline-flex min-h-11 items-center gap-2 rounded-lg border border-status-ready-ink/25 bg-status-ready-bg/40 px-3.5 py-2 text-xs font-semibold text-status-ready-ink hover:border-status-ready-ink/50 transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-terracotta cursor-pointer"
            >
              <span>{passingToggleLabel}</span>
              {showPassingGates ? (
                <ChevronUp className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
              ) : (
                <ChevronDown className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
              )}
            </button>

            {showPassingGates ? (
              <ul
                id="passing-gates-list"
                data-testid="passing-gates-list"
                className="space-y-3"
              >
                {passingGates.map((gate) => (
                  <GateThreeRowCard
                    key={gate.id}
                    gate={gate}
                    input={input}
                    report={report}
                  />
                ))}
              </ul>
            ) : null}
          </div>
        ) : null}

        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3 border-t border-border pt-4">
          <button
            type="button"
            data-testid="inspect-proof-chart-btn"
            onClick={onInspectProofChart}
            className="inline-flex min-h-11 w-full sm:w-auto items-center justify-center gap-2 rounded-lg border border-border bg-canvas px-4 py-2.5 text-xs sm:text-sm font-medium text-ink hover:border-terracotta-hover transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-terracotta cursor-pointer"
          >
            <BarChart3 className="h-4 w-4 shrink-0" aria-hidden="true" />
            <span>Inspect Proof Chart</span>
          </button>

          <button
            type="button"
            data-testid="see-how-to-fix-btn"
            onClick={onNextStep}
            className="inline-flex min-h-11 w-full sm:w-auto items-center justify-center gap-2 rounded-lg bg-terracotta-hover px-5 py-2.5 text-xs sm:text-sm font-semibold text-surface hover:bg-ink transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-terracotta cursor-pointer"
          >
            <span>See How to Fix It</span>
            <ArrowRight className="h-4 w-4 shrink-0" aria-hidden="true" />
          </button>
        </div>
      </div>
    </section>
  );
}
