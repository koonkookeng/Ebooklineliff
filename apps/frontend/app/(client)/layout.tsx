// SSOT Phase 168 — Client PWA segment layout
// Canonical: apps/frontend/app/(client)/layout.tsx
// Mounts TenantShellProvider + ClientAppShell + MiniPlayerHost so client routes
// share the adaptive 390/1024/1440 shell, slim install banner, bottom nav,
// step-up auth context and persistent mini player.
'use client';

import React from 'react';
import { TenantShellProvider } from '../../components/app-shell/TenantShellProvider';
import { ClientAppShell } from '../../presentation/client-pwa/ClientAppShell';
import { MiniPlayerHost } from '../../presentation/client-pwa/StickyMiniVideoPlayer';

export default function ClientSegmentLayout({ children }: { children: React.ReactNode }) {
  return (
    <TenantShellProvider persona="CLIENT">
      <ClientAppShell>
        {children}
        <MiniPlayerHost />
      </ClientAppShell>
    </TenantShellProvider>
  );
}
