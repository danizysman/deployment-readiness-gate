import {
  AlertOctagon,
  AlertTriangle,
  Check,
  CheckCircle2,
  Copy,
  Gauge,
  ShieldCheck,
  SlidersHorizontal,
} from 'lucide-react';
import { useEffect, useRef, useState } from 'react';
import { safeNonNeg } from '../engine/math.ts';
import type { ReadinessReport, WorkflowInput } from '../types/readiness.ts';
import { copyToClipboard } from '../utils/clipboard.ts';
import { generateExecutiveBriefMarkdown } from '../utils/exportBrief.ts';

interface VerdictHeaderProps {
  input: WorkflowInput;
  report: ReadinessReport;
  isDrawerOpen?: boolean;
  onToggleDrawer?: () => void;
}

const VERDICT_META: Record<
  ReadinessReport['overallVerdict'],
  {
    label: string;
    description: string;
    badgeClass: string;
  }
> = {
  APPROVED_FOR_CAPITAL: {
    label: 'READY',
    description:
      'All 6 sequential gates pass with stabilized downstream review and positive net economics.',
    badgeClass:
      'border-status-ready-ink/25 bg-status-ready-bg text-status-ready-ink',
  },
  CONDITIONAL_PILOT: {
    label: 'AT RISK',
    description:
      'Zero hard disqualifiers, but active operational warnings require gated mitigation.',
    badgeClass:
      'border-status-risk-ink/25 bg-status-risk-bg text-status-risk-ink',
  },
  CAPITAL_HOLD: {
    label: 'BLOCKED',
    description:
      'Sequential circuit breaker tripped. Resolve disqualifying bottleneck before capital release.',
    badgeClass:
      'border-status-blocked-ink/25 bg-status-blocked-bg text-status-blocked-ink',
  },
};

function VerdictIcon({ verdict }: { verdict: ReadinessReport['overallVerdict'] }) {
  if (verdict === 'APPROVED_FOR_CAPITAL') {
    return <CheckCircle2 className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />;
  }
  if (verdict === 'CONDITIONAL_PILOT') {
    return <AlertTriangle className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />;
  }
  return <AlertOctagon className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />;
}

/**
 * Slim 56px sticky top bar displaying Kortex Intelligence branding, readiness verdict badge,
 * X / 6 Gates counter, AI-Bridged cycle time, and primary Markdown export action.
 */
