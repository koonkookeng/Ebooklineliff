'use client';

// SSOT Phase 168 — Client App Shell (Adaptive 390px / 1024px / 1440px)
// Canonical: apps/frontend/presentation/client-pwa/ClientAppShell.tsx

import React from 'react';
import { InstallBanner } from './InstallBanner';
import { PushAlertHost } from './PushAlertHost';
import { BottomNavBar } from './BottomNavBar';
import { useTenantShell } from '../../components/app-shell/TenantShellProvider';
import styles from './client-pwa.module.css';

export interface ClientAppShellProps {
  children: React.ReactNode;
  tenantId?: string;
  serverCartCount?: number;
  hasNewUnlocked?: boolean;
  twoFaEnabled?: boolean;
  hideBottomNav?: boolean;
  className?: string;
}

export function ClientAppShell({
  children,
  tenantId,
  serverCartCount = 0,
  hasNewUnlocked = false,
  twoFaEnabled = false,
  hideBottomNav = false,
  className,
}: ClientAppShellProps) {
  const tenantShell = useTenantShell();
  const resolvedTenantId = tenantId ?? tenantShell.tenantId;
  return (
    <div
      className={`${styles.shell} ${className ?? ''}`}
      data-client-app-shell="true"
      data-breakpoints="390,1024,1440"
    >
      <InstallBanner />
      <PushAlertHost />
      <div className={styles.mainContent}>{children}</div>
      <BottomNavBar
        tenantId={resolvedTenantId}
        serverCartCount={serverCartCount}
        hasNewUnlocked={hasNewUnlocked}
        twoFaEnabled={twoFaEnabled}
        hidden={hideBottomNav}
      />
    </div>
  );
}

export default ClientAppShell;
