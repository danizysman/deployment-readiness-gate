import { useState } from 'react';
import { computeCycleGainPct } from '../../engine/index.ts';
import { safeClampInt, safeClampUnit, safeNonNeg } from '../../engine/math.ts';
import type {
  GateId,
  ReadinessReport,
  WorkflowInput,
} from '../../types/readiness.ts';
import { CycleWaterfallChart } from './CycleWaterfallChart.tsx';
import { TcoScalingChart } from './TcoScalingChart.tsx';
import { TriadMatrixCard } from './TriadMatrixCard.tsx';

export type ChartTabId = 'waterfall' | 'tco' | 'triad';

interface ChartTabConfig {
  id: ChartTabId;
  label: string;
}

const CHART_TABS: readonly ChartTabConfig[] = [
  { id: 'waterfall', label: 'Cycle Waterfall' },
  { id: 'tco', label: 'TCO Scaling' },
  { id: 'triad', label: 'Triad Matrix' },
];

interface DiagnosticChartStageProps {
  input: WorkflowInput;
  report: ReadinessReport;
  resetEpoch?: number;
}

/**
 * Selects the proof chart tab matching the #1 bottleneck gate or READY state:
 * G1/G2/G3 -> Cycle Waterfall, G5/G6 -> TCO Scaling, G4 or READY -> Triad Matrix.
 */
export function getRecommendedChartTab(report: ReadinessReport): ChartTabId {
  if (report.overallVerdict === 'APPROVED_FOR_CAPITAL') {
    return 'triad';
  }

  const bottleneckGateId: GateId | null =
    report.firstFailedGate ??
    report.gates.find((gate) => gate.status === 'WARN')?.id ??
    null;

  if (bottleneckGateId === null) {
    return 'triad';
  }

  switch (bottleneckGateId) {
    case 'G1_TARGET_OUTCOME':
    case 'G2_WORKFLOW_DEPENDENCIES':
    case 'G3_DATA_GOVERNANCE':
      return 'waterfall';
    case 'G5_RESOURCE_TCO':
    case 'G6_INVESTMENT_EXIT':
      return 'tco';
    case 'G4_VALUE_CAPTURE':
      return 'triad';
    default: {
      const exhaustive: never = bottleneckGateId;
      return exhaustive;
    }
  }
}

function formatUtilization(rho: number): string {
  return Number.isFinite(rho) ? rho.toFixed(2) : '∞';
}

function formatHours(hours: number): string {
  return Number.isFinite(hours) ? `${safeNonNeg(hours).toFixed(1)}h` : '∞';
}

function formatSignedDollars(dollars: number): string {
  if (!Number.isFinite(dollars)) {
    return dollars < 0 ? '-$∞' : '$∞';
  }
  const rounded = Math.round(dollars);
  return rounded < 0 ? `-$${Math.abs(rounded)}` : `$${rounded}`;
}

/**
 * Generates a concise 1-line plain-English diagnostic takeaway naming the #1 bottleneck
 * and actual vs. threshold values, or healthy headroom when READY.
 */
