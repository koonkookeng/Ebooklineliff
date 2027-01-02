'use client';

// SSOT Phase 171 — persona-aware route shell for the hidden (admin) group.
// Canonical: apps/frontend/components/app-shell/AdminGroupRouteShell.tsx
// - Admin-only routes keep the Phase 170 Admin HQ stack (TenantShellProvider
//   persona="ADMIN" + StepUpAuthProvider + AdminHqShell + AdminMainTemplate).
// - Shared authenticated routes such as /notifications render through the
//   same PersonaMainTemplate dispatcher as the (client)/(creator) groups so
//   every persona gets its own chrome without a second fixed-ADMIN provider.
import React from 'react';
import { usePathname } from 'next/navigation';
import { isSharedPersonaRoute } from '../../lib/persona-routes';
import { PersonaMainTemplate } from '../main-template/PersonaMainTemplates';

export interface AdminGroupRouteShellProps {
  children: React.ReactNode;
  /** Server-rendered Phase 170 admin tree (kept as ReactNode to preserve markers). */
  adminFrame: React.ReactNode;
}

export function AdminGroupRouteShell({ children, adminFrame }: AdminGroupRouteShellProps) {
  const pathname = usePathname() ?? '/';
  if (isSharedPersonaRoute(pathname)) {
    return <PersonaMainTemplate>{children}</PersonaMainTemplate>;
  }
  return <>{adminFrame}</>;
}

export default AdminGroupRouteShell;
