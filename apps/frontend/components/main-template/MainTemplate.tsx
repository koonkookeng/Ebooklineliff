'use client';

// SSOT — Main template with persistent sidebar + topbar for all dashboard/merchant modules.
// Ensures the main navigation menu is always present, regardless of sub-page.

import React, { useEffect, useState } from 'react';
import { usePathname, useSearchParams } from 'next/navigation';
import { useEffect as useRefEffect } from 'react';

import s from './main-template.module.css';

import { MerchantSidebar } from '../dashboard/MerchantSidebar';
import { SovereignFrame } from '../dashboard/SovereignFrame';

type MainTemplateNavItem = {
  href: string;
  label: string;
  hint?: string;
  icon?: string;
};

type MainTemplateProps = {
  /** Children page content */
  children: React.ReactNode;
  /** Main sidebar navigation items */
  navItems?: MainTemplateNavItem[];
  /** Topbar left brand/text */
  title: string;
  /** Topbar subtitle (optional) */
  subtitle?: string;
  /** Topbar right actions */
  actions?: React.ReactNode;
  /** Current active nav item href (optional, auto-detected) */
  activeHref?: string;
  /** Page kicker label (e.g., "ผู้ขาย", "คอร์สเรียน") */
  kicker?: string;
  /** Page header title */
  pageTitle: string;
  /** Page header subtitle (optional) */
  pageSubtitle?: string;
};

/** Default main navigation across all modules */
const DEFAULT_NAV_ITEMS: MainTemplateNavItem[] = [
  { href: '/storefront', label: 'ร้านค้า', hint: 'ดูสินค้าและคอร์สทั้งหมด' },
  { href: '/dashboard', label: 'ดashboard', hint: 'ภาพรวมระบบ' },
  { href: '/creator', label: 'Creator', hint: 'จัดการคอนเทนต์และคอร์ส' },
  { href: '/merchant', label: 'โมดูลผู้ขาย', hint: 'จัดการร้านค้าและออเดอร์' },
  { href: '/admin', label: 'Admin', hint: 'การจัดการระบบ' },
];

export function MainTemplate({
  children,
  navItems = DEFAULT_NAV_ITEMS,
  title,
  subtitle,
  actions,
  activeHref,
  kicker,
  pageTitle,
  pageSubtitle,
}: MainTemplateProps) {
  const pathname = usePathname();
  const searchParams = useSearchParams();

  // Set active state based on pathname
  useEffect(() => {
    // Find and store active state - can be extended with localStorage persistence
    const activeItem = navItems.find((item) => {
      if (item.href === '/storefront') return pathname === '/storefront';
      if (item.href === '/dashboard') return pathname.startsWith('/dashboard');
      if (item.href === '/creator') return pathname.startsWith('/creator');
      if (item.href === '/merchant') return pathname.startsWith('/merchant');
      if (item.href === '/admin') return pathname.startsWith('/admin');
      return pathname === item.href;
    });
    // Could persist to localStorage here if needed
  }, [pathname, navItems]);

  return (
    <div className={s.mainShell}>
      {/* Sidebar */}
      <aside className={s.sidebar}>
        <div className={s.brand}>
          <div className={s.brandMark} aria-hidden="true">S</div>
          <div className={s.brandText}>
            <strong>Sovereign Apex</strong>
            <small>Multi-Tenant Platform</small>
          </div>
        </div>

        <nav className={s.nav} aria-label="เมนูหลัก">
          <p className={s.navTitle}>เมนูหลัก</p>
          {navItems.map((m) => {
            const isActive =
              activeHref
                ? pathname === activeHref || pathname.startsWith(activeHref + '/')
                : pathname === m.href || pathname.startsWith(m.href + '/');
            return (
              <a
                key={m.href}
                href={m.href}
                className={`${s.navLink} ${isActive ? s.navLinkActive : ''}`}
                aria-current={isActive ? 'page' : undefined}
                title={m.hint}
              >
                {m.icon ? (
                  <span className={s.navIcon} aria-hidden="true">
                    {m.icon}
                  </span>
                ) : null}
                <span>{m.label}</span>
              </a>
            );
          })}
        </nav>

        {/* View switcher (like DashboardShell) */}
        <div className={s.viewSwitch} aria-label="โหมดมุมมอง">
          {/* Could add view switching if needed */}
        </div>
      </aside>

      {/* Main content area */}
      <div className={s.content}>
        <SovereignFrame
          kicker={kicker || ''}
          title={title}
          subtitle={subtitle}
          actions={actions}
          // Provide a simple nav for the topbar if needed
          nav={navItems.map((m) => ({ href: m.href, label: m.label }))}
        >
          <div className={s.page}>
            <div className={s.pageHeader}>
              <div className={s.pageHeaderText}>
                {kicker && <span className={s.kicker}>{kicker}</span>}
                <h1 className={s.title}>{pageTitle}</h1>
                {pageSubtitle && <p className={s.subtitle}>{pageSubtitle}</p>}
              </div>
              {/* Topbar right actions */}
              {actions}
            </div>
            {children}
          </div>
        </SovereignFrame>
      </div>
    </div>
  );
}