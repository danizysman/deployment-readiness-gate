import '@testing-library/jest-dom/vitest';
import {
  act,
  cleanup,
  fireEvent,
  render,
  screen,
  within,
} from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import App from '../../src/App.tsx';
import { WORKFLOW_PRESETS, getPresetById } from '../../src/data/presets.ts';
import type { WorkflowInput } from '../../src/types/readiness.ts';
import {
  encodeWorkflowToHash,
  parseWorkflowFromHash,
} from '../../src/utils/shareUrl.ts';

const ORIGINAL_INNER_WIDTH = window.innerWidth;

function setViewportWidth(width: number) {
  Object.defineProperty(window, 'innerWidth', {
    writable: true,
    configurable: true,
    value: width,
  });
}

function requirePreset(id: string): WorkflowInput {
  const preset = getPresetById(id);
  if (!preset) {
    throw new Error(`Missing preset ${id}`);
  }
  return { ...preset.input };
}

beforeEach(() => {
  setViewportWidth(1280);
  window.history.replaceState(null, '', '/');
});

afterEach(() => {
  cleanup();
  vi.useRealTimers();
  vi.restoreAllMocks();
  setViewportWidth(ORIGINAL_INNER_WIDTH);
  window.history.replaceState(null, '', '/');
});

describe('5-Step Guided Walkthrough with Chaperone Context & Focused Modals', () => {
  it('renders minimal 56px top bar, 5-step progress stepper, and Step 1 scenario cards without em dashes', () => {
    render(<App />);

    // 1. Minimal 56px header: brand + Start Over + Share Link only
    const header = screen.getByTestId('verdict-header');
    expect(header).toHaveClass('sticky', 'top-0', 'h-14');
    const brandLink = within(header).getByRole('link', { name: 'Kortex Intelligence Home' });
    expect(brandLink).toHaveAttribute('href', 'https://kortexintelligence.com');
    const logoImg = brandLink.querySelector('img[src="/logo.svg"]');
    expect(logoImg).toBeInTheDocument();
    expect(logoImg).toHaveClass('h-8', 'w-8');
    expect(brandLink).toHaveTextContent('Kortex Intelligence');
    expect(within(header).getByTestId('header-start-over-btn')).toHaveTextContent('Start Over');
    expect(within(header).getByTestId('header-share-link-btn')).toHaveTextContent('Share Link');
    expect(within(header).queryByTestId('overall-verdict-badge')).not.toBeInTheDocument();
    expect(within(header).queryByTestId('passed-gate-counter')).not.toBeInTheDocument();
    expect(within(header).queryByTestId('ai-bridged-cycle-time')).not.toBeInTheDocument();
    expect(within(header).queryByTestId('drawer-toggle-btn')).not.toBeInTheDocument();

    // 1b. Top-level Deployment Gap intro above WizardStepper, with zero em dashes
    const intro = screen.getByTestId('deployment-gap-intro');
    expect(intro).toHaveTextContent('PRE-BUILD PRODUCTION DIAGNOSTIC');
    expect(intro).toHaveTextContent('Why AI Prototypes Stall in Production');
    expect(intro).toHaveTextContent(
      /Most AI workflows look effortless in a controlled demo, then stall when real weekly volume/i,
    );
    expect(intro.textContent).not.toContain('—');

    // 2. Stepper shows 5 steps, Step 1 active, Steps 2-5 disabled until reached
    const stepper = screen.getByTestId('wizard-stepper');
    expect(within(stepper).getByTestId('wizard-step-1')).toHaveAttribute('aria-current', 'step');
    expect(within(stepper).getByTestId('wizard-step-1')).toHaveTextContent('1. Choose');
    expect(within(stepper).getByTestId('wizard-step-2')).toHaveTextContent('2. Workload');
    expect(within(stepper).getByTestId('wizard-step-3')).toHaveTextContent('3. Diagnosis');
    expect(within(stepper).getByTestId('wizard-step-4')).toHaveTextContent('4. Fix & Tweak');
    expect(within(stepper).getByTestId('wizard-step-5')).toHaveTextContent('5. Export');
    expect(within(stepper).getByTestId('wizard-step-2')).toBeDisabled();

    // 3. Step 1 chaperone context + 4 scenario cards, defaulting to struggling resume-trap
    const step1 = screen.getByTestId('step-choose-scenario');
    expect(screen.getByTestId('chaperone-step-1')).toHaveTextContent(
      /pre-seeded four calibrated industry benchmarks/i,
    );
    expect(step1.textContent).not.toContain('—');
    expect(within(step1).queryByRole('textbox')).not.toBeInTheDocument();
    expect(within(step1).queryByRole('button', { name: /Reset Preset/i })).not.toBeInTheDocument();

    for (const preset of WORKFLOW_PRESETS) {
      const card = screen.getByTestId(`scenario-card-${preset.id}`);
      expect(card).toHaveTextContent(preset.name);
      expect(card).toHaveTextContent(preset.story);
      expect(card).not.toHaveTextContent('Configure Workload');
    }
    expect(screen.getByTestId('scenario-card-resume-trap')).toHaveAttribute(
      'aria-pressed',
      'true',
    );
    expect(screen.getByTestId('scenario-selected-badge-resume-trap')).toHaveTextContent('SELECTED');
    expect(screen.getByTestId('scenario-card-status-resume-trap')).toHaveTextContent('Selected');
    expect(screen.getByTestId('scenario-card-status-semi-manual')).toHaveTextContent(
      'Click to select',
    );

    const continueBtn = screen.getByTestId('continue-to-workload-btn');
    expect(continueBtn).toHaveTextContent('Continue to Workload');
    expect(continueBtn).toHaveClass('min-h-11', 'bg-terracotta', 'text-surface');

    // Clicking another card updates SELECTED state in place without leaving Step 1
    fireEvent.click(screen.getByTestId('scenario-card-lending-memo'));
    expect(screen.getByTestId('wizard-step-1')).toHaveAttribute('aria-current', 'step');
    expect(screen.getByTestId('wizard-step-2')).toBeDisabled();
    expect(screen.getByTestId('scenario-card-lending-memo')).toHaveAttribute(
      'aria-pressed',
      'true',
    );
    expect(screen.getByTestId('scenario-selected-badge-lending-memo')).toHaveTextContent(
      'SELECTED',
    );
    expect(screen.queryByTestId('scenario-selected-badge-resume-trap')).not.toBeInTheDocument();
    expect(screen.getByTestId('scenario-card-status-lending-memo')).toHaveTextContent('Selected');
    expect(screen.getByTestId('scenario-card-status-resume-trap')).toHaveTextContent(
      'Click to select',
    );
  });

  it('walks through Steps 1->2->3->4->5 cleanly, supports backward navigation, and enforces zero em dashes', () => {
    render(<App />);

    // Step 1 -> click semi-manual card updates selection in place -> Continue to Workload advances to Step 2
    fireEvent.click(screen.getByTestId('scenario-card-semi-manual'));
    expect(screen.getByTestId('wizard-step-1')).toHaveAttribute('aria-current', 'step');
    expect(screen.getByTestId('scenario-selected-badge-semi-manual')).toHaveTextContent('SELECTED');
    fireEvent.click(screen.getByTestId('continue-to-workload-btn'));
    expect(screen.getByTestId('wizard-step-2')).toHaveAttribute('aria-current', 'step');
    const step2 = screen.getByTestId('step-workload');
    expect(screen.getByTestId('chaperone-step-2').textContent).not.toContain('—');

    // Step 2 shows only 2 sliders with exact gate impact tags
    const primaryLevers = within(step2).getByTestId('primary-workload-levers');
    expect(primaryLevers.querySelectorAll('input[type="range"]')).toHaveLength(2);
    expect(primaryLevers).toHaveTextContent('Impacts G2 Queuing, G4 Value & G5 TCO');
    expect(primaryLevers).toHaveTextContent('Impacts G2 Queuing');

    // Step 2 -> Run Production Diagnosis -> Step 3
    fireEvent.click(screen.getByTestId('run-diagnosis-btn'));
    expect(screen.getByTestId('wizard-step-3')).toHaveAttribute('aria-current', 'step');
    const step3 = screen.getByTestId('step-diagnosis');
    expect(screen.getByTestId('chaperone-step-3').textContent).not.toContain('—');
    expect(within(step3).getByTestId('overall-verdict-badge')).toHaveTextContent('AT RISK');

    // Diagnosis sentence uses plain English and zero Greek symbols
    const sentence = within(step3).getByTestId('diagnosis-sentence').textContent ?? '';
    expect(sentence).toContain('G2');
    expect(sentence).not.toMatch(/[ρσα]/);
    expect(sentence).not.toContain('—');

    // Only failing/warning gate (G2) shown prominently with 3-row breakdown; 5 passing gates collapsed
    const flaggedList = within(step3).getByTestId('flagged-gates-list');
    expect(within(flaggedList).getByTestId('gate-card-G2_WORKFLOW_DEPENDENCIES')).toHaveTextContent(
      'What this checks',
    );
    expect(within(flaggedList).getByTestId('gate-card-G2_WORKFLOW_DEPENDENCIES')).toHaveTextContent(
      'Current vs. Target',
    );
    expect(within(flaggedList).getByTestId('gate-card-G2_WORKFLOW_DEPENDENCIES')).toHaveTextContent(
      'Recommended fix',
    );
    expect(within(step3).queryByTestId('passing-gates-list')).not.toBeInTheDocument();

    const passingToggle = within(step3).getByTestId('passing-gates-toggle');
    expect(passingToggle).toHaveTextContent('5 passing gates');
    fireEvent.click(passingToggle);
    expect(within(step3).getByTestId('passing-gates-list')).toBeInTheDocument();

    // Step 3 -> Step 4 Fix & Tweak Live
    fireEvent.click(screen.getByTestId('see-how-to-fix-btn'));
    expect(screen.getByTestId('wizard-step-4')).toHaveAttribute('aria-current', 'step');
    const step4 = screen.getByTestId('step-remediation');
    expect(screen.getByTestId('chaperone-step-4').textContent).not.toContain('—');
    expect(step4.textContent).not.toContain('—');
    expect(within(step4).getByTestId('remediation-live-verdict-badge')).toHaveTextContent(
      'AT RISK',
    );

    // Live fix flips verdict right inside Step 4; Undo restores AT RISK
    fireEvent.click(within(step4).getByTestId('test-fix-live-btn'));
    expect(within(step4).getByTestId('remediation-live-verdict-badge')).toHaveTextContent(
      'READY',
    );
    expect(within(step4).getByTestId('remediation-gate-count')).toHaveTextContent('6 / 6 gates');
    expect(within(step4).getByTestId('fix-applied-banner')).toHaveTextContent(
      'live verdict flipped to READY',
    );

    fireEvent.click(within(step4).getByTestId('undo-fix-btn'));
    expect(within(step4).getByTestId('remediation-live-verdict-badge')).toHaveTextContent(
      'AT RISK',
    );
    expect(within(step4).getByTestId('remediation-gate-count')).toHaveTextContent('5 / 6 gates');

    // Step 4 -> Step 5 Export (clean 2-button card, no "From 1 to AI Native" clutter)
    fireEvent.click(screen.getByTestId('continue-to-export-btn'));
    expect(screen.getByTestId('wizard-step-5')).toHaveAttribute('aria-current', 'step');
    const step5 = screen.getByTestId('step-export');
    expect(screen.getByTestId('chaperone-step-5').textContent).not.toContain('—');
    expect(within(step5).getByTestId('copy-markdown-brief-btn')).toBeInTheDocument();
    expect(within(step5).getByTestId('copy-share-link-btn')).toBeInTheDocument();
    expect(screen.queryByTestId('kortex-remediation-map')).not.toBeInTheDocument();

    // Stepper allows jumping back to Step 2 and Start Over resets to Step 1
    fireEvent.click(screen.getByTestId('wizard-step-2'));
    expect(screen.getByTestId('step-workload')).toBeInTheDocument();

    fireEvent.click(screen.getByTestId('header-start-over-btn'));
    expect(screen.getByTestId('step-choose-scenario')).toBeInTheDocument();
    expect(screen.getByTestId('scenario-card-resume-trap')).toHaveAttribute(
      'aria-pressed',
      'true',
    );
    expect(screen.getByTestId('wizard-step-2')).toBeDisabled();
  });

  it('opens AssumptionsModal from Step 2 and Step 4 with Escape and backdrop dismissal, housing provenance, batch, Triad, G1/G3/G6, and physics', () => {
    render(<App />);
    fireEvent.click(screen.getByTestId('scenario-card-lending-memo'));
    fireEvent.click(screen.getByTestId('continue-to-workload-btn'));

    // Open AssumptionsModal in Step 2
    fireEvent.click(screen.getByTestId('open-assumptions-modal-btn'));
    const modal = screen.getByTestId('assumptions-modal');
    expect(modal).toHaveAttribute('role', 'dialog');
    expect(modal).toHaveAttribute('aria-modal', 'true');
    expect(modal.textContent).not.toContain('—');

    expect(within(modal).getByLabelText('Provenance Coverage')).toBeInTheDocument();
    expect(within(modal).getByLabelText('Batch Size (B)')).toBeInTheDocument();
    expect(within(modal).getByLabelText('Technology Readiness (0–6)')).toBeInTheDocument();
    expect(within(modal).getByLabelText(/Named Executive Owner \(G1\)/i)).toBeInTheDocument();
    expect(within(modal).getByLabelText(/Metric Is Enterprise KPI \(G1\)/i)).toBeInTheDocument();
    expect(within(modal).getByLabelText(/Shadow-AI Controls \(G3\)/i)).toBeInTheDocument();
    expect(within(modal).getByLabelText('Arrival Variance (c_a^2)')).toBeInTheDocument();
    expect(within(modal).getByLabelText('Service Variance (c_s^2)')).toBeInTheDocument();

    // Backdrop click closes modal
    fireEvent.click(screen.getByTestId('assumptions-modal-backdrop'));
    expect(screen.queryByTestId('assumptions-modal')).not.toBeInTheDocument();

    // Reopen, edit SME eval hours to trigger formatted currency ($129,733/wk-style) in Step 3, then close via Escape
    fireEvent.click(screen.getByTestId('open-assumptions-modal-btn'));
    const reopened = screen.getByTestId('assumptions-modal');
    fireEvent.change(within(reopened).getByLabelText('Weekly SME Eval Hours value'), {
      target: { value: '40' },
    });
    expect(reopened).toHaveTextContent('Weekly SME rubric cost: $6,400/wk');
    fireEvent.keyDown(window, { key: 'Escape' });
    expect(screen.queryByTestId('assumptions-modal')).not.toBeInTheDocument();

    // Advance to Step 3 and verify formatted currency in diagnosis sentence
    fireEvent.click(screen.getByTestId('run-diagnosis-btn'));
    expect(screen.getByTestId('diagnosis-sentence').textContent).toMatch(/\$[\d,]+\/wk/);

    // Drop arrivalRate to 1 -> triggers G4 negative net value with comma-formatted currency and zero Greek symbols
    fireEvent.click(screen.getByTestId('wizard-step-2'));
    fireEvent.change(screen.getByLabelText('Arrival Rate (items/wk) value'), {
      target: { value: '1' },
    });
    fireEvent.click(screen.getByTestId('run-diagnosis-btn'));
    const sentence = screen.getByTestId('diagnosis-sentence').textContent ?? '';
    expect(sentence).toContain('-$4,247/wk');
    expect(sentence).not.toMatch(/[ρσα]/);

    // Advance to Step 4 and verify Tweak Levers in Sandbox opens AssumptionsModal
    fireEvent.click(screen.getByTestId('see-how-to-fix-btn'));
    fireEvent.click(screen.getByTestId('open-sandbox-modal-btn'));
    expect(screen.getByTestId('assumptions-modal')).toBeInTheDocument();
    fireEvent.click(screen.getByTestId('assumptions-modal-done-btn'));
    expect(screen.queryByTestId('assumptions-modal')).not.toBeInTheDocument();
  });

  it('opens ProofChartModal in Step 3 with auto-matched chart, tab switching, and Escape/backdrop dismissal', () => {
    render(<App />);
    fireEvent.click(screen.getByTestId('scenario-card-resume-trap'));
    fireEvent.click(screen.getByTestId('continue-to-workload-btn'));
    fireEvent.click(screen.getByTestId('run-diagnosis-btn'));

    fireEvent.click(screen.getByTestId('inspect-proof-chart-btn'));
    const modal = screen.getByTestId('proof-chart-modal');
    expect(modal).toHaveAttribute('role', 'dialog');
    expect(modal).toHaveAttribute('aria-modal', 'true');
    expect(modal).not.toHaveTextContent('STEP 3 OF 4');

    const stage = within(modal).getByTestId('diagnostic-chart-stage');
    expect(stage).toHaveAttribute('data-recommended-tab', 'waterfall');
    expect(within(stage).getByTestId('chart-tab-waterfall')).toHaveAttribute(
      'aria-selected',
      'true',
    );
    expect(within(stage).getByTestId('diagnostic-takeaway')).not.toHaveTextContent('ρ=');

    fireEvent.click(within(stage).getByTestId('chart-tab-tco'));
    expect(within(stage).getByTestId('tco-scaling-chart')).toBeInTheDocument();

    fireEvent.keyDown(window, { key: 'Escape' });
    expect(screen.queryByTestId('proof-chart-modal')).not.toBeInTheDocument();
  });

  it('hydrates shared #s= URLs directly at Step 3 Diagnosis with Steps 1-2 navigable, and exports brief/links cleanly', async () => {
    vi.useFakeTimers();
    const writeTextMock = vi
      .fn<(text: string) => Promise<void>>()
      .mockResolvedValue(undefined);
    Object.defineProperty(navigator, 'clipboard', {
      value: { writeText: writeTextMock },
      configurable: true,
    });

    const sharedInput: WorkflowInput = {
      ...requirePreset('semi-manual'),
      title: 'Shared Silicon Audit <script>alert(1)</script>',
    };
    window.history.replaceState(null, '', `/${encodeWorkflowToHash(sharedInput)}`);

    render(<App />);

    // Shared #s= opens directly at Step 3 Diagnosis
    expect(screen.getByTestId('wizard-step-3')).toHaveAttribute('aria-current', 'step');
    expect(screen.getByTestId('step-diagnosis')).toBeInTheDocument();
    expect(screen.getByTestId('overall-verdict-badge')).toHaveTextContent('AT RISK');

    // Steps 1 & 2 are completed/reachable for backward review
    expect(screen.getByTestId('wizard-step-1')).not.toBeDisabled();
    expect(screen.getByTestId('wizard-step-2')).not.toBeDisabled();

    // Header Share Link works
    await act(async () => {
      fireEvent.click(screen.getByTestId('header-share-link-btn'));
      await Promise.resolve();
    });
    expect(writeTextMock).toHaveBeenCalledTimes(1);
    const headerCopiedUrl = String(writeTextMock.mock.calls[0]?.[0] ?? '');
    expect(parseWorkflowFromHash(`#${headerCopiedUrl.split('#')[1] ?? ''}`)?.presetId).toBe(
      'semi-manual',
    );

    // Advance to Step 5 and copy sanitized Markdown brief + share link
    fireEvent.click(screen.getByTestId('see-how-to-fix-btn'));
    fireEvent.click(screen.getByTestId('continue-to-export-btn'));

    await act(async () => {
      fireEvent.click(screen.getByTestId('copy-markdown-brief-btn'));
      await Promise.resolve();
    });
    const copiedMd = String(writeTextMock.mock.calls[1]?.[0] ?? '');
    expect(copiedMd).toContain('&lt;script&gt;alert(1)&lt;/script&gt;');
    expect(copiedMd).not.toContain('<script>');

    await act(async () => {
      fireEvent.click(screen.getByTestId('copy-share-link-btn'));
      await Promise.resolve();
    });
    expect(screen.getByTestId('copy-share-link-btn')).toHaveTextContent('Copied!');

    // Start Over returns to Step 1 and clears #s=
    fireEvent.click(screen.getByTestId('header-start-over-btn'));
    expect(screen.getByTestId('step-choose-scenario')).toBeInTheDocument();
    expect(window.location.hash).toBe('');
  });

  it('recovers at Step 1 on malformed #s= hashes and renders 375px mobile layout cleanly', () => {
    setViewportWidth(375);
    window.history.replaceState(null, '', '/#s=corrupted_payload');

    render(<App />);

    expect(screen.getByTestId('step-choose-scenario')).toBeInTheDocument();
    expect(document.querySelector('.overflow-x-hidden')).not.toBeNull();
    expect(screen.getByTestId('header-start-over-btn')).toHaveClass('min-h-11');
    expect(screen.getByTestId('header-share-link-btn')).toHaveClass('min-h-11');

    // Walk to Step 2 and verify modal + SVG responsiveness at 375px
    fireEvent.click(screen.getByTestId('scenario-card-resume-trap'));
    fireEvent.click(screen.getByTestId('continue-to-workload-btn'));
    fireEvent.click(screen.getByTestId('open-assumptions-modal-btn'));
    const modal = screen.getByTestId('assumptions-modal');
    expect(modal).toHaveClass('max-h-[90vh]');
    fireEvent.click(screen.getByTestId('assumptions-modal-close-btn'));

    fireEvent.click(screen.getByTestId('run-diagnosis-btn'));
    fireEvent.click(screen.getByTestId('inspect-proof-chart-btn'));
    const chartSvg = within(screen.getByTestId('proof-chart-modal')).getByRole('img');
    expect(chartSvg).toHaveClass('w-full', 'h-auto');
  });

  it('buffers numeric inputs cleanly without committing 0 on empty string', () => {
    render(<App />);
    fireEvent.click(screen.getByTestId('scenario-card-lending-memo'));
    fireEvent.click(screen.getByTestId('continue-to-workload-btn'));

    const reviewerInput = screen.getByLabelText('Reviewer Count (c) value');
    fireEvent.change(reviewerInput, { target: { value: '' } });
    expect(reviewerInput).toHaveValue(null);
    fireEvent.blur(reviewerInput);
    expect(reviewerInput).toHaveValue(5);
  });

  it('renders KortexFooter with no-print class and external contact links', () => {
    render(<App />);

    const footer = screen.getByTestId('kortex-footer');
    expect(footer).toHaveClass('no-print', 'mt-12', 'border-t', 'border-border');
    expect(footer).toHaveTextContent(
      '© 2026 Kortex AI LLC | Wyoming, US | Operating from Argentina (UTC-3)',
    );

    const githubLink = within(footer).getByRole('link', { name: 'GitHub' });
    expect(githubLink).toHaveAttribute('href', 'https://github.com/danizysman');

    const linkedinLink = within(footer).getByRole('link', { name: 'LinkedIn' });
    expect(linkedinLink).toHaveAttribute('href', 'https://www.linkedin.com/in/dzysman/');

    const emailLink = within(footer).getByRole('link', { name: 'Email' });
    expect(emailLink).toHaveAttribute('href', 'mailto:daniel@kortexintelligence.com');
  });
});
