// SSOT Phase 141 §6.3/§7 (Task 7) — adaptive segment layout
// Canonical: apps/frontend/app/(liff)/layout.tsx
// - Reads ?tenant= and the tenant-theme cookie to resolve the LIFF ID
//   (middleware injects x-liff-id / tenant branding).
// - One URL, one page, two shells: resolveShell() decides from the runtime
//   environment + route policy (web-only workspace, LIFF-first reader/player,
//   otherwise the environment). Web visitors get the light WebShell instead of
//   mounting LIFF providers they can never use; LINE users keep LiffShell.
'use client';

import React, { Suspense } from 'react';
import { usePathname, useSearchParams } from 'next/navigation';
import { LiffShell } from '../../platform/presentation/liff-shell';
import { WebShell } from '../../platform/presentation/web-shell';
import { useShell } from '../../platform/application/use-shell';
import { PersonaMainTemplate } from '../../components/main-template/PersonaMainTemplates';
import { MiniPlayerHost } from '../../presentation/client-pwa/StickyMiniVideoPlayer';
import { PushAlertHost } from '../../presentation/client-pwa/PushAlertHost';

/**
 * Tenant → LIFF ID from the middleware-written `tenant-theme` cookie (the same
 * server-resolved branding source, Phase 030/071). Next only inlines
 * statically-analysable NEXT_PUBLIC_* access, so the previous dynamic
 * per-tenant env lookup never resolved in the browser and every tenant fell
 * back to the default LIFF ID (F-010).
 */
function tenantThemeLiffId(): string | null {
  if (typeof document === 'undefined') return null;
  const raw = document.cookie
    .split(';')
    .map((c) => c.trim())
    .find((c) => c.startsWith('tenant-theme='));
  if (!raw) return null;
  try {
    const theme = JSON.parse(decodeURIComponent(raw.slice('tenant-theme='.length))) as { liffId?: unknown };
    return typeof theme.liffId === 'string' && theme.liffId ? theme.liffId : null;
  } catch {
    return null;
  }
}

function resolveLiffId(_tenant: string): string {
  return (
    tenantThemeLiffId() ??
    process.env.NEXT_PUBLIC_DEFAULT_LIFF_ID ??
    process.env.NEXT_PUBLIC_LIFF_ID ??
    'default-liff-id'
  );
}

function LiffSegmentInner({ children }: { children: React.ReactNode }) {
  const params = useSearchParams();
  const tenantId = params.get('tenant') ?? 'default';
  const liffId = resolveLiffId(tenantId);
  const shell = useShell();
  const pathname = usePathname() ?? '/';
  // Admin-owned routes hosted in the LIFF segment (e.g. /sandbox) still use
  // the Admin HQ shell; all client routes keep the CLIENT template.
  const persona = pathname.startsWith('/sandbox') ? 'ADMIN' : 'CLIENT';
  // Detection runs in the first effect (PlatformProvider). Until then the
  // lightweight Web shell is the neutral choice: it never mounts LIFF
  // providers in a normal browser, and LINE users swap to LiffShell one frame
  // later (LiffShell shows its own splash while liff.init() runs).
  // Client main template (mobile-first LINE Mini App shell + desktop
  // workspace) wraps every non-immersive client route; immersive
  // reader/player/quiz/live/checkout routes render bare inside it.
  const templated = (
    <PersonaMainTemplate persona={persona}>
      {children}
      <MiniPlayerHost />
      <PushAlertHost />
    </PersonaMainTemplate>
  );
  if (shell !== 'LINE_LIFF') {
    return <WebShell slug={tenantId}>{templated}</WebShell>;
  }
  return (
    <LiffShell liffId={liffId} tenantId={tenantId}>
      {templated}
    </LiffShell>
  );
}

export default function LiffSegmentLayout({ children }: { children: React.ReactNode }) {
  return (
    <Suspense
      fallback={
        <main className="flex h-screen w-full items-center justify-center bg-background" aria-busy="true">
          <div className="flex flex-col items-center gap-4">
            <div className="h-10 w-10 animate-spin rounded-full border-4 border-primary border-t-transparent" />
            <h1 className="text-sm font-medium text-muted-foreground">กำลังโหลดระบบ LINE Mini App...</h1>
          </div>
        </main>
      }
    >
      <LiffSegmentInner>{children}</LiffSegmentInner>
    </Suspense>
  );
}
