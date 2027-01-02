'use client';

// SSOT Phase 169 — Creator app shell presentation wrapper
// Canonical: apps/frontend/presentation/creator-shell/CreatorAppShell.tsx
// - Wraps creator workspace content with safe-area bottom nav, tenant scope
//   and the PWA 5-state boundary (LIFF_INIT/IDLE/LOADING/SUCCESS/ERROR).
import React from 'react';
import { StateBoundary } from '../../components/app-shell/StateBoundary';
import { useTenantShell } from '../../components/app-shell/TenantShellProvider';
import { CreatorBottomNav } from './CreatorBottomNav';
import styles from './creator-shell.module.css';

export interface CreatorAppShellProps {
  children: React.ReactNode;
  tenant?: string;
  showBottomNav?: boolean;
}

export function CreatorAppShell({ children, tenant, showBottomNav = true }: CreatorAppShellProps) {
  const shell = useTenantShell();
  const activeTenant = tenant ?? shell.tenantId;
  return (
    <div data-creator-app-shell="true" data-tenant-isolation={activeTenant}>
      <StateBoundary state={shell.viewState}>
        <main id="creator-main-content">{children}</main>
      </StateBoundary>
      <div className={styles.creatorContentSpacer} aria-hidden="true" />
      {showBottomNav ? <CreatorBottomNav tenant={activeTenant} /> : null}
    </div>
  );
}

export default CreatorAppShell;
