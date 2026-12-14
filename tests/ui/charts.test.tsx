import '@testing-library/jest-dom/vitest';
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it } from 'vitest';
import App from '../../src/App.tsx';
import { CycleWaterfallChart } from '../../src/components/charts/CycleWaterfallChart.tsx';
import { TcoScalingChart } from '../../src/components/charts/TcoScalingChart.tsx';
import { TriadMatrixCard } from '../../src/components/charts/TriadMatrixCard.tsx';
import { getPresetById } from '../../src/data/presets.ts';
import { evaluateReadiness } from '../../src/engine/index.ts';
import type { WorkflowInput } from '../../src/types/readiness.ts';

afterEach(() => {
  cleanup();
});

function getRequiredPresetInput(presetId: string): WorkflowInput {
  const preset = getPresetById(presetId);
  if (!preset) {
    throw new Error(`Preset "${presetId}" not found.`);
  }
  return { ...preset.input };
}

function assertNumericAttrFinite(element: Element, attrName: string) {
  const raw = element.getAttribute(attrName);
  if (raw === null) {
    return;
  }
  expect(raw).not.toMatch(/NaN|Infinity/i);
  const parsed = Number(raw);
  expect(Number.isFinite(parsed)).toBe(true);
  if (attrName === 'width' || attrName === 'height' || attrName === 'r') {
    expect(parsed).toBeGreaterThanOrEqual(0);
  }
}

function assertPointsAttrFinite(element: Element) {
  const raw = element.getAttribute('points');
  if (raw === null) {
    return;
  }
  expect(raw).not.toMatch(/NaN|Infinity/i);
  const pairs = raw.trim().split(/\s+/).filter(Boolean);
  expect(pairs.length).toBeGreaterThan(0);
  for (const pair of pairs) {
    const [xStr, yStr] = pair.split(',');
    expect(Number.isFinite(Number(xStr))).toBe(true);
    expect(Number.isFinite(Number(yStr))).toBe(true);
  }
}

function assertFiniteSvgGeometry(container: HTMLElement) {
  const svgs = container.querySelectorAll('svg');
  expect(svgs.length).toBeGreaterThan(0);

  for (const svg of svgs) {
    const viewBox = svg.getAttribute('viewBox');
    expect(viewBox).toBeTruthy();
    expect(svg).toHaveClass('w-full', 'h-auto');

    const rects = svg.querySelectorAll('rect');
    for (const rect of rects) {
      assertNumericAttrFinite(rect, 'x');
      assertNumericAttrFinite(rect, 'y');
      assertNumericAttrFinite(rect, 'width');
      assertNumericAttrFinite(rect, 'height');
    }

    const lines = svg.querySelectorAll('line');
    for (const line of lines) {
      assertNumericAttrFinite(line, 'x1');
      assertNumericAttrFinite(line, 'y1');
      assertNumericAttrFinite(line, 'x2');
      assertNumericAttrFinite(line, 'y2');
    }

    const circles = svg.querySelectorAll('circle');
    for (const circle of circles) {
      assertNumericAttrFinite(circle, 'cx');
      assertNumericAttrFinite(circle, 'cy');
      assertNumericAttrFinite(circle, 'r');
    }

    const polys = svg.querySelectorAll('polyline, polygon');
    for (const poly of polys) {
      assertPointsAttrFinite(poly);
    }
  }
}

