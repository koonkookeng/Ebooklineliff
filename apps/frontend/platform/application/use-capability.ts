// SSOT Phase 141 §6.1/§3.1 rule 2 — single-capability read hook
// Canonical: apps/frontend/platform/application/use-capability.ts
// - Components branch on capability flags only; never on userAgent/window.liff.
// - Returns null before detection so callers can keep the neutral render.
'use client';

import type { CapabilityFlags } from '@repo/shared';
import { usePlatform } from './use-platform';

export function useCapability<K extends keyof CapabilityFlags>(key: K): CapabilityFlags[K] | null {
  const platform = usePlatform();
  return platform ? platform.flags[key] : null;
}

export default useCapability;
