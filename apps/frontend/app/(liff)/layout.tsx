// SSOT Phase 021 Task 5 — LIFF segment layout (tenant-aware LiffProvider wrapper)
// Phase 023 §9: DynamicHeaderIntegrator mounted above segment content (null-safe:
// renders nothing until a page sets header context).
// Canonical: apps/frontend/app/(liff)/layout.tsx
// - Reads ?tenant= for multi-tenant LIFF ID resolution (middleware injects x-liff-id)
// - Dynamic import with ssr:false equivalent: provider is 'use client' + dynamic SDK import
'use client';

import React, { Suspense } from 'react';
import { useSearchParams } from 'next/navigation';
import { LiffProvider } from './providers/liff-provider';
import { DynamicHeaderIntegrator } from '../../components/header/DynamicHeaderIntegrator';
import { LiffRouterProvider } from '../../components/navigation/liff-router-provider';
// Phase 029 §6: null-render perf hosts (dwell prefetch + RUM beacons, zero-touch).
import { PrefetchObserver } from '../../components/performance/PrefetchObserver';
import { RumReporter } from '../../components/performance/RumReporter';
// Phase 030 Task 5: segment theme sync (CSS vars + native navbar, null-render).
import { TenantThemeProvider } from '../../providers/TenantThemeProvider';
// Phase 072 Task 5: company theme switching (logo + typography + surfaces).
import { DynamicCompanyThemeProvider } from '../../components/theme/DynamicThemeProvider';
// Phase 066 Task 6: cross-platform reading theme (tokens + tab/device sync).
import { ThemeProvider } from '../../providers/theme-provider';
// Phase 031 Task 4: viewport keep-alive (chat-switch state preservation).
import { KeepAliveProvider } from '../../components/keep-alive/KeepAliveProvider';
// Phase 033 Task 3: instant auto-update checker (null-render when current).
import { AutoUpdateChecker } from '../../components/updater/AutoUpdateChecker';
// Phase 069 Task 7: network monitor banner (null-render when stable).
import { NetworkMonitorProvider } from '../../providers/NetworkMonitorProvider';
// Phase 130 §2.2: 5-state production UI gate (boot/degraded/circuit/critical).
import { ProductionStateGate } from '../../components/go-live/ProductionStateGate';

const CLIENT_VERSION = process.env.NEXT_PUBLIC_APP_VERSION ?? '0.0.0-dev';
const CLIENT_BUILD_HASH = process.env.NEXT_PUBLIC_BUILD_HASH ?? 'dev-local';

/**
 * Tenant → LIFF ID from the middleware-written `tenant-theme` cookie (the same
 * server-resolved branding source, Phase 030/071). Next only inlines
 * statically-analysable NEXT_PUBLIC_* access, so the previous dynamic
 * per-tenant env lookup never resolved in the browser and every tenant fell
 * back to the default LIFF ID (F-010).
 */
function tenantThemeLiffId(): string | null {
  if (typeof document === 'undefined') return null;
  const raw = document.cookie
    .split(';')
    .map((c) => c.trim())
    .find((c) => c.startsWith('tenant-theme='));
  if (!raw) return null;
  try {
    const theme = JSON.parse(decodeURIComponent(raw.slice('tenant-theme='.length))) as { liffId?: unknown };
    return typeof theme.liffId === 'string' && theme.liffId ? theme.liffId : null;
  } catch {
    return null;
  }
}

function resolveLiffId(_tenant: string): string {
  return (
    tenantThemeLiffId() ??
    process.env.NEXT_PUBLIC_DEFAULT_LIFF_ID ??
    process.env.NEXT_PUBLIC_LIFF_ID ??
    'default-liff-id'
  );
}

function LiffSegmentInner({ children }: { children: React.ReactNode }) {
  const params = useSearchParams();
  const tenantId = params.get('tenant') ?? 'default';
  const liffId = resolveLiffId(tenantId);
  return (
      <LiffProvider liffId={liffId} tenantId={tenantId}>
        <NetworkMonitorProvider>
        <LiffRouterProvider>
        <TenantThemeProvider>
          <DynamicCompanyThemeProvider slug={tenantId}>
          <ThemeProvider>
          <KeepAliveProvider>
            <DynamicHeaderIntegrator />
            <PrefetchObserver />
            <RumReporter />
            <AutoUpdateChecker currentVersion={CLIENT_VERSION} currentBuildHash={CLIENT_BUILD_HASH} />
            <ProductionStateGate>{children}</ProductionStateGate>
          </KeepAliveProvider>
          </ThemeProvider>
          </DynamicCompanyThemeProvider>
        </TenantThemeProvider>
        </LiffRouterProvider>
        </NetworkMonitorProvider>
      </LiffProvider>
  );
}

export default function LiffSegmentLayout({ children }: { children: React.ReactNode }) {
  return (
    <Suspense
      fallback={
        <div className="flex h-screen w-full items-center justify-center bg-background">
          <div className="flex flex-col items-center gap-4">
            <div className="h-10 w-10 animate-spin rounded-full border-4 border-primary border-t-transparent" />
            <p className="text-sm font-medium text-muted-foreground">กำลังโหลดระบบ LINE Mini App...</p>
          </div>
        </div>
      }
    >
      <LiffSegmentInner>{children}</LiffSegmentInner>
    </Suspense>
  );
}