export function buildDiagnosticTakeaway(
  input: WorkflowInput,
  report: ReadinessReport,
): string {
  const rhoLabel = formatUtilization(report.aiBridged.utilization);

  if (report.overallVerdict === 'APPROVED_FOR_CAPITAL') {
    const netValue = Math.round(safeNonNeg(report.risk.weeklyNetEconomicValue));
    if (safeClampUnit(input.autoRouteShare) > 0) {
      const fpPct = (safeClampUnit(input.observedFalsePositiveRate) * 100).toFixed(2);
      const ceilingPct = (safeClampUnit(report.risk.maxTolerableFpRate) * 100).toFixed(2);
      return `Healthy headroom across all 6 gates: bridged utilization ρ=${rhoLabel} (vs. <0.80 cap), FP rate ${fpPct}% (vs. ${ceilingPct}% ceiling), net value +$${netValue}/wk.`;
    }
    return `Healthy headroom across all 6 gates: bridged utilization ρ=${rhoLabel} (vs. <0.80 cap), cycle time ${formatHours(report.aiBridged.totalCycleHours)}, net value +$${netValue}/wk.`;
  }

  const bottleneckGate =
    (report.firstFailedGate !== null
      ? report.gates.find((gate) => gate.id === report.firstFailedGate)
      : undefined) ??
    report.gates.find((gate) => gate.status === 'WARN') ??
    report.gates[0];

  if (!bottleneckGate) {
    return 'Run readiness evaluation to inspect active bottlenecks.';
  }

  const gateId: GateId = bottleneckGate.id;
  switch (gateId) {
    case 'G1_TARGET_OUTCOME': {
      const missingOwner =
        !input.hasExecutiveOwner || input.executiveOwnerRole.trim() === '';
      const vanityMetric = !input.metricIsEnterpriseKpi;
      if (missingOwner && vanityMetric) {
        return '#1 Bottleneck (G1 Target Outcome): Missing P&L owner (0 vs. 1 required) and local time-saved metric vs. enterprise KPI.';
      }
      if (missingOwner) {
        return '#1 Bottleneck (G1 Target Outcome): Executive P&L owner missing (0 vs. 1 named sponsor required).';
      }
      return '#1 Bottleneck (G1 Target Outcome): Target metric tracks local time saved vs. required enterprise KPI.';
    }
    case 'G2_WORKFLOW_DEPENDENCIES': {
      if (report.aiBridged.isUnstable) {
        const backlog = safeNonNeg(report.aiBridged.weeklyBacklogDelta).toFixed(1);
        return `#1 Bottleneck (G2 Review Queue): Bridged utilization is ρ=${rhoLabel} vs. <1.00 stability limit (+${backlog} items/wk backlog).`;
      }
      if (bottleneckGate.status === 'DISQUALIFIED') {
        const bridgedGain = computeCycleGainPct(
          report.baseline.totalCycleHours,
          report.aiBridged.totalCycleHours,
        );
        return `#1 Bottleneck (G2 Throughput Gain): End-to-end cycle gain is ${bridgedGain.toFixed(1)}% vs. ≥15.0% minimum threshold.`;
      }
      const batchSize = safeClampInt(input.batchSize, 1, 10_000);
      const nearSaturation = report.aiBridged.utilization >= 0.8;
      if (nearSaturation && batchSize > 1) {
        return `#1 Bottleneck (G2 Queue & Batching): Utilization is ρ=${rhoLabel} (target <0.80) with batch size B=${batchSize} (target B=1).`;
      }
      if (nearSaturation) {
        return `#1 Bottleneck (G2 Queue Buffer): Bridged utilization is ρ=${rhoLabel} vs. <0.80 headroom target.`;
      }
      return `#1 Bottleneck (G2 Batch Handoff): Monolithic batch size is B=${batchSize} vs. B=1 rolling review target (${formatHours(report.aiNaive.totalCycleHours)} AI-Naive vs. ${formatHours(report.aiBridged.totalCycleHours)} bridged).`;
    }
    case 'G3_DATA_GOVERNANCE': {
      if (bottleneckGate.status === 'DISQUALIFIED') {
        const coreCount = [
          input.hasLeastPrivilegeAccess,
          input.hasVersionBoundAuditTrail,
        ].filter(Boolean).length;
        return `#1 Bottleneck (G3 Security & Governance): Core controls at ${coreCount}/2 vs. 2/2 required before production.`;
      }
      return '#1 Bottleneck (G3 Shadow-AI Controls): Governance controls at 2/3 vs. 3/3 full clearance (shadow-AI telemetry unverified).';
    }
    case 'G4_VALUE_CAPTURE': {
      if (!report.risk.isAutoRouteEconomicallySafe) {
        const fpPct = (safeClampUnit(input.observedFalsePositiveRate) * 100).toFixed(2);
        const ceilingPct = (safeClampUnit(report.risk.maxTolerableFpRate) * 100).toFixed(2);
        return `#1 Bottleneck (G4 Error Economics): False-positive rate is ${fpPct}% vs. ${ceilingPct}% break-even ceiling.`;
      }
      if (report.risk.weeklyNetEconomicValue <= 0) {
        return `#1 Bottleneck (G4 Value Capture): Weekly net value is ${formatSignedDollars(report.risk.weeklyNetEconomicValue)}/wk vs. >$0/wk break-even threshold.`;
      }
      const realizationPct = (safeClampUnit(input.capacityRealizationRate) * 100).toFixed(0);
      return `#1 Bottleneck (G4 Capacity Realization): Effective realization is ${realizationPct}% vs. ≥25% threshold without a demand plan.`;
    }
    case 'G5_RESOURCE_TCO': {
      const weeklySmeCost =
        safeNonNeg(input.weeklySmeEvalHours) * safeNonNeg(input.smeHourlyCost);
      if (bottleneckGate.status === 'DISQUALIFIED') {
        return `#1 Bottleneck (G5 Eval Overhead): Weekly SME eval cost is $${Math.round(weeklySmeCost)}/wk vs. $${Math.round(safeNonNeg(report.risk.weeklyGrossSavings))}/wk gross savings ceiling.`;
      }
      const teams = safeClampInt(input.targetTeamCount, 1, 100);
      return `#1 Bottleneck (G5 Multi-Team TCO): Bespoke builds across ${teams} teams forfeit shared savings (break-even at Team ${report.tcoBreakEvenTeam ?? 2}).`;
    }
    case 'G6_INVESTMENT_EXIT': {
      const pilotWeeks = safeClampInt(input.pilotWeeks, 1, 104);
      const transferWeeks = safeClampInt(input.internalOwnershipTransferWeeks, 1, 104);
      if (bottleneckGate.status === 'DISQUALIFIED') {
        if (pilotWeeks > 12) {
          return `#1 Bottleneck (G6 Pilot Horizon): Pilot duration is ${pilotWeeks}w vs. ≤12w maximum threshold.`;
        }
        if (transferWeeks > 16) {
          return `#1 Bottleneck (G6 Ownership Transfer): Transfer horizon is ${transferWeeks}w vs. ≤16w hard limit.`;
        }
        return '#1 Bottleneck (G6 Exit Governance): Quantitative kill criteria missing (0 vs. 1 required).';
      }
      return `#1 Bottleneck (G6 Ownership Transfer): Transfer horizon is ${transferWeeks}w vs. ≤8w target.`;
    }
    default: {
      const exhaustive: never = gateId;
      return exhaustive;
    }
  }
}

