// SSOT Phase 140 (WLF) §6.1 — platform React context + capability hooks
// Canonical: apps/frontend/platform/application/platform-context.ts
'use client';

import { createContext, useContext } from 'react';
import type { CapabilityFlags, PlatformContext as PlatformContextValue } from '@repo/shared';

export const PlatformContext = createContext<PlatformContextValue | null>(null);

export function usePlatform(): PlatformContextValue | null {
  return useContext(PlatformContext);
}

/** Read a single capability; null until the environment is detected. */
export function useCapability<K extends keyof CapabilityFlags>(key: K): CapabilityFlags[K] | null {
  const platform = usePlatform();
  return platform ? platform.flags[key] : null;
}
