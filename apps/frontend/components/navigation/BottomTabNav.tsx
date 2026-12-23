// SSOT Phase 166 §2.3/§6.2 (Task 2) — sticky bottom tab navigation (LIFF only)
// Canonical: apps/frontend/components/navigation/BottomTabNav.tsx
// - Renders the 5-tab contract from nav-tabs.ts; nothing is hardcoded here.
// - Only in the LINE shell (platform === LINE_LIFF): the Web shell uses the
//   sidebar/mega menu. Safe-area padding keeps it above the LINE dock.
'use client';

import React from 'react';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import type { NavTab } from '@repo/shared';
import { useCapability } from '../../platform/application/use-capability';
import { DEFAULT_LIFF_NAV_TABS } from './nav-tabs';
import styles from './navigation.module.css';

export function BottomTabNav({ tabs = DEFAULT_LIFF_NAV_TABS }: { tabs?: NavTab[] }) {
  const platform = useCapability('platform');
  const pathname = usePathname() ?? '/';
  if (platform !== 'LINE_LIFF') return null;

  return (
    <nav className={styles.bottomNav} aria-label="เมนูหลัก">
      <ul className={styles.bottomNavList}>
        {tabs.map((tab) => {
          const active =
            pathname === tab.href ||
            pathname.startsWith(`${tab.href}/`) ||
            (tab.id === 'home' && pathname === '/');
          return (
            <li key={tab.id}>
              <Link
                href={tab.href}
                className={styles.bottomNavItem}
                data-active={active}
                aria-current={active ? 'page' : undefined}
              >
                <svg viewBox="0 0 24 24" aria-hidden="true">
                  <path d={tab.icon} />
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

export default BottomTabNav;
