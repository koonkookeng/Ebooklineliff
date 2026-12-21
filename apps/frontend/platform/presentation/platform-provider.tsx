// SSOT Phase 140 (WLF) §6.2 — single platform provider
// Canonical: apps/frontend/platform/presentation/platform-provider.tsx
// Detects the runtime after mount (pre-SDK UA check lives in the adapter),
// so server HTML and the first client render always agree (no hydration
// mismatch) and @line/liff is never imported just to detect the environment.
'use client';

import { useEffect, useMemo, useState, type ReactNode } from 'react';
import { detectRuntimeEnvironment, type PlatformContext as PlatformContextValue, type RuntimeEnvironment } from '@repo/shared';
import { PlatformContext } from '../application/platform-context';
import { resolvePlatformCapabilities } from '../domain/capabilities';
import { detectIsLiff } from '../infrastructure/platform-detector';

export function PlatformProvider({
  children,
  liffId = null,
  tenantId = 'default',
}: {
  children: ReactNode;
  liffId?: string | null;
  tenantId?: string;
}) {
  const [environment, setEnvironment] = useState<RuntimeEnvironment | null>(null);

  useEffect(() => {
    const detect = () => setEnvironment(detectRuntimeEnvironment(detectIsLiff(), window.innerWidth));
    detect();
    window.addEventListener('resize', detect);
    return () => window.removeEventListener('resize', detect);
  }, []);

  const value = useMemo<PlatformContextValue | null>(
    () =>
      environment
        ? { flags: resolvePlatformCapabilities(environment), liffId, tenantId, isReady: true }
        : null,
    [environment, liffId, tenantId],
  );

  return <PlatformContext.Provider value={value}>{children}</PlatformContext.Provider>;
}
