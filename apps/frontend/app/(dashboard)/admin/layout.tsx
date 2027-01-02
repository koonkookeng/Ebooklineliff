// SSOT Phase 170 §1 — Admin HQ segment boundary for (dashboard)/admin routes
// Canonical: apps/frontend/app/(dashboard)/admin/layout.tsx
// Routes: /admin/finance/clearing, /admin/reconciliation, /admin/analytics.
import React from 'react';
import { AdminHqProviders } from '../../../presentation/admin-hq/AdminHqProviders';

export const dynamic = 'force-dynamic';

export default function DashboardAdminLayout({ children }: { children: React.ReactNode }) {
  return <AdminHqProviders>{children}</AdminHqProviders>;
}
