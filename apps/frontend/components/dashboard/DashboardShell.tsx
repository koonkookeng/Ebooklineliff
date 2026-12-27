'use client';

// SSOT Phase 073 §6.1 — Merchant dashboard shell (5-state workspace)
// Canonical: apps/frontend/components/dashboard/DashboardShell.tsx
// - DASHBOARD_INIT: tenant skeleton; IDLE: workspace; LOADING: progress lock;
//   SUCCESS: toast; ERROR: banner + diagnostic + retry (spec §2.2).
// - Sovereign Apex visual (Deep Navy Slate / Emerald / Gold).
import React, { useState } from 'react';
import { MerchantSidebar } from './MerchantSidebar';
import { AccountMenu } from '../main-template/AccountMenu';
import type { DashboardStatus } from '../../lib/dashboard/dashboard-client';
import s from './dashboard.module.css';

export function DashboardShell({
  status,
  error,
  onRetry,
  storeName,
  logoUrl,
  children,
}: {
  status: DashboardStatus;
  error: string | null;
  onRetry: () => void;
  storeName: string;
  logoUrl?: string;
  children: React.ReactNode;
}) {
  if (status === 'DASHBOARD_INIT') {
    return (
      <div className={s.shell} aria-busy="true" aria-label="กำลังโหลดพื้นที่ทำงานร้านค้า">
        <aside className={s.sidebar}>
          <div className={s.brand}>
            <div className={s.brandMark} aria-hidden="true">…</div>
            <div className={s.brandText}>
              <strong>กำลังเตรียม workspace</strong>
              <small>Loading tenant studio</small>
            </div>
          </div>
          <div style={{ display: 'grid', gap: 10, padding: '8px 4px' }}>
            {[1, 2, 3, 4, 5].map((i) => (
              <div key={i} className={s.skeleton} style={{ height: 38 }} />
            ))}
          </div>
        </aside>
        <div className={s.main}>
          <div className={s.topbar}>
            <div>
              <div className={s.topbarTitle}>Merchant Command Center</div>
              <div className={s.topbarSub}>กำลังโหลดข้อมูลร้านค้าอย่างปลอดภัย…</div>
            </div>
            <div className={s.topbarRight}>
              <AccountMenu persona="CREATOR" />
            </div>
          </div>
          <div className={s.content}>
            <div className={s.skeleton} style={{ height: 120 }} />
            <div className={s.skeleton} style={{ height: 260 }} />
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className={s.shell}>
      <MerchantSidebar storeName={storeName} logoUrl={logoUrl} />
      <div className={s.main}>
        <header className={s.topbar}>
          <div className={s.topbarLeft}>
            <div>
              <div className={s.topbarTitle}>Merchant Command Center</div>
              <div className={s.topbarSub}>จัดการสินค้า ออเดอร์ fulfillment และรายได้ในธีม Sovereign Apex</div>
            </div>
          </div>
          <div className={s.topbarRight}>
            <span className={s.envPill}><span className={s.envDot} aria-hidden="true" />LIVE TENANT</span>
            <AccountMenu persona="CREATOR" />
          </div>
        </header>
        {status === 'LOADING' && <div className={s.progressBar} aria-busy="true" aria-label="กำลังโหลดข้อมูล" />}
        {status === 'ERROR' && error && (
          <div role="alert" className={s.bannerError} style={{ margin: '16px 24px 0' }}>
            <span>{error}</span>
            <button type="button" className={s.bannerRetry} onClick={onRetry}>
              ลองใหม่
            </button>
          </div>
        )}
        <main className={s.content}>{children}</main>
      </div>
    </div>
  );
}

/** SUCCESS toast helper for workspace pages (no toast lib — zero-dep). */
export function useDashboardToast(): [(msg: string) => void, React.ReactNode] {
  const [msg, setMsg] = useState<string | null>(null);
  const show = (m: string) => {
    setMsg(m);
    setTimeout(() => setMsg((cur) => (cur === m ? null : cur)), 4000);
  };
  return [show, msg ? <div className={s.toast} role="status">{msg}</div> : null];
}
