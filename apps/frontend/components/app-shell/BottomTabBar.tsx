// SSOT Phase 167 D4/D10/D15 — Mobile 5-tab PWA bottom bar
// Canonical: apps/frontend/components/app-shell/BottomTabBar.tsx
// - Persona-specific 5-tab contracts from D10, safe-area inset bottom,
//   >=44px touch targets, aria-current, optional haptic (respects reduced motion).
// - Hidden in the LINE LIFF shell: Phase 166 `BottomTabNav` owns that shell.
'use client';

import React from 'react';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { PWA_PERSONA_LABEL, type PwaPersona } from '@repo/shared';
import { useCapability } from '../../platform/application/use-capability';
import styles from './app-shell.module.css';

type IconName =
  | 'home'
  | 'grid'
  | 'book'
  | 'cart'
  | 'user'
  | 'studio'
  | 'box'
  | 'upload'
  | 'orders'
  | 'finance'
  | 'hq'
  | 'slip'
  | 'kyc'
  | 'dlq'
  | 'audit';

interface BottomTab {
  href: string;
  label: string;
  icon: IconName;
  match?: 'exact' | 'prefix';
}

const ICON_PATHS: Record<IconName, string> = {
  home: 'M3 10.5 12 3l9 7.5M5 9.5V21h14V9.5',
  grid: 'M4 4h6v6H4zM14 4h6v6h-6zM4 14h6v6H4zM14 14h6v6h-6z',
  book: 'M4 5a2 2 0 0 1 2-2h13v18H6a2 2 0 0 1-2-2V5zM8 3v18',
  cart: 'M3 4h2l2.4 11.2a2 2 0 0 0 2 1.6h7.8a2 2 0 0 0 2-1.6L21 8H6M10 21a1 1 0 1 0 0-2 1 1 0 0 0 0 2zM18 21a1 1 0 1 0 0-2 1 1 0 0 0 0 2z',
  user: 'M12 12a4 4 0 1 0 0-8 4 4 0 0 0 0 8zM4 21a8 8 0 0 1 16 0',
  studio: 'M4 5h16v14H4zM10 9l4 3-4 3V9z',
  box: 'M3 7l9-4 9 4-9 4-9-4zM3 7v10l9 4 9-4V7M12 11v10',
  upload: 'M12 16V4M7 9l5-5 5 5M4 20h16',
  orders: 'M6 3h12l2 5H4l2-5zM5 8v12h14V8M9 12h6',
  finance: 'M12 2v20M17 6H9.5a3.5 3.5 0 0 0 0 7h5a3.5 3.5 0 0 1 0 7H6',
  hq: 'M4 20V8l8-5 8 5v12M9 20v-6h6v6',
  slip: 'M6 3h12v18l-3-2-3 2-3-2-3 2V3zM9 8h6M9 12h6',
  kyc: 'M12 12a4 4 0 1 0 0-8 4 4 0 0 0 0 8zM4 21a8 8 0 0 1 16 0',
  dlq: 'M4 4h16v12H4zM8 20h8M12 8v4M12 15h.01',
  audit: 'M8 3h8l4 4v14H8zM16 3v4h4M10 12h8M10 16h8',
};

const TABS_BY_PERSONA: Record<PwaPersona, readonly BottomTab[]> = {
  CLIENT: [
    { href: '/storefront', label: 'หน้าแรก', icon: 'home' },
    { href: '/catalog', label: 'หมวดหมู่', icon: 'grid' },
    { href: '/library', label: 'คลัง', icon: 'book' },
    { href: '/cart', label: 'ตะกร้า', icon: 'cart' },
    { href: '/profile', label: 'โปรไฟล์', icon: 'user' },
  ],
  CREATOR: [
    { href: '/merchant', label: 'สตูดิโอ', icon: 'studio' },
    { href: '/merchant/products', label: 'สินค้า/คอร์ส', icon: 'box' },
    { href: '/merchant/studio', label: 'อัปโหลด', icon: 'upload' },
    { href: '/merchant/orders', label: 'ออเดอร์', icon: 'orders' },
    { href: '/merchant/payouts', label: 'การเงิน', icon: 'finance' },
  ],
  ADMIN: [
    { href: '/admin', label: 'HQ', icon: 'hq' },
    { href: '/admin/finance/slip-review', label: 'สลิป/เคลียริ่ง', icon: 'slip' },
    { href: '/admin/kyc-queue', label: 'KYC', icon: 'kyc' },
    { href: '/dashboard/storage-management', label: 'R2/DLQ', icon: 'dlq' },
    { href: '/dashboard/audit-logs', label: 'Audit', icon: 'audit' },
  ],
};

function withTenant(href: string, tenant?: string): string {
  if (!tenant || tenant === 'default') return href;
  return `${href}?tenant=${encodeURIComponent(tenant)}`;
}

function activeHref(pathname: string, tabs: readonly BottomTab[]): string | null {
  const matches = tabs.filter((tab) => {
    if (pathname === tab.href) return true;
    if (tab.href === '/storefront' && pathname === '/') return true;
    return pathname.startsWith(`${tab.href}/`);
  });
  if (matches.length === 0) return null;
  matches.sort((a, b) => b.href.length - a.href.length);
  return matches[0].href;
}

export interface BottomTabBarProps {
  persona?: PwaPersona;
  tenant?: string;
  cartCount?: number;
  className?: string;
}

export function BottomTabBar({
  persona = 'CLIENT',
  tenant,
  cartCount = 0,
  className,
}: BottomTabBarProps) {
  const pathname = usePathname() ?? '/';
  const platform = useCapability('platform');
  if (platform === 'LINE_LIFF') return null;
  const tabs = TABS_BY_PERSONA[persona];
  const active = activeHref(pathname, tabs);

  function haptic(): void {
    try {
      if (typeof navigator === 'undefined' || typeof navigator.vibrate !== 'function') return;
      const reduced =
        typeof window !== 'undefined' &&
        typeof window.matchMedia === 'function' &&
        window.matchMedia('(prefers-reduced-motion: reduce)').matches;
      if (!reduced) navigator.vibrate(10);
    } catch {
      // haptics best-effort
    }
  }

  return (
    <nav
      className={`${styles.bottomTabBar} ${className ?? ''}`}
      aria-label={`เมนูหลักมือถือ ${PWA_PERSONA_LABEL[persona]}`}
      data-pwa-bottom-tab-bar={persona}
    >
      <ul className={styles.bottomTabList}>
        {tabs.map((tab) => {
          const isActive = active === tab.href;
          const badge = persona === 'CLIENT' && tab.href === '/cart' ? cartCount : 0;
          return (
            <li key={tab.href}>
              <Link
                href={withTenant(tab.href, tenant)}
                className={`${styles.bottomTabLink} ${isActive ? styles.bottomTabLinkActive : ''}`}
                aria-current={isActive ? 'page' : undefined}
                aria-label={badge > 0 ? `${tab.label} (${badge} รายการ)` : tab.label}
                onClick={haptic}
                data-pwa-tab={tab.href}
              >
                <svg
                  className={styles.bottomTabIcon}
                  viewBox="0 0 24 24"
                  fill="none"
                  stroke="currentColor"
                  strokeWidth="1.8"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  aria-hidden="true"
                >
                  <path d={ICON_PATHS[tab.icon]} />
                </svg>
                <span>{tab.label}</span>
                {badge > 0 ? (
                  <span className={styles.bottomTabBadge} aria-hidden="true">
                    {badge > 99 ? '99+' : badge}
                  </span>
                ) : null}
              </Link>
            </li>
          );
        })}
      </ul>
    </nav>
  );
}

export default BottomTabBar;