describe('SVG Visualization Components', () => {
  it('renders finite SVG geometry on stable semi-manual and compliance-triage presets', () => {
    const semiInput = getRequiredPresetInput('semi-manual');
    const semiReport = evaluateReadiness(semiInput);

    const { container: semiContainer } = render(
      <div>
        <CycleWaterfallChart report={semiReport} />
        <TcoScalingChart
          report={semiReport}
          targetTeamCount={semiInput.targetTeamCount}
          usesSharedSkillFoundation={semiInput.usesSharedSkillFoundation}
        />
        <TriadMatrixCard
          techScore={semiInput.triadTechScore}
          govScore={semiInput.triadGovScore}
          orgScore={semiInput.triadOrgScore}
          triadTrap={semiReport.triadTrap}
          triadDiagnosis={semiReport.triadDiagnosis}
        />
      </div>,
    );

    assertFiniteSvgGeometry(semiContainer);
    expect(screen.queryByTestId('waterfall-unstable-badges')).not.toBeInTheDocument();
    expect(screen.getByTestId('waterfall-row-BASELINE')).toHaveTextContent('85.2h');
    expect(screen.getByTestId('waterfall-row-AI_NAIVE')).toHaveTextContent('77.5h');
    expect(screen.getByTestId('waterfall-row-AI_BRIDGED')).toHaveTextContent('1.9h');

    cleanup();

    const complianceInput = getRequiredPresetInput('compliance-triage');
    const complianceReport = evaluateReadiness(complianceInput);
    expect(complianceReport.aiBridged.isUnstable).toBe(false);

    const { container: complianceContainer } = render(
      <div>
        <CycleWaterfallChart report={complianceReport} />
        <TcoScalingChart
          report={complianceReport}
          targetTeamCount={complianceInput.targetTeamCount}
          usesSharedSkillFoundation={complianceInput.usesSharedSkillFoundation}
        />
        <TriadMatrixCard
          techScore={complianceInput.triadTechScore}
          govScore={complianceInput.triadGovScore}
          orgScore={complianceInput.triadOrgScore}
          triadTrap={complianceReport.triadTrap}
          triadDiagnosis={complianceReport.triadDiagnosis}
        />
      </div>,
    );

    assertFiniteSvgGeometry(complianceContainer);
    expect(screen.getByTestId('waterfall-row-AI_BRIDGED')).toHaveTextContent('0.3h');
    expect(screen.getByTestId('waterfall-unstable-badges')).toHaveTextContent(
      'UNBOUNDED QUEUE (ρ ≥ 1.0)',
    );
    expect(screen.getByTestId('waterfall-unstable-badges')).toHaveTextContent(
      '+200.0 items/wk backlog',
    );
  });

  it('clamps unstable bars cleanly without NaN/Infinity on resume-trap preset', () => {
    const resumeInput = getRequiredPresetInput('resume-trap');
    const resumeReport = evaluateReadiness(resumeInput);

    expect(resumeReport.baseline.queueWaitHours).toBe(Infinity);
    expect(resumeReport.aiNaive.queueWaitHours).toBe(Infinity);
    expect(resumeReport.aiBridged.queueWaitHours).toBe(Infinity);

    const { container } = render(
      <div>
        <CycleWaterfallChart report={resumeReport} />
        <TcoScalingChart
          report={resumeReport}
          targetTeamCount={resumeInput.targetTeamCount}
          usesSharedSkillFoundation={resumeInput.usesSharedSkillFoundation}
        />
        <TriadMatrixCard
          techScore={resumeInput.triadTechScore}
          govScore={resumeInput.triadGovScore}
          orgScore={resumeInput.triadOrgScore}
          triadTrap={resumeReport.triadTrap}
          triadDiagnosis={resumeReport.triadDiagnosis}
        />
      </div>,
    );

    assertFiniteSvgGeometry(container);

    const badges = screen.getByTestId('waterfall-unstable-badges');
    expect(badges).toHaveTextContent('UNBOUNDED QUEUE (ρ ≥ 1.0)');
    expect(badges).toHaveTextContent('+6.0 items/wk backlog');
    expect(screen.getByTestId('triad-matrix-trap-badge')).toHaveTextContent(
      'MANUAL_HANDOFF_BOTTLENECK',
    );
  });

  it('renders Team 2 break-even annotation, Team 10 savings, and active architecture marker', () => {
    const lendingInput = getRequiredPresetInput('lending-memo');
    const lendingReport = evaluateReadiness(lendingInput);

    const { rerender, container } = render(
      <TcoScalingChart
        report={lendingReport}
        targetTeamCount={3}
        usesSharedSkillFoundation={true}
      />,
    );

    assertFiniteSvgGeometry(container);
    expect(screen.getByTestId('tco-breakeven-badge')).toHaveTextContent(
      'Team 2 Break-Even: +$76k / 43.2% savings',
    );
    expect(screen.getByTestId('tco-scale-savings-badge')).toHaveTextContent(
      'Team 10: 82.3% savings',
    );
    expect(screen.getByTestId('tco-breakeven-marker')).toHaveTextContent(
      'Break-even T2: +$76k (43.2%)',
    );
    expect(screen.getByTestId('tco-active-architecture-badge')).toHaveTextContent(
      '3 Teams · Shared Foundation',
    );

    rerender(
      <TcoScalingChart
        report={lendingReport}
        targetTeamCount={12}
        usesSharedSkillFoundation={false}
      />,
    );

    assertFiniteSvgGeometry(container);
    expect(screen.getByTestId('tco-active-architecture-badge')).toHaveTextContent(
      '12 Teams · Bespoke Per-Team',
    );
    expect(screen.getByTestId('tco-active-marker')).toHaveTextContent('Active N=12 (>10T)');
  });

  it('renders all Triad structural trap badges, threshold ring, and diagnosis', () => {
    const baseInput = getRequiredPresetInput('lending-memo');

    const cases: Array<{
      tech: number;
      gov: number;
      org: number;
      expectedTrap: string;
    }> = [
      { tech: 5, gov: 5, org: 5, expectedTrap: 'BRIDGED_DEPLOYMENT' },
      { tech: 5, gov: 5, org: 2, expectedTrap: 'MANUAL_HANDOFF_BOTTLENECK' },
      { tech: 5, gov: 2, org: 5, expectedTrap: 'ISOLATED_PILOT_TRAP' },
      { tech: 2, gov: 5, org: 5, expectedTrap: 'BUREAUCRATIC_STAGNATION' },
      { tech: 2, gov: 2, org: 5, expectedTrap: 'UNALIGNED_FOUNDATION' },
    ];

    for (const testCase of cases) {
      const scenario: WorkflowInput = {
        ...baseInput,
        triadTechScore: testCase.tech,
        triadGovScore: testCase.gov,
        triadOrgScore: testCase.org,
      };
      const report = evaluateReadiness(scenario);
      const { container } = render(
        <TriadMatrixCard
          techScore={scenario.triadTechScore}
          govScore={scenario.triadGovScore}
          orgScore={scenario.triadOrgScore}
          triadTrap={report.triadTrap}
          triadDiagnosis={report.triadDiagnosis}
        />,
      );

      assertFiniteSvgGeometry(container);
      expect(screen.getByTestId('triad-threshold-ring')).toBeInTheDocument();
      expect(screen.getByTestId('triad-matrix-trap-badge')).toHaveTextContent(
        testCase.expectedTrap,
      );
      expect(screen.getByTestId('triad-matrix-diagnosis')).toHaveTextContent(
        report.triadDiagnosis,
      );
      cleanup();
    }
  });

  it('wires all three charts live inside App via ProofChartModal and AssumptionsModal across tab switches, preset switches, and slider edits', () => {
    render(<App />);

    // Step 1 -> select lending-memo (READY) -> Continue to Workload -> Step 3 Diagnosis
    fireEvent.click(screen.getByTestId('scenario-card-lending-memo'));
    fireEvent.click(screen.getByTestId('continue-to-workload-btn'));
    fireEvent.click(screen.getByTestId('run-diagnosis-btn'));
    fireEvent.click(screen.getByTestId('inspect-proof-chart-btn'));

    const waterfallTab = screen.getByTestId('chart-tab-waterfall');
    const tcoTab = screen.getByTestId('chart-tab-tco');
    const triadTab = screen.getByTestId('chart-tab-triad');

    // READY lending-memo auto-selects Triad Matrix initially
    expect(triadTab).toHaveAttribute('aria-selected', 'true');
    expect(screen.getByTestId('triad-matrix-card')).toBeInTheDocument();
    expect(screen.queryByTestId('cycle-waterfall-chart')).not.toBeInTheDocument();
    assertFiniteSvgGeometry(screen.getByTestId('triad-matrix-card'));

    // Navigate back to Step 1 -> switch to resume-trap (G2 bottleneck) -> Step 2 -> Step 3 -> ProofChartModal
    fireEvent.click(screen.getByTestId('proof-chart-modal-close-btn'));
    fireEvent.click(screen.getByTestId('wizard-step-1'));
    fireEvent.click(screen.getByTestId('scenario-card-resume-trap'));
    fireEvent.click(screen.getByTestId('continue-to-workload-btn'));
    fireEvent.click(screen.getByTestId('run-diagnosis-btn'));
    fireEvent.click(screen.getByTestId('inspect-proof-chart-btn'));

    expect(screen.getByTestId('chart-tab-waterfall')).toHaveAttribute('aria-selected', 'true');
    assertFiniteSvgGeometry(screen.getByTestId('cycle-waterfall-chart'));
    expect(screen.getByTestId('waterfall-unstable-badges')).toHaveTextContent(
      'UNBOUNDED QUEUE (ρ ≥ 1.0)',
    );

    fireEvent.click(screen.getByTestId('chart-tab-triad'));
    expect(screen.getByTestId('chart-tab-triad')).toHaveAttribute('aria-selected', 'true');
    const triadCard = screen.getByTestId('triad-matrix-card');
    assertFiniteSvgGeometry(triadCard);
    expect(screen.getByTestId('triad-matrix-trap-badge')).toHaveTextContent(
      'MANUAL_HANDOFF_BOTTLENECK',
    );

    // Close chart modal, jump to Step 2, open AssumptionsModal and lower Governance score
    fireEvent.click(screen.getByTestId('proof-chart-modal-close-btn'));
    fireEvent.click(screen.getByTestId('wizard-step-2'));
    fireEvent.click(screen.getByTestId('open-assumptions-modal-btn'));
    const govSlider = screen.getByLabelText('Governance & Security (0–6)');
    fireEvent.change(govSlider, { target: { value: '1' } });
    fireEvent.click(screen.getByTestId('assumptions-modal-done-btn'));

    fireEvent.click(screen.getByTestId('run-diagnosis-btn'));
    fireEvent.click(screen.getByTestId('inspect-proof-chart-btn'));
    fireEvent.click(screen.getByTestId('chart-tab-triad'));
    expect(screen.getByTestId('triad-matrix-trap-badge')).toHaveTextContent(
      'UNALIGNED_FOUNDATION',
    );
    assertFiniteSvgGeometry(screen.getByTestId('triad-matrix-card'));

    // Switch to semi-manual and check TCO Scaling chart
    fireEvent.click(screen.getByTestId('proof-chart-modal-close-btn'));
    fireEvent.click(screen.getByTestId('wizard-step-1'));
    fireEvent.click(screen.getByTestId('scenario-card-semi-manual'));
    fireEvent.click(screen.getByTestId('continue-to-workload-btn'));
    fireEvent.click(screen.getByTestId('run-diagnosis-btn'));
    fireEvent.click(screen.getByTestId('inspect-proof-chart-btn'));
    fireEvent.click(screen.getByTestId('chart-tab-tco'));
    expect(screen.getByTestId('chart-tab-tco')).toHaveAttribute('aria-selected', 'true');
    const tcoCard = screen.getByTestId('tco-scaling-chart');
    assertFiniteSvgGeometry(tcoCard);
    expect(screen.getByTestId('tco-breakeven-badge')).toHaveTextContent(
      'Team 2 Break-Even: +$76k / 43.2% savings',
    );
    void waterfallTab;
    void tcoTab;
  });
});
