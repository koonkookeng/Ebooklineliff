// SSOT Phase 141 §6.2 — Web segment layout (company theme host)
// Canonical: apps/frontend/app/(web)/layout.tsx
// - Provider composition lives in platform/presentation/web-shell.tsx.
// - The Web shell never mounts LIFF providers or keep-alive.
'use client';

import React, { Suspense } from 'react';
import { useSearchParams } from 'next/navigation';
import { WebShell } from '../../platform/presentation/web-shell';
import { PersonaMainTemplate } from '../../components/main-template/PersonaMainTemplates';

function WebThemeInner({ children }: { children: React.ReactNode }) {
  const params = useSearchParams();
  const slug = params.get('tenant') ?? 'default';
  return (
    <WebShell slug={slug}>
      <PersonaMainTemplate>{children}</PersonaMainTemplate>
    </WebShell>
  );
}

export default function WebSegmentLayout({ children }: { children: React.ReactNode }) {
  return (
    <Suspense fallback={null}>
      <WebThemeInner>{children}</WebThemeInner>
    </Suspense>
  );
}
