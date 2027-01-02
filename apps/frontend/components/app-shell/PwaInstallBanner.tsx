// SSOT Phase 167 D4/D10 — Slim PWA install prompt (hidden in standalone)
// Canonical: apps/frontend/components/app-shell/PwaInstallBanner.tsx
// - Captures `beforeinstallprompt` without prompting automatically.
// - Android/Desktop: explicit "ติดตั้งแอป" button calls deferredPrompt.prompt().
// - iOS Safari: shows the Share → Add to Home Screen guide sheet.
// - Dismissal is remembered for 7 days (localStorage, non-sensitive).
'use client';

import React, { useEffect, useState } from 'react';
import { usePathname } from 'next/navigation';
import styles from './app-shell.module.css';

interface BeforeInstallPromptEvent extends Event {
  prompt: () => Promise<void>;
  userChoice: Promise<{ outcome: 'accepted' | 'dismissed'; platform: string }>;
}

const DISMISS_KEY = 'omni-apex-pwa-install-dismissed-v1';
const DISMISS_MS = 7 * 24 * 60 * 60 * 1000;
const HIDDEN_PREFIXES = [
  '/login',
  '/signup',
  '/auth',
  '/offline',
  '/checkout',
  '/reader',
  '/player',
];

function isStandaloneMode(): boolean {
  if (typeof window === 'undefined') return false;
  try {
    if (window.matchMedia('(display-mode: standalone)').matches) return true;
    return (window.navigator as Navigator & { standalone?: boolean }).standalone === true;
  } catch {
    return false;
  }
}

function isIosDevice(): boolean {
  if (typeof navigator === 'undefined') return false;
  const ua = navigator.userAgent || '';
  const platform = (navigator as Navigator & { platform?: string }).platform || '';
  return /iPad|iPhone|iPod/.test(ua) || (platform === 'MacIntel' && navigator.maxTouchPoints > 1);
}

function wasDismissedRecently(): boolean {
  try {
    const raw = window.localStorage.getItem(DISMISS_KEY);
    if (!raw) return false;
    const ts = Number(raw);
    return Number.isFinite(ts) && Date.now() - ts < DISMISS_MS;
  } catch {
    return false;
  }
}

export function PwaInstallBanner() {
  const pathname = usePathname() ?? '/';
  const [deferred, setDeferred] = useState<BeforeInstallPromptEvent | null>(null);
  const [standalone, setStandalone] = useState(false);
  const [dismissed, setDismissed] = useState(false);
  const [ios, setIos] = useState(false);
  const [showGuide, setShowGuide] = useState(false);
  const [prompting, setPrompting] = useState(false);

  useEffect(() => {
    setStandalone(isStandaloneMode());
    setIos(isIosDevice());
    setDismissed(wasDismissedRecently());

    function onBeforeInstallPrompt(event: Event): void {
      event.preventDefault();
      setDeferred(event as BeforeInstallPromptEvent);
    }
    function onInstalled(): void {
      setStandalone(true);
      setDeferred(null);
      setShowGuide(false);
    }
    function onDisplayModeChange(): void {
      setStandalone(isStandaloneMode());
    }
    window.addEventListener('beforeinstallprompt', onBeforeInstallPrompt);
    window.addEventListener('appinstalled', onInstalled);
    let mql: MediaQueryList | null = null;
    try {
      mql = window.matchMedia('(display-mode: standalone)');
      mql.addEventListener?.('change', onDisplayModeChange);
    } catch {
      mql = null;
    }
    return () => {
      window.removeEventListener('beforeinstallprompt', onBeforeInstallPrompt);
      window.removeEventListener('appinstalled', onInstalled);
      mql?.removeEventListener?.('change', onDisplayModeChange);
    };
  }, []);

  function dismiss(): void {
    try {
      window.localStorage.setItem(DISMISS_KEY, String(Date.now()));
    } catch {
      // storage unavailable; hide for this session only
    }
    setDismissed(true);
  }

  async function handleInstall(): Promise<void> {
    if (!deferred) {
      setShowGuide(true);
      return;
    }
    setPrompting(true);
    try {
      await deferred.prompt();
      const choice = await deferred.userChoice;
      if (choice.outcome === 'accepted') {
        setDeferred(null);
        setShowGuide(false);
      }
    } catch {
      // prompt can only be invoked once / may be blocked
    } finally {
      setPrompting(false);
    }
  }

  if (standalone || dismissed) return null;
  if (HIDDEN_PREFIXES.some((prefix) => pathname === prefix || pathname.startsWith(`${prefix}/`))) {
    return null;
  }
  // Only show when Chrome/Edge supplied a prompt, or on iOS where a guide applies.
  if (!deferred && !ios) return null;

  return (
    <aside className={styles.installBanner} role="region" aria-label="ติดตั้งแอป" data-install-banner="global">
      <span className={styles.installText}>
        <strong>ติดตั้ง Omni-Apex เป็นแอป</strong>
        <span>เปิดเร็วขึ้น ใช้งานออฟไลน์ได้ และแจ้งเตือนสถานะสำคัญ</span>
      </span>
      <span className={styles.installActions}>
        <button
          type="button"
          className={`pwa-btn pwa-btn-primary ${styles.compactBtn}`}
          onClick={() => void handleInstall()}
          disabled={prompting}
          aria-busy={prompting}
        >
          {prompting ? 'กำลังเปิด…' : 'ติดตั้งแอป'}
        </button>
        <button
          type="button"
          className={`pwa-btn pwa-btn-ghost ${styles.compactBtn}`}
          onClick={dismiss}
          aria-label="ปิดแบนเนอร์ติดตั้งแอป"
        >
          ปิด
        </button>
      </span>
      {showGuide ? (
        <div className={styles.installGuide} role="status">
          {ios
            ? 'บน Safari: แตะปุ่ม Share (ไอคอนแชร์) แล้วเลือก “เพิ่มไปยังหน้าจอโฮม”'
            : 'เปิดเมนูเบราว์เซอร์ แล้วเลือกรายการ “ติดตั้งแอป” หรือ “เพิ่มไปยังหน้าจอโฮม”'}
        </div>
      ) : null}
    </aside>
  );
}

export default PwaInstallBanner;
