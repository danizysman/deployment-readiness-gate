import { Check, Copy, Link2 } from 'lucide-react';
import { useEffect, useRef, useState } from 'react';
import { trackEvent } from '../lib/analytics.ts';
import type { ReadinessReport, WorkflowInput } from '../types/readiness.ts';
import { copyToClipboard } from '../utils/clipboard.ts';
import { generateExecutiveBriefMarkdown } from '../utils/exportBrief.ts';
import { sanitizePlainText } from '../utils/sanitize.ts';
import { buildShareUrl } from '../utils/shareUrl.ts';
import { VerdictBadge } from './VerdictBadge.tsx';

interface StepExportProps {
  input: WorkflowInput;
  report: ReadinessReport;
}

type CopyTarget = 'markdown' | 'link' | null;

/**
 * Step 5: Chaperone summary of the completed audit and 2 clean export buttons
 * (Copy Markdown Brief and Copy Shareable Link).
 */
export function StepExport({ input, report }: StepExportProps) {
  const [copiedTarget, setCopiedTarget] = useState<CopyTarget>(null);
  const timerRef = useRef<number | null>(null);

  useEffect(() => {
    return () => {
      if (timerRef.current !== null) {
        window.clearTimeout(timerRef.current);
      }
    };
  }, []);

  const safeTitle = sanitizePlainText(input.title, 120) || 'Untitled AI Workflow';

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

  async function handleCopyMarkdown() {
    const markdown = generateExecutiveBriefMarkdown(input, report);
    const didCopy = await copyToClipboard(markdown);
    if (didCopy) {
      markCopied('markdown');
      trackEvent('generate_lead', {
        source: 'deployment-readiness-gate',
        export_format: 'markdown',
        preset_id: input.presetId,
      });
    }
  }

  async function handleCopyShareLink() {
    try {
      const currentUrl =
        typeof window !== 'undefined' ? window.location.href : 'https://localhost/';
      const shareUrl = buildShareUrl(input, currentUrl);
      const didCopy = await copyToClipboard(shareUrl);
      if (didCopy) {
        markCopied('link');
        trackEvent('generate_lead', {
          source: 'deployment-readiness-gate',
          export_format: 'share_url',
          preset_id: input.presetId,
        });
      }
    } catch {
      // Ignore transient invalid state during copy attempt.
    }
  }

  return (
    <section
      aria-label="Step 5: Export Brief"
      data-testid="step-export"
      className="space-y-5"
    >
      <div className="rounded-xl border border-border bg-surface p-4 sm:p-6 space-y-2">
        <p className="font-mono text-xs font-semibold uppercase tracking-wider text-terracotta-hover">
          STEP 5 OF 5 · EXPORT BRIEF
        </p>
        <h1 className="font-serif text-2xl sm:text-3xl leading-tight text-ink">
          Share your capital-gate audit
        </h1>
        <p
          data-testid="chaperone-step-5"
          className="text-sm leading-relaxed text-ink-muted max-w-3xl"
        >
          Your readiness audit is complete. Copy a sanitized Markdown executive brief for design
          reviews and capital memos, or copy a stateless shareable link that opens your exact
          parameters directly at the Diagnosis step.
        </p>
      </div>

      <div className="rounded-xl border border-border bg-surface p-4 sm:p-6 space-y-5">
        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3 rounded-xl border border-border bg-canvas/70 p-4">
          <div className="min-w-0 space-y-1">
            <div className="font-mono text-[11px] font-semibold uppercase tracking-wider text-ink-muted">
              Audited Workflow
            </div>
            <h2 className="font-serif text-lg text-ink break-words">{safeTitle}</h2>
          </div>

          <div className="flex items-center gap-2.5 shrink-0">
            <VerdictBadge
              verdict={report.overallVerdict}
              testId="export-verdict-badge"
            />
            <span className="font-mono text-xs font-semibold text-ink-muted tabular-nums">
              {report.passedGateCount} / {report.gates.length} gates
            </span>
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <button
            type="button"
            data-testid="copy-markdown-brief-btn"
            onClick={() => void handleCopyMarkdown()}
            className="inline-flex min-h-11 w-full items-center justify-center gap-2 rounded-lg bg-terracotta-hover px-4 py-3 text-sm font-semibold text-surface hover:bg-ink transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-terracotta cursor-pointer"
          >
            {copiedTarget === 'markdown' ? (
              <Check className="h-4 w-4 shrink-0" aria-hidden="true" />
            ) : (
              <Copy className="h-4 w-4 shrink-0" aria-hidden="true" />
            )}
            <span>
              {copiedTarget === 'markdown' ? 'Copied!' : 'Copy Markdown Brief'}
            </span>
          </button>

          <button
            type="button"
            data-testid="copy-share-link-btn"
            onClick={() => void handleCopyShareLink()}
            className="inline-flex min-h-11 w-full items-center justify-center gap-2 rounded-lg border border-border bg-canvas px-4 py-3 text-sm font-semibold text-ink hover:border-terracotta-hover transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-terracotta cursor-pointer"
          >
            {copiedTarget === 'link' ? (
              <Check className="h-4 w-4 shrink-0 text-status-ready-ink" aria-hidden="true" />
            ) : (
              <Link2 className="h-4 w-4 shrink-0" aria-hidden="true" />
            )}
            <span>
              {copiedTarget === 'link' ? 'Copied!' : 'Copy Shareable Link'}
            </span>
          </button>
        </div>
      </div>
    </section>
  );
}
