// SSOT screenshot/0_home/home.md — storefront chrome (top bar, sidebar, bottom nav, trust sheet).
// Canonical: apps/frontend/components/home/HomeChrome.tsx
'use client';

import { useEffect, type RefObject } from 'react';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import type { SearchCard } from '../../lib/product-search';
import type { StorefrontTrust } from '@repo/shared';
import { HomeIcon, type HomeIconName } from './HomeIcons';
import { HomeTrustPanel, type HomeUiState } from './HomeTrustPanel';
import { formatMoney, initialsFor, productTypeLabel } from './home-utils';
import styles from './home-storefront.module.css';

export interface HomeTopBarProps {
  query: string;
  onQueryChange: (value: string) => void;
  searchRef: RefObject<HTMLInputElement | null>;
  platform: string | null;
  locale: string;
  currency: string;
  country: string;
  cartCount: number;
  userName: string | null;
  twoFactorVerified: boolean;
  onOpenMenu: () => void;
  onOpenTrust: () => void;
  suggestions: SearchCard[];
  searchLoading: boolean;
  searchOpen: boolean;
  onSearchFocus: () => void;
  onSearchBlur: () => void;
}

export function HomeTopBar({
  query,
  onQueryChange,
  searchRef,
  platform,
  locale,
  currency,
  country,
  cartCount,
  userName,
  twoFactorVerified,
  onOpenMenu,
  onOpenTrust,
  suggestions,
  searchLoading,
  searchOpen,
  onSearchFocus,
  onSearchBlur,
}: HomeTopBarProps) {
  const localeShort = locale.split('-')[0]?.toUpperCase() || locale;
  return (
    <header className={styles.topbar}>
      <div className={styles.topLeft}>
        <button type="button" className={styles.menuButton} onClick={onOpenMenu} aria-label="เปิดเมนู">
          <HomeIcon name="menu" size={20} />
        </button>
        <Link href="/" className={styles.brand} aria-label="OMNI-APEX Storefront หน้าแรก">
          <span className={styles.brandMark} aria-hidden="true">
            <HomeIcon name="logo" size={21} />
          </span>
          <span className={styles.brandText}>
            <strong>OMNI-APEX</strong>
            <small>Storefront</small>
          </span>
        </Link>
        <span
          className={styles.contextPill}
          aria-label={`X-Locale ${locale} X-Currency ${currency} X-Country ${country}`}
          title="X-Locale / X-Currency / X-Country"
        >
          <HomeIcon name="globe" size={13} />
          <span>{localeShort}</span>
          <i aria-hidden="true" />
          <span>{currency}</span>
          <i aria-hidden="true" />
          <span>{country}</span>
        </span>
      </div>

      <div className={styles.searchWrap}>
        <label className={styles.srOnly} htmlFor="home-search">
          ค้นหา E-Book คอร์สเรียน หมวดหมู่ หรือผู้สอน
        </label>
        <span className={styles.searchIcon} aria-hidden="true">
          <HomeIcon name="search" size={16} />
        </span>
        <input
          id="home-search"
          ref={searchRef}
          className={styles.searchInput}
          type="search"
          value={query}
          onChange={(event) => onQueryChange(event.target.value)}
          onFocus={onSearchFocus}
          onBlur={onSearchBlur}
          placeholder="ค้นหา E-Book, คอร์สเรียน, ผู้สอน…"
          autoComplete="off"
          aria-label="ค้นหาสินค้าและคอร์สเรียน"
        />
        <kbd className={styles.kbd} aria-hidden="true">
          ⌘K
        </kbd>
        {searchOpen && query.trim().length > 0 ? (
          <div className={styles.searchDropdown} role="listbox" aria-label="ผลการค้นหาแบบทันที">
            {searchLoading ? (
              <p className={styles.searchState}>กำลังค้นหา…</p>
            ) : suggestions.length === 0 ? (
              <p className={styles.searchState}>ไม่พบสินค้าที่ตรงกัน</p>
            ) : (
              suggestions.map((item) => (
                <Link
                  key={item.id}
                  href={`/pdp/${item.slug}`}
                  className={styles.searchResult}
                  role="option"
                  aria-selected="false"
                >
                  <img src={item.coverImageUrl} alt="" className={styles.searchThumb} />
                  <span className={styles.searchResultText}>
                    <strong>{item.title}</strong>
                    <small>{productTypeLabel(item.productType)}</small>
                  </span>
                  <span className={styles.searchPrice}>
                    {formatMoney(item.discountPrice ?? item.price, currency, locale)}
                  </span>
                </Link>
              ))
            )}
          </div>
        ) : null}
      </div>

      <div className={styles.topRight}>
        <div className={styles.shellSwitch} role="group" aria-label="Shell Switcher">
          <a
            href="/"
            className={styles.shellOption}
            aria-current={platform === 'WEB' ? 'true' : undefined}
          >
            Web Portal
          </a>
          <a
            href="/storefront"
            className={styles.shellOption}
            aria-current={platform === 'LINE_LIFF' ? 'true' : undefined}
          >
            LINE Mini App
          </a>
        </div>

        <Link href="/notifications" className={styles.iconButton} aria-label="การแจ้งเตือน">
          <HomeIcon name="bell" size={18} />
          <span className={styles.notifyDot} aria-hidden="true" />
        </Link>

        <button
          type="button"
          className={styles.shieldButton}
          onClick={onOpenTrust}
          aria-label="เปิด Trust & Payment Security"
        >
          <HomeIcon name="shield" size={19} />
        </button>

        <Link
          href="/cart"
          className={styles.cartButton}
          aria-label={`ตะกร้าสินค้า ${cartCount} รายการ`}
        >
          <HomeIcon name="cart" size={19} />
          {cartCount > 0 ? (
            <span className={styles.cartBadge} aria-hidden="true">
              {cartCount > 99 ? '99+' : cartCount}
            </span>
          ) : null}
        </Link>

        <Link href="/profile" className={styles.userChip} aria-label="บัญชีผู้ใช้">
          <span className={styles.avatar} aria-hidden="true">
            {initialsFor(userName)}
          </span>
          <span className={styles.userMeta}>
            <strong>{userName ?? 'Guest'}</strong>
            <span className={styles.twoFaBadge} data-verified={twoFactorVerified ? 'true' : 'false'}>
              X-2FA-Verified
            </span>
          </span>
        </Link>
      </div>
    </header>
  );
}