export function VerdictHeader({
  input,
  report,
  isDrawerOpen,
  onToggleDrawer,
}: VerdictHeaderProps) {
  const [copied, setCopied] = useState(false);
  const timerRef = useRef<number | null>(null);

  useEffect(() => {
    return () => {
      if (timerRef.current !== null) {
        window.clearTimeout(timerRef.current);
      }
    };
  }, []);

  const meta = VERDICT_META[report.overallVerdict];
  const bridgedIsStable =
    !report.aiBridged.isUnstable && Number.isFinite(report.aiBridged.totalCycleHours);
  const bridgedCycleLabel = bridgedIsStable
    ? `${safeNonNeg(report.aiBridged.totalCycleHours).toFixed(1)}h`
    : '∞';

  async function handleCopyMarkdown() {
    const markdown = generateExecutiveBriefMarkdown(input, report);
    const didCopy = await copyToClipboard(markdown);
    if (didCopy) {
      setCopied(true);
      if (timerRef.current !== null) {
        window.clearTimeout(timerRef.current);
      }
      timerRef.current = window.setTimeout(() => {
        setCopied(false);
        timerRef.current = null;
      }, 2000);
    }
  }

  return (
    <header
      aria-label="Executive Readiness Verdict"
      data-testid="verdict-header"
      className="sticky top-0 z-40 h-14 border-b border-border bg-surface/95 backdrop-blur print:static print:border-slate-300 print:bg-white"
    >
      <div className="mx-auto flex h-full max-w-7xl items-center justify-between gap-2 px-3 sm:px-6">
        <div className="flex min-w-0 items-center gap-2 sm:gap-3">
          <div className="flex min-w-0 items-center gap-2 shrink-0">
            <span
              className="inline-flex h-7 w-7 items-center justify-center rounded-md bg-terracotta-hover text-surface shrink-0"
              aria-hidden="true"
            >
              <ShieldCheck className="h-4 w-4" />
            </span>
            <span className="hidden md:inline font-serif text-sm tracking-tight text-ink whitespace-nowrap">
              Kortex Intelligence
            </span>
          </div>

          <span
            data-testid="overall-verdict-badge"
            title={meta.description}
            className={`inline-flex items-center gap-1 rounded-full border px-2 sm:px-2.5 py-0.5 font-mono text-[11px] font-semibold tracking-wide whitespace-nowrap shrink-0 ${meta.badgeClass}`}
          >
            <VerdictIcon verdict={report.overallVerdict} />
            <span>{meta.label}</span>
          </span>
        </div>

        <div className="flex items-center gap-1.5 sm:gap-2.5 shrink-0">
          <span
            data-testid="passed-gate-counter"
            className="inline-flex items-center gap-1 rounded-full border border-border bg-canvas px-2 sm:px-2.5 py-0.5 font-mono text-[11px] font-medium text-ink tabular-nums whitespace-nowrap shrink-0"
          >
            <Gauge
              className="hidden sm:inline h-3.5 w-3.5 text-terracotta-hover shrink-0"
              aria-hidden="true"
            />
            <span>{report.passedGateCount} / 6 Gates</span>
          </span>

          <div
            data-testid="ai-bridged-cycle-time"
            title={
              bridgedIsStable
                ? `AI-Bridged total cycle time: ${bridgedCycleLabel} (utilization ρ = ${report.aiBridged.utilization.toFixed(3)})`
                : 'AI-Bridged queue is unstable (ρ ≥ 1.0)'
            }
            className="inline-flex items-center gap-1.5 rounded-full border border-border bg-surface-muted/70 px-2 sm:px-2.5 py-0.5 font-mono text-[11px] tabular-nums whitespace-nowrap shrink-0"
          >
            <span className="hidden lg:inline text-ink-muted">AI-Bridged</span>
            <span
              className={
                bridgedIsStable
                  ? 'font-semibold text-ink'
                  : 'font-semibold text-status-blocked-ink'
              }
            >
              {bridgedCycleLabel}
            </span>
          </div>
        </div>

        <div className="no-print flex items-center gap-1.5 sm:gap-2 shrink-0">
          {onToggleDrawer ? (
            <button
              type="button"
              data-testid="drawer-toggle-btn"
              aria-expanded={Boolean(isDrawerOpen)}
              aria-label={isDrawerOpen ? 'Hide configuration' : 'Show configuration'}
              onClick={onToggleDrawer}
              className="inline-flex h-11 items-center justify-center gap-1.5 rounded-lg border border-border bg-canvas px-2.5 font-sans text-xs font-medium text-ink hover:border-terracotta-hover transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-terracotta whitespace-nowrap shrink-0 cursor-pointer"
            >
              <SlidersHorizontal className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
              <span className="hidden lg:inline">Configure</span>
            </button>
          ) : null}

          <button
            type="button"
            data-testid="header-copy-markdown-btn"
            onClick={() => void handleCopyMarkdown()}
            className="inline-flex h-11 items-center justify-center gap-1.5 rounded-lg bg-terracotta-hover px-2.5 sm:px-3 font-sans text-xs font-semibold text-surface hover:bg-ink transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-terracotta whitespace-nowrap shrink-0 cursor-pointer"
          >
            {copied ? (
              <Check className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
            ) : (
              <Copy className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
            )}
            <span className="hidden sm:inline">
              {copied ? 'Copied!' : 'Copy Audit Markdown'}
            </span>
            <span className="sm:hidden">{copied ? 'Copied!' : 'Copy MD'}</span>
          </button>
        </div>
      </div>
    </header>
  );
}
