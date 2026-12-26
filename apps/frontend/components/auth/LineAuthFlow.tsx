// SSOT Phase 034 Task 6 — LIFF login + OA friendship flow (auth page client)
// Canonical: apps/frontend/components/auth/LineAuthFlow.tsx
// - Drives useLineAuthAndFriendship: SUCCESS (friend) → LIFF handshake then
//   redirect to the role's own frontend (CLIENT /storefront, CREATOR /merchant,
//   ADMIN /admin) preserving tenant; non-friend/ERROR → LineOAPromptModal with
//   the tenant OA config; “added” re-checks friendship live.
// - Null-visual until a redirect/modal decision (splash stays underneath).
// - Zero new deps.
'use client';

import { useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';
import { resolveRoleLanding, type LineOAPublicConfig } from '@repo/shared';
import { useLineAuthAndFriendship } from '../../hooks/useLineAuthAndFriendship';
import { LineOAPromptModal } from './LineOAPromptModal';
import { LineAuthStatusCard } from './LineAuthStatusCard';
import { fetchOaConfig } from '../../lib/line-oa/oa-client';
import { getLiff } from '../../lib/liff/liff-sdk';

interface LineAuthFlowProps {
  liffId: string;
  tenant: string;
}

export function LineAuthFlow({ liffId, tenant }: LineAuthFlowProps) {
  const router = useRouter();
  const { status, isFriend, error, profile, recheck } = useLineAuthAndFriendship(liffId, tenant);
  const [config, setConfig] = useState<LineOAPublicConfig | null>(null);
  const [checking, setChecking] = useState(false);
  const showModal = status === 'ERROR' || (status !== 'LIFF_INIT' && status !== 'LOADING' && isFriend === false);

  useEffect(() => {
    let cancelled = false;
    void fetchOaConfig(tenant).then((c) => {
      if (!cancelled) setConfig(c);
    });
    return () => {
      cancelled = true;
    };
  }, [tenant]);

  useEffect(() => {
    if (status !== 'SUCCESS' || !isFriend) return;
    let cancelled = false;
    void (async () => {
      let role: string | null = null;
      try {
        const liff = await getLiff();
        const idToken =
          typeof liff.getIDToken === 'function' ? liff.getIDToken() : null;
        if (idToken) {
          const res = await fetch('/api/v1/auth/liff/verify', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            credentials: 'same-origin',
            body: JSON.stringify({ idToken, tenantId: tenant }),
          });
          if (res.ok) {
            const session = (await res.json().catch(() => null)) as
              | { user?: { role?: string | null } | null }
              | null;
            role = session?.user?.role ?? null;
          }
        }
      } catch {
        // fall back to the role-aware default below
      }
      if (cancelled) return;
      const destination = resolveRoleLanding(role);
      const target =
        tenant && tenant !== 'default'
          ? `${destination}${destination.includes('?') ? '&' : '?'}tenant=${encodeURIComponent(tenant)}`
          : destination;
      router.replace(target);
    })();
    return () => {
      cancelled = true;
    };
  }, [status, isFriend, router, tenant]);

  const handleAdded = async () => {
    setChecking(true);
    try {
      await recheck();
    } finally {
      setChecking(false);
    }
  };

  return (
    <>
      {error && status === 'ERROR' && isFriend !== false ? (
        <p role="alert" className="sr-only">
          {error}
        </p>
      ) : null}
      <LineAuthStatusCard
        status={status}
        isFriend={isFriend}
        error={error}
        tenant={tenant}
        profile={profile}
        onRetry={() => void recheck()}
      />
      <LineOAPromptModal
        isOpen={showModal && config !== null}
        lineOaBasicId={config?.lineOaBasicId ?? ''}
        tenantName={tenant}
        busy={checking}
        onAddedFriend={() => void handleAdded()}
      />
    </>
  );
}

export default LineAuthFlow;
