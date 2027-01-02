// SSOT Phase 170 §1 — Admin HQ segment boundary for (liff)/sandbox
// Canonical: apps/frontend/app/(liff)/sandbox/layout.tsx
import React from 'react';
import { AdminHqProviders } from '../../../presentation/admin-hq/AdminHqProviders';

export const dynamic = 'force-dynamic';

export default function SandboxLayout({ children }: { children: React.ReactNode }) {
  return <AdminHqProviders>{children}</AdminHqProviders>;
}
