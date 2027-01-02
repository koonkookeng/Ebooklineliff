// SSOT Phase 167 D7 — Logout / Tenant-Switch purge orchestration
// Canonical: apps/frontend/lib/pwa/cache-purge.ts
// - Deletes Cache Storage entries whose names start with `tenant-` or `api-`.
// - Clears offline_queue / read_progress / push_meta in omni-apex-pwa-db.
// - Unsubscribes Web Push + removes backend endpoint + clears app badge.
// - Zero new deps; all external APIs are injectable for tests.
'use client';

import { PWA_CACHE_PURGE_PREFIXES, buildPwaContextHeaders, type PwaPersona } from '@repo/shared';
import { purgePwaIdb } from './pwa-idb';
import { clearAppBadge, unsubscribePwaPush } from './push-subscription';
import { clearClientDb } from '../../infrastructure/client-pwa/idb-client';
import { newIdempotencyKey } from '../context-headers';

/** Resolve active persona from the shell dataset / session cookie for headers. */
function resolvePurgePersona(): PwaPersona {
  try {
    if (typeof document !== 'undefined') {
      const datasetPersona = document.documentElement?.dataset?.pwaPersona;
      if (datasetPersona === 'CLIENT' || datasetPersona === 'CREATOR' || datasetPersona === 'ADMIN') {
        return datasetPersona;
      }
      for (const name of ['__Host-webauth-persona', 'webauth-persona']) {
        const prefix = `${name}=`;
        const entry = document.cookie
          .split(';')
          .map((part) => part.trim())
          .find((part) => part.startsWith(prefix));
        if (!entry) continue;
        const value = decodeURIComponent(entry.slice(prefix.length)).trim().toUpperCase();
        if (value === 'CLIENT' || value === 'CREATOR' || value === 'ADMIN') return value;
      }
    }
  } catch {
    // storage/cookie unavailable
  }
  return 'CLIENT';
}

/** Phase 171: delete the current push subscription server-side with 6 headers. */
async function revokeNotificationSubscription(persona: PwaPersona = 'CLIENT'): Promise<boolean> {
  if (typeof fetch === 'undefined') return false;
  try {
    const res = await fetch('/api/notifications/subscriptions/current', {
      method: 'DELETE',
      credentials: 'same-origin',
      cache: 'no-store',
      headers: {
        accept: 'application/json',
        ...buildPwaContextHeaders({
          persona,
          idempotencyKey: newIdempotencyKey(),
          twoFactorVerified: true,
        }),
      },
    });
    return res.ok;
  } catch {
    // Offline logout: server-side cleanup is idempotent on next login.
    return false;
  }
}

/** Phase 169/171: drop tenant-bound IndexedDB stores (chunks + notification outbox). */
async function purgeTenantIndexedDatabases(): Promise<void> {
  if (typeof indexedDB === 'undefined' || typeof indexedDB.deleteDatabase !== 'function') return;
  for (const name of ['omni-apex-chunk-v1', 'omni-apex-notifications-v1']) {
    await new Promise<void>((resolve) => {
      try {
        const req = indexedDB.deleteDatabase(name);
        req.onsuccess = () => resolve();
        req.onerror = () => resolve();
        req.onblocked = () => resolve();
      } catch {
        resolve();
      }
    });
  }
}

export type PurgeReason = 'logout' | 'tenant-switch';

export interface PurgePwaDeps {
  cacheStorage?: Pick<CacheStorage, 'keys' | 'delete'> | null;
  purgeIdb?: () => Promise<void>;
  clearClientDb?: () => Promise<void>;
  unsubscribePush?: (options: { notifyBackend?: boolean; persona?: PwaPersona }) => Promise<boolean>;
  clearBadge?: () => Promise<void>;
  postToServiceWorker?: (message: unknown) => void;
  revokeNotifications?: () => Promise<boolean>;
  purgeTenantDbs?: () => Promise<void>;
}

export interface PurgePwaResult {
  reason: PurgeReason;
  deletedCaches: string[];
  idbPurged: boolean;
  pushUnsubscribed: boolean;
  badgeCleared: boolean;
}

function defaultCacheStorage(): Pick<CacheStorage, 'keys' | 'delete'> | null {
  if (typeof caches === 'undefined') return null;
  return caches;
}

function defaultPostToSw(message: unknown): void {
  try {
    if (typeof navigator !== 'undefined' && 'serviceWorker' in navigator) {
      navigator.serviceWorker.controller?.postMessage(message);
    }
  } catch {
    // no active SW controller
  }
}

