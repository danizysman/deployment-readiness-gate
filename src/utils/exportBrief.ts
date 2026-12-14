import {
  normalizeDisplayZero,
  safeClampInt,
  safeClampUnit,
  safeNonNeg,
} from '../engine/math.ts';
import { computeTcoForTeams } from '../engine/tco.ts';
import type {
  GateEvaluation,
  KortexStage,
  ReadinessReport,
  StateQueueMetrics,
  WorkflowInput,
} from '../types/readiness.ts';
import { buildRemediationPlan } from './remediationPlan.ts';
import {
  sanitizeMarkdownText,
  sanitizeWorkflowStringsForMarkdown,
} from './sanitize.ts';

export const KORTEX_STAGE_ORDER: readonly KortexStage[] = [
  '1. Strategy & Tokenomics',
  '2. Governance & Security',
  '3. Cognitive Enablement',
  '4. Evaluation & ROI',
];

export const KORTEX_STAGE_DESCRIPTIONS: Record<KortexStage, string> = {
  '1. Strategy & Tokenomics':
    'Align executive P&L KPIs, end-to-end queuing capacity, and token/verification economics before scaling generation.',
  '2. Governance & Security':
    'Enforce least-privilege access boundaries, version-bound auditability, and shadow-AI egress controls.',
  '3. Cognitive Enablement':
    'Consolidate onto shared SKILL.md / MCP cores and automate SME evaluation rubrics across teams.',
  '4. Evaluation & ROI':
    'Bind auto-routing to asymmetric false-positive ceilings, demand realization plans, and bounded exit gates.',
};

export interface KortexRemediationGroup {
  stage: KortexStage;
  stageGuidance: string;
  gates: GateEvaluation[];
}

/**
 * Groups failed (DISQUALIFIED) and warned (WARN) gates under the 4 Kortex Intelligence
 * "From 1 to AI Native" transformation stages in canonical order.
 */
export function groupFlaggedGatesByKortexStage(
  gates: readonly GateEvaluation[],
): KortexRemediationGroup[] {
  const flagged = gates.filter((gate) => gate.status !== 'PASS');
  const groups: KortexRemediationGroup[] = [];

  for (const stage of KORTEX_STAGE_ORDER) {
    const stageGates = flagged.filter((gate) => gate.kortexStage === stage);
    if (stageGates.length > 0) {
      groups.push({
        stage,
        stageGuidance: KORTEX_STAGE_DESCRIPTIONS[stage],
        gates: stageGates,
      });
    }
  }

  return groups;
}

function formatUsd(amount: number, decimals = 0): string {
  if (!Number.isFinite(amount)) {
    return '$0';
  }
  const normalized = normalizeDisplayZero(amount, decimals);
  const abs = Math.abs(normalized).toLocaleString('en-US', {
    minimumFractionDigits: decimals,
    maximumFractionDigits: decimals,
  });
  return normalized < 0 ? `-$${abs}` : `$${abs}`;
}

function formatSignedUsd(amount: number, decimals = 0): string {
  if (!Number.isFinite(amount)) {
    return '+$0';
  }
  const normalized = normalizeDisplayZero(amount, decimals);
  const abs = Math.abs(normalized).toLocaleString('en-US', {
    minimumFractionDigits: decimals,
    maximumFractionDigits: decimals,
  });
  return normalized < 0 ? `-$${abs}` : `+$${abs}`;
}

function formatPct(fraction: number, decimals = 2): string {
  if (!Number.isFinite(fraction)) {
    return `${(0).toFixed(decimals)}%`;
  }
  const pct = normalizeDisplayZero(fraction * 100, decimals);
  return `${pct.toFixed(decimals)}%`;
}

function formatFiniteHours(hours: number, decimals = 1): string {
  if (!Number.isFinite(hours)) {
    return '∞';
  }
  return `${safeNonNeg(hours).toFixed(decimals)}h`;
}

function formatStateRow(label: string, m: StateQueueMetrics): string {
  const rho = Number.isFinite(m.utilization) ? m.utilization.toFixed(3) : '∞';
  const batchLag = formatFiniteHours(m.batchWaitHours, 1);
  const queueWait = m.isUnstable
    ? '∞ (UNBOUNDED)'
    : Number.isFinite(m.queueWaitHours)
      ? `${safeNonNeg(m.queueWaitHours).toFixed(1)}h`
      : '∞ (OVERFLOW)';
  const totalCycle = m.isUnstable
    ? '∞ (UNSTABLE)'
    : Number.isFinite(m.totalCycleHours)
      ? `${safeNonNeg(m.totalCycleHours).toFixed(1)}h`
      : '∞';
  const backlogDelta = m.isUnstable
    ? `+${safeNonNeg(m.weeklyBacklogDelta).toFixed(1)} items/wk`
    : '0.0 items/wk (Stable)';

  return `| ${label} | ${rho} | ${batchLag} | ${queueWait} | ${totalCycle} | ${backlogDelta} |`;
}

