// SSOT Phase 167 D18 — PWA telemetry client
// Canonical: apps/frontend/lib/pwa/telemetry.ts
// - Sends PwaTelemetryEvent contracts to /api/telemetry/pwa via sendBeacon
//   (fallback fetch keepalive) and never throws into UI code.
// - Events: pwa_web_vitals, sw_install_success, sw_activate,
//   offline_queue_enqueued, offline_queue_synced, offline_queue_failed,
//   push_opt_in, push_opt_out.
'use client';

import {
  PWA_TELEMETRY_ENDPOINT,
  PwaTelemetryEventSchema,
  type PwaTelemetryEvent,
  type PwaTelemetryEventName,
} from '@repo/shared';

export interface TrackPwaEventInput {
  event: PwaTelemetryEventName;
  tenantId?: string;
  persona?: PwaTelemetryEvent['persona'];
  route?: string;
  data?: Record<string, string | number | boolean | null>;
}

function currentRoute(): string | undefined {
  if (typeof window === 'undefined') return undefined;
  return window.location.pathname || undefined;
}

function currentTenant(): string | undefined {
  if (typeof window === 'undefined') return undefined;
  try {
    return new URLSearchParams(window.location.search).get('tenant') ?? undefined;
  } catch {
    return undefined;
  }
}

export function buildPwaTelemetryEvent(input: TrackPwaEventInput): PwaTelemetryEvent {
  const tenantId = input.tenantId ?? currentTenant();
  return PwaTelemetryEventSchema.parse({
    event: input.event,
    timestamp: Date.now(),
    ...(tenantId ? { tenantId } : {}),
    ...(input.persona ? { persona: input.persona } : {}),
    route: input.route ?? currentRoute(),
    ...(input.data ? { data: input.data } : {}),
  });
}

/** Fire-and-forget beacon. Returns the built event (or null when unavailable). */
export function trackPwaEvent(input: TrackPwaEventInput): PwaTelemetryEvent | null {
  try {
    const payload = buildPwaTelemetryEvent(input);
    if (typeof window === 'undefined') return payload;
    const body = JSON.stringify(payload);
    if (typeof navigator !== 'undefined' && typeof navigator.sendBeacon === 'function') {
      const blob = new Blob([body], { type: 'application/json' });
      if (navigator.sendBeacon(PWA_TELEMETRY_ENDPOINT, blob)) return payload;
    }
    if (typeof fetch === 'function') {
      void fetch(PWA_TELEMETRY_ENDPOINT, {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body,
        keepalive: true,
        credentials: 'same-origin',
      }).catch(() => undefined);
    }
    return payload;
  } catch {
    return null;
  }
}

/**
 * Lightweight Core Web Vitals observer (zero new deps).
 * Emits `pwa_web_vitals` once per page hide with LCP / CLS / INP if observed.
 */
export function initPwaWebVitalsTelemetry(): () => void {
  if (typeof window === 'undefined' || typeof PerformanceObserver === 'undefined') {
    return () => undefined;
  }
  const metrics: Record<string, number> = {};
  let lcp = 0;
  let cls = 0;
  let inp = 0;
  let raf = 0;
  let sent = false;

  const observe = (type: string, cb: (entries: PerformanceEntryList) => void): PerformanceObserver | null => {
    try {
      const observer = new PerformanceObserver((list) => cb(list.getEntries()));
      observer.observe({ type, buffered: true } as PerformanceObserverInit);
      return observer;
    } catch {
      return null;
    }
  };

  const lcpObserver = observe('largest-contentful-paint', (entries) => {
    const last = entries[entries.length - 1] as (PerformanceEntry & { startTime?: number }) | undefined;
    if (last && typeof last.startTime === 'number') lcp = last.startTime;
  });
  const clsObserver = observe('layout-shift', (entries) => {
    for (const entry of entries) {
      const shift = entry as PerformanceEntry & { hadRecentInput?: boolean; value?: number };
      if (!shift.hadRecentInput && typeof shift.value === 'number') cls += shift.value;
    }
  });
  const eventObserver = observe('event', (entries) => {
    for (const entry of entries as Array<PerformanceEntry & { duration?: number }>) {
      if (typeof entry.duration === 'number') inp = Math.max(inp, entry.duration);
    }
  });

  const flush = () => {
    if (sent) return;
    sent = true;
    if (lcp > 0) metrics.lcp = Math.round(lcp);
    if (cls > 0) metrics.cls = Math.round(cls * 1000) / 1000;
    if (inp > 0) metrics.inp = Math.round(inp);
    if (Object.keys(metrics).length > 0) {
      trackPwaEvent({ event: 'pwa_web_vitals', data: metrics });
    }
  };

  const scheduleFlush = () => {
    if (raf) cancelAnimationFrame(raf);
    raf = requestAnimationFrame(() => {
      raf = 0;
      if (document.visibilityState === 'hidden') flush();
    });
  };

  const onVisibility = () => {
    if (document.visibilityState === 'hidden') flush();
  };
  document.addEventListener('visibilitychange', onVisibility);
  window.addEventListener('pagehide', flush);
  scheduleFlush();

  return () => {
    if (raf) cancelAnimationFrame(raf);
    document.removeEventListener('visibilitychange', onVisibility);
    window.removeEventListener('pagehide', flush);
    lcpObserver?.disconnect();
    clsObserver?.disconnect();
    eventObserver?.disconnect();
  };
}
