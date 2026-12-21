// SSOT Phase 140 (WLF) §6.2 — lazy LIFF adapter
// Canonical: apps/frontend/platform/infrastructure/liff-adapter.ts
// Delegates to the Phase 021 singleton (lib/liff/liff-sdk.ts) so @line/liff
// still has exactly one dynamic import site and is never loaded on Web.
import type { CapabilityFlags } from '@repo/shared';
import { initLiff, type Liff } from '../../lib/liff/liff-sdk';

export async function ensureLiff(flags: CapabilityFlags, liffId: string | null): Promise<Liff | null> {
  if (!flags.canUseLiffSdk || !liffId) return null;
  return initLiff(liffId);
}
