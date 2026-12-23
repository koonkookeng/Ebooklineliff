// SSOT Phase 007 §6.1 + screenshot/4_qrlogin + allpage.md หน้า 4/92.
// Canonical: apps/frontend/components/auth/qr-code-display.tsx
// - Presentational QR card: high-contrast QR tile, countdown ring, status pill,
//   PIN step-up block and the 6 display states (INIT/PENDING/SCANNED/
//   SUCCESS/EXPIRED/ERROR). Styled with the Sovereign CSS module (no Tailwind).
'use client';

import React from 'react';
import QRCode from 'react-qr-code';
import styles from './qr-login.module.css';

export type QrDisplayStatus = 'INIT' | 'PENDING' | 'SCANNED' | 'SUCCESS' | 'EXPIRED' | 'ERROR';

const STATUS_TEXT: Record<QrDisplayStatus, string> = {
  INIT: 'กำลังสร้าง QR…',
  PENDING: 'รอสแกนจากมือถือ (Waiting for scan…)',
  SCANNED: 'สแกนแล้ว — ยืนยันบนมือถือ',
  SUCCESS: 'เข้าสู่ระบบสำเร็จ',
  EXPIRED: 'QR หมดอายุ',
  ERROR: 'เชื่อมต่อไม่สำเร็จ',
};

const RING_RADIUS = 9;
const RING_CIRCUMFERENCE = 2 * Math.PI * RING_RADIUS;

function mmss(totalSeconds: number): string {
  const safe = Math.max(0, Math.floor(totalSeconds));
  return `${String(Math.floor(safe / 60)).padStart(2, '0')}:${String(safe % 60).padStart(2, '0')}`;
}

export function QrCodeDisplay({
  value,
  status,
  countdownSec,
  totalSec = 60,
  tenantName,
  pinDisplay,
  onRefresh,
}: {
  value: string | null;
  status: QrDisplayStatus;
  countdownSec: number;
  totalSec?: number;
  tenantName?: string;
  pinDisplay?: string | null;
  onRefresh: () => void;
}) {
  const showQr = (status === 'PENDING' || status === 'SCANNED') && !!value;
  const ratio = totalSec > 0 ? Math.max(0, Math.min(1, countdownSec / totalSec)) : 0;

  return (
    <div className={styles.card}>
      <header className={styles.cardHead}>
        <h2 className={styles.cardTitle}>สแกนเพื่อเข้าสู่ระบบ</h2>
        <p className={styles.cardSub}>
          เปิดแอป LINE เพื่อสแกน QR Code นี้{tenantName ? ` (${tenantName})` : ''}
        </p>
      </header>

      <div className={styles.qrStage}>
        {status === 'INIT' && <span className={styles.spinner} aria-label="กำลังสร้าง QR" />}

        {showQr && <QRCode value={value as string} aria-label="QR code for LINE login" />}

        {status === 'SCANNED' && (
          <div className={styles.qrOverlay}>
            <span className={styles.overlayCheck} aria-hidden="true">
              ✓
            </span>
            <p className={styles.overlayTitle}>สแกนสำเร็จแล้ว!</p>
            <p className={styles.overlayText}>กรุณากดยืนยันตัวตนบนสมาร์ทโฟน</p>
          </div>
        )}

        {(status === 'EXPIRED' || status === 'ERROR') && (
          <div className={styles.qrOverlay}>
            <p className={styles.overlayTitle}>
              {status === 'EXPIRED' ? 'QR Code หมดอายุ' : 'เกิดข้อผิดพลาดในการเชื่อมต่อ'}
            </p>
            <p className={styles.overlayText}>สร้าง QR ใหม่เพื่อดำเนินการต่อ</p>
            <button type="button" className={`${styles.primary} ${styles.overlayAction}`} onClick={onRefresh}>
              รีเฟรช QR Code
            </button>
          </div>
        )}

        {status === 'SUCCESS' && (
          <div className={styles.qrOverlay}>
            <span className={styles.overlayCheck} aria-hidden="true">
              ✓
            </span>
            <p className={styles.overlayTitle}>เข้าสู่ระบบสำเร็จ</p>
            <p className={styles.overlayText}>กำลังพาไปยัง Dashboard…</p>
          </div>
        )}
      </div>

      <div className={styles.countdownRow}>
        <span className={styles.countdownPill}>
          <svg className={styles.countdownRing} viewBox="0 0 24 24" aria-hidden="true">
            <circle className={styles.countdownTrack} cx="12" cy="12" r={RING_RADIUS} />
            <circle
              className={styles.countdownProgress}
              cx="12"
              cy="12"
              r={RING_RADIUS}
              strokeDasharray={RING_CIRCUMFERENCE}
              strokeDashoffset={RING_CIRCUMFERENCE * (1 - ratio)}
            />
          </svg>
          {mmss(countdownSec)}
        </span>
        <span className={styles.statusPill} role="status" aria-live="polite">
          <span className={styles.statusDot} data-status={status} aria-hidden="true" />
          {STATUS_TEXT[status]}
        </span>
      </div>

      {pinDisplay && (status === 'PENDING' || status === 'SCANNED') && (
        <div className={styles.pinBox}>
          <p className={styles.pinLabel}>กรอก PIN นี้บนสมาร์ทโฟนเพื่อยืนยัน</p>
          <p className={styles.pinCode} aria-label="one-time PIN">
            {pinDisplay}
          </p>
        </div>
      )}

      <button type="button" className={styles.refreshBtn} onClick={onRefresh}>
        รีเฟรช QR Code (Refresh QR)
      </button>
    </div>
  );
}

export default QrCodeDisplay;
