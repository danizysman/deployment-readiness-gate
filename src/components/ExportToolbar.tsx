import {
  Check,
  Copy,
  Download,
  ExternalLink,
  FileText,
  Link2,
  Printer,
} from 'lucide-react';
import { useEffect, useMemo, useRef, useState } from 'react';
import type { GateStatus, ReadinessReport, WorkflowInput } from '../types/readiness.ts';
import { copyToClipboard } from '../utils/clipboard.ts';
import {
  generateExecutiveBriefMarkdown,
  groupFlaggedGatesByKortexStage,
} from '../utils/exportBrief.ts';
import { sanitizeFilename, sanitizePlainText } from '../utils/sanitize.ts';
import { buildShareUrl } from '../utils/shareUrl.ts';

interface ExportToolbarProps {
  input: WorkflowInput;
  report: ReadinessReport;
}

type CopyTarget = 'link' | 'markdown' | null;

const STATUS_BADGE_CLASS: Record<GateStatus, string> = {
  PASS: 'border-status-ready-ink/25 bg-status-ready-bg text-status-ready-ink font-mono',
  WARN: 'border-status-risk-ink/25 bg-status-risk-bg text-status-risk-ink font-mono',
  DISQUALIFIED:
    'border-status-blocked-ink/25 bg-status-blocked-bg text-status-blocked-ink font-mono',
};

function handlePrint() {
  if (typeof window !== 'undefined' && typeof window.print === 'function') {
    window.print();
  }
}

/**
 * Provides stateless URL sharing, sanitized Markdown brief copy/download, print export,
 * and the Kortex Intelligence "From 1 to AI Native" Remediation Map.
 */
