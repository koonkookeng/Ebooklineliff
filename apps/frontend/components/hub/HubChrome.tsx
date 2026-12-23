// SSOT screenshot/1_hub/hub.md § Shell chrome (Desktop top bar + sidebar,
// Tablet rail, Mobile sticky bottom bar). Canonical: components/hub/HubChrome.tsx
// - Presentation only: filtering/navigation state lives in HubWorkspace.
// - Icons are inline SVG paths (no icon package in the bundle).
'use client';

import type React from 'react';
import type { HubSection } from './hub-sections';
import styles from './hub.module.css';

const BRAND_ICON = 'M12 2l8 4v6c0 5-3.4 8.6-8 10-4.6-1.4-8-5-8-10V6z';

const NOTIFICATION_ICON = 'M6 8a6 6 0 1 1 12 0c0 5 2 6 2 6H4s2-1 2-6M10 20a2 2 0 0 0 4 0';

const MENU_ICON = 'M4 6h16M4 12h16M4 18h16';

const SEARCH_ICON = 'M11 4a7 7 0 1 0 0 14 7 7 0 0 0 0-14zM20 20l-4-4';

const HOME_ICON = 'M3 11l9-8 9 8v9a2 2 0 0 1-2 2h-4v-7H9v7H5a2 2 0 0 1-2-2z';

const LIBRARY_ICON = 'M4 4h6v16H4zM12 4h8v16h-8zM14 8h4M14 12h4';

const PROFILE_ICON = 'M12 12a4 4 0 1 0 0-8 4 4 0 0 0 0 8zM4 21a8 8 0 0 1 16 0';

function Icon({ path, size = 18 }: { path: string; size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={1.8} strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <path d={path} />
    </svg>
  );
}

export interface HubTopBarProps {
  query: string;
  onQueryChange: (value: string) => void;
  searchRef: React.RefObject<HTMLInputElement | null>;
  platform: string | null;
  liffUrl: string;
  onOpenMenu: () => void;
}

export function HubTopBar({ query, onQueryChange, searchRef, platform, liffUrl, onOpenMenu }: HubTopBarProps) {
  return (
    <header className={styles.topbar}>
      <button type="button" className={styles.menuButton} onClick={onOpenMenu} aria-label="เปิดเมนู">
        <Icon path={MENU_ICON} size={20} />
      </button>
      <div className={styles.brand}>
        <span className={styles.brandMark} aria-hidden="true">
          <Icon path={BRAND_ICON} size={20} />
        </span>
        <span className={styles.brandName}>Sovereign Apex</span>
        <span className={styles.brandRegion}>TH</span>
      </div>

      <div className={styles.searchWrap}>
        <label className={styles.srOnly} htmlFor="hub-search">
          ค้นหาเมนู คำสั่ง หรือหน้า
        </label>
        <span className={styles.searchIcon} aria-hidden="true">
          <Icon path={SEARCH_ICON} size={16} />
        </span>
        <input
          id="hub-search"
          ref={searchRef}
          className={styles.search}
          type="search"
          value={query}
          onChange={(event) => onQueryChange(event.target.value)}
          placeholder="ค้นหาเมนู คำสั่ง หรือหน้า…"
          autoComplete="off"
        />
        <kbd className={styles.kbd} aria-hidden="true">
          /
        </kbd>
      </div>

      <div className={styles.shellSwitch} role="group" aria-label="สลับ Shell">
        <a href="/" className={styles.shellOption} aria-current={platform === 'WEB' ? 'true' : undefined}>
          Web App
        </a>
        <a
          href={liffUrl}
          className={styles.shellOption}
          aria-current={platform === 'LINE_LIFF' ? 'true' : undefined}
        >
          LINE Mini App
        </a>
      </div>

      <a href="/notifications" className={styles.iconButton} aria-label="การแจ้งเตือน">
        <Icon path={NOTIFICATION_ICON} size={18} />
        <span className={styles.dot} aria-hidden="true" />
      </a>
    </header>
  );
}

export interface HubSidebarProps {
  sections: HubSection[];
  activeId: string;
  onSelect: (id: string) => void;
  open: boolean;
  onClose: () => void;
}

export function HubSidebar({ sections, activeId, onSelect, open, onClose }: HubSidebarProps) {
  return (
    <aside className={styles.sidebar} data-open={open ? 'true' : 'false'} aria-label="เมนูหลักของ Hub">
      <div className={styles.sidebarBrand}>
        <span className={styles.brandMark} aria-hidden="true">
          <Icon path={BRAND_ICON} size={20} />
        </span>
        <span className={styles.sidebarBrandText}>
          <strong>Sovereign Apex</strong>
          <small>Ecosystem Hub</small>
        </span>
        <button type="button" className={styles.sidebarClose} onClick={onClose} aria-label="ปิดเมนู">
          ✕
        </button>
      </div>

      <nav className={styles.sideNav} aria-label="หมวดของ Hub">
        <p className={styles.sideNavTitle}>ภาพรวม</p>
        <button
          type="button"
          className={styles.sideItem}
          data-active={activeId === 'all'}
          aria-pressed={activeId === 'all'}
          onClick={() => onSelect('all')}
        >
          <Icon path={HOME_ICON} />
          <span className={styles.sideLabel}>ภาพรวมทั้งหมด</span>
          <span className={styles.sideCount}>{sections.reduce((n, s) => n + s.links.length, 0)}</span>
        </button>
        {sections.map((section) => (
          <button
            key={section.id}
            type="button"
            className={styles.sideItem}
            data-active={activeId === section.id}
            aria-pressed={activeId === section.id}
            onClick={() => onSelect(section.id)}
          >
            <Icon path={section.icon} />
            <span className={styles.sideLabel} title={section.title}>
              {section.shortTitle}
            </span>
            <span className={styles.sideCount}>{section.links.length}</span>
          </button>
        ))}
      </nav>

      <div className={styles.sideFooter}>
        <a href="/support" className={styles.sideItem}>
          <Icon path={PROFILE_ICON} />
          <span className={styles.sideLabel}>ช่วยเหลือ / Feedback</span>
        </a>
        <a href="/dashboard/audit-logs" className={styles.sideItem}>
          <Icon path={LIBRARY_ICON} />
          <span className={styles.sideLabel}>Screen Feedback</span>
        </a>
      </div>
    </aside>
  );
}

export interface HubBottomNavProps {
  onSearch: () => void;
  onOpenMenu: () => void;
  activeId: string;
  onSelect: (id: string) => void;
}

export function HubBottomNav({ onSearch, onOpenMenu, activeId, onSelect }: HubBottomNavProps) {
  const items = [
    { id: 'home', label: 'หน้าแรก', icon: HOME_ICON, action: () => onSelect('all') },
    { id: 'search', label: 'ค้นหา', icon: SEARCH_ICON, action: onSearch },
    { id: 'menu', label: 'หมวด', icon: MENU_ICON, action: onOpenMenu },
    { id: 'library', label: 'คลัง', icon: LIBRARY_ICON, action: () => onSelect('learning') },
    { id: 'profile', label: 'โปรไฟล์', icon: PROFILE_ICON, action: () => onSelect('profile') },
  ];
  return (
    <nav className={styles.bottomNav} aria-label="เมนูลัด">
      {items.map((item) => (
        <button
          key={item.id}
          type="button"
          className={styles.bottomItem}
          data-active={item.id === 'home' ? activeId === 'all' : false}
          onClick={item.action}
        >
          <Icon path={item.icon} size={20} />
          <span>{item.label}</span>
        </button>
      ))}
    </nav>
  );
}
