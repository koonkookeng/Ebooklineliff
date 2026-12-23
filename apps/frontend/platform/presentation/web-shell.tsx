// SSOT Phase 141 §6.2/§2.1 — Web App shell composition
// Canonical: apps/frontend/platform/presentation/web-shell.tsx
// - Web-only providers: company theme + production gate (+ RUM).
// - Deliberately excludes LIFF auth, keep-alive and the LINE SDK: the Web shell
//   must never load `@line/liff` (§10.2 gate).
// - Workspace capabilities (multi-pane, print, keyboard, PWA install) are read
//   per component via useCapability()/usePlatform() from the root provider;
//   a second provider would duplicate that state (Zero Redundant policy).
'use client';

import React, { type ReactNode } from 'react';
import dynamic from 'next/dynamic';
import { DynamicCompanyThemeProvider } from '../../components/theme/DynamicThemeProvider';
import { ProductionStateGate } from '../../components/go-live/ProductionStateGate';
import { WorkspaceHost } from '../../components/workspace/WorkspaceHost';

const RumReporter = dynamic(
  () => import('../../components/performance/RumReporter').then((m) => m.RumReporter),
  { ssr: false },
);

export function WebShell({ slug, children }: { slug: string; children: ReactNode }) {
  return (
    <DynamicCompanyThemeProvider slug={slug}>
      <RumReporter />
      <WorkspaceHost>
        <ProductionStateGate>{children}</ProductionStateGate>
      </WorkspaceHost>
    </DynamicCompanyThemeProvider>
  );
}

export default WebShell;
