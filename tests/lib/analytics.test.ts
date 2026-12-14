import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { initAnalytics, trackEvent } from '../../src/lib/analytics.ts';

function toArgList(entry: unknown): unknown[] {
  if (Array.isArray(entry)) {
    return entry;
  }
  if (typeof entry === 'object' && entry !== null) {
    return Object.values(entry);
  }
  return [];
}

function resetAnalyticsDomAndGlobals(): void {
  document.head
    .querySelectorAll('script[src*="googletagmanager.com/gtag/js"]')
    .forEach((node) => node.remove());
  delete window.dataLayer;
  delete window.gtag;
}

describe('GA4 analytics helper', () => {
  beforeEach(() => {
    resetAnalyticsDomAndGlobals();
    vi.unstubAllEnvs();
  });

  afterEach(() => {
    resetAnalyticsDomAndGlobals();
    vi.unstubAllEnvs();
    vi.restoreAllMocks();
  });

  it('does not inject gtag.js when PROD is false', () => {
    vi.stubEnv('PROD', false);
    vi.stubEnv('VITE_GA_MEASUREMENT_ID', 'G-TEST1234');

    initAnalytics();

    expect(
      document.head.querySelector('script[src*="googletagmanager.com/gtag/js"]'),
    ).toBeNull();
    expect(window.gtag).toBeUndefined();
    expect(window.dataLayer).toBeUndefined();
  });

  it('does not inject gtag.js when VITE_GA_MEASUREMENT_ID is missing or blank', () => {
    vi.stubEnv('PROD', true);
    vi.stubEnv('VITE_GA_MEASUREMENT_ID', '   ');

    initAnalytics();

    expect(
      document.head.querySelector('script[src*="googletagmanager.com/gtag/js"]'),
    ).toBeNull();
    expect(window.gtag).toBeUndefined();
  });

  it('injects gtag.js once and sends events when PROD is true and measurement ID is set', () => {
    vi.stubEnv('PROD', true);
    vi.stubEnv('VITE_GA_MEASUREMENT_ID', 'G-TEST1234');

    initAnalytics();
    initAnalytics();

    const scripts = document.head.querySelectorAll(
      'script[src="https://www.googletagmanager.com/gtag/js?id=G-TEST1234"]',
    );
    expect(scripts).toHaveLength(1);
    expect(scripts[0]?.getAttribute('async')).not.toBeNull();

    expect(typeof window.gtag).toBe('function');
    expect(window.dataLayer).toBeDefined();
    expect(window.dataLayer).toHaveLength(2);

    const firstArgs = toArgList(window.dataLayer?.[0]);
    const secondArgs = toArgList(window.dataLayer?.[1]);
    expect(firstArgs[0]).toBe('js');
    expect(firstArgs[1]).toBeInstanceOf(Date);
    expect(secondArgs).toEqual([
      'config',
      'G-TEST1234',
      { send_page_view: true },
    ]);

    trackEvent('preset_selected', { preset_id: 'lending-memo' });
    expect(window.dataLayer).toHaveLength(3);
    const eventArgs = toArgList(window.dataLayer?.[2]);
    expect(eventArgs).toEqual([
      'event',
      'preset_selected',
      { preset_id: 'lending-memo' },
    ]);
  });

  it('no-ops trackEvent outside PROD or without gtag', () => {
    vi.stubEnv('PROD', false);
    vi.stubEnv('VITE_GA_MEASUREMENT_ID', 'G-TEST1234');
    const spy = vi.fn<(...args: unknown[]) => void>();
    window.gtag = spy;

    trackEvent('preset_selected', { preset_id: 'lending-memo' });
    expect(spy).not.toHaveBeenCalled();

    vi.stubEnv('PROD', true);
    delete window.gtag;
    expect(() =>
      trackEvent('preset_selected', { preset_id: 'lending-memo' }),
    ).not.toThrow();
  });
});
