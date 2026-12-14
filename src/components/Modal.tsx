import { X } from 'lucide-react';
import { type ReactNode, useEffect, useId, useRef } from 'react';

interface ModalProps {
  isOpen: boolean;
  onClose: () => void;
  title: string;
  subtitle?: string;
  testId: string;
  maxWidthClass?: string;
  children: ReactNode;
}

/**
 * Accessible Terracotta modal dialog with Escape dismissal, backdrop click close,
 * focus restoration, background scroll lock, and 375px-safe vertical scrolling.
 */
export function Modal({
  isOpen,
  onClose,
  title,
  subtitle,
  testId,
  maxWidthClass = 'max-w-2xl',
  children,
}: ModalProps) {
  const titleId = useId();
  const closeButtonRef = useRef<HTMLButtonElement | null>(null);
  const previousFocusRef = useRef<HTMLElement | null>(null);

  useEffect(() => {
    if (!isOpen || typeof document === 'undefined') {
      return;
    }

    previousFocusRef.current =
      document.activeElement instanceof HTMLElement ? document.activeElement : null;

    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';

    closeButtonRef.current?.focus();

    function handleKeyDown(event: KeyboardEvent) {
      if (event.key === 'Escape') {
        event.preventDefault();
        onClose();
      }
    }

    window.addEventListener('keydown', handleKeyDown);
    return () => {
      window.removeEventListener('keydown', handleKeyDown);
      document.body.style.overflow = previousOverflow;
      previousFocusRef.current?.focus();
    };
  }, [isOpen, onClose]);

  if (!isOpen) {
    return null;
  }

  return (
    <div
      className="no-print fixed inset-0 z-50 flex items-center justify-center p-2 sm:p-4"
      data-testid={`${testId}-portal`}
    >
      <div
        aria-hidden="true"
        data-testid={`${testId}-backdrop`}
        onClick={onClose}
        className="fixed inset-0 bg-ink/45 backdrop-blur-[1px]"
      />

      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby={titleId}
        data-testid={testId}
        className={`relative z-10 flex max-h-[90vh] w-full ${maxWidthClass} flex-col overflow-hidden rounded-xl border border-border bg-surface shadow-xl`}
      >
        <div className="flex items-start justify-between gap-3 border-b border-border bg-surface px-4 py-3 sm:px-5 sm:py-4">
          <div className="min-w-0 space-y-0.5">
            <h2
              id={titleId}
              className="font-serif text-lg sm:text-xl leading-snug text-ink break-words"
            >
              {title}
            </h2>
            {subtitle ? (
              <p className="text-xs text-ink-muted leading-relaxed break-words">
                {subtitle}
              </p>
            ) : null}
          </div>

          <button
            ref={closeButtonRef}
            type="button"
            data-testid={`${testId}-close-btn`}
            aria-label={`Close ${title}`}
            onClick={onClose}
            className="inline-flex h-11 w-11 shrink-0 items-center justify-center rounded-lg border border-border bg-canvas text-ink hover:border-terracotta-hover transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-terracotta cursor-pointer"
          >
            <X className="h-4 w-4" aria-hidden="true" />
          </button>
        </div>

        <div className="min-h-0 flex-1 overflow-y-auto overflow-x-hidden px-4 py-4 sm:px-5 sm:py-5">
          {children}
        </div>
      </div>
    </div>
  );
}
