// SSOT Phase 141 §5.2 (Task 10) — React adapter for the shared session view
// Canonical: apps/frontend/platform/application/use-session-view.ts
// - Reads the in-memory auth user through useSyncExternalStore (the HttpOnly
//   cookie stays unreadable to JS) and adds the platform/tenant dimension.
// - Returns null until the platform is detected, mirroring usePlatform().
'use client';

import { useSyncExternalStore } from 'react';
import {
  getServerSessionSnapshot,
  getSessionSnapshot,
  subscribeSession,
} from '../../lib/auth-session';
import { usePlatform } from './use-platform';
import { toSessionView, type SessionView } from '../domain/session-view';

export function useSessionView(): SessionView | null {
  const user = useSyncExternalStore(subscribeSession, getSessionSnapshot, getServerSessionSnapshot);
  const platform = usePlatform();
  if (!platform) return null;
  return toSessionView({
    userId: user?.id,
    role: user?.role,
    tenantId: platform.tenantId,
    displayName: user?.displayName,
    platform: platform.flags.platform,
  });
}

export default useSessionView;
