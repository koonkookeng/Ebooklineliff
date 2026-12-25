// SSOT — Persona main-template layout for the (admin) route group.
// Canonical: apps/frontend/app/(admin)/layout.tsx
// Admin HQ shell (dark sidebar, tenant switcher, SLA/circuit pills, HQ KPI
// strip on /admin) is provided here for every admin route.
import React, { Suspense } from 'react';
import { PersonaMainTemplate } from '../../components/main-template/PersonaMainTemplates';

export default function AdminGroupLayout({ children }: { children: React.ReactNode }) {
  return (
    <Suspense fallback={<>{children}</>}>
      <PersonaMainTemplate>{children}</PersonaMainTemplate>
    </Suspense>
  );
}