interface NavItem {
  href: string;
  label: string;
  icon: HomeIconName;
}

export const HOME_SIDEBAR_GROUPS: Array<{ title: string; items: NavItem[] }> = [
  {
    title: 'Storefront',
    items: [
      { href: '/', label: 'หน้าแรก', icon: 'home' },
      { href: '/catalog?productTypes=EBOOK', label: 'E-Book ทั้งหมด', icon: 'ebook' },
      { href: '/catalog?productTypes=ELEARNING_COURSE', label: 'คอร์สออนไลน์', icon: 'course' },
      { href: '/catalog?productTypes=HYBRID_BUNDLE', label: 'ชุดสุดคุ้ม & ดีลพิเศษ', icon: 'bundle' },
      { href: '/catalog?sortBy=POPULARITY', label: 'สินค้าขายดี', icon: 'star' },
      { href: '/catalog?sortBy=NEWEST', label: 'มาใหม่', icon: 'spark' },
    ],
  },
  {
    title: 'My Knowledge',
    items: [
      { href: '/library', label: 'คลังหนังสือ & คอร์สของฉัน', icon: 'library' },
      { href: '/library?view=wishlist', label: 'Wishlist', icon: 'wishlist' },
      { href: '/orders', label: 'ประวัติคำสั่งซื้อ', icon: 'orders' },
      { href: '/verify/certificate/sample-certificate', label: 'ตรวจสอบใบรับรอง', icon: 'cert' },
    ],
  },
  {
    title: 'Resources & Help',
    items: [
      { href: '/dispute', label: 'ข้อพิพาท & ช่วยเหลือ', icon: 'support' },
      { href: '/support', label: 'Live Help desk', icon: 'live' },
    ],
  },
];

export interface HomeSidebarProps {
  open: boolean;
  onClose: () => void;
  tenantId: string;
}