const TAKEAWAY_TONE_CLASS: Record<ReadinessReport['overallVerdict'], string> = {
  APPROVED_FOR_CAPITAL:
    'border-status-ready-ink/25 bg-status-ready-bg/75 text-status-ready-ink',
  CONDITIONAL_PILOT:
    'border-status-risk-ink/25 bg-status-risk-bg/80 text-status-risk-ink',
  CAPITAL_HOLD:
    'border-status-blocked-ink/25 bg-status-blocked-bg/80 text-status-blocked-ink',
};

/**
 * Segmented tab stage consolidating Cycle Waterfall, TCO Scaling, and Triad Matrix
 * under a single Terracotta card with a dynamic 1-line plain-English diagnostic takeaway.
 */
export function DiagnosticChartStage({
  input,
  report,
  resetEpoch = 0,
}: DiagnosticChartStageProps) {
  const recommendedTab = getRecommendedChartTab(report);
  const resetKey = `${input.presetId}-${resetEpoch}`;
  const [manualTab, setManualTab] = useState<ChartTabId | null>(null);
  const [prevResetKey, setPrevResetKey] = useState<string>(resetKey);

  if (prevResetKey !== resetKey) {
    setPrevResetKey(resetKey);
    setManualTab(null);
  }

  const activeTab = manualTab ?? recommendedTab;
  const takeaway = buildDiagnosticTakeaway(input, report);

  function renderActiveChart() {
    switch (activeTab) {
      case 'waterfall':
        return <CycleWaterfallChart report={report} embedded />;
      case 'tco':
        return (
          <TcoScalingChart
            report={report}
            targetTeamCount={input.targetTeamCount}
            usesSharedSkillFoundation={input.usesSharedSkillFoundation}
            embedded
          />
        );
      case 'triad':
        return (
          <TriadMatrixCard
            techScore={input.triadTechScore}
            govScore={input.triadGovScore}
            orgScore={input.triadOrgScore}
            triadTrap={report.triadTrap}
            triadDiagnosis={report.triadDiagnosis}
            embedded
          />
        );
      default: {
        const exhaustive: never = activeTab;
        return exhaustive;
      }
    }
  }

  return (
    <section
      aria-label="Step 3: See Why It Happens"
      data-testid="diagnostic-chart-stage"
      data-recommended-tab={recommendedTab}
      className="bg-surface border border-border rounded-xl p-4 sm:p-5 space-y-4"
    >
      <div className="flex flex-col gap-3 md:flex-row md:items-end md:justify-between">
        <div className="min-w-0 space-y-1">
          <p className="font-mono text-xs font-semibold uppercase tracking-wider text-terracotta">
            STEP 3 OF 4 · SEE WHY IT HAPPENS
          </p>
          <h2 className="font-serif text-lg sm:text-xl leading-snug text-ink">
            Let’s look under the hood at the specific curve driving that bottleneck:
          </h2>
        </div>

        <div
          role="tablist"
          aria-label="Diagnostic chart views"
          className="grid grid-cols-3 sm:inline-flex rounded-lg border border-border bg-canvas p-1 gap-1 shrink-0"
        >
          {CHART_TABS.map((tab) => {
            const isActive = activeTab === tab.id;
            return (
              <button
                key={tab.id}
                id={`chart-tab-${tab.id}`}
                type="button"
                role="tab"
                data-testid={`chart-tab-${tab.id}`}
                aria-selected={isActive}
                aria-controls={`chart-panel-${tab.id}`}
                onClick={() => setManualTab(tab.id)}
                className={`min-h-11 sm:min-h-9 rounded-md px-2 sm:px-3 py-1.5 text-[11px] sm:text-xs font-medium transition-colors cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-terracotta truncate ${
                  isActive
                    ? 'bg-terracotta-hover text-surface shadow-xs font-semibold'
                    : 'text-ink-muted hover:text-ink'
                }`}
              >
                {tab.label}
              </button>
            );
          })}
        </div>
      </div>

      <p
        data-testid="diagnostic-takeaway"
        className={`rounded-lg border px-3 py-2 text-xs font-medium leading-relaxed break-words ${TAKEAWAY_TONE_CLASS[report.overallVerdict]}`}
      >
        {takeaway}
      </p>

      <div
        id={`chart-panel-${activeTab}`}
        role="tabpanel"
        aria-labelledby={`chart-tab-${activeTab}`}
        data-testid={`chart-panel-${activeTab}`}
      >
        {renderActiveChart()}
      </div>
    </section>
  );
}
