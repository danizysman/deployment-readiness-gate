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
  PASS: 'border-kortex-pass/40 bg-kortex-pass/15 text-kortex-pass',
  WARN: 'border-kortex-warn/40 bg-kortex-warn/15 text-kortex-warn',
  DISQUALIFIED: 'border-kortex-fail/40 bg-kortex-fail/15 text-kortex-fail',
};

async function copyToClipboard(text: string): Promise<boolean> {
  if (typeof navigator !== 'undefined' && navigator.clipboard?.writeText) {
    try {
      await navigator.clipboard.writeText(text);
      return true;
    } catch {
      // Fallback to execCommand below when Clipboard API is unavailable or denied.
    }
  }

  if (typeof document !== 'undefined') {
    const textarea = document.createElement('textarea');
    textarea.value = text;
    textarea.setAttribute('readonly', '');
    textarea.style.position = 'fixed';
    textarea.style.opacity = '0';
    document.body.appendChild(textarea);
    textarea.select();
    try {
      return document.execCommand('copy');
    } catch {
      return false;
    } finally {
      document.body.removeChild(textarea);
    }
  }

  return false;
}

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
        className="no-print rounded-xl border border-kortex-border bg-kortex-surface px-4 py-3 flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between"
      >
        <div className="min-w-0 flex items-center gap-2 text-xs text-slate-300">
          <FileText className="h-4 w-4 shrink-0 text-kortex-accent" aria-hidden="true" />
          <span className="font-medium text-slate-200 truncate">
            Stateless Capital-Gate Brief &amp; Share Link
          </span>
        </div>

        <div className="grid grid-cols-1 sm:flex sm:flex-wrap items-stretch sm:items-center gap-2">
          <button
            type="button"
            data-testid="copy-share-link-btn"
            onClick={() => void handleCopyShareLink()}
            className="inline-flex items-center justify-center gap-1.5 rounded-lg border border-kortex-accent/40 bg-kortex-accent/10 px-3 py-1.5 text-xs font-medium text-kortex-accent hover:bg-kortex-accent/20 transition-colors"
          >
            {copiedTarget === 'link' ? (
              <Check className="h-3.5 w-3.5 shrink-0 text-kortex-pass" aria-hidden="true" />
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
            className="inline-flex items-center justify-center gap-1.5 rounded-lg border border-kortex-border bg-kortex-bg px-3 py-1.5 text-xs font-medium text-slate-200 hover:border-kortex-accent/60 hover:text-white transition-colors"
          >
            {copiedTarget === 'markdown' ? (
              <Check className="h-3.5 w-3.5 shrink-0 text-kortex-pass" aria-hidden="true" />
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
            className="inline-flex items-center justify-center gap-1.5 rounded-lg border border-kortex-border bg-kortex-bg px-3 py-1.5 text-xs font-medium text-slate-200 hover:border-kortex-accent/60 hover:text-white transition-colors"
          >
            <Download className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
            <span>Download .md Brief</span>
          </button>

          <button
            type="button"
            data-testid="print-brief-btn"
            onClick={handlePrint}
            className="inline-flex items-center justify-center gap-1.5 rounded-lg border border-kortex-border bg-kortex-bg px-3 py-1.5 text-xs font-medium text-slate-200 hover:border-kortex-accent/60 hover:text-white transition-colors"
          >
            <Printer className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
            <span>Print / Save PDF</span>
          </button>
        </div>
      </section>

      <section
        aria-label="Sanitized Print Summary Header"
        data-testid="print-summary-header"
        className="hidden print-only rounded-xl border border-slate-300 bg-white p-4 text-slate-900 space-y-2"
      >
        <div className="text-xs font-semibold uppercase tracking-wider text-sky-700">
          Kortex Intelligence · Executive Capital-Gate Memo
        </div>
        <h2 className="text-lg font-bold text-slate-900 break-words">
          {safeTitle}
        </h2>
        <div className="grid grid-cols-2 gap-2 text-xs text-slate-700">
          <div>
            <span className="font-semibold">Executive Sponsor:</span> {safeOwner}
          </div>
          <div>
            <span className="font-semibold">Target KPI:</span> {safeMetric}
          </div>
          <div>
            <span className="font-semibold">Baseline:</span> {safeBaseline}
          </div>
          <div>
            <span className="font-semibold">Target SLA:</span> {safeTarget}
          </div>
        </div>
      </section>

      <section
        aria-label="Kortex Intelligence Remediation Map"
        data-testid="kortex-remediation-map"
        className="print-surface rounded-xl border border-kortex-border bg-kortex-surface p-4 sm:p-5 space-y-3"
      >
        <div className="flex flex-col gap-1 sm:flex-row sm:items-center sm:justify-between">
          <div className="min-w-0">
            <h2 className="text-sm sm:text-base font-semibold text-white">
              Kortex Intelligence &ldquo;From 1 to AI Native&rdquo; Remediation Map
            </h2>
            <p className="text-xs text-slate-400">
              {remediationGroups.length === 0
                ? 'All 6 sequential gates pass across Strategy, Governance, Enablement, and Evaluation.'
                : 'Active gate warnings and disqualifiers mapped to their Kortex transformation stage.'}
            </p>
          </div>
          <a
            href="https://kortexintelligence.com"
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex items-center gap-1 text-[11px] font-medium text-kortex-accent hover:underline shrink-0"
          >
            <span>kortexintelligence.com</span>
            <ExternalLink className="h-3 w-3 shrink-0" aria-hidden="true" />
          </a>
        </div>

        {remediationGroups.length === 0 ? (
          <div className="rounded-lg border border-kortex-pass/30 bg-kortex-pass/10 px-3 py-2.5 text-xs text-emerald-100">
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
                className="rounded-lg border border-kortex-border bg-kortex-bg/60 p-3 space-y-2"
              >
                <div className="space-y-0.5">
                  <h3 className="text-xs font-semibold text-kortex-accent">
                    {group.stage}
                  </h3>
                  <p className="text-[11px] text-slate-400">{group.stageGuidance}</p>
                </div>

                <ul className="space-y-2">
                  {group.gates.map((gate) => (
                    <li
                      key={gate.id}
                      className="rounded border border-kortex-border/80 bg-kortex-surface/80 p-2 text-xs space-y-1"
                    >
                      <div className="flex flex-wrap items-start justify-between gap-2">
                        <span className="min-w-0 font-semibold text-slate-100 break-words">
                          {gate.id} — {gate.name}
                        </span>
                        <span
                          className={`shrink-0 rounded-full border px-2 py-0.5 text-[10px] font-bold ${STATUS_BADGE_CLASS[gate.status]}`}
                        >
                          {gate.status}
                        </span>
                      </div>
                      <p className="text-[11px] text-slate-300 break-words">
                        {sanitizePlainText(gate.disqualifierReason ?? gate.headline, 500)}
                      </p>
                      <p className="text-[11px] text-slate-400 break-words">
                        <span className="font-semibold text-slate-200">Action:</span>{' '}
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