export function HomeSidebar({ open, onClose, tenantId }: HomeSidebarProps) {
  const pathname = usePathname() ?? '/';
  return (
    <aside className={styles.sidebar} data-open={open ? 'true' : 'false'} aria-label="เมนูร้านค้า">
      <div className={styles.sidebarHead}>
        <Link href="/" className={styles.sidebarBrand}>
          <span className={styles.brandMark} aria-hidden="true">
            <HomeIcon name="logo" size={19} />
          </span>
          <span className={styles.brandText}>
            <strong>OMNI-APEX</strong>
            <small>Storefront</small>
          </span>
        </Link>
        <button type="button" className={styles.sidebarClose} onClick={onClose} aria-label="ปิดเมนู">
          <HomeIcon name="close" size={17} />
        </button>
      </div>

      <nav className={styles.sideNav} aria-label="หมวดร้านค้าและคลังความรู้">
        {HOME_SIDEBAR_GROUPS.map((group) => (
          <div key={group.title} className={styles.sideGroup}>
            <p className={styles.sideGroupTitle}>{group.title}</p>
            {group.items.map((item) => {
              const active = item.href === '/' ? pathname === '/' : pathname === item.href.split('?')[0];
              return (
                <Link
                  key={item.href}
                  href={item.href}
                  className={styles.sideItem}
                  data-active={active ? 'true' : undefined}
                  aria-current={active ? 'page' : undefined}
                  title={item.label}
                  onClick={onClose}
                >
                  <HomeIcon name={item.icon} size={17} />
                  <span className={styles.sideLabel}>{item.label}</span>
                </Link>
              );
            })}
          </div>
        ))}
      </nav>

      <div className={styles.sideFooter}>
        <span className={styles.tenantBadge}>
          <HomeIcon name="shield" size={14} />
          Tenant: {tenantId}
        </span>
        <small>Omni-Apex Commerce · Secure Storefront</small>
      </div>
    </aside>
  );
}

export interface HomeBottomNavProps {
  cartCount: number;
  onOpenTrust: () => void;
}

export function HomeBottomNav({ cartCount, onOpenTrust }: HomeBottomNavProps) {
  const pathname = usePathname() ?? '/';
  const tabs: Array<{ id: string; label: string; icon: HomeIconName; href?: string; action?: () => void }> = [
    { id: 'home', label: 'หน้าแรก', icon: 'home', href: '/' },
    { id: 'catalog', label: 'หมวดหมู่', icon: 'grid', href: '/catalog' },
    { id: 'library', label: 'คลังของฉัน', icon: 'library', href: '/library' },
    { id: 'cart', label: 'ตะกร้า', icon: 'cart', href: '/cart' },
    { id: 'profile', label: 'ฉัน/ตรวจสลิป', icon: 'profile', action: onOpenTrust },
  ];
  return (
    <nav className={styles.bottomNav} aria-label="แถบนำทางหลัก">
      {tabs.map((tab) => {
        const active = tab.href ? pathname === tab.href : false;
        const content = (
          <>
            <span className={styles.bottomIconWrap}>
              <HomeIcon name={tab.icon} size={20} />
              {tab.id === 'cart' && cartCount > 0 ? (
                <span className={styles.bottomBadge} aria-hidden="true">
                  {cartCount > 99 ? '99+' : cartCount}
                </span>
              ) : null}
            </span>
            <span>{tab.label}</span>
          </>
        );
        return tab.href ? (
          <Link
            key={tab.id}
            href={tab.href}
            className={styles.bottomItem}
            data-active={active ? 'true' : 'false'}
            aria-current={active ? 'page' : undefined}
          >
            {content}
          </Link>
        ) : (
          <button
            key={tab.id}
            type="button"
            className={styles.bottomItem}
            onClick={tab.action}
            aria-label={tab.label}
          >
            {content}
          </button>
        );
      })}
    </nav>
  );
}

export interface HomeTrustSheetProps {
  open: boolean;
  onClose: () => void;
  state: HomeUiState;
  trust: StorefrontTrust | null;
  error: string | null;
  onRetry: () => void;
}

export function HomeTrustSheet({ open, onClose, state, trust, error, onRetry }: HomeTrustSheetProps) {
  useEffect(() => {
    if (!open) return;
    const onKey = (event: KeyboardEvent) => {
      if (event.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [open, onClose]);

  if (!open) return null;
  return (
    <div className={styles.sheetLayer}>
      <button type="button" className={styles.scrim} aria-label="ปิดแผงความปลอดภัย" onClick={onClose} />
      <section
        className={styles.trustSheet}
        role="dialog"
        aria-modal="true"
        aria-label="Trust & Payment Security"
      >
        <HomeTrustPanel
          state={state}
          trust={trust}
          error={error}
          onRetry={onRetry}
          onClose={onClose}
          compact
        />
      </section>
    </div>
  );
}
