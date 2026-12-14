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
import { WORKFLOW_PRESETS } from '../../src/data/presets.ts';
import { parseWorkflowFromHash } from '../../src/utils/shareUrl.ts';

const ORIGINAL_INNER_WIDTH = window.innerWidth;

function setViewportWidth(width: number) {
  Object.defineProperty(window, 'innerWidth', {
    writable: true,
    configurable: true,
    value: width,
  });
}

beforeEach(() => {
  setViewportWidth(1280);
  window.history.replaceState(null, '', '/');
});

afterEach(() => {
  cleanup();
  vi.useRealTimers();
  setViewportWidth(ORIGINAL_INNER_WIDTH);
  window.history.replaceState(null, '', '/');
});

describe('Slice A: Tutorial Story Header, Single Case Study, 2 Primary Levers & Collapsed Disclosure', () => {
  it('renders the tutorial story header, eyebrow, walkthrough narrative, and 4-step micro-guide strip', () => {
    render(<App />);

    const storyHeader = screen.getByTestId('story-header');
    const eyebrow = within(storyHeader).getByText('INTERACTIVE TROUBLESHOOTING WALKTHROUGH');
    expect(eyebrow).toHaveClass('font-mono', 'text-terracotta');

    const headline = within(storyHeader).getByRole('heading', {
      level: 1,
      name: 'Let’s Stress-Test Your AI System Before Launch Day',
    });
    expect(headline).toHaveClass('font-serif', 'text-ink');

    expect(storyHeader).toHaveTextContent(/Imagine your AI workflow just aced its internal demo/i);
    expect(storyHeader).toHaveTextContent(/Follow the four steps below:/i);

    const microGuide = screen.getByTestId('story-micro-guide');
    expect(microGuide).toHaveClass('bg-surface', 'border', 'border-border', 'rounded-xl');
    expect(microGuide).toHaveTextContent('01 / Set Your Workload');
    expect(microGuide).toHaveTextContent('02 / Spot the Bottleneck');
    expect(microGuide).toHaveTextContent('03 / See Why It Happens');
    expect(microGuide).toHaveTextContent('04 / Fix It Live');
  });

  it('renders a single active case-study card with a Switch case study select preserving all 4 preset IDs and URL sync', () => {
    vi.useFakeTimers();
    render(<App />);

    const presetBar = screen.getByTestId('preset-bar');
    expect(presetBar.querySelectorAll('button[data-preset-id]')).toHaveLength(0);

    const activeCard = within(presetBar).getByTestId('active-case-study-card');
    expect(activeCard).toHaveAttribute('data-preset-id', 'lending-memo');
    expect(activeCard).toHaveTextContent(WORKFLOW_PRESETS[0].name);
    expect(activeCard).toHaveTextContent(WORKFLOW_PRESETS[0].subtitle);

    const select = within(presetBar).getByLabelText(/Switch case study/i) as HTMLSelectElement;
    const optionValues = Array.from(select.options).map((opt) => opt.value);
    expect(optionValues).toEqual(WORKFLOW_PRESETS.map((p) => p.id));

    fireEvent.change(select, { target: { value: 'semi-manual' } });
    expect(within(presetBar).getByTestId('active-case-study-card')).toHaveAttribute(
      'data-preset-id',
      'semi-manual',
    );
    expect(within(presetBar).getByTestId('active-case-study-card')).toHaveTextContent(
      WORKFLOW_PRESETS[1].subtitle,
    );

    act(() => {
      vi.advanceTimersByTime(250);
    });

    expect(window.location.hash.startsWith('#s=')).toBe(true);
    expect(parseWorkflowFromHash(window.location.hash)?.presetId).toBe('semi-manual');
  });

  it('toggles the 380px configuration drawer on desktop and operates as a 375px-safe slide-over on mobile', () => {
    // 1. Desktop (1280px): starts open with 380px width and houses SensitivityControls
    setViewportWidth(1280);
    render(<App />);

    const toggleBtn = screen.getByTestId('drawer-toggle-btn');
    expect(toggleBtn).toHaveAttribute('aria-expanded', 'true');

    const desktopDrawer = screen.getByTestId('config-drawer');
    expect(desktopDrawer).toHaveClass('lg:w-[380px]');
    expect(
      within(desktopDrawer).getByRole('complementary', {
        name: 'Sensitivity and Economic Controls',
      }),
    ).toBeInTheDocument();

    fireEvent.click(toggleBtn);
    expect(toggleBtn).toHaveAttribute('aria-expanded', 'false');
    expect(screen.queryByTestId('config-drawer')).not.toBeInTheDocument();

    fireEvent.click(toggleBtn);
    expect(toggleBtn).toHaveAttribute('aria-expanded', 'true');
    expect(screen.getByTestId('config-drawer')).toBeInTheDocument();

    cleanup();

    // 2. Mobile (375px): starts collapsed, opens as max-w-[380px] slide-over, closes via close button or Escape
    setViewportWidth(375);
    render(<App />);

    const mobileToggle = screen.getByTestId('drawer-toggle-btn');
    expect(mobileToggle).toHaveAttribute('aria-expanded', 'false');
    expect(screen.queryByTestId('config-drawer')).not.toBeInTheDocument();

    fireEvent.click(mobileToggle);
    expect(mobileToggle).toHaveAttribute('aria-expanded', 'true');
    const mobileDrawer = screen.getByTestId('config-drawer');
    expect(mobileDrawer).toHaveClass('max-w-[380px]');

    fireEvent.click(screen.getByTestId('drawer-close-btn'));
    expect(mobileToggle).toHaveAttribute('aria-expanded', 'false');
    expect(screen.queryByTestId('config-drawer')).not.toBeInTheDocument();

    fireEvent.click(mobileToggle);
    expect(screen.getByTestId('config-drawer')).toBeInTheDocument();
    fireEvent.keyDown(window, { key: 'Escape' });
    expect(screen.queryByTestId('config-drawer')).not.toBeInTheDocument();
  });

  it('shows only 2 primary sliders at top level and collapses provenance, batch size, TriadInputs, and Advanced Physics inside a single details disclosure', () => {
    render(<App />);

    const drawer = screen.getByTestId('config-drawer');
    const primarySection = within(drawer).getByTestId('primary-workload-levers');
    const details = within(drawer).getByTestId(
      'fine-tune-assumptions-details',
    ) as HTMLDetailsElement;
    const summary = within(details).getByTestId('fine-tune-assumptions-summary');

    expect(summary).toHaveTextContent('Fine-tune architecture & queuing assumptions');
    expect(details).not.toHaveAttribute('open');
    expect(details.open).toBe(false);

    // Only 2 primary sliders are outside <details> and visible by default with conversational helpers
    expect(primarySection.querySelectorAll('input[type="range"]')).toHaveLength(2);
    expect(primarySection).toHaveTextContent(
      'How many requests or cases hit the AI each week?',
    );
    expect(primarySection).toHaveTextContent(
      'How many people can verify flagged or uncertain outputs?',
    );

    const primaryLabels = ['Arrival Rate (λ, items/wk)', 'Reviewer Count (c)'];
    for (const label of primaryLabels) {
      const control = within(primarySection).getByLabelText(label);
      expect(details).not.toContainElement(control);
      expect(control).toBeVisible();
    }

    // Provenance, batch size, TriadInputs, and Advanced Physics live inside the single <details>
    const collapsedLabels = [
      'Provenance Coverage (r_prov)',
      'Batch Size (B)',
      'Arrival Variance (c_a²)',
      'Service Variance (c_s²)',
      'Weekly SME Eval Hours',
      'Annual Model Churn (%)',
      'Review Hours / Reviewer / Week (H_rev)',
      'Technology Readiness (0–6)',
      'Governance & Security (0–6)',
      'Organizational Readiness (0–6)',
    ];
    for (const label of collapsedLabels) {
      const control = within(details).getByLabelText(label);
      expect(details).toContainElement(control);
    }

    // Open disclosure and verify live engine updates
    fireEvent.click(summary);
    expect(details).toHaveAttribute('open');
    expect(details.open).toBe(true);

    const initialCycle = screen.getByTestId('ai-bridged-cycle-time').textContent;
    const arrivalScvInput = within(details).getByLabelText('Arrival Variance (c_a²) value');
    fireEvent.change(arrivalScvInput, { target: { value: '4.5' } });
    expect(screen.getByTestId('ai-bridged-cycle-time').textContent).not.toBe(initialCycle);

    const afterArrivalCycle = screen.getByTestId('ai-bridged-cycle-time').textContent;
    const serviceScvInput = within(details).getByLabelText('Service Variance (c_s²) value');
    fireEvent.change(serviceScvInput, { target: { value: '4.0' } });
    expect(screen.getByTestId('ai-bridged-cycle-time').textContent).not.toBe(
      afterArrivalCycle,
    );

    const smeInput = within(details).getByLabelText('Weekly SME Eval Hours value');
    fireEvent.change(smeInput, { target: { value: '20' } });
    expect(details).toHaveTextContent('Weekly SME rubric cost: $3200/wk');

    const churnInput = within(details).getByLabelText('Annual Model Churn (%) value');
    fireEvent.change(churnInput, { target: { value: '50' } });
    expect(within(details).getByText('50%')).toBeInTheDocument();
  });
});
