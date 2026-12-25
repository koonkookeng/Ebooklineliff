// SSOT — Persona main-template layout for the (studio) route group.
// Canonical: apps/frontend/app/(studio)/layout.tsx
// Builder/canvas routes are immersive and render bare inside the template.
import React, { Suspense } from 'react';
import { PersonaMainTemplate } from '../../components/main-template/PersonaMainTemplates';

export default function StudioGroupLayout({ children }: { children: React.ReactNode }) {
  return (
    <Suspense fallback={<>{children}</>}>
      <PersonaMainTemplate>{children}</PersonaMainTemplate>
    </Suspense>
  );
}
