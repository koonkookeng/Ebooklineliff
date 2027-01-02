// SSOT Phase 170 §1 — Admin HQ segment boundary for (web)/admin routes
// Canonical: apps/frontend/app/(web)/admin/layout.tsx
// Route: /admin/kyc.
import React from 'react';
import { AdminHqProviders } from '../../../presentation/admin-hq/AdminHqProviders';

export const dynamic = 'force-dynamic';

export default function WebAdminLayout({ children }: { children: React.ReactNode }) {
  return <AdminHqProviders>{children}</AdminHqProviders>;
}
