// SSOT Phase 167 D19 — In-app Web Push consent banner
// Canonical: apps/frontend/components/pwa/PushConsentBanner.tsx
// - NEVER asks for browser notification permission on page load. The browser
//   prompt fires only inside subscribeToPwaPush() when the user explicitly
//   clicks "เปิดการแจ้งเตือน".
// - Explains the benefit first; dismissal is remembered per tenant.
'use client';

import React, { useCallback, useEffect, useState } from 'react';
import { usePathname } from 'next/navigation';
import { PWA_PUSH_TOPICS_BY_PERSONA } from '@repo/shared';
import { useTenantShell } from '../app-shell/TenantShellProvider';
import {
  getPushSupportState,
  getPushSubscriptionStatus,
  subscribeToPwaPush,
  type PushSupportState,
} from '../../lib/pwa/push-subscription';
import styles from '../app-shell/app-shell.module.css';

const HIDDEN_PREFIXES = [
  '/login',
  '/signup',
  '/auth',
  '/offline',
  '/checkout',
  '/reader',
  '/player',
];

export function PushConsentBanner() {
  const pathname = usePathname() ?? '/';
  const shell = useTenantShell();
  const tenantKey = `omni-apex-push-consent-dismissed-v1:${shell.tenantId}`;
  const [support, setSupport] = useState<PushSupportState>('unsupported');
  const [subscribed, setSubscribed] = useState(false);
  const [dismissed, setDismissed] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const refresh = useCallback(async () => {
    if (typeof window === 'undefined') return;
    const nextSupport = getPushSupportState();
    setSupport(nextSupport);
    try {
      setDismissed(window.localStorage.getItem(tenantKey) === '1');
    } catch {
      setDismissed(false);
    }
    if (nextSupport === 'granted') {
      const status = await getPushSubscriptionStatus().catch(() => null);
      setSubscribed(Boolean(status?.subscribed));
    } else {
      setSubscribed(false);
    }
  }, [tenantKey]);

  useEffect(() => {
    void refresh();
    const onChange = () => void refresh();
    window.addEventListener('pwa-push-state-change', onChange);
    window.addEventListener('focus', onChange);
    return () => {
      window.removeEventListener('pwa-push-state-change', onChange);
      window.removeEventListener('focus', onChange);
    };
  }, [refresh]);

  function dismiss(): void {
    try {
      window.localStorage.setItem(tenantKey, '1');
    } catch {
      // storage unavailable; hide for this session
    }
    setDismissed(true);
  }

  async function enable(): Promise<void> {
    if (busy) return;
    setBusy(true);
    setError(null);
    try {
      // Explicit user gesture: only here may the browser permission prompt open.
      await subscribeToPwaPush({
        tenantId: shell.tenantId,
        persona: shell.persona,
        topics: PWA_PUSH_TOPICS_BY_PERSONA[shell.persona],
      });
      setSubscribed(true);
      setSupport(getPushSupportState());
    } catch (err) {
      setError(err instanceof Error ? err.message : 'ไม่สามารถเปิดการแจ้งเตือนได้');
      setSupport(getPushSupportState());
    } finally {
      setBusy(false);
    }
  }

  if (HIDDEN_PREFIXES.some((prefix) => pathname === prefix || pathname.startsWith(`${prefix}/`))) {
    return null;
  }
  if (support !== 'default' || subscribed || dismissed) return null;

  return (
    <section className={styles.pushBanner} aria-label="ความยินยอมการแจ้งเตือน">
      <span className={styles.pushBannerText}>
        <strong>เปิดการแจ้งเตือนเพื่อไม่พลาดเรื่องสำคัญ</strong>
        <span>
          รับแจ้งสถานะคำสั่งซื้อ สลิป และความปลอดภัยบัญชี — ตั้งค่าหมวดได้ในหน้าโปรไฟล์
          (ความปลอดภัยเปิดเสมอ)
        </span>
      </span>
      <span className={styles.pushBannerActions}>
        <button
          type="button"
          className={`pwa-btn pwa-btn-primary ${styles.compactBtn}`}
          onClick={() => void enable()}
          disabled={busy}
          aria-busy={busy}
        >
          {busy ? 'กำลังเปิด…' : 'เปิดการแจ้งเตือน'}
        </button>
        <button
          type="button"
          className={`pwa-btn pwa-btn-ghost ${styles.compactBtn}`}
          onClick={dismiss}
        >
          ไม่ใช่ตอนนี้
        </button>
      </span>
      {error ? (
        <p className={styles.pushBannerError} role="alert">
          {error}
        </p>
      ) : null}
    </section>
  );
}

export default PushConsentBanner;
