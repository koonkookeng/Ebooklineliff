// SSOT — Persona main-template layout for the (dashboard) route group.
// Canonical: apps/frontend/app/(dashboard)/layout.tsx
// Shell (Creator/Admin) is selected by URL via PersonaMainTemplate; the
// group segment is hidden in URLs. /merchant/* keeps DashboardShell.
import React, { Suspense } from 'react';
import { PersonaMainTemplate } from '../../components/main-template/PersonaMainTemplates';

export default function DashboardGroupLayout({ children }: { children: React.ReactNode }) {
  return (
    <Suspense fallback={<>{children}</>}>
      <PersonaMainTemplate>{children}</PersonaMainTemplate>
    </Suspense>
  );
}
