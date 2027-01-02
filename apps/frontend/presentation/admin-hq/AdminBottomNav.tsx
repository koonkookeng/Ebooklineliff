'use client';

// SSOT Phase 170 §2.1 — Admin HQ 5-tab mobile bottom nav
// Canonical: apps/frontend/presentation/admin-hq/AdminBottomNav.tsx
// - Safe-area aware, >=48px touch targets, server-driven badge counts only,
//   Tabs: /admin · /finance/slip-review · /admin/kyc-queue · /dashboard/storage-management · /dashboard/audit-logs
//   haptic feedback (vibrate 10ms) respecting reduced motion.
import React from 'react';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { ADMIN_NAV_TABS } from '../../domain/admin-hq/admin-hq.types';
import styles from './admin-hq.module.css';

const ICONS: Record<string, string> = {
  hq: 'M4 20V8l8-5 8 5v12M9 20v-6h6v6',
  slip: 'M6 3h12v18l-3-2-3 2-3-2-3 2V3zM9 8h6M9 12h6',
  kyc: 'M12 12a4 4 0 1 0 0-8 4 4 0 0 0 0 8zM4 21a8 8 0 0 1 16 0',
  dlq: 'M4 4h16v12H4zM8 20h8M12 8v4M12 15h.01',
  audit: 'M8 3h8l4 4v14H8zM16 3v4h4M10 12h8M10 16h8',
};

function matches(pathname: string, href: string, prefixes: readonly string[]): boolean {
  if (pathname === href) return true;
  if (pathname.startsWith(`${href}/`)) return true;
  return prefixes.some((prefix) => pathname === prefix || pathname.startsWith(`${prefix}/`));
}

export interface AdminBottomNavProps {
  tenant?: string;
  /** Server-provided queue counts; never computed client-side. */
  badges?: Partial<Record<string, number>>;
  className?: string;
}

export function AdminBottomNav({ tenant, badges, className }: AdminBottomNavProps) {
  const pathname = usePathname() ?? '/admin';
  const query = tenant && tenant !== 'default' ? `?tenant=${encodeURIComponent(tenant)}` : '';

  function haptic(): void {
    try {
      if (typeof navigator === 'undefined' || typeof navigator.vibrate !== 'function') return;
      const reduced =
        typeof window !== 'undefined' &&
        typeof window.matchMedia === 'function' &&
        window.matchMedia('(prefers-reduced-motion: reduce)').matches;
      if (!reduced) navigator.vibrate(10);
    } catch {
      // best-effort haptics
    }
  }

  return (
    <nav
      className={`${styles.adminBottomNav} ${className ?? ''}`}
      aria-label="เมนูหลัก Admin HQ"
      data-admin-bottom-nav="true"
      data-min-touch-target="48"
    >
      <ul className={styles.adminBottomList}>
        {ADMIN_NAV_TABS.map((tab) => {
          const active = matches(pathname, tab.href, tab.matchPrefixes);
          const badge = badges?.[tab.href] ?? 0;
          return (
            <li key={tab.href} className={styles.adminBottomItem}>
              <Link
                href={`${tab.href}${query}`}
                className={`${styles.adminBottomLink} ${active ? styles.adminBottomLinkActive : ''}`}
                aria-current={active ? 'page' : undefined}
                onClick={haptic}
                data-admin-tab={tab.href}
              >
                <svg
                  className={styles.adminBottomIcon}
                  viewBox="0 0 24 24"
                  fill="none"
                  stroke="currentColor"
                  strokeWidth="1.8"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  aria-hidden="true"
                >
                  <path d={ICONS[tab.icon]} />
                </svg>
                <span>{tab.label}</span>
                {badge > 0 ? (
                  <span className={styles.adminBottomBadge} aria-label={`${badge} รายการ`}>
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

export default AdminBottomNav;
