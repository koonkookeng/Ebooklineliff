// SSOT — Persona main-template layout for the (creator) route group.
// Canonical: apps/frontend/app/(creator)/layout.tsx
import React, { Suspense } from 'react';
import { PersonaMainTemplate } from '../../components/main-template/PersonaMainTemplates';

export default function CreatorGroupLayout({ children }: { children: React.ReactNode }) {
  return (
    <Suspense fallback={<>{children}</>}>
      <PersonaMainTemplate>{children}</PersonaMainTemplate>
    </Suspense>
  );
}
