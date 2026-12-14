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

describe('Slice 2: Story Header, Preset Framing, 380px Drawer & Advanced Physics', () => {
  it('renders the top-level story header, eyebrow, intro paragraph, and 3-step micro-guide strip', () => {
    render(<App />);

    const storyHeader = screen.getByTestId('story-header');
    const eyebrow = within(storyHeader).getByText('PRE-BUILD PRODUCTION DIAGNOSTIC');
    expect(eyebrow).toHaveClass('font-mono', 'text-terracotta');

    const headline = within(storyHeader).getByRole('heading', {
      level: 1,
      name: 'Will Your AI System Survive Production?',
    });
    expect(headline).toHaveClass('font-serif', 'text-ink');

    expect(storyHeader).toHaveTextContent(/seeded with realistic operational benchmarks/i);
    expect(storyHeader).toHaveTextContent(/not have to guess queuing or variance parameters/i);

    const microGuide = screen.getByTestId('story-micro-guide');
    expect(microGuide).toHaveClass('bg-surface', 'border', 'border-border', 'rounded-xl');
    expect(microGuide).toHaveTextContent('01 / Pick a Baseline');
    expect(microGuide).toHaveTextContent('02 / Check the Verdict');
    expect(microGuide).toHaveTextContent('03 / Inspect What Breaks');
  });

  it('renders all 4 preset cards with preserved IDs, failure-mode descriptions, and URL sync', () => {
    vi.useFakeTimers();
    render(<App />);

    const presetBar = screen.getByTestId('preset-bar');
    for (const preset of WORKFLOW_PRESETS) {
      const btn = presetBar.querySelector(`button[data-preset-id="${preset.id}"]`);
      expect(btn).not.toBeNull();
      expect(btn).toHaveTextContent(preset.name);
      expect(btn).toHaveTextContent(preset.subtitle);
    }

    const semiBtn = presetBar.querySelector(
      'button[data-preset-id="semi-manual"]',
    ) as HTMLButtonElement;
    fireEvent.click(semiBtn);
    expect(semiBtn).toHaveAttribute('aria-pressed', 'true');

    act(() => {
      vi.advanceTimersByTime(250);
    });

    expect(window.location.hash.startsWith('#s=')).toBe(true);
    expect(parseWorkflowFromHash(window.location.hash)?.presetId).toBe('semi-manual');
  });

  it('toggles the 380px configuration drawer on desktop and operates as a 375px-safe slide-over on mobile', () => {
    // 1. Desktop (1280px): starts open with 380px width and houses SensitivityControls + TriadInputs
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
    expect(
      within(desktopDrawer).getByRole('region', {
        name: 'Tech Governance Organization Triad',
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

  it('shows 4 primary queuing levers by default and collapses Advanced Physics inside a closed details element', () => {
    render(<App />);

    const drawer = screen.getByTestId('config-drawer');
    const details = within(drawer).getByTestId(
      'advanced-physics-details',
    ) as HTMLDetailsElement;
    const summary = within(details).getByTestId('advanced-physics-summary');

    expect(summary).toHaveTextContent('Advanced Physics');
    expect(details).not.toHaveAttribute('open');
    expect(details.open).toBe(false);

    // 4 primary levers are outside <details> and visible by default
    const primaryLabels = [
      'Arrival Rate (λ, items/wk)',
      'Reviewer Count (c)',
      'Provenance Coverage (r_prov)',
      'Batch Size (B)',
    ];
    for (const label of primaryLabels) {
      const control = within(drawer).getByLabelText(label);
      expect(details).not.toContainElement(control);
      expect(control).toBeVisible();
    }

    // 4 Advanced Physics controls live inside <details>
    const advancedLabels = [
      'Arrival Variance (c_a²)',
      'Service Variance (c_s²)',
      'Weekly SME Eval Hours',
      'Annual Model Churn (%)',
    ];
    for (const label of advancedLabels) {
      const control = within(details).getByLabelText(label);
      expect(details).toContainElement(control);
    }

    // Open Advanced Physics and verify live engine updates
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
