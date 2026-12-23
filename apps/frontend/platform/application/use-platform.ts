// SSOT Phase 141 §6.1 — platform context read hook
// Canonical: apps/frontend/platform/application/use-platform.ts
// - Returns null until the runtime environment is detected after mount, so
//   server HTML and the first client render agree (no hydration mismatch).
'use client';

import { useContext } from 'react';
import type { PlatformContext as PlatformContextValue } from '@repo/shared';
import { PlatformContext } from './platform-context';

export function usePlatform(): PlatformContextValue | null {
  return useContext(PlatformContext);
}

export default usePlatform;