export function ExportToolbar({ input, report }: ExportToolbarProps) {
  const [copiedTarget, setCopiedTarget] = useState<CopyTarget>(null);
  const timerRef = useRef<number | null>(null);

  useEffect(() => {
    return () => {
      if (timerRef.current !== null) {
        window.clearTimeout(timerRef.current);
      }
    };
  }, []);

  const remediationGroups = useMemo(
    () => groupFlaggedGatesByKortexStage(report.gates),
    [report.gates],
  );

  const safeTitle = sanitizePlainText(input.title, 120) || 'Untitled AI Workflow';
  const safeOwner =
    input.hasExecutiveOwner && sanitizePlainText(input.executiveOwnerRole, 120)
      ? sanitizePlainText(input.executiveOwnerRole, 120)
      : 'Unassigned';
  const safeMetric =
    sanitizePlainText(input.targetMetricName, 120) || 'Unspecified KPI';
  const safeBaseline =
    sanitizePlainText(input.baselineMetricValue, 120) || 'Unspecified';
  const safeTarget =
    sanitizePlainText(input.targetMetricValue, 120) || 'Unspecified';

  function markCopied(target: Exclude<CopyTarget, null>) {
    setCopiedTarget(target);
    if (timerRef.current !== null) {
      window.clearTimeout(timerRef.current);
    }
    timerRef.current = window.setTimeout(() => {
      setCopiedTarget(null);
      timerRef.current = null;
    }, 2000);
  }

  async function handleCopyShareLink() {
    try {
      const currentUrl =
        typeof window !== 'undefined' ? window.location.href : 'https://localhost/';
      const shareUrl = buildShareUrl(input, currentUrl);
      const copied = await copyToClipboard(shareUrl);
      if (copied) {
        markCopied('link');
      }
    } catch {
      // Ignore transient invalid state during copy attempt.
    }
  }

  async function handleCopyMarkdown() {
    const markdown = generateExecutiveBriefMarkdown(input, report);
    const copied = await copyToClipboard(markdown);
    if (copied) {
      markCopied('markdown');
    }
  }

  function handleDownloadMarkdown() {
    const markdown = generateExecutiveBriefMarkdown(input, report);
    const filename = `${sanitizeFilename(input.title)}.md`;
    const blob = new Blob([markdown], { type: 'text/markdown;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const anchor = document.createElement('a');
    anchor.href = url;
    anchor.download = filename;
    document.body.appendChild(anchor);
    anchor.click();
    document.body.removeChild(anchor);
    URL.revokeObjectURL(url);
  }

  return (
    <div className="space-y-4">
      <section
        aria-label="Export and Share Actions"
        className="no-print rounded-xl border border-border bg-surface px-4 py-3 flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between"
      >
        <div className="min-w-0 flex items-center gap-2 text-xs text-ink-muted">
          <FileText className="h-4 w-4 shrink-0 text-terracotta-hover" aria-hidden="true" />
          <span className="font-medium text-ink truncate">
            Stateless Capital-Gate Brief &amp; Share Link
          </span>
        </div>

        <div className="grid grid-cols-1 sm:flex sm:flex-wrap items-stretch sm:items-center gap-2">
          <button
            type="button"
            data-testid="copy-share-link-btn"
            onClick={() => void handleCopyShareLink()}
            className="inline-flex min-h-11 sm:min-h-9 items-center justify-center gap-1.5 rounded-lg border border-terracotta/40 bg-terracotta/12 px-3 py-1.5 text-xs font-semibold text-terracotta-hover hover:bg-terracotta/20 transition-colors cursor-pointer"
          >
            {copiedTarget === 'link' ? (
              <Check className="h-3.5 w-3.5 shrink-0 text-status-ready-ink" aria-hidden="true" />
            ) : (
              <Link2 className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
            )}
            <span>
              {copiedTarget === 'link' ? 'Copied!' : 'Copy Shareable Audit Link'}
            </span>
          </button>

          <button
            type="button"
            data-testid="copy-markdown-brief-btn"
            onClick={() => void handleCopyMarkdown()}
            className="inline-flex min-h-11 sm:min-h-9 items-center justify-center gap-1.5 rounded-lg border border-border bg-canvas px-3 py-1.5 text-xs font-medium text-ink hover:border-terracotta-hover transition-colors cursor-pointer"
          >
            {copiedTarget === 'markdown' ? (
              <Check className="h-3.5 w-3.5 shrink-0 text-status-ready-ink" aria-hidden="true" />
            ) : (
              <Copy className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
            )}
            <span>
              {copiedTarget === 'markdown' ? 'Copied!' : 'Copy Markdown Brief'}
            </span>
          </button>

          <button
            type="button"
            data-testid="download-markdown-brief-btn"
            onClick={handleDownloadMarkdown}
            className="inline-flex min-h-11 sm:min-h-9 items-center justify-center gap-1.5 rounded-lg border border-border bg-canvas px-3 py-1.5 text-xs font-medium text-ink hover:border-terracotta-hover transition-colors cursor-pointer"
          >
            <Download className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
            <span>Download .md Brief</span>
          </button>

          <button
            type="button"
            data-testid="print-brief-btn"
            onClick={handlePrint}
            className="inline-flex min-h-11 sm:min-h-9 items-center justify-center gap-1.5 rounded-lg border border-border bg-canvas px-3 py-1.5 text-xs font-medium text-ink hover:border-terracotta-hover transition-colors cursor-pointer"
          >
            <Printer className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
            <span>Print / Save PDF</span>
          </button>
        </div>
      </section>

      <section
        aria-label="Sanitized Print Summary Header"
        data-testid="print-summary-header"
        className="hidden print-only rounded-xl border border-border bg-white p-4 text-ink space-y-2"
      >
        <div className="font-mono text-xs font-semibold uppercase tracking-wider text-terracotta-hover">
          Kortex Intelligence · Executive Capital-Gate Memo
        </div>
        <h2 className="font-serif text-lg font-bold text-ink break-words">
          {safeTitle}
        </h2>
        <div className="grid grid-cols-2 gap-2 text-xs text-ink-muted">
          <div>
            <span className="font-semibold text-ink">Executive Sponsor:</span> {safeOwner}
          </div>
          <div>
            <span className="font-semibold text-ink">Target KPI:</span> {safeMetric}
          </div>
          <div>
            <span className="font-semibold text-ink">Baseline:</span> {safeBaseline}
          </div>
          <div>
            <span className="font-semibold text-ink">Target SLA:</span> {safeTarget}
          </div>
        </div>
      </section>

      <section
        aria-label="Kortex Intelligence Remediation Map"
        data-testid="kortex-remediation-map"
        className="print-surface rounded-xl border border-border bg-surface p-4 sm:p-5 space-y-3"
      >
        <div className="flex flex-col gap-1 sm:flex-row sm:items-center sm:justify-between">
          <div className="min-w-0">
            <h2 className="font-serif text-base text-ink">
              Kortex Intelligence &ldquo;From 1 to AI Native&rdquo; Remediation Map
            </h2>
            <p className="text-xs text-ink-muted">
              {remediationGroups.length === 0
                ? 'All 6 sequential gates pass across Strategy, Governance, Enablement, and Evaluation.'
                : 'Active gate warnings and disqualifiers mapped to their Kortex transformation stage.'}
            </p>
          </div>
          <a
            href="https://kortexintelligence.com"
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex items-center gap-1 font-mono text-[11px] font-medium text-terracotta-hover hover:underline shrink-0"
          >
            <span>kortexintelligence.com</span>
            <ExternalLink className="h-3 w-3 shrink-0" aria-hidden="true" />
          </a>
        </div>

        {remediationGroups.length === 0 ? (
          <div className="rounded-lg border border-status-ready-ink/25 bg-status-ready-bg px-3 py-2.5 text-xs text-status-ready-ink">
            Capital-gate clearance achieved ({report.passedGateCount} / 6 gates passed) for{' '}
            <span className="font-semibold">{safeTitle}</span>. Maintain quarterly KPI,
            false-positive ceiling, and Year-1 TCO guardrails.
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
            {remediationGroups.map((group) => (
              <div
                key={group.stage}
                data-testid={`remediation-stage-${group.stage}`}
                className="rounded-lg border border-border bg-canvas/70 p-3 space-y-2"
              >
                <div className="space-y-0.5">
                  <h3 className="font-mono text-xs font-semibold text-terracotta-hover">
                    {group.stage}
                  </h3>
                  <p className="text-[11px] text-ink-muted">{group.stageGuidance}</p>
                </div>

                <ul className="space-y-2">
                  {group.gates.map((gate) => (
                    <li
                      key={gate.id}
                      className="rounded border border-border bg-surface p-2 text-xs space-y-1"
                    >
                      <div className="flex flex-wrap items-start justify-between gap-2">
                        <span className="min-w-0 font-semibold text-ink break-words">
                          {gate.id} — {gate.name}
                        </span>
                        <span
                          className={`shrink-0 rounded-full border px-2 py-0.5 text-[10px] font-bold ${STATUS_BADGE_CLASS[gate.status]}`}
                        >
                          {gate.status}
                        </span>
                      </div>
                      <p className="text-[11px] text-ink-muted break-words">
                        {sanitizePlainText(gate.disqualifierReason ?? gate.headline, 500)}
                      </p>
                      <p className="text-[11px] text-ink-muted break-words">
                        <span className="font-semibold text-ink">Action:</span>{' '}
                        {sanitizePlainText(gate.remediationAction, 500)}
                      </p>
                    </li>
                  ))}
                </ul>
              </div>
            ))}
          </div>
        )}
      </section>
    </div>
  );
}
