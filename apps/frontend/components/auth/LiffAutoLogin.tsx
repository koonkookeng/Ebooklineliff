'use client';

// LIFF auto-login that runs directly on the storefront root when the app is
// opened inside the LINE client (e.g. from a Rich Menu button). Doing the
// handshake here avoids the extra `/auth/line` page hop and one full reload.
import { useEffect, useRef } from 'react';
import { useRouter } from 'next/navigation';
import { resolveRoleLanding } from '@repo/shared';
import { safeDestination } from '@/app/auth/line/destination';

export function LiffAutoLogin({ liffId }: { liffId: string }) {
  const router = useRouter();
  const started = useRef(false);

  useEffect(() => {
    if (!liffId || started.current || typeof window === 'undefined') return;
    // Primary LIFF redirect (liff.state) is handled by LiffEntry; let it run.
    const params = new URLSearchParams(window.location.search);
    if (params.has('liff.state')) return;

    // Only auto-login inside the LINE client; normal browsers keep the
    // storefront viewable without forcing a login redirect.
    const tenant = params.get('tenant') ?? 'default';
    const rawNext = params.get('next');
    const requestedNext = rawNext ? safeDestination(rawNext) : null;

    started.current = true;
    void (async () => {
      let liff: (typeof import('@line/liff'))['default'];
      try {
        liff = (await import('@line/liff')).default;
        await liff.init({ liffId });
      } catch {
        return;
      }
      if (!liff.isInClient()) return;
      if (!liff.isLoggedIn()) {
        try {
          liff.login();
        } catch {
          // ignore; user can retry from /login
        }
        return;
      }
      const idToken = liff.getIDToken();
      if (!idToken) return;

      try {
        const res = await fetch('/api/v1/auth/liff/verify', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          credentials: 'same-origin',
          body: JSON.stringify({ idToken, tenantId: tenant }),
        });
        if (!res.ok) return;
        const session = (await res.json().catch(() => null)) as
          | { user?: { role?: string | null } | null }
          | null;
        // Route by the authenticated account's role so CLIENT / CREATOR /
        // ADMIN land on their own frontend instead of a shared page.
        const destination = resolveRoleLanding(session?.user?.role, requestedNext);
        const target =
          tenant !== 'default' && !destination.includes('tenant=')
            ? `${destination}${destination.includes('?') ? '&' : '?'}tenant=${encodeURIComponent(tenant)}`
            : destination;
        router.replace(target);
        router.refresh();
      } catch {
        // Leave the storefront usable; the user can retry manually.
      }
    })();
  }, [liffId, router]);

  return null;
}