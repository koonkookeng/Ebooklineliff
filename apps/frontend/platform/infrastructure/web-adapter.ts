// SSOT Phase 141 §2.3/§6.1 — Web platform adapter (capability-gated browser APIs)
// Canonical: apps/frontend/platform/infrastructure/web-adapter.ts
// - The Web shell never calls LINE APIs: share/clipboard/file use Web APIs.
// - Every helper takes CapabilityFlags so callers stay platform-agnostic and
//   the same component can degrade gracefully (mobile browser, PWA, desktop).
// - SSR-safe: all functions no-op outside the browser. Zero new deps.
'use client';

import type { CapabilityFlags } from '@repo/shared';

export type ShareOutcome = 'shared' | 'copied' | 'unsupported';

function isAbort(error: unknown): boolean {
  return error instanceof DOMException && error.name === 'AbortError';
}

/** Copy text through the Clipboard API when the capability allows it. */
export async function copyText(flags: CapabilityFlags, text: string): Promise<boolean> {
  if (!flags.canUseClipboard || typeof navigator === 'undefined' || !navigator.clipboard) return false;
  try {
    await navigator.clipboard.writeText(text);
    return true;
  } catch {
    return false;
  }
}

/**
 * Share a link on Web: Web Share API first, clipboard fallback.
 * LINE's shareTargetPicker belongs to the LIFF adapter, never here.
 */
export async function shareOrCopyLink(
  flags: CapabilityFlags,
  link: { title: string; url: string },
): Promise<ShareOutcome> {
  if (typeof navigator === 'undefined') return 'unsupported';
  if (!flags.canShareViaLine && typeof navigator.share === 'function') {
    try {
      await navigator.share({ title: link.title, url: link.url });
      return 'shared';
    } catch (error) {
      if (isAbort(error)) return 'unsupported';
      // Share failed for another reason (permissions/gesture) → copy instead.
    }
  }
  return (await copyText(flags, link.url)) ? 'copied' : 'unsupported';
}

/**
 * Pick an image on Web via a hidden <input type="file">.
 * The native LINE picker is LIFF-only (canPickImageNatively); on Web the file
 * input is the fallback and `capture` is only used when the camera is allowed.
 * Resolves null when the user cancels.
 */
export function pickImageFile(
  flags: CapabilityFlags,
  accept = 'image/*',
): Promise<File | null> {
  if (typeof document === 'undefined' || flags.canPickImageNatively) return Promise.resolve(null);
  return new Promise((resolve) => {
    const input = document.createElement('input');
    input.type = 'file';
    input.accept = accept;
    if (flags.canUseCamera) input.setAttribute('capture', 'environment');
    input.style.display = 'none';

    let settled = false;
    const settle = (file: File | null) => {
      if (settled) return;
      settled = true;
      input.remove();
      window.removeEventListener('focus', onFocus);
      resolve(file);
    };
    // `cancel` is the modern signal; the focus fallback covers older WebViews
    // where a cancelled picker simply returns focus without firing change.
    const onFocus = () => window.setTimeout(() => settle(input.files?.[0] ?? null), 300);

    input.addEventListener('change', () => settle(input.files?.[0] ?? null));
    input.addEventListener('cancel', () => settle(null));
    window.addEventListener('focus', onFocus);
    document.body.appendChild(input);
    input.click();
  });
}
