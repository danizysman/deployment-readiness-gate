import '@testing-library/jest-dom/vitest';
import { act, cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import App from '../../src/App.tsx';
import { getPresetById } from '../../src/data/presets.ts';
import type { WorkflowInput } from '../../src/types/readiness.ts';
import {
  encodeWorkflowToHash,
  parseWorkflowFromHash,
} from '../../src/utils/shareUrl.ts';

function requirePreset(id: string): WorkflowInput {
  const preset = getPresetById(id);
  if (!preset) {
    throw new Error(`Missing preset ${id}`);
  }
  return { ...preset.input };
}

beforeEach(() => {
  window.history.replaceState(null, '', '/');
});

afterEach(() => {
  cleanup();
  vi.useRealTimers();
  vi.restoreAllMocks();
  window.history.replaceState(null, '', '/');
});

describe('Slice 4: URL Hydration, ExportToolbar & Sanitized Print View', () => {
  it('hydrates App state cleanly from a valid #s= URL hash on initial load', () => {
    const semiCustom: WorkflowInput = {
      ...requirePreset('semi-manual'),
      title: 'Shared Silicon Spec Audit',
      targetTeamCount: 6,
    };
    window.history.replaceState(null, '', `/${encodeWorkflowToHash(semiCustom)}`);

    render(<App />);

    expect(screen.getByLabelText('Workflow scenario title')).toHaveValue(
      'Shared Silicon Spec Audit',
    );
    expect(screen.getByTestId('overall-verdict-badge')).toHaveTextContent('AT RISK');
    fireEvent.click(screen.getByTestId('chart-tab-tco'));
    expect(screen.getByTestId('tco-active-architecture-badge')).toHaveTextContent(
      '6 Teams · Shared Foundation',
    );
  });

  it('recovers gracefully to DEFAULT_PRESET_ID on malformed #s= without throwing or poisoning URL', () => {
    window.history.replaceState(null, '', '/#s=corrupted_lz_payload_123');

    render(<App />);

    expect(screen.getByTestId('overall-verdict-badge')).toHaveTextContent('READY');
    expect(screen.getByLabelText('Workflow scenario title')).toHaveValue(
      'Corporate Lending Credit Memo',
    );
    // Does not poison or overwrite the URL on mount
    expect(window.location.hash).toBe('#s=corrupted_lz_payload_123');
  });

  it('debounces URL hash serialization when the user modifies workflow inputs', () => {
    vi.useFakeTimers();
    render(<App />);

    expect(window.location.hash).toBe('');

    const titleInput = screen.getByLabelText('Workflow scenario title');
    fireEvent.change(titleInput, { target: { value: 'Board Credit Audit' } });

    act(() => {
      vi.advanceTimersByTime(250);
    });

    expect(window.location.hash.startsWith('#s=')).toBe(true);
    const hydrated = parseWorkflowFromHash(window.location.hash);
    expect(hydrated?.title).toBe('Board Credit Audit');
  });

  it('supports Copy Shareable Audit Link, Copy Markdown Brief, Download .md Brief, and Print', async () => {
    vi.useFakeTimers();
    const writeTextMock = vi
      .fn<(text: string) => Promise<void>>()
      .mockResolvedValue(undefined);
    Object.defineProperty(navigator, 'clipboard', {
      value: { writeText: writeTextMock },
      configurable: true,
    });

    const createObjectUrlMock = vi.fn<(obj: Blob | MediaSource) => string>(
      () => 'blob:mock-brief-url',
    );
    const revokeObjectUrlMock = vi.fn<(url: string) => void>();
    Object.defineProperty(URL, 'createObjectURL', {
      value: createObjectUrlMock,
      configurable: true,
    });
    Object.defineProperty(URL, 'revokeObjectURL', {
      value: revokeObjectUrlMock,
      configurable: true,
    });

    const printMock = vi.fn<() => void>();
    Object.defineProperty(window, 'print', {
      value: printMock,
      configurable: true,
    });

    const anchorClickSpy = vi
      .spyOn(HTMLAnchorElement.prototype, 'click')
      .mockImplementation(() => {});

    render(<App />);

    fireEvent.change(screen.getByTestId('case-study-select'), {
      target: { value: 'resume-trap' },
    });

    // 1. Copy Shareable Audit Link + "Copied!" feedback
    const copyLinkBtn = screen.getByTestId('copy-share-link-btn');
    await act(async () => {
      fireEvent.click(copyLinkBtn);
      await Promise.resolve();
    });

    expect(writeTextMock).toHaveBeenCalledTimes(1);
    const copiedUrl = String(writeTextMock.mock.calls[0]?.[0] ?? '');
    const copiedHash = `#${copiedUrl.split('#')[1] ?? ''}`;
    expect(parseWorkflowFromHash(copiedHash)?.presetId).toBe('resume-trap');
    expect(copyLinkBtn).toHaveTextContent('Copied!');

    act(() => {
      vi.advanceTimersByTime(2100);
    });
    expect(copyLinkBtn).toHaveTextContent('Copy Shareable Audit Link');

    // 2. Copy Markdown Brief
    const copyMdBtn = screen.getByTestId('copy-markdown-brief-btn');
    await act(async () => {
      fireEvent.click(copyMdBtn);
      await Promise.resolve();
    });

    expect(writeTextMock).toHaveBeenCalledTimes(2);
    const copiedMd = String(writeTextMock.mock.calls[1]?.[0] ?? '');
    expect(copiedMd).toContain('# Executive Capital-Gate Brief: The Resume Screening Trap');
    expect(copiedMd).toContain('`CAPITAL_HOLD`');
    expect(copiedMd).toContain('kortexintelligence.com');
    expect(copyMdBtn).toHaveTextContent('Copied!');

    // 2b. Header primary Copy Audit Markdown button
    const headerCopyMdBtn = screen.getByTestId('header-copy-markdown-btn');
    await act(async () => {
      fireEvent.click(headerCopyMdBtn);
      await Promise.resolve();
    });

    expect(writeTextMock).toHaveBeenCalledTimes(3);
    expect(String(writeTextMock.mock.calls[2]?.[0] ?? '')).toContain(
      '# Executive Capital-Gate Brief: The Resume Screening Trap',
    );
    expect(headerCopyMdBtn).toHaveTextContent('Copied!');

    act(() => {
      vi.advanceTimersByTime(2100);
    });
    expect(headerCopyMdBtn).toHaveTextContent('Copy Audit Markdown');

    // 3. Download .md Brief
    fireEvent.click(screen.getByTestId('download-markdown-brief-btn'));
    expect(createObjectUrlMock).toHaveBeenCalledTimes(1);
    expect(anchorClickSpy).toHaveBeenCalledTimes(1);
    expect(revokeObjectUrlMock).toHaveBeenCalledWith('blob:mock-brief-url');

    // 4. Print / Save PDF
    fireEvent.click(screen.getByTestId('print-brief-btn'));
    expect(printMock).toHaveBeenCalledTimes(1);
  });

  it('renders Kortex Remediation Map grouped by stage and safely escapes XSS strings in print summary', () => {
    const xssResume: WorkflowInput = {
      ...requirePreset('resume-trap'),
      targetTeamCount: 2,
      title: '<script>window.pwn=1</script> Talent Gate',
      executiveOwnerRole: '<img src=x onerror=alert(1)> VP HR',
    };
    window.history.replaceState(null, '', `/${encodeWorkflowToHash(xssResume)}`);

    const { container } = render(<App />);

    const printHeader = screen.getByTestId('print-summary-header');
    expect(printHeader).toHaveTextContent('<script>window.pwn=1</script> Talent Gate');
    expect(printHeader).toHaveTextContent('<img src=x onerror=alert(1)> VP HR');
    expect(container.querySelector('script')).toBeNull();

    const remediationMap = screen.getByTestId('kortex-remediation-map');
    expect(remediationMap).toHaveTextContent('1. Strategy & Tokenomics');
    expect(remediationMap).toHaveTextContent('2. Governance & Security');
    expect(remediationMap).toHaveTextContent('3. Cognitive Enablement');
    expect(remediationMap).toHaveTextContent('4. Evaluation & ROI');
    expect(remediationMap).toHaveTextContent('kortexintelligence.com');
  });

  it('renders clean infinity symbol when reviewer count hits 0 and enforces 375px mobile overflow guards', () => {
    render(<App />);

    const reviewerInput = screen.getByLabelText('Reviewer Count (c) value');
    fireEvent.change(reviewerInput, { target: { value: '0' } });

    const bridgedCycle = screen.getByTestId('ai-bridged-cycle-time');
    expect(bridgedCycle).toHaveTextContent('∞');
    expect(bridgedCycle).not.toHaveTextContent('Infinity');

    // Expanding Gate 2 detail panel shows infinity symbol when reviewer count hits 0
    expect(screen.getByTestId('gate-detail-panel')).toHaveAttribute(
      'data-gate-id',
      'G2_WORKFLOW_DEPENDENCIES',
    );
    const gate2Panel = screen.getByTestId('gate-detail-panel');
    expect(gate2Panel).toHaveTextContent('rho = ∞');
    expect(gate2Panel).not.toContainHTML('Infinity');

    const rootWrapper = document.querySelector('.overflow-x-hidden');
    expect(rootWrapper).not.toBeNull();

    for (const tabId of ['chart-tab-waterfall', 'chart-tab-tco', 'chart-tab-triad'] as const) {
      fireEvent.click(screen.getByTestId(tabId));
      const chartSvgs = document.querySelectorAll('svg[role="img"][viewBox]');
      expect(chartSvgs.length).toBe(1);
      for (const svg of chartSvgs) {
        expect(svg).toHaveClass('w-full', 'h-auto');
      }
    }
  });

  it('allows clearing numeric inputs without committing 0, syncs rounded display with engine, strips bidi in GateAccordion, and cancels stale timer on hashchange', () => {
    vi.useFakeTimers();
    render(<App />);

    // 1. Clearing numeric input keeps draft empty instead of committing 0 / CAPITAL_HOLD
    const reviewerInput = screen.getByLabelText('Reviewer Count (c) value');
    fireEvent.change(reviewerInput, { target: { value: '' } });
    expect(reviewerInput).toHaveValue(null);
    expect(screen.getByTestId('overall-verdict-badge')).toHaveTextContent('READY');
    fireEvent.blur(reviewerInput);
    expect(reviewerInput).toHaveValue(5);

    // 2. Rounding sync: open assumptions, uncheck demand plan, and type 24.6 -> rounds to 25 (0.25) so Gate 4 stays PASS
    fireEvent.click(screen.getByTestId('fine-tune-assumptions-summary'));
    const demandCheckbox = screen.getByLabelText(/Demand-Absorption Plan Committed/i);
    fireEvent.click(demandCheckbox);
    const realizationInput = screen.getByLabelText('Capacity Realization Rate (α_real) value');
    fireEvent.change(realizationInput, { target: { value: '24.6' } });
    fireEvent.blur(realizationInput);
    expect(realizationInput).toHaveValue(25);
    fireEvent.click(screen.getByTestId('passing-gates-toggle'));
    expect(screen.getByTestId('gate-status-G4_VALUE_CAPTURE')).toHaveTextContent('PASS');

    // 3. Bidi/control stripping in GateAccordion headline
    fireEvent.click(screen.getByTestId('gate-pill-G1_TARGET_OUTCOME'));
    const ownerInput = screen.getByLabelText('Executive Owner Role');
    fireEvent.change(ownerInput, { target: { value: 'VP\u202eOps\u0007' } });
    const g1 = screen.getByTestId('gate-item-G1_TARGET_OUTCOME');
    expect(g1.textContent).not.toContain('\u202e');
    expect(g1.textContent).not.toContain('\u0007');

    // 4. hashchange to invalid #s= cancels pending 200ms debounce timer without overwriting URL
    window.history.replaceState(null, '', '/#s=corrupted_nav');
    act(() => {
      window.dispatchEvent(new Event('hashchange'));
      vi.advanceTimersByTime(300);
    });
    expect(window.location.hash).toBe('#s=corrupted_nav');
  });
});
