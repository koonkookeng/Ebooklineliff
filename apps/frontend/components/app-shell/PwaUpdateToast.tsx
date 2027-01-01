// SSOT Phase 167 D4/D17 — Safe Service Worker update toast
// Canonical: apps/frontend/components/app-shell/PwaUpdateToast.tsx
// - Shows only when a newer SW is waiting (`updated`), never reloads until the
//   user explicitly taps "อัปเดตตอนนี้" so form state is preserved.
'use client';

import React, { useEffect, useState } from 'react';
import {
  applyServiceWorkerUpdate,
  getSwStatus,
  initServiceWorker,
  subscribeSwStatus,
  type SwStatus,
} from '../../lib/pwa/sw-register';
import styles from './app-shell.module.css';

export function PwaUpdateToast() {
  const [status, setStatus] = useState<SwStatus>(() => getSwStatus());
  const [visible, setVisible] = useState(false);
  const [applying, setApplying] = useState(false);
  const [message, setMessage] = useState<string | null>(null);

  useEffect(() => {
    void initServiceWorker();
    const unsubscribe = subscribeSwStatus(setStatus);
    return unsubscribe;
  }, []);

  useEffect(() => {
    if (status.updated) {
      setVisible(true);
      setMessage(null);
      setApplying(false);
    }
  }, [status.updated]);

  if (!visible) return null;

  function handleUpdate(): void {
    if (applying) return;
    setApplying(true);
    setMessage(null);
    const started = applyServiceWorkerUpdate();
    if (!started) {
      setApplying(false);
      setVisible(false);
    }
    // If the browser never swaps controllers, let the user retry later.
    window.setTimeout(() => {
      setApplying(false);
    }, 5000);
  }

  return (
    <div className={styles.updateToast} role="status" aria-live="polite">
      <span className={styles.updateToastText}>
        <strong>พบเวอร์ชันใหม่ — กดเพื่ออัปเดต</strong>
        {message ? <span role="alert"> {message}</span> : null}
      </span>
      <span className={styles.updateActions}>
        <button
          type="button"
          className={`pwa-btn pwa-btn-primary ${styles.compactBtn}`}
          onClick={handleUpdate}
          disabled={applying}
          aria-busy={applying}
        >
          {applying ? 'กำลังอัปเดต…' : 'อัปเดตตอนนี้'}
        </button>
        <button
          type="button"
          className={`pwa-btn pwa-btn-ghost ${styles.compactBtn}`}
          onClick={() => setVisible(false)}
        >
          ไว้ทีหลัง
        </button>
      </span>
    </div>
  );
}

export default PwaUpdateToast;
