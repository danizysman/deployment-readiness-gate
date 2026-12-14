import '@testing-library/jest-dom/vitest';
import { act, cleanup, fireEvent, render, screen, within } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import App from '../../src/App.tsx';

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
  vi.restoreAllMocks();
  setViewportWidth(ORIGINAL_INNER_WIDTH);
  window.history.replaceState(null, '', '/');
});

describe('Slice B: Act 3 Auto-Matched Proof & Act 4 Live Remediation Plan', () => {
  it('renders Step 3 & Step 4 tutorial copy and auto-matches chart tab to #1 bottleneck unless manually overridden', () => {
    render(<App />);

    const stage = screen.getByTestId('diagnostic-chart-stage');
    expect(stage).toHaveTextContent('STEP 3 OF 4 · SEE WHY IT HAPPENS');
    expect(stage).toHaveTextContent(
      'Let’s look under the hood at the specific curve driving that bottleneck:',
    );

    // 1. Default lending-memo is READY -> Triad Matrix auto-selected
    expect(screen.getByTestId('chart-tab-triad')).toHaveAttribute('aria-selected', 'true');

    // 2. Push arrivalRate to 70 (G2 bottleneck) -> auto-updates to Cycle Waterfall
    const arrivalInput = screen.getByLabelText('Arrival Rate (λ, items/wk) value');
    fireEvent.change(arrivalInput, { target: { value: '70' } });
    expect(screen.getByTestId('chart-tab-waterfall')).toHaveAttribute('aria-selected', 'true');

    // 3. Reset Preset -> G5/G6 bottleneck test: disable Shared Foundation (G5 WARN) -> TCO Scaling
    fireEvent.click(screen.getByRole('button', { name: /Reset Preset/i }));
    expect(screen.getByTestId('chart-tab-triad')).toHaveAttribute('aria-selected', 'true');
    fireEvent.click(screen.getByTestId('fine-tune-assumptions-summary'));
    fireEvent.click(screen.getByLabelText(/Uses Shared SKILL\.md \/ MCP Foundation/i));
    expect(screen.getByTestId('chart-tab-tco')).toHaveAttribute('aria-selected', 'true');

    // 4. Manual tab click locks tab across bottleneck edits on the same preset
    fireEvent.click(screen.getByTestId('chart-tab-waterfall'));
    expect(screen.getByTestId('chart-tab-waterfall')).toHaveAttribute('aria-selected', 'true');
    fireEvent.click(screen.getByLabelText(/Uses Shared SKILL\.md \/ MCP Foundation/i));
    expect(screen.getByTestId('chart-tab-waterfall')).toHaveAttribute('aria-selected', 'true');

    // 5. Switching preset resets manual override and auto-selects matching tab for the new preset
    fireEvent.change(screen.getByTestId('case-study-select'), {
      target: { value: 'compliance-triage' },
    });
    expect(screen.getByTestId('chart-tab-triad')).toHaveAttribute('aria-selected', 'true');
  });

  it('shows Production Headroom Checklist on READY and flips AT RISK/BLOCKED to READY with Test This Fix Live + Undo', () => {
    render(<App />);

    const card = screen.getByTestId('remediation-card');
    expect(card).toHaveTextContent('STEP 4 OF 4 · HOW TO FIX IT');
    expect(within(card).getByTestId('headroom-checklist')).toHaveTextContent(
      '+6.5 items/wk headroom',
    );
    expect(within(card).queryByTestId('test-fix-live-btn')).not.toBeInTheDocument();

    // Switch to semi-manual (AT RISK, G2 WARN, Cycle Waterfall auto-selected)
    fireEvent.change(screen.getByTestId('case-study-select'), {
      target: { value: 'semi-manual' },
    });
    expect(screen.getByTestId('overall-verdict-badge')).toHaveTextContent('AT RISK');
    expect(screen.getByTestId('chart-tab-waterfall')).toHaveAttribute('aria-selected', 'true');
    expect(within(card).getByTestId('remediation-step-1')).toHaveTextContent(
      'Batch Size (B): 50 → 1',
    );

    // Apply fix live -> verdict flips to READY, Step 3 auto-updates to Triad, Undo banner appears
    fireEvent.click(within(card).getByTestId('test-fix-live-btn'));
    expect(screen.getByTestId('overall-verdict-badge')).toHaveTextContent('READY');
    expect(screen.getByTestId('passed-gate-counter')).toHaveTextContent('6 / 6 Gates');
    expect(screen.getByTestId('chart-tab-triad')).toHaveAttribute('aria-selected', 'true');
    expect(within(card).getByTestId('fix-applied-banner')).toHaveTextContent(
      'Applied recommended changes',
    );
    expect(within(card).getByTestId('headroom-checklist')).toBeInTheDocument();

    // Undo restores AT RISK + Cycle Waterfall + Test This Fix Live button
    fireEvent.click(within(card).getByTestId('undo-fix-btn'));
    expect(screen.getByTestId('overall-verdict-badge')).toHaveTextContent('AT RISK');
    expect(screen.getByTestId('passed-gate-counter')).toHaveTextContent('5 / 6 Gates');
    expect(screen.getByTestId('chart-tab-waterfall')).toHaveAttribute('aria-selected', 'true');
    expect(within(card).getByTestId('test-fix-live-btn')).toBeInTheDocument();

    // Switch to resume-trap (BLOCKED 2/6) -> 3 ranked steps -> Test This Fix Live -> READY 6/6 -> Undo
    fireEvent.change(screen.getByTestId('case-study-select'), {
      target: { value: 'resume-trap' },
    });
    expect(screen.getByTestId('overall-verdict-badge')).toHaveTextContent('BLOCKED');
    expect(within(card).getByTestId('remediation-step-1')).toBeInTheDocument();
    expect(within(card).getByTestId('remediation-step-2')).toBeInTheDocument();
    expect(within(card).getByTestId('remediation-step-3')).toBeInTheDocument();

    fireEvent.click(within(card).getByTestId('test-fix-live-btn'));
    expect(screen.getByTestId('overall-verdict-badge')).toHaveTextContent('READY');
    expect(screen.getByTestId('passed-gate-counter')).toHaveTextContent('6 / 6 Gates');

    fireEvent.click(within(card).getByTestId('undo-fix-btn'));
    expect(screen.getByTestId('overall-verdict-badge')).toHaveTextContent('BLOCKED');
    expect(screen.getByTestId('passed-gate-counter')).toHaveTextContent('2 / 6 Gates');
  });

  it('appends ## Recommended Remediation Plan to copied and downloaded Markdown briefs and stays 375px-safe', async () => {
    setViewportWidth(375);

    const writeTextMock = vi
      .fn<(text: string) => Promise<void>>()
      .mockResolvedValue(undefined);
    Object.defineProperty(navigator, 'clipboard', {
      value: { writeText: writeTextMock },
      configurable: true,
    });

    const capturedBlobs: Blob[] = [];
    Object.defineProperty(URL, 'createObjectURL', {
      value: vi.fn<(obj: Blob | MediaSource) => string>((obj) => {
        if (obj instanceof Blob) {
          capturedBlobs.push(obj);
        }
        return 'blob:remediation-brief';
      }),
      configurable: true,
    });
    Object.defineProperty(URL, 'revokeObjectURL', {
      value: vi.fn<(url: string) => void>(),
      configurable: true,
    });
    vi.spyOn(HTMLAnchorElement.prototype, 'click').mockImplementation(() => {});

    render(<App />);

    // Switch to semi-manual (AT RISK) and verify remediation plan is exported in Copy & Download
    fireEvent.change(screen.getByTestId('case-study-select'), {
      target: { value: 'semi-manual' },
    });

    expect(document.querySelector('.overflow-x-hidden')).not.toBeNull();
    expect(screen.getByTestId('remediation-card')).toHaveClass('bg-surface', 'border-border');
    expect(screen.getByTestId('test-fix-live-btn')).toHaveClass('min-h-11', 'w-full');

    await act(async () => {
      fireEvent.click(screen.getByTestId('copy-markdown-brief-btn'));
      await Promise.resolve();
    });
    const copiedMd = String(writeTextMock.mock.calls[0]?.[0] ?? '');
    expect(copiedMd).toContain('## Recommended Remediation Plan');
    expect(copiedMd).toContain('G2_WORKFLOW_DEPENDENCIES');
    expect(copiedMd).toContain('Batch Size (B): 50 → 1');
    expect(copiedMd).toContain('`APPROVED_FOR_CAPITAL` (6 / 6 gates)');

    fireEvent.click(screen.getByTestId('download-markdown-brief-btn'));
    expect(capturedBlobs).toHaveLength(1);
    const downloadedText = await capturedBlobs[0]!.text();
    expect(downloadedText).toContain('## Recommended Remediation Plan');
    expect(downloadedText).toContain('Batch Size (B): 50 → 1');
  });
});
