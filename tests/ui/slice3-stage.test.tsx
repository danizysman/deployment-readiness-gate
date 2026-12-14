import '@testing-library/jest-dom/vitest';
import { cleanup, fireEvent, render, screen, within } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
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
  setViewportWidth(ORIGINAL_INNER_WIDTH);
  window.history.replaceState(null, '', '/');
});

describe('Slice 3: Compact G1–G6 Gate Strip, Tabbed Chart Stage & Diagnostic Takeaway', () => {
  it('renders horizontal G1–G6 pill strip and expands only one gate detail panel at a time', () => {
    render(<App />);

    const strip = screen.getByTestId('gate-pill-strip');
    expect(strip).toHaveClass('grid-cols-3', 'sm:grid-cols-6');

    const gateIds = [
      'G1_TARGET_OUTCOME',
      'G2_WORKFLOW_DEPENDENCIES',
      'G3_DATA_GOVERNANCE',
      'G4_VALUE_CAPTURE',
      'G5_RESOURCE_TCO',
      'G6_INVESTMENT_EXIT',
    ] as const;

    // All 6 gate pills render with G1..G6 badges
    gateIds.forEach((gateId, index) => {
      const pill = within(strip).getByTestId(`gate-pill-${gateId}`);
      expect(pill).toHaveTextContent(`G${index + 1}`);
      expect(pill).toHaveAttribute(
        'aria-expanded',
        gateId === 'G1_TARGET_OUTCOME' ? 'true' : 'false',
      );
    });

    // When all 6 gates pass (lending-memo), G1 starts expanded
    expect(screen.getAllByTestId('gate-detail-panel')).toHaveLength(1);
    expect(screen.getByTestId('gate-detail-panel')).toHaveAttribute(
      'data-gate-id',
      'G1_TARGET_OUTCOME',
    );

    // Clicking G3 switches the single expanded panel to G3 and collapses G1
    fireEvent.click(screen.getByTestId('gate-pill-G3_DATA_GOVERNANCE'));
    expect(screen.getAllByTestId('gate-detail-panel')).toHaveLength(1);
    expect(screen.getByTestId('gate-detail-panel')).toHaveAttribute(
      'data-gate-id',
      'G3_DATA_GOVERNANCE',
    );
    expect(screen.getByTestId('gate-pill-G1_TARGET_OUTCOME')).toHaveAttribute(
      'aria-expanded',
      'false',
    );
    expect(screen.getByTestId('gate-pill-G3_DATA_GOVERNANCE')).toHaveAttribute(
      'aria-expanded',
      'true',
    );

    // Clicking G3 again collapses the detail panel completely
    fireEvent.click(screen.getByTestId('gate-pill-G3_DATA_GOVERNANCE'));
    expect(screen.queryByTestId('gate-detail-panel')).not.toBeInTheDocument();
    expect(screen.getByTestId('gate-pill-G3_DATA_GOVERNANCE')).toHaveAttribute(
      'aria-expanded',
      'false',
    );

    // Clicking through G2, G4, G5, G6 each expands only that gate
    for (const gateId of [
      'G2_WORKFLOW_DEPENDENCIES',
      'G4_VALUE_CAPTURE',
      'G5_RESOURCE_TCO',
      'G6_INVESTMENT_EXIT',
    ] as const) {
      fireEvent.click(screen.getByTestId(`gate-pill-${gateId}`));
      expect(screen.getAllByTestId('gate-detail-panel')).toHaveLength(1);
      expect(screen.getByTestId('gate-detail-panel')).toHaveAttribute(
        'data-gate-id',
        gateId,
      );
    }
  });

  it('defaults expanded gate to the first WARN or DISQUALIFIED gate when switching presets and stays 375px-safe', () => {
    setViewportWidth(375);
    render(<App />);

    // 375px viewport wrapper prevents horizontal overflow
    expect(document.querySelector('.overflow-x-hidden')).not.toBeNull();

    // semi-manual has G2 as WARN -> defaults to G2 expanded
    fireEvent.click(screen.getByRole('button', { name: /Semiconductor Reference Manual/i }));
    expect(screen.getByTestId('gate-detail-panel')).toHaveAttribute(
      'data-gate-id',
      'G2_WORKFLOW_DEPENDENCIES',
    );
    expect(screen.getByTestId('gate-status-G2_WORKFLOW_DEPENDENCIES')).toHaveTextContent(
      'WARN',
    );

    // resume-trap has G2 DISQUALIFIED -> defaults to G2 expanded
    fireEvent.click(screen.getByRole('button', { name: /The Resume Screening Trap/i }));
    expect(screen.getByTestId('gate-detail-panel')).toHaveAttribute(
      'data-gate-id',
      'G2_WORKFLOW_DEPENDENCIES',
    );
    expect(screen.getByTestId('gate-status-G2_WORKFLOW_DEPENDENCIES')).toHaveTextContent(
      'DISQUALIFIED',
    );
  });

  it('switches cleanly across all 3 segmented chart tabs with Terracotta SVG tokens', () => {
    render(<App />);

    const stage = screen.getByTestId('diagnostic-chart-stage');
    expect(stage).toHaveClass('bg-surface', 'border', 'border-border', 'rounded-xl');

    const waterfallTab = screen.getByTestId('chart-tab-waterfall');
    const tcoTab = screen.getByTestId('chart-tab-tco');
    const triadTab = screen.getByTestId('chart-tab-triad');

    // 1. Default: Cycle Waterfall active
    expect(waterfallTab).toHaveAttribute('aria-selected', 'true');
    expect(tcoTab).toHaveAttribute('aria-selected', 'false');
    expect(triadTab).toHaveAttribute('aria-selected', 'false');
    const waterfallSvg = screen
      .getByTestId('cycle-waterfall-chart')
      .querySelector('svg[role="img"]');
    expect(waterfallSvg).not.toBeNull();
    expect(waterfallSvg?.innerHTML).toContain('#DDD0BC');
    expect(waterfallSvg?.innerHTML).toContain('#574C43');

    // 2. Switch to TCO Scaling
    fireEvent.click(tcoTab);
    expect(waterfallTab).toHaveAttribute('aria-selected', 'false');
    expect(tcoTab).toHaveAttribute('aria-selected', 'true');
    expect(screen.queryByTestId('cycle-waterfall-chart')).not.toBeInTheDocument();
    const tcoSvg = screen
      .getByTestId('tco-scaling-chart')
      .querySelector('svg[role="img"]');
    expect(tcoSvg).not.toBeNull();
    expect(tcoSvg?.innerHTML).toContain('#DDD0BC');
    expect(tcoSvg?.innerHTML).toContain('#574C43');
    expect(tcoSvg?.innerHTML).toContain('#C56A3C');
    expect(tcoSvg?.innerHTML).toContain('#A65329');

    // 3. Switch to Triad Matrix
    fireEvent.click(triadTab);
    expect(tcoTab).toHaveAttribute('aria-selected', 'false');
    expect(triadTab).toHaveAttribute('aria-selected', 'true');
    expect(screen.queryByTestId('tco-scaling-chart')).not.toBeInTheDocument();
    const triadPolygon = screen.getByTestId('triad-score-polygon');
    expect(triadPolygon).toHaveAttribute('fill', '#C56A3C');
    expect(triadPolygon).toHaveAttribute('fill-opacity', '0.18');
    expect(triadPolygon).toHaveAttribute('stroke', '#A65329');
    expect(triadPolygon).toHaveAttribute('stroke-width', '2');
  });

  it('renders a dynamic 1-line plain-English diagnostic takeaway naming healthy headroom or #1 bottleneck vs threshold', () => {
    render(<App />);

    const takeaway = screen.getByTestId('diagnostic-takeaway');

    // READY on lending-memo -> healthy headroom vs <0.80 cap
    expect(takeaway).toHaveTextContent(/Healthy headroom across all 6 gates/i);
    expect(takeaway).toHaveTextContent(/ρ=0\.69 \(vs\. <0\.80 cap\)/);

    // Takeaway remains visible above the active chart across tab switches
    fireEvent.click(screen.getByTestId('chart-tab-tco'));
    expect(screen.getByTestId('diagnostic-takeaway')).toHaveTextContent(
      /Healthy headroom across all 6 gates/i,
    );

    // AT RISK on semi-manual -> G2 Batch Handoff bottleneck B=50 vs B=1
    fireEvent.click(screen.getByRole('button', { name: /Semiconductor Reference Manual/i }));
    expect(screen.getByTestId('diagnostic-takeaway')).toHaveTextContent(
      /#1 Bottleneck \(G2 Batch Handoff\): Monolithic batch size is B=50 vs\. B=1/i,
    );

    // BLOCKED on resume-trap -> G2 Review Queue ρ vs <1.00
    fireEvent.click(screen.getByRole('button', { name: /The Resume Screening Trap/i }));
    expect(screen.getByTestId('diagnostic-takeaway')).toHaveTextContent(
      /#1 Bottleneck \(G2 Review Queue\): Bridged utilization is ρ=1\.20 vs\. <1\.00 stability limit/i,
    );

    // READY with auto-routing on compliance-triage -> mentions FP rate vs ceiling headroom
    fireEvent.click(screen.getByRole('button', { name: /Compliance & Billing Anomaly Triage/i }));
    expect(screen.getByTestId('diagnostic-takeaway')).toHaveTextContent(
      /Healthy headroom across all 6 gates.*FP rate 0\.40% \(vs\. 0\.47% ceiling\)/i,
    );

    // Push FP rate past ceiling -> #1 Bottleneck (G4 Error Economics)
    const fpInput = screen.getByLabelText('Observed False-Positive Rate (p_FP) value');
    fireEvent.change(fpInput, { target: { value: '1.2' } });
    expect(screen.getByTestId('diagnostic-takeaway')).toHaveTextContent(
      /#1 Bottleneck \(G4 Error Economics\): False-positive rate is 1\.20% vs\. 0\.47% break-even ceiling/i,
    );

    // Reset preset restores READY (G1 starts expanded) and toggling owner off triggers G1 takeaway
    fireEvent.click(screen.getByRole('button', { name: /Reset Preset/i }));
    expect(screen.getByTestId('gate-detail-panel')).toHaveAttribute(
      'data-gate-id',
      'G1_TARGET_OUTCOME',
    );
    fireEvent.click(screen.getByLabelText(/Named Executive Owner/i));
    expect(screen.getByTestId('diagnostic-takeaway')).toHaveTextContent(
      /#1 Bottleneck \(G1 Target Outcome\): Executive P&L owner missing \(0 vs\. 1 named sponsor required\)/i,
    );
  });
});
