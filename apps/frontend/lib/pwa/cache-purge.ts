// SSOT Phase 167 D7 — Logout / Tenant-Switch purge orchestration
// Canonical: apps/frontend/lib/pwa/cache-purge.ts
// - Deletes Cache Storage entries whose names start with `tenant-` or `api-`.
// - Clears offline_queue / read_progress / push_meta in omni-apex-pwa-db.
// - Unsubscribes Web Push + removes backend endpoint + clears app badge.
// - Zero new deps; all external APIs are injectable for tests.
'use client';

import { PWA_CACHE_PURGE_PREFIXES, type PwaPersona } from '@repo/shared';
import { purgePwaIdb } from './pwa-idb';
import { clearAppBadge, unsubscribePwaPush } from './push-subscription';
import { clearClientDb } from '../../infrastructure/client-pwa/idb-client';

export type PurgeReason = 'logout' | 'tenant-switch';

export interface PurgePwaDeps {
  cacheStorage?: Pick<CacheStorage, 'keys' | 'delete'> | null;
  purgeIdb?: () => Promise<void>;
  clearClientDb?: () => Promise<void>;
  unsubscribePush?: (options: { notifyBackend?: boolean; persona?: PwaPersona }) => Promise<boolean>;
  clearBadge?: () => Promise<void>;
  postToServiceWorker?: (message: unknown) => void;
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
  const cacheStorage = deps.cacheStorage === undefined ? defaultCacheStorage() : deps.cacheStorage;
  const deletedCaches = cacheStorage ? await withTimeout(purgeCacheNames(cacheStorage), 1500, []) : [];
  const post = deps.postToServiceWorker ?? defaultPostToSw;
  if (deletedCaches.length > 0) {
    post({ type: 'PURGE_PWA_CACHES', caches: deletedCaches });
  }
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
  let pushUnsubscribed = false;
  try {
    pushUnsubscribed = await withTimeout(
      (deps.unsubscribePush ?? unsubscribePwaPush)({ notifyBackend: true }),
      2000,
      false,
    );
  } catch {
    pushUnsubscribed = false;
  }
  let badgeCleared = false;
  try {
    await withTimeout((deps.clearBadge ?? clearAppBadge)(), 1000, undefined);
    badgeCleared = true;
  } catch {
    badgeCleared = false;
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
  return { reason, deletedCaches, idbPurged, pushUnsubscribed, badgeCleared };
}
