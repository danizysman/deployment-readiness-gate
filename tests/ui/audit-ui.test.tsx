import '@testing-library/jest-dom/vitest';
import { cleanup, fireEvent, render, screen, within } from '@testing-library/react';
import { afterEach, describe, expect, it } from 'vitest';
import App from '../../src/App.tsx';

afterEach(() => {
  cleanup();
});

describe('Deployment Readiness Gate Audit UI', () => {
  it('renders the default lending-memo preset with unstable Baseline/AI-Naive and stabilized AI-Bridged', () => {
    render(<App />);

    const header = screen.getByTestId('verdict-header');
    expect(header).toHaveClass('sticky', 'top-0', 'h-14');
    const brandImg = header.querySelector('img[src="/logo.svg"]');
    expect(brandImg).toBeInTheDocument();
    expect(brandImg).toHaveClass('h-7', 'w-7');
    expect(header).toHaveTextContent('Kortex Intelligence');
    expect(screen.getByTestId('overall-verdict-badge')).toHaveTextContent('READY');
    expect(screen.getByTestId('passed-gate-counter')).toHaveTextContent('6 / 6 Gates');
    expect(screen.getByTestId('ai-bridged-cycle-time')).toHaveTextContent('4.1h');

    // READY auto-selects Triad Matrix; switch to Cycle Waterfall to inspect queue rows
    expect(screen.getByTestId('chart-tab-triad')).toHaveAttribute('aria-selected', 'true');
    fireEvent.click(screen.getByTestId('chart-tab-waterfall'));

    const baselineRow = screen.getByTestId('waterfall-row-BASELINE');
    expect(baselineRow).toHaveTextContent('UNBOUNDED (+4.4/wk)');

    const naiveRow = screen.getByTestId('waterfall-row-AI_NAIVE');
    expect(naiveRow).toHaveTextContent('UNBOUNDED');

    const bridgedRow = screen.getByTestId('waterfall-row-AI_BRIDGED');
    expect(bridgedRow).toHaveTextContent('ρ=0.69');
    expect(bridgedRow).toHaveTextContent('4.1h');
    expect(bridgedRow).not.toHaveTextContent('UNBOUNDED');
  });

  it('switches cleanly across all 4 calibrated presets and resets modified state', () => {
    render(<App />);

    // Modify title & ownership first, then switch preset to verify full state reset
    const titleInput = screen.getByLabelText('Workflow scenario title');
    fireEvent.change(titleInput, { target: { value: 'Custom Modified Workflow' } });
    expect(titleInput).toHaveValue('Custom Modified Workflow');

    const caseStudySelect = screen.getByTestId('case-study-select');

    // Switch to semi-manual
    fireEvent.change(caseStudySelect, { target: { value: 'semi-manual' } });
    expect(titleInput).toHaveValue('Semiconductor 1,000-Page Reference Manual');
    expect(screen.getByTestId('overall-verdict-badge')).toHaveTextContent('AT RISK');
    expect(screen.getByTestId('passed-gate-counter')).toHaveTextContent('5 / 6 Gates');
    expect(screen.getByTestId('waterfall-row-BASELINE')).toHaveTextContent('85.2h');
    expect(screen.getByTestId('ai-bridged-cycle-time')).toHaveTextContent('1.9h');

    // Switch to resume-trap
    fireEvent.change(caseStudySelect, { target: { value: 'resume-trap' } });
    expect(screen.getByTestId('overall-verdict-badge')).toHaveTextContent('BLOCKED');
    expect(
      within(screen.getByTestId('gate-item-G2_WORKFLOW_DEPENDENCIES')).getByTestId(
        'gate-status-G2_WORKFLOW_DEPENDENCIES',
      ),
    ).toHaveTextContent('DISQUALIFIED');
    expect(screen.getByTestId('ai-bridged-cycle-time')).toHaveTextContent('∞');
    expect(screen.getByTestId('waterfall-unstable-badges')).toHaveTextContent(
      '+6.0 items/wk backlog',
    );

    // Switch to compliance-triage
    fireEvent.change(caseStudySelect, { target: { value: 'compliance-triage' } });
    expect(screen.getByTestId('overall-verdict-badge')).toHaveTextContent('READY');
    expect(screen.getByTestId('passed-gate-counter')).toHaveTextContent('6 / 6 Gates');
    expect(screen.getByTestId('ai-bridged-cycle-time')).toHaveTextContent('0.3h');
  });

  it('updates gate disqualifiers live when toggling Gate 1, Gate 3, and Gate 6 controls', () => {
    render(<App />);

    // Passing gates start collapsed on lending-memo; expand to inspect Gate 1
    fireEvent.click(screen.getByTestId('passing-gates-toggle'));
    fireEvent.click(screen.getByTestId('gate-pill-G1_TARGET_OUTCOME'));

    const ownerToggle = screen.getByLabelText(/Named Executive Owner/i);
    fireEvent.click(ownerToggle);

    expect(screen.getByTestId('overall-verdict-badge')).toHaveTextContent('BLOCKED');
    expect(screen.getByTestId('gate-status-G1_TARGET_OUTCOME')).toHaveTextContent(
      'DISQUALIFIED',
    );

    // Re-enable owner, then toggle vanity metric
    fireEvent.click(ownerToggle);
    expect(screen.getByTestId('overall-verdict-badge')).toHaveTextContent('READY');
    const enterpriseKpiToggle = screen.getByLabelText(/Metric Is Enterprise KPI/i);
    fireEvent.click(enterpriseKpiToggle);
    expect(screen.getByTestId('overall-verdict-badge')).toHaveTextContent('BLOCKED');
    fireEvent.click(enterpriseKpiToggle);

    // Expand Gate 3 and toggle audit trail + shadow AI controls
    const g3Button = screen.getByRole('button', {
      name: /Pre-Build Security & Governance/i,
    });
    fireEvent.click(g3Button);

    const auditToggle = screen.getByLabelText(/Version-Bound Audit Trail/i);
    fireEvent.click(auditToggle);
    expect(screen.getByTestId('gate-status-G3_DATA_GOVERNANCE')).toHaveTextContent(
      'DISQUALIFIED',
    );

    fireEvent.click(auditToggle);
    const shadowToggle = screen.getByLabelText(/Shadow-AI Controls/i);
    fireEvent.click(shadowToggle);
    expect(screen.getByTestId('gate-status-G3_DATA_GOVERNANCE')).toHaveTextContent('WARN');
    expect(screen.getByTestId('overall-verdict-badge')).toHaveTextContent('AT RISK');
    fireEvent.click(shadowToggle);

    // Expand Gate 6 and push Pilot Horizon past 12 weeks
    const g6Button = screen.getByRole('button', {
      name: /Investment Gates & Ownership Transfer/i,
    });
    fireEvent.click(g6Button);

    const pilotWeeksInput = screen.getByLabelText('Pilot Horizon numeric input');
    fireEvent.change(pilotWeeksInput, { target: { value: '14' } });
    expect(screen.getByTestId('gate-status-G6_INVESTMENT_EXIT')).toHaveTextContent(
      'DISQUALIFIED',
    );

    // Reset preset restores clean 6 / 6 pass
    fireEvent.click(screen.getByRole('button', { name: /Reset Preset/i }));
    expect(screen.getByTestId('overall-verdict-badge')).toHaveTextContent('READY');
    expect(screen.getByTestId('passed-gate-counter')).toHaveTextContent('6 / 6 Gates');
  });

  it('triggers unstable queue rendering and asymmetric FP disqualifier via sensitivity controls', () => {
    render(<App />);

    // Push arrivalRatePerWeek high enough to saturate AI-Bridged queue on lending-memo
    const arrivalInput = screen.getByLabelText('Arrival Rate (λ, items/wk) value');
    fireEvent.change(arrivalInput, { target: { value: '70' } });

    expect(screen.getByTestId('ai-bridged-cycle-time')).toHaveTextContent('∞');
    const unstableBadges = screen.getByTestId('waterfall-unstable-badges');
    expect(unstableBadges).toHaveTextContent('UNBOUNDED QUEUE (ρ ≥ 1.0)');
    expect(unstableBadges).toHaveTextContent('items/wk backlog');
    expect(screen.getByTestId('overall-verdict-badge')).toHaveTextContent('BLOCKED');
    expect(screen.getByTestId('gate-status-G2_WORKFLOW_DEPENDENCIES')).toHaveTextContent(
      'DISQUALIFIED',
    );

    // Switch to compliance-triage and exceed break-even FP rate ceiling (0.48%)
    fireEvent.change(screen.getByTestId('case-study-select'), {
      target: { value: 'compliance-triage' },
    });
    expect(screen.getByTestId('overall-verdict-badge')).toHaveTextContent('READY');

    fireEvent.click(screen.getByTestId('fine-tune-assumptions-summary'));
    const fpInput = screen.getByLabelText('Observed False-Positive Rate (p_FP) value');
    fireEvent.change(fpInput, { target: { value: '1.2' } });

    expect(screen.getByTestId('overall-verdict-badge')).toHaveTextContent('BLOCKED');
    expect(
      within(screen.getByTestId('gate-item-G4_VALUE_CAPTURE')).getByTestId(
        'gate-status-G4_VALUE_CAPTURE',
      ),
    ).toHaveTextContent('DISQUALIFIED');
  });

  it('updates Triad structural trap diagnosis and toggles empirical benchmark tooltips', () => {
    render(<App />);

    fireEvent.click(screen.getByTestId('fine-tune-assumptions-summary'));
    expect(screen.getByTestId('triad-trap-badge')).toHaveTextContent('BRIDGED_DEPLOYMENT');

    const orgSlider = screen.getByLabelText('Organizational Readiness (0–6)');
    fireEvent.change(orgSlider, { target: { value: '2' } });

    expect(screen.getByTestId('triad-trap-badge')).toHaveTextContent(
      'MANUAL_HANDOFF_BOTTLENECK',
    );
    expect(screen.getByTestId('triad-diagnosis')).toHaveTextContent(
      'Organization lags (<4/6)',
    );

    const tooltipBtn = screen.getByRole('button', {
      name: /Empirical benchmark for Provenance Coverage/i,
    });
    fireEvent.click(tooltipBtn);
    expect(screen.getByRole('note')).toHaveTextContent('bot-sitting');
  });
});
