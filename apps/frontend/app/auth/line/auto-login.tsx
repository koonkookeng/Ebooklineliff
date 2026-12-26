'use client';

import { useCallback, useEffect, useState } from 'react';
import { resolveRoleLanding } from '@repo/shared';
import styles from './line-auto-login.module.css';
import { safeDestination } from './destination';

type Phase = 'INIT' | 'AUTHENTICATING' | 'REDIRECTING' | 'ERROR';

const PHASE_COPY: Record<Phase, { title: string; detail: string }> = {
  INIT: { title: 'กำลังเชื่อมต่อ LINE', detail: 'เตรียมความพร้อมระบบยืนยันตัวตนอัตโนมัติ' },
  AUTHENTICATING: { title: 'กำลังเข้าสู่ระบบอัตโนมัติ', detail: 'ตรวจสอบตัวตนกับ LINE Platform' },
  REDIRECTING: { title: 'เข้าสู่ระบบสำเร็จ', detail: 'กำลังพาไปยังพื้นที่ทำงานของคุณ' },
  ERROR: { title: 'เข้าสู่ระบบอัตโนมัติไม่สำเร็จ', detail: 'กรุณาลองใหม่อีกครั้ง' },
};

export function AutoLoginClient({
  liffId,
  tenant,
  next,
}: {
  liffId: string;
  tenant: string;
  next: string;
}) {
  const requestedNext = next ? safeDestination(next) : null;
  const fallbackDestination = requestedNext ?? '/storefront';
  const [phase, setPhase] = useState<Phase>('INIT');
  const [error, setError] = useState<string | null>(null);
  const [attempt, setAttempt] = useState(0);

  const goWebLogin = useCallback(() => {
    // No forced persona: the OAuth callback routes CLIENT / CREATOR / ADMIN
    // to their own frontend based on the authenticated account's role.
    const params = new URLSearchParams({ provider: 'line', tenant, next: fallbackDestination });
    window.location.replace(`/api/auth/start?${params.toString()}`);
  }, [fallbackDestination, tenant]);

  const goLoginPage = useCallback(() => {
    const params = new URLSearchParams({ next: fallbackDestination, tenant });
    window.location.replace(`/login?${params.toString()}`);
  }, [fallbackDestination, tenant]);

  useEffect(() => {
    if (!liffId) {
      setPhase('ERROR');
      setError('ยังไม่ได้ตั้งค่า LIFF ID');
      return;
    }
    let cancelled = false;

    const run = async () => {
      setError(null);
      setPhase('INIT');
      let liff: (typeof import('@line/liff'))['default'];
      try {
        liff = (await import('@line/liff')).default;
        await liff.init({ liffId });
      } catch (initErr) {
        if (cancelled) return;
        // Opened in an external browser without a LIFF context: use the
        // regular LINE Login web flow for the client persona.
        setError(initErr instanceof Error ? initErr.message : 'LIFF init failed');
        setPhase('ERROR');
        return;
      }
      if (cancelled) return;

      try {
        if (!liff.isLoggedIn()) {
          const inClient = typeof liff.isInClient === 'function' && liff.isInClient();
          if (inClient) {
            // Silent login inside the LINE app; returns to this same URL.
            liff.login();
            return;
          }
          // External browser: continue with the standard LINE Login web flow.
          setPhase('AUTHENTICATING');
          goWebLogin();
          return;
        }

        setPhase('AUTHENTICATING');
        const idToken = liff.getIDToken();
        if (!idToken) {
          throw new Error('ไม่พบ LINE ID Token');
        }

        const res = await fetch('/api/v1/auth/liff/verify', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          credentials: 'same-origin',
          body: JSON.stringify({ idToken, tenantId: tenant }),
        });
        if (!res.ok) {
          const data = (await res.json().catch(() => null)) as { message?: string; error?: string } | null;
          throw new Error(data?.message ?? data?.error ?? `ยืนยันตัวตนไม่สำเร็จ (${res.status})`);
        }
        if (cancelled) return;
        const session = (await res.json().catch(() => null)) as
          | { user?: { role?: string | null } | null }
          | null;
        // Route by account role: CLIENT -> /storefront, CREATOR -> /merchant,
        // ADMIN -> /admin (explicit same-persona deep links are preserved).
        const destination = resolveRoleLanding(session?.user?.role, requestedNext);
        setPhase('REDIRECTING');
        const params = new URLSearchParams();
        if (tenant && tenant !== 'default' && !destination.includes('tenant=')) {
          params.set('tenant', tenant);
        }
        const target = params.size > 0
          ? `${destination}${destination.includes('?') ? '&' : '?'}${params.toString()}`
          : destination;
        window.location.replace(target);
      } catch (err) {
        if (cancelled) return;
        setError(err instanceof Error ? err.message : 'ไม่สามารถเข้าสู่ระบบอัตโนมัติได้');
        setPhase('ERROR');
      }
    };

    void run();
    return () => {
      cancelled = true;
    };
  }, [attempt, goWebLogin, liffId, requestedNext, tenant]);

  const copy = PHASE_COPY[phase];
  const retry = () => setAttempt((n) => n + 1);

  return (
    <section className={styles.card} aria-live="polite" aria-busy={phase === 'INIT' || phase === 'AUTHENTICATING' || phase === 'REDIRECTING'}>
      <div className={styles.brandRow}>
        <span className={styles.lineBadge} aria-hidden="true">LINE</span>
        <span className={styles.brandCrest} aria-hidden="true">
          <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
            <path d="M12 2l8 4v6c0 5-3.4 8.6-8 10-4.6-1.4-8-5-8-10V6z" />
            <path d="M8.5 12l2.4 2.4 4.6-5" />
          </svg>
        </span>
        <span className={styles.brandName}>kookoobook</span>
      </div>

      {phase === 'ERROR' ? (
        <div className={styles.errorMark} aria-hidden="true">!</div>
      ) : (
        <div className={styles.spinnerWrap} aria-hidden="true">
          <span className={styles.spinner} />
          <span className={styles.spinnerCore} />
        </div>
      )}

      <h1 className={styles.title}>{copy.title}</h1>
      <p className={styles.detail}>{error && phase === 'ERROR' ? error : copy.detail}</p>
      <p className={styles.secure}>Sovereign Apex · เชื่อมต่ออย่างปลอดภัยด้วย LINE LIFF</p>

      {phase === 'ERROR' ? (
        <div className={styles.actions}>
          <button type="button" className={styles.primaryBtn} onClick={retry}>
            ลองอีกครั้ง
          </button>
          <button type="button" className={styles.ghostBtn} onClick={goWebLogin}>
            เข้าสู่ระบบด้วย LINE (เว็บ)
          </button>
          <button type="button" className={styles.linkBtn} onClick={goLoginPage}>
            ไปหน้าเข้าสู่ระบบ
          </button>
        </div>
      ) : null}
    </section>
  );
}

export default AutoLoginClient;
