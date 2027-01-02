// SSOT Phase 170 §1 — hidden (admin) route-group layout contract
// Canonical: apps/frontend/app/(admin)/layout.tsx
// - Mounts TenantShellProvider + StateBoundary (5 states + traceId) +
//   StepUpAuthProvider, forces dynamic rendering and no-store finance/oversight
//   responses (route-segment contract).
// - Admin HQ shell (dark sidebar, tenant switcher, SLA/circuit pills, HQ KPI
//   strip on /admin) is provided here for every admin route.
// - Phase 171: /notifications is a shared authenticated route (all personas);
//   AdminGroupRouteShell swaps to the persona dispatcher for that route only.
import React, { Suspense } from 'react';
import { TenantShellProvider } from '../../components/app-shell/TenantShellProvider';
import { AdminGroupRouteShell } from '../../components/app-shell/AdminGroupRouteShell';
import { PersonaMainTemplate } from '../../components/main-template/PersonaMainTemplates';
import { AdminHqShell } from '../../presentation/admin-hq/AdminHqShell';
import { StepUpAuthProvider } from '../../presentation/admin-hq/StepUpAuthProvider';

export const dynamic = 'force-dynamic';

function AdminPersonaFrame({ children }: { children: React.ReactNode }) {
  return (
    <TenantShellProvider persona="ADMIN">
      <StepUpAuthProvider>
        <Suspense fallback={<>{children}</>}>
          <PersonaMainTemplate persona="ADMIN">
            <AdminHqShell showBottomNav={false}>{children}</AdminHqShell>
          </PersonaMainTemplate>
        </Suspense>
      </StepUpAuthProvider>
    </TenantShellProvider>
  );
}

export default function AdminGroupLayout({ children }: { children: React.ReactNode }) {
  return (
    <AdminGroupRouteShell adminFrame={<AdminPersonaFrame>{children}</AdminPersonaFrame>}>
      {children}
    </AdminGroupRouteShell>
  );
}
