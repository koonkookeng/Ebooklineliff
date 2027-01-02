// SSOT Phase 167 D6/D13/D15 — 5-state view boundary + offline overlay
// Canonical: apps/frontend/components/app-shell/StateBoundary.tsx
// - Renders LIFF_INIT | IDLE | LOADING | SUCCESS | ERROR with a11y roles.
// - ERROR always exposes the traceId (copyable) + Retry action (D13).
// - Optionally surfaces OFFLINE_READY / SYNCING from the tenant shell.
'use client';

import React, { useState } from 'react';
import type { AppViewState, NetworkSyncState } from '@repo/shared';
import { useTenantShell } from './TenantShellProvider';
import styles from './app-shell.module.css';

export interface StateBoundaryProps {
  state: AppViewState;
  children?: React.ReactNode;
  onRetry?: () => void;
  errorMessage?: string;
  traceId?: string | null;
  idleContent?: React.ReactNode;
  loadingLabel?: string;
  initLabel?: string;
  showNetworkStatus?: boolean;
  className?: string;
}

const NETWORK_LABELS: Record<NetworkSyncState, string> = {
  ONLINE: '',
  OFFLINE_READY: 'OFFLINE_READY — กำลังอ่านจากแคชออฟไลน์',
  SYNCING: 'SYNCING — กำลังซิงก์ข้อมูลกลับเซิร์ฟเวอร์',
};

function NetworkBadge({ state }: { state: NetworkSyncState }) {
  if (state === 'ONLINE') return null;
  return (
    <p
      className={`${styles.networkBadge} ${state === 'SYNCING' ? styles.networkBadgeSyncing : ''}`}
      role="status"
      aria-live="polite"
      data-pwa-network-state={state}
    >
      {NETWORK_LABELS[state]}
    </p>
  );
}

export function StateBoundary({
  state,
  children,
  onRetry,
  errorMessage,
  traceId: traceIdProp,
  idleContent,
  loadingLabel = 'กำลังโหลดข้อมูล…',
  initLabel = 'กำลังตรวจสอบโหมดการทำงาน (LINE / PWA)…',
  showNetworkStatus = true,
  className,
}: StateBoundaryProps) {
  const shell = useTenantShell();
  const [copied, setCopied] = useState(false);
  const traceId = traceIdProp ?? shell.traceId;
  const network = showNetworkStatus ? <NetworkBadge state={shell.syncState} /> : null;

  if (state === 'SUCCESS') {
    return (
      <div className={className} data-pwa-view-state="SUCCESS">
        {network}
        {children}
      </div>
    );
  }

  if (state === 'LIFF_INIT') {
    return (
      <div
        className={`${styles.stateBox} ${className ?? ''}`}
        role="status"
        aria-busy="true"
        aria-live="polite"
        data-pwa-view-state="LIFF_INIT"
      >
        <span className={styles.spinner} aria-hidden="true" />
        <p className={styles.stateTitle}>{initLabel}</p>
        {network}
      </div>
    );
  }

  if (state === 'LOADING') {
    return (
      <div
        className={`${styles.stateBox} ${className ?? ''}`}
        role="status"
        aria-busy="true"
        aria-live="polite"
        data-pwa-view-state="LOADING"
      >
        <p className={styles.stateTitle}>{loadingLabel}</p>
        <div className={styles.skeletonStack} aria-hidden="true">
          <span className={styles.skeletonLine} />
          <span className={`${styles.skeletonLine} ${styles.skeletonLineShort}`} />
          <span className={styles.skeletonLine} />
        </div>
        {network}
      </div>
    );
  }

  if (state === 'ERROR') {
    async function copyTrace(): Promise<void> {
      if (!traceId) return;
      try {
        await navigator.clipboard.writeText(traceId);
        setCopied(true);
        setTimeout(() => setCopied(false), 1800);
      } catch {
        // clipboard unavailable — traceId remains visible for manual copy
      }
    }
    return (
      <div
        className={`${styles.stateBox} ${className ?? ''}`}
        role="alert"
        data-pwa-view-state="ERROR"
      >
        <div className={styles.errorBox}>
          <p className={styles.stateTitle}>เกิดข้อผิดพลาด</p>
          <p className={styles.stateDesc}>{errorMessage ?? 'ไม่สามารถโหลดข้อมูลได้ กรุณาลองใหม่อีกครั้ง'}</p>
          {traceId ? (
            <p className={styles.traceRow}>
              <span>รหัสอ้างอิง (traceId):</span>
              <code className={styles.traceCode} data-pwa-trace-id>
                {traceId}
              </code>
              <button type="button" className="pwa-btn pwa-btn-ghost" onClick={() => void copyTrace()}>
                {copied ? 'คัดลอกแล้ว' : 'คัดลอก'}
              </button>
            </p>
          ) : null}
          <button
            type="button"
            className="pwa-btn pwa-btn-primary"
            onClick={() => {
              shell.setTraceId(null);
              if (onRetry) onRetry();
              else shell.setViewState('IDLE');
            }}
          >
            ลองอีกครั้ง
          </button>
        </div>
        {network}
      </div>
    );
  }

  // IDLE — when a custom idle surface is supplied (Admin HQ shell), render it
  // full-bleed instead of the centered empty-state box.
  if (idleContent !== undefined) {
    return (
      <div className={className} data-pwa-view-state="IDLE">
        {idleContent}
        {network}
      </div>
    );
  }
  return (
    <div
      className={`${styles.stateBox} ${className ?? ''}`}
      data-pwa-view-state="IDLE"
    >
      <p className={styles.stateDesc}>พร้อมใช้งาน — เลือกรายการที่ต้องการเพื่อเริ่มต้น</p>
      {network}
    </div>
  );
}

export default StateBoundary;
