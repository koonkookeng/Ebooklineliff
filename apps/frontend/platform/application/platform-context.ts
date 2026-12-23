// SSOT Phase 141 §6.1 — platform React context (definition only)
// Canonical: apps/frontend/platform/application/platform-context.ts
// - Holds the shared PlatformContext value; the read hooks live in
//   use-platform.ts / use-capability.ts (one concern per file).
'use client';

import { createContext } from 'react';
import type { PlatformContext as PlatformContextValue } from '@repo/shared';

export const PlatformContext = createContext<PlatformContextValue | null>(null);
