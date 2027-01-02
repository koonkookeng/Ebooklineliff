'use client';

// SSOT Phase 168 — Client Mobile 5-Tab Bottom Navigation Bar
// Canonical: apps/frontend/presentation/client-pwa/BottomNavBar.tsx
// Labels: หน้าแรก /, หมวดหมู่ /catalog, คลังของฉัน /library, ตะกร้า /cart, โปรไฟล์ /profile

import React, { useEffect, useState } from 'react';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import styles from './client-pwa.module.css';

export interface BottomNavBarProps {
  tenantId?: string;
  serverCartCount?: number;
  hasNewUnlocked?: boolean;
  twoFaEnabled?: boolean;
  hidden?: boolean;
}

const TABS = [
  { href: '/', label: 'หน้าแรก', icon: 'M3 10.5 12 3l9 7.5M5 9.5V21h14V9.5' },
  { href: '/catalog', label: 'หมวดหมู่', icon: 'M4 4h6v6H4zM14 4h6v6h-6zM4 14h6v6H4zM14 14h6v6h-6z' },
  { href: '/library', label: 'คลังของฉัน', icon: 'M4 5a2 2 0 0 1 2-2h13v18H6a2 2 0 0 1-2-2V5zM8 3v18' },
  { href: '/cart', label: 'ตะกร้า', icon: 'M3 4h2l2.4 11.2a2 2 0 0 0 2 1.6h7.8a2 2 0 0 0 2-1.6L21 8H6M10 21a1 1 0 1 0 0-2 1 1 0 0 0 0 2zM18 21a1 1 0 1 0 0-2 1 1 0 0 0 0 2z' },
  { href: '/profile', label: 'โปรไฟล์', icon: 'M12 12a4 4 0 1 0 0-8 4 4 0 0 0 0 8zM4 21a8 8 0 0 1 16 0' },
] as const;

function withTenant(href: string, tenantId?: string): string {
  if (!tenantId || tenantId === 'default') return href;
  return `${href}?tenant=${encodeURIComponent(tenantId)}`;
}

export function BottomNavBar({
  tenantId,
  serverCartCount = 0,
  hasNewUnlocked = false,
  twoFaEnabled = false,
  hidden = false,
}: BottomNavBarProps) {
  const pathname = usePathname() ?? '/';
  const [readerFullscreen, setReaderFullscreen] = useState(false);

  useEffect(() => {
    if (typeof document === 'undefined') return;
    const check = () => {
      const isFull =
        document.fullscreenElement !== null ||
        document.body.dataset.readerFullscreen === 'true';
      setReaderFullscreen(isFull);
    };
    check();
    document.addEventListener('fullscreenchange', check);
    return () => document.removeEventListener('fullscreenchange', check);
  }, []);

  if (hidden || readerFullscreen) return null;

  function haptic() {
    try {
      if (typeof navigator !== 'undefined' && typeof navigator.vibrate === 'function') {
        navigator.vibrate(10);
      }
    } catch {
      // ignore
    }
  }

  return (
    <nav className={styles.bottomNav} aria-label="เมนูหลักมือถือ" data-bottom-nav-bar="client">
      {TABS.map((tab) => {
        const active =
          pathname === tab.href ||
          (tab.href !== '/' && pathname.startsWith(`${tab.href}/`));
        return (
          <Link
            key={tab.href}
            href={withTenant(tab.href, tenantId)}
            className={`${styles.bottomNavItem} ${active ? styles.bottomNavItemActive : ''}`}
            aria-current={active ? 'page' : undefined}
            onClick={(e) => {
              haptic();
              if (tab.href === '/' && pathname === '/') {
                e.preventDefault();
                window.scrollTo({ top: 0, behavior: 'smooth' });
              }
            }}
          >
            <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" aria-hidden="true">
              <path d={tab.icon} />
            </svg>
            <span>{tab.label}</span>
            {tab.href === '/cart' && serverCartCount > 0 ? (
              <span className={styles.badge} aria-label={`${serverCartCount} รายการ`}>
                {serverCartCount > 99 ? '99+' : serverCartCount}
              </span>
            ) : null}
            {tab.href === '/library' && hasNewUnlocked ? (
              <span className={styles.dot} aria-label="มีรายการปลดล็อกใหม่" />
            ) : null}
            {tab.href === '/profile' && twoFaEnabled ? (
              <span className={styles.twoFa} aria-label="เปิดใช้งาน 2FA">
                2FA
              </span>
            ) : null}
          </Link>
        );
      })}
    </nav>
  );
}

export default BottomNavBar;