/** Cache names that belong to the current tenant/user namespace. */
export function isTenantPurgeCacheName(name: string): boolean {
  return PWA_CACHE_PURGE_PREFIXES.some((prefix) => name.startsWith(prefix));
}

export function purgeCacheNames(
  storage: Pick<CacheStorage, 'keys' | 'delete'>,
): Promise<string[]> {
  return storage
    .keys()
    .then(async (names) => {
      const targets = names.filter(isTenantPurgeCacheName);
      await Promise.all(targets.map((name) => storage.delete(name).catch(() => false)));
      return targets;
    })
    .catch(() => []);
}

function withTimeout<T>(promise: Promise<T>, ms: number, fallback: T): Promise<T> {
  return Promise.race([
    promise.catch(() => fallback),
    new Promise<T>((resolve) => {
      setTimeout(() => resolve(fallback), ms);
    }),
  ]);
}

/**
 * Full logout / tenant-switch cleanup. Individual steps are best-effort so a
 * failing API never leaves cached tenant data behind. Each step is bounded so
 * a missing/unsupported browser API can never block logout navigation.
 */
export async function purgePwaUserData(
  reason: PurgeReason,
  deps: PurgePwaDeps = {},
): Promise<PurgePwaResult> {
  // Phase 171 canonical cleanup sequence:
  // DELETE /api/notifications/subscriptions/current → unsubscribe() →
  // clearAppBadge() → purge user/tenant caches + IndexedDB. Each step is
  // best-effort + bounded so a failing API never leaves cached tenant data.

  const persona = resolvePurgePersona();

  // 1) DELETE /api/notifications/subscriptions/current with idempotency key.
  try {
    await withTimeout(
      (deps.revokeNotifications ?? (() => revokeNotificationSubscription(persona)))(),
      1500,
      false,
    );
  } catch {
    // best-effort: server-side cleanup is idempotent on next login
  }

  // 2) Unsubscribe browser push subscription.
  let pushUnsubscribed = false;
  try {
    pushUnsubscribed = await withTimeout(
      (deps.unsubscribePush ?? unsubscribePwaPush)({ notifyBackend: true, persona }),
      2000,
      false,
    );
  } catch {
    pushUnsubscribed = false;
  }

  // 3) Clear app badge (server-driven unread count → 0).
  let badgeCleared = false;
  try {
    await withTimeout((deps.clearBadge ?? clearAppBadge)(), 1000, undefined);
    badgeCleared = true;
  } catch {
    badgeCleared = false;
  }

  // 4) Purge tenant-/api- CacheStorage buckets.
  const cacheStorage = deps.cacheStorage === undefined ? defaultCacheStorage() : deps.cacheStorage;
  const deletedCaches = cacheStorage ? await withTimeout(purgeCacheNames(cacheStorage), 1500, []) : [];
  const post = deps.postToServiceWorker ?? defaultPostToSw;
  if (deletedCaches.length > 0) {
    post({ type: 'PURGE_PWA_CACHES', caches: deletedCaches });
  }

  // 5) Purge IndexedDB stores (pwa db, client db, chunks + notification outbox).
  let idbPurged = false;
  try {
    await withTimeout((deps.purgeIdb ?? purgePwaIdb)(), 1500, undefined);
    idbPurged = true;
  } catch {
    idbPurged = false;
  }
  // Phase 168: clear omni-apex-client-v1 (progress_queue / preview_pages / ui_prefs)
  try {
    await withTimeout((deps.clearClientDb ?? clearClientDb)(), 1500, undefined);
  } catch {
    // best-effort: private mode / unsupported IDB
  }
  // Phase 169/171: delete chunk manifests + notification outbox scoped to old user.
  try {
    await withTimeout((deps.purgeTenantDbs ?? purgeTenantIndexedDatabases)(), 1500, undefined);
  } catch {
    // best-effort
  }

  // Clear local step-up 2FA freshness so the next login re-challenges.
  try {
    if (typeof window !== 'undefined') {
      window.sessionStorage.removeItem('omni-apex-stepup-2fa-verified-at');
      window.localStorage.removeItem('omni-apex-stepup-2fa-verified-at');
    }
  } catch {
    // storage blocked
  }
  // Phase 171: notify open tabs + SW to clear badge and notification state.
  try {
    if (typeof window !== 'undefined') {
      window.dispatchEvent(new CustomEvent('omni-apex-logout', { detail: { reason } }));
    }
  } catch {
    // CustomEvent unavailable
  }
  post({ type: 'PWA_LOGOUT_CLEANUP', reason });
  return { reason, deletedCaches, idbPurged, pushUnsubscribed, badgeCleared };
}
