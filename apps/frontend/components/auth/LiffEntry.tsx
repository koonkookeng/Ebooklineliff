'use client';

// LIFF primary-redirect resolver.
// The LINE Developers Console endpoint URL is the site root (`/`), so every
// LIFF URL with an additional path (e.g. `/auth/line?next=/storefront`) first
// redirects to `/?liff.state=<encoded path>` and the page must call
// `liff.init()` for the SDK to resolve the secondary redirect URL.
import { useEffect } from 'react';

function safeLiffState(raw: string): string | null {
  const path = raw.trim();
  if (!path.startsWith('/') || path.startsWith('//') || path.includes('\\')) return null;
  if (/[\u0000-\u001f]/.test(path)) return null;
  return path;
}

export function LiffEntry({ liffId }: { liffId: string }) {
  useEffect(() => {
    if (!liffId || typeof window === 'undefined') return;
    const params = new URLSearchParams(window.location.search);
    const state = params.get('liff.state');
    if (state === null) return;
    let cancelled = false;
    void (async () => {
      try {
        const liff = (await import('@line/liff')).default;
        await liff.init({ liffId });
        if (cancelled) return;
        // Normally liff.init() has already redirected to the secondary URL.
        // Fallback for environments where the SDK leaves liff.state in place.
        if (new URLSearchParams(window.location.search).has('liff.state')) {
          const target = safeLiffState(state);
          if (target) window.location.replace(target);
        }
      } catch {
        // Not a LIFF context (or SDK blocked): fall back to the normal page.
        if (!cancelled) {
          const target = safeLiffState(state);
          if (target) window.location.replace(target);
        }
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [liffId]);

  return null;
}

export default LiffEntry;
