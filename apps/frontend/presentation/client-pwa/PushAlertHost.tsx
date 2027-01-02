'use client';

// SSOT Phase 168 — Client Web Push in-app host (critical full-screen alert +
// high-priority slip banner + approved/flash/live toasts). Deep links come from
// the service worker payload; tapping navigates to the resolved client route.

import React, { useEffect, useState } from 'react';
import styles from './client-pwa.module.css';

interface PushDetail {
  topic?: string;
  tag?: string;
  url?: string;
  unreadCount?: number | null;
}

interface PushAlertState {
  kind: 'critical' | 'banner';
  topic: string;
  title: string;
  message: string;
  url: string;
}

function safeInternalUrl(value: unknown, fallback: string): string {
  return typeof value === 'string' && value.startsWith('/') ? value : fallback;
}

function mapPushDetail(detail: PushDetail): PushAlertState | null {
  const topic = typeof detail.topic === 'string' ? detail.topic : '';
  if (topic === 'security_alert') {
    return {
      kind: 'critical',
      topic,
      title: 'ตรวจพบการเข้าถึงบัญชีที่ผิดปกติ',
      message: 'มีอุปกรณ์หรือ IP แปลกปลอมพยายามเข้าถึงบัญชีของคุณ กรุณาตรวจสอบและยกเลิกเซสชันที่ไม่รู้จักทันที',
      url: safeInternalUrl(detail.url, '/security/unusual-activity'),
    };
  }
  if (
    topic === 'payment_slip' ||
    topic === 'slip_result' ||
    safeInternalUrl(detail.url, '').startsWith('/checkout/slip-upload')
  ) {
    return {
      kind: 'banner',
      topic: 'payment_slip',
      title: 'สลิปต้องดำเนินการเพิ่มเติม',
      message: 'สลิปชำระเงินไม่ผ่านหรือติดเงื่อนไข HR-06 กรุณาอัปโหลดสลิปใหม่พร้อมดูเหตุผลจากเซิร์ฟเวอร์',
      url: safeInternalUrl(detail.url, '/checkout/slip-upload'),
    };
  }
  if (topic === 'order_status') {
    return {
      kind: 'banner',
      topic,
      title: 'อัปเดตสถานะคำสั่งซื้อ',
      message: 'การชำระเงินได้รับการตรวจสอบแล้ว เปิดดูคลังหรือใบเสร็จเพื่อตรวจสอบสิทธิ์ของคุณ',
      url: safeInternalUrl(detail.url, '/library'),
    };
  }
  if (topic === 'flash_sale') {
    return {
      kind: 'banner',
      topic,
      title: 'Flash Sale เริ่มแล้ว',
      message: 'โปรโมชันรอบพิเศษเริ่มทำงานแล้ว เปิดดูข้อเสนอพร้อมเวลานับถอยหลังจากเซิร์ฟเวอร์',
      url: safeInternalUrl(detail.url, '/flash-sale'),
    };
  }
  if (topic === 'live_session' || topic === 'live_start') {
    return {
      kind: 'banner',
      topic,
      title: 'ไลฟ์กำลังจะเริ่ม',
      message: 'เซสชันสดกำลังเริ่มต้น ตรวจสอบสิทธิ์การเข้าชมก่อนเข้าร่วม',
      url: safeInternalUrl(detail.url, '/library'),
    };
  }
  return null;
}

export function PushAlertHost() {
  const [alert, setAlert] = useState<PushAlertState | null>(null);

  useEffect(() => {
    const onPush = (event: Event) => {
      const detail = (event as CustomEvent<PushDetail | null>).detail;
      if (!detail || typeof detail !== 'object') return;
      const next = mapPushDetail(detail);
      if (next) setAlert(next);
    };
    window.addEventListener('pwa-push-received', onPush);
    return () => window.removeEventListener('pwa-push-received', onPush);
  }, []);

  if (!alert) return null;

  if (alert.kind === 'critical') {
    return (
      <div
        className={styles.pushCriticalOverlay}
        role="alertdialog"
        aria-modal="true"
        aria-label={alert.title}
        data-push-alert="critical"
        data-push-topic={alert.topic}
      >
        <div className={styles.pushCriticalCard}>
          <p className={styles.eyebrow}>SECURITY ALERT</p>
          <h2 className={styles.pushCriticalTitle}>{alert.title}</h2>
          <p className={styles.pushCriticalText}>{alert.message}</p>
          <div className={styles.pushCriticalActions}>
            <a className={styles.actionBtn} href={alert.url}>
              ตรวจสอบอุปกรณ์และยกเลิกเซสชัน
            </a>
            <button
              type="button"
              className={`${styles.actionBtn} ${styles.actionBtnSecondary}`}
              onClick={() => setAlert(null)}
            >
              ปิด
            </button>
          </div>
        </div>
      </div>
    );
  }

  return (
    <aside
      className={styles.pushBanner}
      role="alert"
      data-push-alert="banner"
      data-push-topic={alert.topic}
    >
      <div>
        <strong>{alert.title}</strong>
        <p>{alert.message}</p>
      </div>
      <div className={styles.pushBannerActions}>
        <a className={styles.actionBtn} href={alert.url}>
          เปิดดู
        </a>
        <button
          type="button"
          className={`${styles.actionBtn} ${styles.actionBtnSecondary}`}
          onClick={() => setAlert(null)}
          aria-label="ปิดการแจ้งเตือน"
        >
          ✕
        </button>
      </div>
    </aside>
  );
}

export default PushAlertHost;
