// SSOT Phase 171 §4 — Server-driven App Badge adapter
// Canonical: packages/notifications/src/infrastructure/badge.adapter.ts
// - Client NEVER computes unread counts locally; only mirrors the server
//   `unreadBadgeCount` via navigator.setAppBadge / clearAppBadge.
// - Every browser call is guarded for unsupported engines / iOS older builds.

export interface BadgeNavigatorLike {
  setAppBadge?: (count?: number) => Promise<void> | void;
  clearAppBadge?: () => Promise<void> | void;
}

export interface BadgeAdapter {
  set(count: number): Promise<boolean>;
  clear(): Promise<boolean>;
  syncFromServer(serverUnreadBadgeCount: number): Promise<boolean>;
}

export function normalizeServerBadgeCount(value: unknown): number {
  if (typeof value !== 'number' || !Number.isFinite(value)) return 0;
  return Math.max(0, Math.floor(value));
}

export function createBadgeAdapter(
  nav: BadgeNavigatorLike | undefined = typeof navigator !== 'undefined'
    ? (navigator as unknown as BadgeNavigatorLike)
    : undefined,
): BadgeAdapter {
  async function set(count: number): Promise<boolean> {
    const normalized = normalizeServerBadgeCount(count);
    if (!nav) return false;
    try {
      if (normalized > 0) {
        if (typeof nav.setAppBadge !== 'function') return false;
        await nav.setAppBadge(normalized);
        return true;
      }
      return await clear();
    } catch {
      return false;
    }
  }

  async function clear(): Promise<boolean> {
    if (!nav) return false;
    try {
      if (typeof nav.clearAppBadge === 'function') {
        await nav.clearAppBadge();
        return true;
      }
      if (typeof nav.setAppBadge === 'function') {
        await nav.setAppBadge(0);
        return true;
      }
      return false;
    } catch {
      return false;
    }
  }

  return {
    set,
    clear,
    syncFromServer(serverUnreadBadgeCount: number) {
      return set(serverUnreadBadgeCount);
    },
  };
}
