// SSOT Phase 170 §1 — Admin HQ segment boundary for (web)/hr-dashboard
// Canonical: apps/frontend/app/(web)/hr-dashboard/layout.tsx
import React from 'react';
import { AdminHqProviders } from '../../../presentation/admin-hq/AdminHqProviders';

export const dynamic = 'force-dynamic';

export default function HrDashboardLayout({ children }: { children: React.ReactNode }) {
  return <AdminHqProviders>{children}</AdminHqProviders>;
}
