// SSOT Phase 141 §7.1/§7.2 — platform analytics (shell, LIFF init, RAM, vitals)
// Canonical: apps/frontend/platform/infrastructure/platform-analytics.ts
// - Every event carries the `platform` dimension (LINE_LIFF | WEB) so adoption
//   and budget regressions can be split per shell.
// - In-page channel `platform:analytics` is the transport-neutral sink (a later
//   backend phase can persist the platform dimension; see §4 of the phase doc).
// - Web vitals additionally ride the existing public RUM beacon
//   (POST /api/v1/performance/telemetry) whose Zod contract accepts only the
//   performance metric types — other events are not forced into it.
// - Privacy: platform/environment/route only, no user id or token (§8).
'use client';

import type { PlatformKind, RuntimeEnvironment } from '@repo/shared';
import { beaconRum } from '../../lib/prefetch/prefetch-client';

export type PlatformAnalyticsEvent =
  | { name: 'platform_shell_selected'; platform: PlatformKind; environment: RuntimeEnvironment; route: string }
  | {
      name: 'liff_init_duration';
      platform: PlatformKind;
      environment: RuntimeEnvironment;
      route: string;
      ms: number;
      liffId: string | null;
      success: boolean;
    }
  | {
      name: 'web_vitals';
      platform: PlatformKind;
      environment: RuntimeEnvironment;
      route: string;
      lcp?: number;
      inp?: number;
      cls?: number;
    }
  | {
      name: 'liff_memory_sample';
      platform: PlatformKind;
      environment: RuntimeEnvironment;
      route: string;
      usedMB: number;
      budgetMB: number;
    }
  | {
      name: 'capability_denied';
      platform: PlatformKind;
      environment: RuntimeEnvironment;
      route: string;
      capability: string;
    };

export interface PlatformAnalyticsPayload {
  event: PlatformAnalyticsEvent['name'];
  platform: PlatformKind;
  environment: RuntimeEnvironment;
  route: string;
  value?: number;
  metadata?: Record<string, string | number | boolean | null>;
}

/** Channel name other layers (or a future backend bridge) can subscribe to. */
export const PLATFORM_ANALYTICS_CHANNEL = 'platform:analytics';

export function toPlatformPayload(event: PlatformAnalyticsEvent): PlatformAnalyticsPayload {
  const base = { event: event.name, platform: event.platform, environment: event.environment, route: event.route };
  switch (event.name) {
    case 'platform_shell_selected':
      return base;
    case 'liff_init_duration':
      return {
        ...base,
        value: event.ms,
        metadata: { liffId: event.liffId, success: event.success },
      };
    case 'web_vitals': {
      const value = event.lcp ?? event.inp ?? event.cls ?? 0;
      return { ...base, value, metadata: { lcp: event.lcp ?? null, inp: event.inp ?? null, cls: event.cls ?? null } };
    }
    case 'liff_memory_sample':
      return { ...base, value: event.usedMB, metadata: { budgetMB: event.budgetMB } };
    case 'capability_denied':
      return { ...base, metadata: { capability: event.capability } };
  }
}

/**
 * Emit one platform event. Returns false when there is no browser runtime.
 * Never throws: observability must not break the shell.
 */
export function trackPlatformEvent(event: PlatformAnalyticsEvent): boolean {
  if (typeof window === 'undefined') return false;
  try {
    window.dispatchEvent(
      new CustomEvent<PlatformAnalyticsPayload>(PLATFORM_ANALYTICS_CHANNEL, {
        detail: toPlatformPayload(event),
      }),
    );
    if (event.name === 'web_vitals') {
      if (event.lcp !== undefined) {
        beaconRum({ metricType: 'LARGEST_CONTENTFUL_PAINT', value: event.lcp, route: event.route });
      }
      if (event.inp !== undefined) {
        beaconRum({ metricType: 'FIRST_INPUT_DELAY', value: event.inp, route: event.route });
      }
      if (event.cls !== undefined) {
        beaconRum({ metricType: 'CUMULATIVE_LAYOUT_SHIFT', value: event.cls, route: event.route });
      }
    }
    return true;
  } catch {
    return false;
  }
}
