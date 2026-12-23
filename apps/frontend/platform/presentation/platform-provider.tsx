// SSOT Phase 141 §6.1/§7.1 — single platform provider
// Canonical: apps/frontend/platform/presentation/platform-provider.tsx
// Detects the runtime after mount (pre-SDK UA check lives in the adapter),
// so server HTML and the first client render always agree (no hydration
// mismatch) and @line/liff is never imported just to detect the environment.
// Emits `platform_shell_selected` once per environment change (§7.1).
'use client';

import { useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import {
  detectRuntimeEnvironment,
  type PlatformContext as PlatformContextValue,
  type RuntimeEnvironment,
} from '@repo/shared';
import { PlatformContext } from '../application/platform-context';
import { resolvePlatformCapabilities } from '../domain/capabilities';
import { detectIsLiff } from '../infrastructure/platform-detector';
import { trackPlatformEvent } from '../infrastructure/platform-analytics';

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
  const tracked = useRef<RuntimeEnvironment | null>(null);

  useEffect(() => {
    const detect = () => {
      const next = detectRuntimeEnvironment(detectIsLiff(), window.innerWidth);
      setEnvironment(next);
      if (tracked.current !== next) {
        tracked.current = next;
        const flags = resolvePlatformCapabilities(next);
        trackPlatformEvent({
          name: 'platform_shell_selected',
          platform: flags.platform,
          environment: next,
          route: window.location.pathname,
        });
      }
    };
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
