'use client';

// SSOT Phase 170 — Admin HQ shell wrapper (5 states + sensitive memory purge)
// Canonical: apps/frontend/presentation/admin-hq/AdminHqShell.tsx
// - Mounts StateBoundary with tenant shell view state, clears sensitive RAM
//   on visibility hidden / logout / tenant switch, and never persists finance,
//   KYC, slip or PDPA unmask data to CacheStorage/IndexedDB.
import React, { useEffect } from 'react';
import { StateBoundary } from '../../components/app-shell/StateBoundary';
import { useTenantShell } from '../../components/app-shell/TenantShellProvider';
import { clearSensitiveMemory } from '../../infrastructure/admin-hq/admin-api-client';
import { AdminBottomNav } from './AdminBottomNav';
import styles from './admin-hq.module.css';

export interface AdminHqShellProps {
  children: React.ReactNode;
  tenant?: string;
  badges?: Partial<Record<string, number>>;
  showBottomNav?: boolean;
}

export function AdminHqShell({ children, tenant, badges, showBottomNav = true }: AdminHqShellProps) {
  const shell = useTenantShell();
  const activeTenant = tenant ?? shell.tenantId;

  useEffect(() => {
    function onVisibility() {
      if (typeof document !== 'undefined' && document.visibilityState === 'hidden') {
        clearSensitiveMemory('visibility-hidden');
      }
    }
    function onLogout() {
      clearSensitiveMemory('logout');
    }
    function onTenantSwitch() {
      clearSensitiveMemory('tenant-switch');
    }
    document.addEventListener('visibilitychange', onVisibility);
    window.addEventListener('omni-apex-logout', onLogout);
    window.addEventListener('pwa-tenant-switch', onTenantSwitch);
    return () => {
      document.removeEventListener('visibilitychange', onVisibility);
      window.removeEventListener('omni-apex-logout', onLogout);
      window.removeEventListener('pwa-tenant-switch', onTenantSwitch);
    };
  }, []);

  const content = <div id="admin-main-content">{children}</div>;

  return (
    <div data-admin-hq-shell="true" data-tenant-isolation={activeTenant}>
      <StateBoundary
        state={shell.viewState}
        idleContent={content}
        onRetry={() => shell.setViewState('IDLE')}
        errorMessage="ไม่สามารถแสดง Admin HQ ได้ กรุณาลองใหม่อีกครั้ง"
      >
        {content}
      </StateBoundary>
      {showBottomNav ? (
        <>
          <div className={styles.adminContentSpacer} aria-hidden="true" />
          <AdminBottomNav tenant={activeTenant} badges={badges} />
        </>
      ) : null}
    </div>
  );
}

export default AdminHqShell;
