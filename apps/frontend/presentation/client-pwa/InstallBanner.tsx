'use client';

// SSOT Phase 168 — Slim Top Install Banner (40px, standalone-hidden, 7-day dismiss)
// Canonical: apps/frontend/presentation/client-pwa/InstallBanner.tsx

import React, { useState } from 'react';
import { useInstallPrompt } from '../../application/client-pwa/use-install-prompt';
import styles from './client-pwa.module.css';

export function InstallBanner() {
  const { canInstall, isIos, dismiss, promptInstall } = useInstallPrompt();
  const [showGuide, setShowGuide] = useState(false);

  if (!canInstall) return null;

  async function handleInstall() {
    const outcome = await promptInstall();
    if (outcome === 'unavailable' && isIos) setShowGuide(true);
  }

  return (
    <aside className={styles.installBanner} aria-label="ติดตั้งแอป" data-install-banner="slim-40px">
      <span>{showGuide ? 'แตะ Share → เพิ่มไปยังหน้าจอโฮม' : 'ติดตั้ง Omni-Apex เป็นแอป'}</span>
      <span style={{ display: 'flex', gap: 4 }}>
        <button type="button" className={styles.installBtn} onClick={() => void handleInstall()}>
          ติดตั้งแอป
        </button>
        <button type="button" className={styles.installDismiss} onClick={dismiss} aria-label="ปิด">
          ✕
        </button>
      </span>
    </aside>
  );
}

export default InstallBanner;
