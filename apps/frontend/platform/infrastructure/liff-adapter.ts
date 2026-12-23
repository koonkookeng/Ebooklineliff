// SSOT Phase 141 §6.2 + Phase 157 §6.1/§2.3 — lazy LIFF adapter
// Canonical: apps/frontend/platform/infrastructure/liff-adapter.ts
// Delegates to the Phase 021 singleton (lib/liff/liff-sdk.ts) so @line/liff
// still has exactly one dynamic import site and is never loaded on Web.
// Every helper is capability-gated and returns a neutral value on denial, so
// callers fall back to the Web adapter instead of crashing.
import type { CapabilityFlags } from '@repo/shared';
import {
  chooseImageFromDevice,
  closeLineWindow,
  initLiff,
  scanCodeFromCamera,
  shareMessages,
  type Liff,
} from '../../lib/liff/liff-sdk';

export async function ensureLiff(flags: CapabilityFlags, liffId: string | null): Promise<Liff | null> {
  if (!flags.canUseLiffSdk || !liffId) return null;
  return initLiff(liffId);
}

/** LINE share sheet (Flex/carousel). Null → caller uses Web share/clipboard. */
export async function shareViaLine(
  flags: CapabilityFlags,
  messages: unknown[],
): Promise<{ status: string } | null> {
  if (!flags.canShareViaLine) return null;
  return shareMessages(messages);
}

/** Native photo picker. Empty array → caller falls back to <input type="file">. */
export async function pickImageViaLine(
  flags: CapabilityFlags,
): Promise<Array<{ blob?: Blob; url?: string }>> {
  if (!flags.canPickImageNatively) return [];
  return chooseImageFromDevice();
}

/** QR / barcode scan. Null → caller asks for a manual code. */
export async function scanCodeViaLine(flags: CapabilityFlags): Promise<string | null> {
  if (!flags.canUseLiffSdk) return null;
  return scanCodeFromCamera();
}

export async function closeLineWindowIfSupported(flags: CapabilityFlags): Promise<void> {
  if (!flags.canUseLiffSdk) return;
  await closeLineWindow();
}
