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

    expect(screen.getByTestId('overall-verdict-badge')).toHaveTextContent(
      'APPROVED_FOR_CAPITAL',
    );
    expect(screen.getByTestId('passed-gate-counter')).toHaveTextContent('6 / 6 Gates Passed');
    expect(screen.queryByTestId('first-failed-gate-callout')).not.toBeInTheDocument();

    const baselineCard = screen.getByTestId('queue-summary-BASELINE');
    expect(baselineCard).toHaveTextContent('UNBOUNDED (ρ ≥ 1.0)');
    expect(baselineCard).toHaveTextContent('+4.4 items/wk backlog');

    const naiveCard = screen.getByTestId('queue-summary-AI_NAIVE');
    expect(naiveCard).toHaveTextContent('UNBOUNDED (ρ ≥ 1.0)');

    const bridgedCard = screen.getByTestId('queue-summary-AI_BRIDGED');
    expect(bridgedCard).toHaveTextContent('0.688');
    expect(bridgedCard).toHaveTextContent('4.1h');
    expect(bridgedCard).not.toHaveTextContent('UNBOUNDED');
  });

  it('switches cleanly across all 4 calibrated presets and resets modified state', () => {
    render(<App />);

    // Modify title & ownership first, then switch preset to verify full state reset
    const titleInput = screen.getByLabelText('Workflow scenario title');
    fireEvent.change(titleInput, { target: { value: 'Custom Modified Workflow' } });
    expect(titleInput).toHaveValue('Custom Modified Workflow');

    // Switch to semi-manual
    fireEvent.click(screen.getByRole('button', { name: /Semiconductor Reference Manual/i }));
    expect(titleInput).toHaveValue('Semiconductor 1,000-Page Reference Manual');
    expect(screen.getByTestId('overall-verdict-badge')).toHaveTextContent('CONDITIONAL_PILOT');
    expect(screen.getByTestId('passed-gate-counter')).toHaveTextContent('5 / 6 Gates Passed');
    expect(screen.getByTestId('queue-summary-BASELINE')).toHaveTextContent('85.2h');
    expect(screen.getByTestId('queue-summary-AI_BRIDGED')).toHaveTextContent('1.9h');

    // Switch to resume-trap
    fireEvent.click(screen.getByRole('button', { name: /The Resume Screening Trap/i }));
    expect(screen.getByTestId('overall-verdict-badge')).toHaveTextContent('CAPITAL_HOLD');
    expect(screen.getByTestId('first-failed-gate-callout')).toHaveTextContent(
      'G2_WORKFLOW_DEPENDENCIES',
    );
    const resumeBridged = screen.getByTestId('queue-summary-AI_BRIDGED');
    expect(resumeBridged).toHaveTextContent('UNBOUNDED (ρ ≥ 1.0)');
    expect(resumeBridged).toHaveTextContent('+6.0 items/wk backlog');

    // Switch to compliance-triage
    fireEvent.click(screen.getByRole('button', { name: /Compliance & Billing Anomaly Triage/i }));
    expect(screen.getByTestId('overall-verdict-badge')).toHaveTextContent(
      'APPROVED_FOR_CAPITAL',
    );
    expect(screen.getByTestId('passed-gate-counter')).toHaveTextContent('6 / 6 Gates Passed');
    expect(screen.getByTestId('queue-summary-AI_BRIDGED')).toHaveTextContent('0.3h');
  });

  it('updates gate disqualifiers live when toggling Gate 1, Gate 3, and Gate 6 controls', () => {
    render(<App />);

    // Gate 1 starts expanded on lending-memo
    const ownerToggle = screen.getByLabelText(/Named Executive Owner/i);
    fireEvent.click(ownerToggle);

    expect(screen.getByTestId('overall-verdict-badge')).toHaveTextContent('CAPITAL_HOLD');
    expect(screen.getByTestId('first-failed-gate-callout')).toHaveTextContent(
      'G1_TARGET_OUTCOME',
    );
    expect(screen.getByTestId('gate-status-G1_TARGET_OUTCOME')).toHaveTextContent(
      'DISQUALIFIED',
    );

    // Re-enable owner, then toggle vanity metric
    fireEvent.click(ownerToggle);
    expect(screen.getByTestId('overall-verdict-badge')).toHaveTextContent(
      'APPROVED_FOR_CAPITAL',
    );
    const enterpriseKpiToggle = screen.getByLabelText(/Metric Is Enterprise KPI/i);
    fireEvent.click(enterpriseKpiToggle);
    expect(screen.getByTestId('overall-verdict-badge')).toHaveTextContent('CAPITAL_HOLD');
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
    expect(screen.getByTestId('first-failed-gate-callout')).toHaveTextContent(
      'G3_DATA_GOVERNANCE',
    );

    fireEvent.click(auditToggle);
    const shadowToggle = screen.getByLabelText(/Shadow-AI Controls/i);
    fireEvent.click(shadowToggle);
    expect(screen.getByTestId('gate-status-G3_DATA_GOVERNANCE')).toHaveTextContent('WARN');
    expect(screen.getByTestId('overall-verdict-badge')).toHaveTextContent('CONDITIONAL_PILOT');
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
    expect(screen.getByTestId('first-failed-gate-callout')).toHaveTextContent(
      'G6_INVESTMENT_EXIT',
    );

    // Reset preset restores clean 6 / 6 pass
    fireEvent.click(screen.getByRole('button', { name: /Reset Preset/i }));
    expect(screen.getByTestId('overall-verdict-badge')).toHaveTextContent(
      'APPROVED_FOR_CAPITAL',
    );
    expect(screen.getByTestId('passed-gate-counter')).toHaveTextContent('6 / 6 Gates Passed');
  });

  it('triggers unstable queue rendering and asymmetric FP disqualifier via sensitivity controls', () => {
    render(<App />);

    // Push arrivalRatePerWeek high enough to saturate AI-Bridged queue on lending-memo
    const arrivalInput = screen.getByLabelText('Arrival Rate (λ, items/wk) value');
    fireEvent.change(arrivalInput, { target: { value: '70' } });

    const bridgedCard = screen.getByTestId('queue-summary-AI_BRIDGED');
    expect(bridgedCard).toHaveTextContent('UNBOUNDED (ρ ≥ 1.0)');
    expect(bridgedCard).toHaveTextContent('items/wk backlog');
    expect(screen.getByTestId('overall-verdict-badge')).toHaveTextContent('CAPITAL_HOLD');
    expect(screen.getByTestId('first-failed-gate-callout')).toHaveTextContent(
      'G2_WORKFLOW_DEPENDENCIES',
    );

    // Switch to compliance-triage and exceed break-even FP rate ceiling (0.48%)
    fireEvent.click(screen.getByRole('button', { name: /Compliance & Billing Anomaly Triage/i }));
    expect(screen.getByTestId('overall-verdict-badge')).toHaveTextContent(
      'APPROVED_FOR_CAPITAL',
    );

    const fpInput = screen.getByLabelText('Observed False-Positive Rate (p_FP) value');
    fireEvent.change(fpInput, { target: { value: '1.2' } });

    expect(screen.getByTestId('overall-verdict-badge')).toHaveTextContent('CAPITAL_HOLD');
    expect(screen.getByTestId('first-failed-gate-callout')).toHaveTextContent(
      'G4_VALUE_CAPTURE',
    );
    expect(within(screen.getByTestId('gate-item-G4_VALUE_CAPTURE')).getByTestId('gate-status-G4_VALUE_CAPTURE')).toHaveTextContent(
      'DISQUALIFIED',
    );
  });

  it('updates Triad structural trap diagnosis and toggles empirical benchmark tooltips', () => {
    render(<App />);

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
