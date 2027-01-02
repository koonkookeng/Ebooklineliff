'use client';

// SSOT Phase 170 §1 — Admin HQ route-segment provider composition
// Canonical: apps/frontend/presentation/admin-hq/AdminHqProviders.tsx
// Wraps every Admin HQ route (including the 6 routes hosted outside the
// hidden (admin) group) with TenantShellProvider + StateBoundary +
// StepUpAuthProvider and clears sensitive RAM on logout/tenant switch/hide.
import React from 'react';
import { TenantShellProvider } from '../../components/app-shell/TenantShellProvider';
import { AdminHqShell } from './AdminHqShell';
import { StepUpAuthProvider } from './StepUpAuthProvider';

export interface AdminHqProvidersProps {
  children: React.ReactNode;
  showBottomNav?: boolean;
  badges?: Partial<Record<string, number>>;
}

export function AdminHqProviders({
  children,
  showBottomNav = false,
  badges,
}: AdminHqProvidersProps) {
  return (
    <TenantShellProvider persona="ADMIN">
      <StepUpAuthProvider>
        <AdminHqShell showBottomNav={showBottomNav} badges={badges}>
          {children}
        </AdminHqShell>
      </StepUpAuthProvider>
    </TenantShellProvider>
  );
}

export default AdminHqProviders;
