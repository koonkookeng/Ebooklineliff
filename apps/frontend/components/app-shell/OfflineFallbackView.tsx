// SSOT Phase 167 D4/D13 — /offline fallback UI
// Canonical: apps/frontend/components/app-shell/OfflineFallbackView.tsx
// - Lists pages reachable from Cache Storage (Catalog, Library Preview,
//   Downloaded Notes), exposes a revalidate-network button (D13) and shows a
//   copyable traceId for support.
'use client';

import React, { useEffect, useState } from 'react';
import Link from 'next/link';
import styles from './app-shell.module.css';
import { AdaptiveAppShell } from './AdaptiveAppShell';
import { BottomTabBar } from './BottomTabBar';
import { newPwaTraceId, useTenantShell } from './TenantShellProvider';

const CACHED_PAGES = [
  {
    href: '/catalog',
    title: 'แคตตาล็อกและหน้าร้าน',
    description: 'รายการสินค้าและคอร์สที่แคชไว้ล่าสุด',
  },
  {
    href: '/library',
    title: 'คลังและตัวอย่างหนังสือ',
    description: 'หนังสือและคอร์สที่คุณมีสิทธิ์อ่านแบบออฟไลน์',
  },
  {
    href: '/library?tab=notes',
    title: 'โน้ตที่ดาวน์โหลดไว้',
    description: 'โน้ตการเรียนที่บันทึกไว้บนอุปกรณ์',
  },
] as const;

function withTenant(href: string, tenant: string): string {
  if (!tenant || tenant === 'default') return href;
  const [path, query = ''] = href.split('?');
  const params = new URLSearchParams(query);
  params.set('tenant', tenant);
  return `${path}?${params.toString()}`;
}

export function OfflineFallbackView() {
  const shell = useTenantShell();
  const [online, setOnline] = useState(true);
  const [checking, setChecking] = useState(false);
  const [message, setMessage] = useState<string | null>(null);
  const [traceId, setTraceId] = useState<string | null>(null);
  const [copied, setCopied] = useState(false);

  useEffect(() => {
    setOnline(typeof navigator === 'undefined' ? true : navigator.onLine);
    const id = newPwaTraceId();
    setTraceId(id);
    shell.setTraceId(id);
    const on = () => {
      setOnline(true);
      setMessage(null);
    };
    const off = () => setOnline(false);
    window.addEventListener('online', on);
    window.addEventListener('offline', off);
    return () => {
      window.removeEventListener('online', on);
      window.removeEventListener('offline', off);
    };
    // trace id is per offline visit
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  async function retryConnection(): Promise<void> {
    if (checking) return;
    setChecking(true);
    setMessage(null);
    const navigatorOnline = typeof navigator === 'undefined' ? false : navigator.onLine;
    if (!navigatorOnline) {
      setChecking(false);
      setMessage('ยังไม่พบการเชื่อมต่อเครือข่าย กรุณาลองใหม่อีกครั้ง');
      return;
    }
    try {
      await fetch('/api/v1/network/ping', {
        method: 'GET',
        cache: 'no-store',
        credentials: 'same-origin',
      });
      window.location.reload();
      return;
    } catch {
      setChecking(false);
      setOnline(false);
      setMessage('ไม่สามารถเชื่อมต่อเซิร์ฟเวอร์ได้ กรุณาลองใหม่อีกครั้ง');
    }
  }

  async function copyTrace(): Promise<void> {
    if (!traceId) return;
    try {
      await navigator.clipboard.writeText(traceId);
      setCopied(true);
      setTimeout(() => setCopied(false), 1800);
    } catch {
      // manual copy fallback
    }
  }

  const header = (
    <header className={styles.offlineHeader}>
      <Link href={withTenant('/', shell.tenantId)} className={styles.offlineBrand}>
        <span className={styles.offlineBrandMark} aria-hidden="true">
          K
        </span>
        <span>Omni-Apex PWA</span>
      </Link>
      <span
        className={`${styles.offlineStatus} ${online ? styles.offlineStatusOnline : ''}`}
        role="status"
        aria-live="polite"
      >
        {online ? 'ออนไลน์' : 'ออฟไลน์'}
      </span>
    </header>
  );

  return (
    <AdaptiveAppShell
      persona={shell.persona}
      header={header}
      bottomBar={<BottomTabBar persona={shell.persona} tenant={shell.tenantId} />}
      contentClassName={styles.offlineContentSafe}
    >
      <div className={styles.offlineWrap}>
        <section className={styles.offlineHero} aria-labelledby="offline-title">
          <h1 id="offline-title">ไม่สามารถเชื่อมต่อเครือข่ายได้</h1>
          <p>
            คุณยังใช้งานหน้าที่แคชไว้ได้ระหว่างออฟไลน์ — ข้อมูลการเงินและ checkout จะไม่แสดงจากแคชเพื่อความปลอดภัย
          </p>
          <div className={styles.offlineActions}>
            <button
              type="button"
              className="pwa-btn pwa-btn-primary"
              onClick={() => void retryConnection()}
              disabled={checking}
              aria-busy={checking}
            >
              {checking ? 'กำลังตรวจสอบการเชื่อมต่อ…' : 'ลองเชื่อมต่อใหม่'}
            </button>
            <Link href={withTenant('/storefront', shell.tenantId)} className="pwa-btn pwa-btn-ghost">
              กลับหน้าร้าน
            </Link>
          </div>
          {message ? (
            <p className={styles.offlineMessage} role="alert">
              {message}
            </p>
          ) : null}
        </section>

        <section className={styles.offlineListCard} aria-labelledby="offline-cached-title">
          <h2 id="offline-cached-title">หน้าที่ยังเข้าถึงได้จากแคช</h2>
          <ul className={styles.offlineList}>
            {CACHED_PAGES.map((page) => (
              <li key={page.href}>
                <Link href={withTenant(page.href, shell.tenantId)}>
                  <span>
                    <strong>{page.title}</strong>
                    <small>{page.description}</small>
                  </span>
                  <span className={styles.offlineListChevron} aria-hidden="true">
                    →
                  </span>
                </Link>
              </li>
            ))}
          </ul>
        </section>

        {traceId ? (
          <p className={styles.traceRow}>
            <span>รหัสอ้างอิง (traceId):</span>
            <code className={styles.traceCode}>{traceId}</code>
            <button type="button" className="pwa-btn pwa-btn-ghost" onClick={() => void copyTrace()}>
              {copied ? 'คัดลอกแล้ว' : 'คัดลอก'}
            </button>
          </p>
        ) : null}
      </div>
    </AdaptiveAppShell>
  );
}

export default OfflineFallbackView;
