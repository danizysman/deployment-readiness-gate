declare global {
  interface Window {
    dataLayer?: unknown[];
    gtag?: (...args: unknown[]) => void;
  }
}

export type AnalyticsEventParams = Record<string, string | number | boolean>;

function getMeasurementId(): string | undefined {
  const raw = import.meta.env.VITE_GA_MEASUREMENT_ID;
  if (typeof raw !== 'string') {
    return undefined;
  }
  const trimmed = raw.trim();
  return trimmed.length > 0 ? trimmed : undefined;
}

function enqueueGtagCommand(): void {
  if (typeof window === 'undefined') {
    return;
  }
  window.dataLayer = window.dataLayer || [];
  // gtag.js expects the native Arguments object in dataLayer rather than a plain Array.
  window.dataLayer.push(arguments);
}

/**
 * Dynamically injects GA4 gtag.js in production when VITE_GA_MEASUREMENT_ID is configured.
 */
export function initAnalytics(): void {
  const measurementId = getMeasurementId();
  if (
    !import.meta.env.PROD ||
    !measurementId ||
    typeof window === 'undefined' ||
    typeof document === 'undefined'
  ) {
    return;
  }

  const scriptSrc = `https://www.googletagmanager.com/gtag/js?id=${encodeURIComponent(measurementId)}`;
  if (document.querySelector(`script[src="${scriptSrc}"]`)) {
    return;
  }

  window.dataLayer = window.dataLayer || [];
  window.gtag = window.gtag ?? enqueueGtagCommand;

  window.gtag('js', new Date());
  window.gtag('config', measurementId, {
    send_page_view: true,
  });

  const script = document.createElement('script');
  script.async = true;
  script.src = scriptSrc;
  document.head.appendChild(script);
}

/**
 * Sends a GA4 event when running in production with analytics initialized.
 */
export function trackEvent(
  eventName: string,
  params?: AnalyticsEventParams,
): void {
  const measurementId = getMeasurementId();
  if (
    !import.meta.env.PROD ||
    !measurementId ||
    typeof window === 'undefined' ||
    typeof window.gtag !== 'function'
  ) {
    return;
  }
  window.gtag('event', eventName, params);
}
