// SSOT Phase 166 §3.2/§6.2 (Task 2) — bottom navigation tabs (single source)
// Canonical: apps/frontend/components/navigation/nav-tabs.ts
// - Labels/hrefs/icons live here only; the bottom nav renders this contract.
// - Icons are inline SVG path data (no icon package in the LIFF bundle).
import type { NavTab } from '@repo/shared';

export const DEFAULT_LIFF_NAV_TABS: NavTab[] = [
  { id: 'home', label: 'หน้าแรก', href: '/storefront', icon: 'M3 11l9-8 9 8v9a2 2 0 0 1-2 2h-4v-7H9v7H5a2 2 0 0 1-2-2z', requiresAuth: false },
  { id: 'library', label: 'คลังของฉัน', href: '/library', icon: 'M4 3h12a2 2 0 0 1 2 2v16H6a2 2 0 0 1-2-2zM8 7h6M8 11h6', requiresAuth: true },
  { id: 'scan', label: 'สแกน/สร้าง', href: '/scan-login', icon: 'M3 7V5a2 2 0 0 1 2-2h2M17 3h2a2 2 0 0 1 2 2v2M21 17v2a2 2 0 0 1-2 2h-2M7 21H5a2 2 0 0 1-2-2v-2M3 12h18', requiresAuth: true },
  { id: 'news', label: 'ข่าวสาร', href: '/campaigns', icon: 'M4 5h16v14H4zM8 9h8M8 13h5', requiresAuth: false },
  { id: 'profile', label: 'โปรไฟล์', href: '/profile', icon: 'M12 12a4 4 0 1 0 0-8 4 4 0 0 0 0 8zM4 21a8 8 0 0 1 16 0', requiresAuth: true },
];
