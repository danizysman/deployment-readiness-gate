import type { WorkflowInput } from '../types/readiness.ts';

export interface WorkflowPreset {
  id: string;
  name: string;
  subtitle: string;
  story: string;
  input: WorkflowInput;
}

export const WORKFLOW_PRESETS: readonly WorkflowPreset[] = [
  {
    id: 'lending-memo',
    name: 'Corporate Lending Credit Memo',
    subtitle: 'Drafting faster swamps credit reviewers unless inline citations cut file cross-checking.',
    story:
      'Commercial credit teams use AI to draft 40 underwriting memos a week, cutting initial prep from 34 hours down to 30 minutes. Without inline citations, senior officers still open raw source binders for every claim, leaving human review queues overloaded. Provenance links and rolling handoffs bring total cycle time down to 4.1 hours.',
    input: {
      title: 'Corporate Lending Credit Memo',
      presetId: 'lending-memo',
      targetMetricName: 'Credit Decision Turnaround SLA',
      baselineMetricValue: 'Unbounded backlog (>5 days)',
      targetMetricValue: '<= 4.5 hours end-to-end',
      hasExecutiveOwner: true,
      executiveOwnerRole: 'Chief Credit Officer',
      metricIsEnterpriseKpi: true,

      arrivalRatePerWeek: 40,
      workHoursPerWeek: 40,
      reviewerCount: 5,
      reviewHoursPerReviewerWeek: 32,
      arrivalScv: 1.5,
      serviceScv: 1.0,

      baselinePrepHours: 34,
      aiPrepHours: 0.5,
      baseReviewHours: 2.0,
      crossCheckHours: 2.5,
      provenanceCoverage: 0.7,
      batchSize: 1,

      hasLeastPrivilegeAccess: true,
      hasVersionBoundAuditTrail: true,
      hasShadowAiControls: true,

      autoRouteShare: 0,
      observedFalsePositiveRate: 0,
      downstreamErrorCost: 25_000,
      reviewerHourlyCost: 110,
      valuePerCompletedItem: 1_800,
      capacityRealizationRate: 0.85,
      hasDemandAbsorptionPlan: true,

      monthlyInfraAndTokenCost: 4_500,
      weeklySmeEvalHours: 6,
      smeHourlyCost: 160,
      annualModelChurnPct: 0.1,
      targetTeamCount: 3,
      usesSharedSkillFoundation: true,

      pilotWeeks: 8,
      hasQuantitativeKillCriteria: true,
      internalOwnershipTransferWeeks: 6,

      triadTechScore: 5,
      triadGovScore: 5,
      triadOrgScore: 5,
    },
  },
  {
    id: 'semi-manual',
    name: 'Semiconductor Reference Manual',
    subtitle: '50-section batch handoffs stall for 85h until rolling section review removes wait lag.',
    story:
      'Hardware engineering teams draft 25 specification sections per week across a 1,000-page silicon datasheet. Holding sections in 50-unit monolithic batches before review leaves reviewers idle then flooded, causing 85.2 hours of wait lag. Switching to rolling unit review keeps utilization safe and slashes cycle time below 2 hours.',
    input: {
      title: 'Semiconductor 1,000-Page Reference Manual',
      presetId: 'semi-manual',
      targetMetricName: 'Silicon Datasheet Release Cycle',
      baselineMetricValue: '85.2 hours per section',
      targetMetricValue: '<= 2.5 hours per section',
      hasExecutiveOwner: true,
      executiveOwnerRole: 'VP Silicon Documentation',
      metricIsEnterpriseKpi: true,

      arrivalRatePerWeek: 25,
      workHoursPerWeek: 40,
      reviewerCount: 3,
      reviewHoursPerReviewerWeek: 20,
      arrivalScv: 2.2,
      serviceScv: 2.0,

      baselinePrepHours: 8.0,
      aiPrepHours: 0.25,
      baseReviewHours: 0.8,
      crossCheckHours: 1.5,
      provenanceCoverage: 0.75,
      batchSize: 50,

      hasLeastPrivilegeAccess: true,
      hasVersionBoundAuditTrail: true,
      hasShadowAiControls: true,

      autoRouteShare: 0,
      observedFalsePositiveRate: 0,
      downstreamErrorCost: 15_000,
      reviewerHourlyCost: 130,
      valuePerCompletedItem: 950,
      capacityRealizationRate: 0.8,
      hasDemandAbsorptionPlan: true,

      monthlyInfraAndTokenCost: 3_200,
      weeklySmeEvalHours: 5,
      smeHourlyCost: 175,
      annualModelChurnPct: 0.1,
      targetTeamCount: 2,
      usesSharedSkillFoundation: true,

      pilotWeeks: 8,
      hasQuantitativeKillCriteria: true,
      internalOwnershipTransferWeeks: 6,

      triadTechScore: 5,
      triadGovScore: 5,
      triadOrgScore: 4,
    },
  },
  {
    id: 'resume-trap',
    name: 'The Resume Screening Trap',
    subtitle: 'Faster AI shortlisting floods fixed hiring-manager interview capacity with backlog.',
    story:
      'Talent teams use AI to shortlist 36 candidates per week in minutes instead of 1.5 hours each. Because four hiring managers only have 15 review hours per week, utilization hits 120% and 6 candidates pile up in an unbounded queue every week. Missing shadow-AI controls and an unbacked capacity plan keep this rollout blocked.',
    input: {
      title: 'The Resume Screening Trap',
      presetId: 'resume-trap',
      targetMetricName: 'Time-to-Offer SLA',
      baselineMetricValue: 'Unbounded finalist backlog',
      targetMetricValue: '<= 10 business days',
      hasExecutiveOwner: true,
      executiveOwnerRole: 'VP Talent Acquisition',
      metricIsEnterpriseKpi: true,

      arrivalRatePerWeek: 36,
      workHoursPerWeek: 40,
      reviewerCount: 4,
      reviewHoursPerReviewerWeek: 15,
      arrivalScv: 1.0,
      serviceScv: 1.0,

      baselinePrepHours: 1.5,
      aiPrepHours: 0.05,
      baseReviewHours: 2.0,
      crossCheckHours: 0,
      provenanceCoverage: 0,
      batchSize: 1,

      hasLeastPrivilegeAccess: true,
      hasVersionBoundAuditTrail: true,
      hasShadowAiControls: false,

      autoRouteShare: 0,
      observedFalsePositiveRate: 0,
      downstreamErrorCost: 12_000,
      reviewerHourlyCost: 95,
      valuePerCompletedItem: 400,
      capacityRealizationRate: 0.15,
      hasDemandAbsorptionPlan: false,

      monthlyInfraAndTokenCost: 2_800,
      weeklySmeEvalHours: 8,
      smeHourlyCost: 140,
      annualModelChurnPct: 0.1,
      targetTeamCount: 1,
      usesSharedSkillFoundation: false,

      pilotWeeks: 10,
      hasQuantitativeKillCriteria: true,
      internalOwnershipTransferWeeks: 12,

      triadTechScore: 4,
      triadGovScore: 4,
      triadOrgScore: 2,
    },
  },
  {
    id: 'compliance-triage',
    name: 'Compliance & Billing Anomaly Triage',
    subtitle: 'High-volume auto-routing stays profitable only under a 0.47% false-positive cap.',
    story:
      'Risk teams process 800 billing anomalies per week by auto-routing 55% of low-risk alerts straight through. That keeps human reviewers at 43% utilization, provided false positives stay below the 0.47% economic break-even ceiling. Pushing error rates above that cap turns automation savings into net weekly losses.',
    input: {
      title: 'Compliance & Billing Anomaly Triage',
      presetId: 'compliance-triage',
      targetMetricName: 'Anomaly Resolution Cost & SLA',
      baselineMetricValue: 'Unbounded backlog (>48h)',
      targetMetricValue: '<= 0.5 hours average cycle',
      hasExecutiveOwner: true,
      executiveOwnerRole: 'SVP Risk & Compliance',
      metricIsEnterpriseKpi: true,

      arrivalRatePerWeek: 800,
      workHoursPerWeek: 40,
      reviewerCount: 6,
      reviewHoursPerReviewerWeek: 35,
      arrivalScv: 1.2,
      serviceScv: 1.0,

      baselinePrepHours: 0.35,
      aiPrepHours: 0.02,
      baseReviewHours: 0.15,
      crossCheckHours: 0.2,
      provenanceCoverage: 0.5,
      batchSize: 1,

      hasLeastPrivilegeAccess: true,
      hasVersionBoundAuditTrail: true,
      hasShadowAiControls: true,

      autoRouteShare: 0.55,
      observedFalsePositiveRate: 0.004,
      downstreamErrorCost: 4_500,
      reviewerHourlyCost: 85,
      valuePerCompletedItem: 65,
      capacityRealizationRate: 0.75,
      hasDemandAbsorptionPlan: true,

      monthlyInfraAndTokenCost: 6_500,
      weeklySmeEvalHours: 8,
      smeHourlyCost: 150,
      annualModelChurnPct: 0.1,
      targetTeamCount: 5,
      usesSharedSkillFoundation: true,

      pilotWeeks: 8,
      hasQuantitativeKillCriteria: true,
      internalOwnershipTransferWeeks: 6,

      triadTechScore: 6,
      triadGovScore: 6,
      triadOrgScore: 5,
    },
  },
];

export const DEFAULT_PRESET_ID = 'lending-memo';
export const INITIAL_WIZARD_PRESET_ID = 'resume-trap';

/**
 * Looks up a calibrated workflow preset by its identifier.
 */
export function getPresetById(id: string): WorkflowPreset | undefined {
  return WORKFLOW_PRESETS.find((preset) => preset.id === id);
}
