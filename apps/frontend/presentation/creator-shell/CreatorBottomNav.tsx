'use client';

// SSOT Phase 169 §1.1 — Creator 5-tab mobile bottom navigation
// Canonical: apps/frontend/presentation/creator-shell/CreatorBottomNav.tsx
// - Safe-area aware (>=56px + env(safe-area-inset-bottom)), touch target >=44px,
//   haptic (vibrate 10ms) on tab switch, active tab aria-current.
//   Tabs: /merchant · /merchant/products · /merchant/studio · /fulfillment · /seller/finance
import React from 'react';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { CREATOR_NAV_TABS } from '../../domain/creator/creator.types';
import styles from './creator-shell.module.css';

const ICON_PATHS: Record<string, string> = {
  studio: 'M4 5h16v14H4zM10 9l4 3-4 3V9z',
  box: 'M3 7l9-4 9 4-9 4-9-4zM3 7v10l9 4 9-4V7M12 11v10',
  upload: 'M12 16V4M7 9l5-5 5 5M4 20h16',
  orders: 'M6 3h12l2 5H4l2-5zM5 8v12h14V8M9 12h6',
  finance: 'M12 2v20M17 6H9.5a3.5 3.5 0 0 0 0 7h5a3.5 3.5 0 0 1 0 7H6',
};

function isActive(pathname: string, href: string, prefixes: readonly string[]): boolean {
  if (pathname === href) return true;
  if (pathname.startsWith(`${href}/`)) return true;
  return prefixes.some((prefix) => {
    if (prefix === '/merchant' && href !== '/merchant') return false;
    return pathname === prefix || pathname.startsWith(`${prefix}/`);
  });
}

export interface CreatorBottomNavProps {
  tenant?: string;
  className?: string;
}

export function CreatorBottomNav({ tenant, className }: CreatorBottomNavProps) {
  const pathname = usePathname() ?? '/merchant';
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
      // haptics best-effort
    }
  }

  return (
    <nav
      className={`${styles.creatorBottomNav} ${className ?? ''}`}
      aria-label="เมนูหลัก Creator Studio"
      data-creator-bottom-nav="true"
      data-safe-area-bottom="true"
    >
      <ul className={styles.creatorBottomList}>
        {CREATOR_NAV_TABS.map((tab) => {
          const active = isActive(pathname, tab.href, tab.matchPrefixes);
          return (
            <li key={tab.href}>
              <Link
                href={`${tab.href}${query}`}
                className={`${styles.creatorBottomLink} ${active ? styles.creatorBottomLinkActive : ''}`}
                aria-current={active ? 'page' : undefined}
                onClick={haptic}
                data-creator-tab={tab.href}
              >
                <svg
                  className={styles.creatorBottomIcon}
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
              </Link>
            </li>
          );
        })}
      </ul>
    </nav>
  );
}

export default CreatorBottomNav;
