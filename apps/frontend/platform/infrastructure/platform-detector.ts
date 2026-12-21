// SSOT Phase 140 (WLF) §6.1 — runtime detection adapter
// Canonical: apps/frontend/platform/infrastructure/platform-detector.ts
// The ONLY place that may inspect the LINE user-agent before the SDK loads.
import { isInClient } from '../../lib/liff/liff-sdk';

export function detectIsLiff(): boolean {
  if (typeof window === 'undefined') return false;
  return isInClient();
}