/**
 * Generates a sanitized, board-ready Markdown Executive Capital-Gate Brief
 * with queuing physics, asymmetric error economics, TCO scaling, and Kortex remediation mapping.
 */
export function generateExecutiveBriefMarkdown(
  input: WorkflowInput,
  report: ReadinessReport,
): string {
  const safe = sanitizeWorkflowStringsForMarkdown(input);
  const title = safe.title || 'Untitled AI Workflow';
  const ownerDisplay =
    input.hasExecutiveOwner && safe.executiveOwnerRole
      ? safe.executiveOwnerRole
      : 'Unassigned';
  const metricDisplay = safe.targetMetricName || 'Unspecified KPI';
  const baselineDisplay = safe.baselineMetricValue || 'Unspecified';
  const targetDisplay = safe.targetMetricValue || 'Unspecified';

  const firstFailedGate = report.firstFailedGate
    ? report.gates.find((gate) => gate.id === report.firstFailedGate)
    : undefined;
  const firstDisqualifierLine = firstFailedGate
    ? `${firstFailedGate.id} (${firstFailedGate.name}) — ${sanitizeMarkdownText(
        firstFailedGate.disqualifierReason ?? firstFailedGate.headline,
      )}`
    : 'None (all sequential circuit breakers clear)';

  const safeTeamInput = safeClampInt(input.targetTeamCount, 1, 100);
  const teamTco = computeTcoForTeams(safeTeamInput);
  const activeYear1Tco = input.usesSharedSkillFoundation
    ? teamTco.sharedFoundationYear1Tco
    : teamTco.bespokeYear1Tco;
  const tcoArchitectureLabel = input.usesSharedSkillFoundation
    ? 'Shared SKILL.md / MCP Foundation'
    : 'Bespoke Per-Team Builds';

  const observedFp = safeClampUnit(input.observedFalsePositiveRate);
  const autoRouteShare = safeClampUnit(input.autoRouteShare);
  const rawRealization = safeClampUnit(input.capacityRealizationRate);
  const effectiveRealization = input.hasDemandAbsorptionPlan
    ? rawRealization
    : Math.min(rawRealization, 0.15);

  const techScore = safeClampInt(input.triadTechScore, 0, 6);
  const govScore = safeClampInt(input.triadGovScore, 0, 6);
  const orgScore = safeClampInt(input.triadOrgScore, 0, 6);
  const naiveGain = Number.isFinite(report.naiveVsBaselineCycleGainPct)
    ? report.naiveVsBaselineCycleGainPct
    : 0;
  const bridgedGain = Number.isFinite(report.bridgedVsNaiveCycleGainPct)
    ? report.bridgedVsNaiveCycleGainPct
    : 0;

  const remediationGroups = groupFlaggedGatesByKortexStage(report.gates);

  const lines: string[] = [
    `# Executive Capital-Gate Brief: ${title}`,
    '',
    '## 1. Executive Verdict & Accountability',
    `- **Executive Verdict:** \`${report.overallVerdict}\``,
    `- **Gates Passed:** ${report.passedGateCount} / 6`,
    `- **First Disqualifying Gate:** ${firstDisqualifierLine}`,
    `- **Executive Sponsor:** ${ownerDisplay}`,
    `- **Target KPI:** ${metricDisplay} (${input.metricIsEnterpriseKpi ? 'Enterprise KPI' : 'Local Vanity Metric'})`,
    `- **Baseline -> Target:** ${baselineDisplay} -> ${targetDisplay}`,
    `- **Triad Structural Posture:** \`${report.triadTrap}\` (Tech ${techScore}/6, Governance ${govScore}/6, Organization ${orgScore}/6) — ${sanitizeMarkdownText(report.triadDiagnosis)}`,
    '',
    '## 2. Queuing & Cycle-Time Summary (Sakasegawa G/G/c)',
    '| Workflow State | Utilization (ρ) | Batch Lag | Queue Wait | Total Cycle Hours | Weekly Backlog Delta |',
    '|---|---:|---:|---:|---:|---:|',
    formatStateRow('Baseline (Manual)', report.baseline),
    formatStateRow('AI-Naive (Drafting Only)', report.aiNaive),
    formatStateRow('AI-Bridged (Provenance + Rolling)', report.aiBridged),
    '',
    `- **AI-Naive vs. Baseline Cycle Gain:** ${naiveGain.toFixed(1)}%`,
    `- **AI-Bridged vs. AI-Naive Cycle Gain:** ${bridgedGain.toFixed(1)}%`,
    '',
    '## 3. Asymmetric Error & Financial Realism Summary',
    `- **Unit Human Review Cost ($C_{\\text{rev}}$):** ${formatUsd(report.risk.unitReviewCost, 2)} / item`,
    `- **Break-Even False-Positive Ceiling ($p_{\\text{FP, max}}$):** ${formatPct(report.risk.maxTolerableFpRate)} (Observed $p_{\\text{FP}}$: ${formatPct(observedFp)} at ${formatPct(autoRouteShare, 0)} auto-route share)`,
    `- **Minimum Required Precision:** ${formatPct(report.risk.minRequiredPrecision)} — Auto-Route Status: **${report.risk.isAutoRouteEconomicallySafe ? 'ECONOMICALLY SAFE' : 'UNSAFE (EXCEEDS CEILING)'}**`,
    `- **Realization-Adjusted Weekly Net Value:** ${formatSignedUsd(report.risk.weeklyNetEconomicValue)} / week (Effective Realization $\\alpha_{\\text{eff}}$: ${formatPct(effectiveRealization, 0)}; Realized Savings: ${formatUsd(report.risk.weeklyRealizedSavings)}/wk; Expected Error Cost: ${formatUsd(report.risk.weeklyExpectedErrorCost)}/wk; Operating & SME Overhead: ${formatUsd(report.risk.weeklyOverheadCost)}/wk)`,
    `- **Year-1 TCO at ${teamTco.teams} ${teamTco.teams === 1 ? 'Team' : 'Teams'} (${tcoArchitectureLabel}):** ${formatUsd(activeYear1Tco)} (Shared Foundation: ${formatUsd(teamTco.sharedFoundationYear1Tco)} vs. Bespoke: ${formatUsd(teamTco.bespokeYear1Tco)}; Shared Savings: ${formatUsd(teamTco.netSavings)} / ${teamTco.savingsPct.toFixed(1)}%; Break-Even at Team ${report.tcoBreakEvenTeam ?? 2})`,
    '',
    '## 4. Gate-by-Gate Audit',
    '| Gate | Kortex Stage | Status | Diagnostic Finding |',
    '|---|---|---|---|',
    ...report.gates.map((gate) => {
      const finding = sanitizeMarkdownText(
        gate.disqualifierReason ?? gate.headline,
      );
      return `| ${gate.id} — ${gate.name} | ${gate.kortexStage} | **${gate.status}** | ${finding} |`;
    }),
    '',
    '## 5. Kortex Intelligence "From 1 to AI Native" Remediation Map',
  ];

  if (remediationGroups.length === 0) {
    lines.push(
      'All 6 capital gates pass across all four Kortex Transformation Stages with zero active blockers. Maintain the following quarterly operational guardrails:',
      '',
      ...KORTEX_STAGE_ORDER.map((stage) => {
        const stageGates = report.gates.filter((g) => g.kortexStage === stage);
        const actions = stageGates
          .map((g) => `  - **${g.id}:** ${sanitizeMarkdownText(g.remediationAction)}`)
          .join('\n');
        return `- **${stage}** — *${KORTEX_STAGE_DESCRIPTIONS[stage]}*\n${actions}`;
      }),
    );
  } else {
    lines.push(
      'Flagged gates (`DISQUALIFIED` / `WARN`) mapped to their corresponding Kortex Transformation Stage:',
      '',
    );
    for (const group of remediationGroups) {
      lines.push(`### ${group.stage}`, `_${group.stageGuidance}_`, '');
      for (const gate of group.gates) {
        const finding = sanitizeMarkdownText(
          gate.disqualifierReason ?? gate.headline,
        );
        const action = sanitizeMarkdownText(gate.remediationAction);
        lines.push(
          `- **[${gate.status}] ${gate.id} — ${gate.name}:** ${finding}`,
          `  - *Remediation Action:* ${action}`,
        );
      }
      lines.push('');
    }
  }

  const remediationPlan = buildRemediationPlan(
    { ...input, ...safe },
    report,
  );

  lines.push('## Recommended Remediation Plan', remediationPlan.headline, '');

  if (remediationPlan.kind === 'remediation') {
    for (const step of remediationPlan.steps) {
      lines.push(
        `${step.rank}. **[${step.severity}] ${step.gateId} — ${step.title}**`,
        `   - *Recommended Change:* ${step.leverChange}`,
        `   - *Action:* ${step.action}`,
        `   - *Expected Impact:* ${step.expectedImpact}`,
      );
    }
    lines.push(
      '',
      `- **Projected Outcome After Applying Plan:** \`${remediationPlan.projectedVerdict}\` (${remediationPlan.projectedPassedGateCount} / 6 gates)`,
      '',
    );
  } else {
    for (const item of remediationPlan.checklist) {
      lines.push(
        `- **${item.label} (${item.metric}):** ${item.statusNote}`,
      );
    }
    lines.push('');
  }

  lines.push(
    '---',
    '*Advisory Diagnostic: Kortex Intelligence "From 1 to AI Native" Capital-Gate Framework ([kortexintelligence.com](https://kortexintelligence.com)).*',
  );

  return lines.join('\n');
}
