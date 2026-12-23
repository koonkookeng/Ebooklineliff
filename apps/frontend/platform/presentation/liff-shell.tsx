// SSOT Phase 141 §6.2/§2.1 — LINE MINI App / LIFF shell composition
// Canonical: apps/frontend/platform/presentation/liff-shell.tsx
// - Owns every LIFF-only provider (auth, router, theme, keep-alive).
// - `@line/liff` stays lazy: LiffProvider → useLiff short-circuits outside LINE,
//   so the Web shell never pays for the SDK.
// - Keep-alive mounts only when the capability contract says it is needed
//   (LINE chat switching), not on a normal browser.
// - Null-render hosts (prefetch/RUM/update) are dynamically imported to keep
//   the LIFF initial bundle inside the 180KB budget.
'use client';

import React, { useEffect, useRef, type ReactNode } from 'react';
import dynamic from 'next/dynamic';
import { usePathname } from 'next/navigation';
import { LiffProvider, useLiffContext } from '../../providers/liff-provider';
// Static import: header context is needed on first paint (cheap, null-renders
// until a page sets its header context).
import { DynamicHeaderIntegrator } from '../../components/header/DynamicHeaderIntegrator';
import { NetworkMonitorProvider } from '../../providers/NetworkMonitorProvider';
import { LiffRouterProvider } from '../../components/navigation/liff-router-provider';
import { TenantThemeProvider } from '../../providers/TenantThemeProvider';
import { DynamicCompanyThemeProvider } from '../../components/theme/DynamicThemeProvider';
import { ThemeProvider } from '../../providers/theme-provider';
import { KeepAliveProvider } from '../../components/keep-alive/KeepAliveProvider';
import { ProductionStateGate } from '../../components/go-live/ProductionStateGate';
import { SafeAreaProvider } from '../../providers/SafeAreaProvider';
import { useCapability } from '../application/use-capability';
import { usePlatform } from '../application/use-platform';
import { trackPlatformEvent } from '../infrastructure/platform-analytics';
import { verifyMemoryUsage } from '../../lib/perf/memory-guard';

const CLIENT_VERSION = process.env.NEXT_PUBLIC_APP_VERSION ?? '0.0.0-dev';
const CLIENT_BUILD_HASH = process.env.NEXT_PUBLIC_BUILD_HASH ?? 'dev-local';

const PrefetchObserver = dynamic(
  () => import('../../components/performance/PrefetchObserver').then((m) => m.PrefetchObserver),
  { ssr: false },
);
const RumReporter = dynamic(
  () => import('../../components/performance/RumReporter').then((m) => m.RumReporter),
  { ssr: false },
);
const AutoUpdateChecker = dynamic(
  () => import('../../components/updater/AutoUpdateChecker').then((m) => m.AutoUpdateChecker),
  { ssr: false },
);

/** Keep-alive is a LIFF concern: mount it only for a runtime that needs it. */
function KeepAliveGate({ children }: { children: ReactNode }) {
  const needsKeepAlive = useCapability('needsKeepAlive');
  if (needsKeepAlive === true) return <KeepAliveProvider>{children}</KeepAliveProvider>;
  return <>{children}</>;
}

/** §7.1 liff_init_duration: measured once per mount from provider readiness. */
function LiffInitTelemetry({ liffId }: { liffId: string | null }) {
  const { isReady, error } = useLiffContext();
  const platform = usePlatform();
  const pathname = usePathname();
  const startedAt = useRef<number>(typeof performance !== 'undefined' ? performance.now() : Date.now());
  const sent = useRef(false);

  useEffect(() => {
    // Outside LINE no LIFF init happens (web shell) — nothing to measure.
    if (sent.current || !platform?.flags.canUseLiffSdk || (!isReady && !error)) return;
    sent.current = true;
    const now = typeof performance !== 'undefined' ? performance.now() : Date.now();
    trackPlatformEvent({
      name: 'liff_init_duration',
      platform: platform.flags.platform,
      environment: platform.flags.environment,
      route: pathname,
      ms: Math.round(now - startedAt.current),
      liffId,
      success: isReady && !error,
    });
  }, [isReady, error, liffId, platform, pathname]);

  return null;
}

/** §7.1 liff_memory_sample: sampled only where the heap meter exists. */
function MemoryBudgetReporter() {
  const platform = usePlatform();
  const pathname = usePathname();
  const flags = platform?.flags;

  useEffect(() => {
    if (!flags?.canUseLiffSdk) return;
    let lastSent = 0;
    const sample = () => {
      if (document.visibilityState !== 'visible') return;
      const usedMB = verifyMemoryUsage();
      if (usedMB <= 0) return;
      const now = Date.now();
      if (now - lastSent < 15_000) return;
      lastSent = now;
      trackPlatformEvent({
        name: 'liff_memory_sample',
        platform: flags.platform,
        environment: flags.environment,
        route: pathname,
        usedMB: Math.round(usedMB * 100) / 100,
        budgetMB: flags.maxRamBudgetMB,
      });
    };
    sample();
    const id = window.setInterval(sample, 15_000);
    return () => window.clearInterval(id);
  }, [flags, pathname]);

  return null;
}

export function LiffShell({
  liffId,
  tenantId,
  children,
}: {
  liffId: string | null;
  tenantId: string;
  children: ReactNode;
}) {
  return (
    <LiffProvider liffId={liffId ?? ''} tenantId={tenantId}>
      <LiffInitTelemetry liffId={liffId} />
      <NetworkMonitorProvider>
        <LiffRouterProvider>
          <TenantThemeProvider>
            <DynamicCompanyThemeProvider slug={tenantId}>
              <ThemeProvider>
                <KeepAliveGate>
                  <MemoryBudgetReporter />
                  <DynamicHeaderIntegrator />
                  <PrefetchObserver />
                  <RumReporter />
                  <AutoUpdateChecker currentVersion={CLIENT_VERSION} currentBuildHash={CLIENT_BUILD_HASH} />
                  <ProductionStateGate>
                    <SafeAreaProvider>{children}</SafeAreaProvider>
                  </ProductionStateGate>
                </KeepAliveGate>
              </ThemeProvider>
            </DynamicCompanyThemeProvider>
          </TenantThemeProvider>
        </LiffRouterProvider>
      </NetworkMonitorProvider>
    </LiffProvider>
  );
}

export default LiffShell;
