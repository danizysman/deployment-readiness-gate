import { Check, Link2, RotateCcw } from 'lucide-react';
import { useEffect, useRef, useState } from 'react';
import type { WorkflowInput } from '../types/readiness.ts';
import { copyToClipboard } from '../utils/clipboard.ts';
import { buildShareUrl } from '../utils/shareUrl.ts';

interface VerdictHeaderProps {
  input: WorkflowInput;
  onStartOver: () => void;
}

/**
 * Minimal 56px sticky top bar displaying Kortex Intelligence branding on the left
 * and Start Over + Share Link actions on the right.
 */
export function VerdictHeader({ input, onStartOver }: VerdictHeaderProps) {
  const [copied, setCopied] = useState(false);
  const timerRef = useRef<number | null>(null);

  useEffect(() => {
    return () => {
      if (timerRef.current !== null) {
        window.clearTimeout(timerRef.current);
      }
    };
  }, []);

  async function handleShareLink() {
    try {
      const currentUrl =
        typeof window !== 'undefined' ? window.location.href : 'https://localhost/';
      const shareUrl = buildShareUrl(input, currentUrl);
      const didCopy = await copyToClipboard(shareUrl);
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
    } catch {
      // Ignore transient invalid state during copy attempt.
    }
  }

  return (
    <header
      aria-label="Kortex Intelligence Walkthrough Header"
      data-testid="verdict-header"
      className="sticky top-0 z-40 h-14 border-b border-border bg-surface/95 backdrop-blur"
    >
      <div className="mx-auto flex h-full max-w-5xl items-center justify-between gap-2 px-3 sm:px-6">
        <a
          href="https://kortexintelligence.com"
          aria-label="Kortex Intelligence Home"
          className="inline-flex min-h-11 min-w-0 items-center gap-2.5 rounded focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-terracotta hover:opacity-85 transition-opacity"
        >
          <img
            src="/logo.svg"
            alt=""
            width={32}
            height={32}
            aria-hidden="true"
            className="h-8 w-8 shrink-0"
          />
          <span className="font-serif text-base sm:text-lg tracking-[-0.02em] text-ink truncate">
            Kortex Intelligence
          </span>
        </a>

        <div className="no-print flex items-center gap-1.5 sm:gap-2 shrink-0">
          <button
            type="button"
            data-testid="header-start-over-btn"
            onClick={onStartOver}
            className="inline-flex min-h-11 items-center justify-center gap-1.5 rounded-lg border border-border bg-canvas px-2.5 sm:px-3 font-sans text-xs font-medium text-ink hover:border-terracotta-hover transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-terracotta whitespace-nowrap shrink-0 cursor-pointer"
          >
            <RotateCcw className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
            <span>Start Over</span>
          </button>

          <button
            type="button"
            data-testid="header-share-link-btn"
            onClick={() => void handleShareLink()}
            className="inline-flex min-h-11 items-center justify-center gap-1.5 rounded-lg bg-terracotta-hover px-2.5 sm:px-3 font-sans text-xs font-semibold text-surface hover:bg-ink transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-terracotta whitespace-nowrap shrink-0 cursor-pointer"
          >
            {copied ? (
              <Check className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
            ) : (
              <Link2 className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
            )}
            <span>{copied ? 'Copied!' : 'Share Link'}</span>
          </button>
        </div>
      </div>
    </header>
  );
}
