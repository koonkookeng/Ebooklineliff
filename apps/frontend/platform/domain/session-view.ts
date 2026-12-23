// SSOT Phase 141 §5.2 (Task 10) — one normalized session model for both shells
// Canonical: apps/frontend/platform/domain/session-view.ts
// - LIFF (ID token) and Web (OAuth / magic link / QR) sessions converge on the
//   same view; only `platform` and the source of `expiresAt` differ.
// - Pure domain: no cookie, fetch or React access (edge- and test-safe).
import type { PlatformKind } from '@repo/shared';

export interface SessionView {
  userId: string;
  role: string;
  tenantId: string;
  displayName?: string;
  platform: PlatformKind;
  /** JWT exp in epoch ms; 0 = unknown (HttpOnly cookie is not readable in JS). */
  expiresAt: number;
}

export interface SessionViewInput {
  userId?: string | null;
  role?: string | null;
  tenantId?: string | null;
  displayName?: string | null;
  platform: PlatformKind;
  expiresAt?: number | null;
}

export function toSessionView(input: SessionViewInput): SessionView | null {
  if (!input.userId) return null;
  return {
    userId: input.userId,
    role: input.role || 'USER',
    tenantId: input.tenantId || 'default',
    ...(input.displayName ? { displayName: input.displayName } : {}),
    platform: input.platform,
    expiresAt: typeof input.expiresAt === 'number' && input.expiresAt > 0 ? input.expiresAt : 0,
  };
}

/** Unknown expiry (0) is treated as not-yet-expired; the server still enforces. */
export function isSessionExpired(view: SessionView, now: number = Date.now()): boolean {
  return view.expiresAt > 0 && view.expiresAt <= now;
}
