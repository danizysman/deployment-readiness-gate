import '@testing-library/jest-dom/vitest';
import { act, cleanup, fireEvent, render, screen, within } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import App from '../../src/App.tsx';
import * as analytics from '../../src/lib/analytics.ts';

beforeEach(() => {
  window.history.replaceState(null, '', '/');
});

afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
  window.history.replaceState(null, '', '/');
});

describe('Wizard GA4 event tracking', () => {
  it('fires trackEvent across Step 1, Step 2->3, Step 4 remediation, and Step 5 exports', async () => {
    const trackSpy = vi.spyOn(analytics, 'trackEvent').mockImplementation(() => {});
    const writeTextMock = vi
      .fn<(text: string) => Promise<void>>()
      .mockResolvedValue(undefined);
    Object.defineProperty(navigator, 'clipboard', {
      value: { writeText: writeTextMock },
      configurable: true,
    });

    render(<App />);

    // Step 1: select preset
    fireEvent.click(screen.getByTestId('scenario-card-semi-manual'));
    expect(trackSpy).toHaveBeenCalledWith('preset_selected', {
      preset_id: 'semi-manual',
    });

    // Step 2 -> Step 3: advance from Workload to Diagnosis
    fireEvent.click(screen.getByTestId('continue-to-workload-btn'));
    fireEvent.click(screen.getByTestId('run-diagnosis-btn'));
    expect(trackSpy).toHaveBeenCalledWith('diagnosis_viewed', {
      preset_id: 'semi-manual',
      passing_gates: 5,
    });

    // Step 3 -> Step 4: apply remediation fix
    fireEvent.click(screen.getByTestId('see-how-to-fix-btn'));
    const step4 = screen.getByTestId('step-remediation');
    fireEvent.click(within(step4).getByTestId('test-fix-live-btn'));
    expect(trackSpy).toHaveBeenCalledWith('remediation_applied', {
      preset_id: 'semi-manual',
      gate_id: 'G2_WORKFLOW_DEPENDENCIES',
    });

    // Step 4 -> Step 5: export Markdown and shareable URL
    fireEvent.click(screen.getByTestId('continue-to-export-btn'));

    await act(async () => {
      fireEvent.click(screen.getByTestId('copy-markdown-brief-btn'));
      await Promise.resolve();
    });
    expect(trackSpy).toHaveBeenCalledWith('generate_lead', {
      source: 'deployment-readiness-gate',
      export_format: 'markdown',
      preset_id: 'semi-manual',
    });

    await act(async () => {
      fireEvent.click(screen.getByTestId('copy-share-link-btn'));
      await Promise.resolve();
    });
    expect(trackSpy).toHaveBeenCalledWith('generate_lead', {
      source: 'deployment-readiness-gate',
      export_format: 'share_url',
      preset_id: 'semi-manual',
    });
  });
});
